import { mkdtempDisposable, mkdir, readFile, writeFile, access } from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { extractVue } from './vue-sfc';
import { extractOxc } from './oxc';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { ExtractionError, type ExtractionException, type ExtractionResult } from './types';
import {
  extractionOptionsSchema,
  type ExtractionOptions,
  type ExtractionOptionsInput,
} from '../config';
import type { CodeTranslation, GettextCall } from '../types';
import { po, type GetTextTranslationRecord } from 'gettext-parser';
import { z } from 'zod';
import { localeNeedsFile, parseReference } from '../utils';

function createHeader() {
  const date = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');

  const offsetMinutes = -date.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const offset = Math.abs(offsetMinutes);
  const timezone = `${sign}${pad(Math.floor(offset / 60))}${pad(offset % 60)}`;

  const dateStr =
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}${timezone}`;

  return {
    'Project-Id-Version': 'PACKAGE VERSION',
    'Report-Msgid-Bugs-To': '',
    'POT-Creation-Date': dateStr,
    'PO-Revision-Date': 'YEAR-MO-DA HO:MI+ZONE',
    'Last-Translator': 'FULL NAME <EMAIL@ADDRESS>',
    'Language-Team': 'LANGUAGE <LL@li.org>',
    'MIME-Version': '1.0',
    'Content-Type': 'text/plain; charset=UTF-8',
    'Content-Transfer-Encoding': '8bit',
    'Plural-Forms': 'nplurals=INTEGER; plural=EXPRESSION;',
  };
}

const str = z.string().nonempty();

const argSchemas = {
  gettext: z.tuple([str]),
  ngettext: z.tuple([str, str, z.number().optional()]),
  pgettext: z.tuple([str, str]),
  npgettext: z.tuple([str, str, str, z.number().optional()]),
};

async function loggedSpawn(command: string, args: string[], cwd?: string) {
  const spawnedProcess = spawn(command, args, {
    cwd,
    stdio: ['ignore', process.stdout, process.stderr],
  });

  const [code] = await once(spawnedProcess, 'close');
  return code;
}

export class MessageExtractor {
  public locales: Set<string>;
  public options: ExtractionOptions;
  public warnings: ExtractionException[] = [];
  public errors: ExtractionException[] = [];

  constructor(
    public files: Iterable<string> | AsyncIterable<string>,
    options: ExtractionOptionsInput,
  ) {
    this.options = extractionOptionsSchema.parse(options);

    this.locales = new Set(
      this.options.locales
        .filter((l) => localeNeedsFile(l, this.options.defaultLocale))
        .map((l) => l.name),
    );
  }

  async *getGettextCalls() {
    this.warnings = [];
    this.errors = [];

    for await (const file of this.files) {
      const source = await readFile(file, 'utf-8');
      let result: ExtractionResult;

      try {
        if (file.endsWith('.vue')) {
          result = extractVue(file, source, this.options.functions);
        } else {
          result = extractOxc(file, source, this.options.functions);
        }

        this.warnings.push(...result.warnings);
        yield* result.gettextCalls;
      } catch (e) {
        if (e instanceof ExtractionError) {
          this.errors.push(e.toObject());
        } else {
          this.errors.push({ message: 'Unknown error', file, line: 1 });
        }
      }
    }
  }

  getTranslation(call: GettextCall): CodeTranslation {
    const { method } = call;
    const args = argSchemas[method].parse(call.args);

    if (method === 'gettext') {
      return { messageId: args[0] };
    } else if (method === 'pgettext') {
      return { messageId: args[1]!, context: args[0] };
    } else if (method === 'ngettext') {
      return { messageId: args[0], pluralId: args[1] };
    } else {
      return { messageId: args[1]!, pluralId: args[2] as string, context: args[0] };
    }
  }

  async getTranslations() {
    const translations: GetTextTranslationRecord = {};

    for await (const call of this.getGettextCalls()) {
      const relative = path.relative(this.options.root, call.file);

      const { messageId, pluralId, context: _context } = this.getTranslation(call);
      const context = _context ?? '';

      translations[context] ??= {};
      const existingMessage = translations[context][messageId];
      translations[context][messageId] ??= {
        msgid: messageId,
        msgstr: [''],
        msgctxt: context,
        comments: { reference: '' },
      };

      if (pluralId && translations[context][messageId].msgstr.length === 1) {
        translations[context][messageId].msgstr.push('');
      }

      const references = existingMessage?.comments?.reference;

      if (existingMessage && existingMessage.msgid_plural !== pluralId) {
        const message = `Conflicting plurals for message id ${messageId}`;

        references?.split('\n').forEach((ref) => {
          const [_file, line] = parseReference(ref);
          const file = path.join(this.options.root, _file);
          if (
            !this.warnings.find((w) => w.message === message && w.file === file && w.line === line)
          ) {
            this.warnings.push({
              message,
              file,
              line: line!,
            });
          }
        });

        this.warnings.push({
          message,
          file: call.file,
          line: call.line,
        });
      }

      translations[context][messageId].msgid_plural ??= pluralId;

      if (references) {
        translations[context][messageId].comments!.reference += '\n';
      }

      const reference = `${relative}:${call.line}`;
      translations[context][messageId].comments!.reference += reference;
    }

    return translations;
  }

  async createPotFile(tmp: string) {
    const file = path.join(tmp, 'messages.pot');
    const translations = await this.getTranslations();
    const data = po.compile({
      charset: 'UTF-8',
      headers: this.options.omitHeader ? {} : createHeader(),
      translations,
    });

    await writeFile(file, data);

    return file;
  }

  async createPoFiles(tmp: string) {
    for (const locale of this.locales) {
      let poExists;

      const poFile = path.resolve(
        this.options.root,
        this.options.outputDir,
        this.options.formatOutputPath?.(locale) ?? path.join(locale, 'LC_MESSAGES', 'messages.po'),
      );

      try {
        await access(poFile);
        poExists = true;
      } catch {
        poExists = false;
      }

      const potFile = await this.createPotFile(tmp);

      if (poExists) {
        const args = [
          '--sort-by-file',
          '--update',
          '--previous',
          '--backup=none',
          '--lang',
          locale,
          poFile,
          potFile,
        ];

        if (!this.options.fuzzy) {
          args.unshift('--no-fuzzy-matching');
        }

        const code = await loggedSpawn('msgmerge', args);

        if (code != 0) {
          throw new Error('Could not merge messages');
        }
      } else {
        const { dir } = path.parse(poFile);
        await mkdir(dir, { recursive: true });

        await loggedSpawn('msgcat', [
          '--sort-by-file',
          '--lang',
          locale,
          potFile,
          '--output',
          poFile,
        ]);
      }
    }
  }

  async updateMessages(): Promise<void> {
    const tmp = await mkdtempDisposable(path.join(tmpdir(), 'vuepo-'));

    try {
      await this.createPoFiles(tmp.path);
    } finally {
      await tmp.remove();
    }
  }
}
