import { mkdtempDisposable, mkdir, readFile, writeFile, access } from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { extractVue } from './vue-sfc';
import { extractOxc } from './oxc';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import {
  ExtractionError,
  type ExtractionException,
  type ExtractionIssue,
  type ExtractionResult,
} from './types';
import {
  extractionOptionsSchema,
  type ExtractionOptions,
  type ExtractionOptionsInput,
} from '../config';
import type { CodeTranslation, GettextCall } from '../types';
import { po, type GetTextTranslation, type GetTextTranslationRecord } from 'gettext-parser';
import { z } from 'zod';
import { localeNeedsFile, parseReference } from '../utils';
import { createHeader } from './utils';
import { getLocale } from '../locale';

function isFuzzy(translation: GetTextTranslation) {
  return translation.comments?.flag?.split('\n').includes('fuzzy') ?? false;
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
  public locales: string[];
  public defaultLocale: string;
  public options: ExtractionOptions;
  public warnings: ExtractionException[] = [];
  public errors: ExtractionException[] = [];

  constructor(
    public files: Iterable<string> | AsyncIterable<string>,
    options: ExtractionOptionsInput,
  ) {
    this.options = extractionOptionsSchema.parse(options);
    this.locales = this.options.locales;
    this.defaultLocale = this.options.defaultLocale;
  }

  async *getGettextCalls(): AsyncGenerator<GettextCall, void> {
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

  async getTranslations(): Promise<GetTextTranslationRecord> {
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

  async createPotFile(tmp: string): Promise<string> {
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

  getPoFilePath(locale: string): string {
    return path.resolve(
      this.options.root,
      this.options.outputDir,
      this.options.formatOutputPath?.(locale) ?? path.join(locale, 'LC_MESSAGES', 'messages.po'),
    );
  }

  async createPoFiles(tmp: string): Promise<void> {
    for (const locale of this.locales) {
      if (!localeNeedsFile(locale, this.defaultLocale)) continue;
      let poExists;

      const poFile = this.getPoFilePath(locale);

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
          '--force-po',
          '--lang',
          locale,
          potFile,
          '--output',
          poFile,
        ]);
      }
    }
  }

  async checkMessages() {
    const changed: ExtractionIssue[] = [];
    const untranslated: ExtractionIssue[] = [];

    const translations = await this.getTranslations();

    for (const locale of this.locales) {
      if (!localeNeedsFile(locale, this.defaultLocale)) continue;

      const raise = (cat: ExtractionIssue[], translation: GetTextTranslation, message: string) =>
        cat.push({
          file,
          locale: locale,
          messageId: translation.msgid,
          context: translation.msgctxt ?? '',
          message,
        });

      const file = this.getPoFilePath(locale);
      let data: string;

      try {
        data = await readFile(file, 'utf-8');
      } catch (e) {
        throw new Error(`Could not open po file for locale "${locale}"`, { cause: e });
      }

      const parsed = po.parse(data);

      for (const [context, messages] of Object.entries(parsed.translations)) {
        for (const [messageId, translation] of Object.entries(messages)) {
          // The empty msgid entry contains the file headers.
          if (!messageId) continue;

          const sourceTranslation = translations[context]?.[messageId];

          if (!sourceTranslation) {
            raise(changed, translation, 'No longer used in source code');

            continue;
          }

          if (sourceTranslation.msgid_plural !== translation.msgid_plural) {
            raise(changed, translation, 'Plural message has changed');

            continue;
          }

          if (isFuzzy(translation)) {
            raise(changed, translation, 'Translation is fuzzy');
          }

          const { nPlurals } = getLocale(locale);

          const missingPlurals =
            translation.msgstr.length < (translation.msgid_plural ? nPlurals : 1);
          if (missingPlurals) {
            raise(untranslated, translation, 'Message plurals are not translated');
          }

          if (translation.msgstr.some((message) => !message.trim())) {
            raise(untranslated, translation, 'Message is not translated');
          }
        }
      }

      // check that all message ids from source are present in locale
      for (const [context, messages] of Object.entries(translations)) {
        const sourceKeys = Object.keys(messages);
        const localeKeys = Object.keys(parsed.translations[context] ?? {});
        const missingMessageIds = new Set(sourceKeys).difference(new Set(localeKeys));

        for (const missingMessageId of missingMessageIds) {
          raise(
            untranslated,
            translations[context]![missingMessageId]!,
            'Missing message in locale',
          );
        }
      }
    }

    return { changed, untranslated };
  }

  async updateMessages(): Promise<void> {
    const tmp = await mkdtempDisposable(path.join(tmpdir(), 'vuepo-'));

    try {
      await this.createPoFiles(tmp.path);
    } finally {
      await tmp.remove();
    }
  }

  throwOnErrors(): void {
    if (this.errors.length) {
      throw new Error('Message extraction failed');
    }
  }
}
