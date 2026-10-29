import {
  mkdtempDisposable,
  mkdir,
  readFile,
  writeFile,
  access,
} from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { extractVue } from './vue-sfc';
import { extractOxc } from './oxc';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import {
  extractionOptionsSchema,
  type ExtractionOptions,
  type ExtractionOptionsInput,
  type GettextCall,
} from '../types';
import { serializeGettextCalls } from './serializer';

async function loggedSpawn(command: string, args: string[], cwd?: string) {
  const spawnedProcess = spawn(command, args, { cwd });

  spawnedProcess.stdout.on('data', (d) => {
    process.stdout.write(d);
  });

  spawnedProcess.stderr.on('data', (d) => {
    process.stderr.write(d);
  });

  const [code] = await once(spawnedProcess, 'close');
  return code;
}

export class MessageExtractor {
  public vueFiles: string[];
  public jsTsFiles: string[];
  public locales: Set<string>;
  public options: ExtractionOptions;

  constructor(
    public files: string[],
    options: ExtractionOptionsInput,
  ) {
    this.options = extractionOptionsSchema.parse(options);
    this.vueFiles = files.filter((f) => f.endsWith('.vue'));
    this.jsTsFiles = files.filter(
      (f) => f.endsWith('.js') || f.endsWith('.ts'),
    );

    this.locales = new Set(this.options.locales);
    this.locales.delete(this.options.defaultLocale);
  }

  async *writeFiles(tmp: string) {
    const cwd = path.join(tmp, 'src');
    const folders = new Set<string>();

    for (const file of this.files) {
      const relative = path.relative(this.options.root, file);
      const rewritten = path.join(cwd, relative);
      const { dir } = path.parse(rewritten);

      if (!folders.has(dir)) {
        await mkdir(dir, { recursive: true });
        folders.add(dir);
      }

      const source = await readFile(file, 'utf-8');
      let gettextCalls: GettextCall[];

      try {
        if (file.endsWith('.vue')) {
          gettextCalls = extractVue(file, source, this.options.functions);
        } else {
          gettextCalls = extractOxc(file, source, this.options.functions);
        }

        const serialized = serializeGettextCalls(gettextCalls);

        await writeFile(rewritten, serialized, 'utf-8');
        yield relative;
      } catch {
        console.error('Could not extract messages from file', file);
      }
    }
  }

  async writeFileList(tmp: string, filelist: string[]) {
    const filename = path.join(tmp, 'files.txt');
    const content = filelist.join('\n');
    await writeFile(filename, content, 'utf-8');
    return filename;
  }

  async runXGetText(tmp: string, fileList: string) {
    const args = [
      '--language=JavaScript',
      '--force-po',
      '--from-code=UTF-8',
      '--sort-by-file',
      '--files-from',
      fileList,
      '--output',
      this.potFile(tmp),
    ];

    if (this.options.omitHeader) {
      args.push('--omit-header');
    }

    return await loggedSpawn('xgettext', args, path.join(tmp, 'src'));
  }

  private potFile(tmp: string) {
    return path.join(tmp, 'messages.pot');
  }

  private async extractPotFile(tmp: string) {
    const files = await Array.fromAsync(this.writeFiles(tmp));

    if (files.length === 0) {
      throw new Error('No files found.');
    }

    const fileList = await this.writeFileList(tmp, files);

    const code = await this.runXGetText(tmp, fileList);
    if (code != 0) {
      throw new Error('xgettext failed');
    }
  }

  private async createPoFiles(tmp: string) {
    for (const locale of this.locales) {
      let poExists;

      const poFile = path.resolve(
        this.options.root,
        this.options.outputDir,
        this.options.formatOutputPath?.(locale) ??
          path.join(locale, 'LC_MESSAGES', 'messages.po'),
      );

      try {
        await access(poFile);
        poExists = true;
      } catch {
        poExists = false;
      }

      const potFile = this.potFile(tmp);

      if (poExists) {
        const args = [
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

        // add language header
        await loggedSpawn('msgcat', [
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
    const { path: tmp, remove: removeTmpDir } = await mkdtempDisposable(
      path.join(tmpdir(), 'vuexgettext-'),
    );

    try {
      await this.extractPotFile(tmp);
      await this.createPoFiles(tmp);
    } finally {
      await removeTmpDir();
    }
  }
}
