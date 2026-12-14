import { defineCommand, defineConfig, defineOptions, processConfig } from 'zodline';
import { loadConfig } from './config';
import path from 'node:path';
import { glob } from 'node:fs/promises';
import { MessageExtractor } from './extract';
import { version } from '../package.json';
import { z } from 'zod';

const locationOptions = z.object({
  outputDir: z.string().optional().describe('Path to save .po files to'),
  exclude: z.array(z.string()).optional().describe('Files to exclude when scanning'),
  root: z.string().optional().describe('Root directory (defaults to cwd)'),
});

type LocationOptions = z.infer<typeof locationOptions>;

async function createExtractor<T extends LocationOptions>(cliOptions: T) {
  const options = { ...(await loadConfig()), ...cliOptions };

  const root = path.resolve(process.cwd(), options.root);

  const paths = glob(options.globPattern, {
    cwd: root,
    exclude: options.exclude,
  });

  return new MessageExtractor(paths, {
    ...options,
    root,
  });
}

function printExceptions(extractor: MessageExtractor) {
  const levels = [
    {
      exceptions: extractor.warnings,
      message: 'Found warnings in the following files',
      output: console.warn,
    },
    {
      exceptions: extractor.errors,
      message: 'Message extraction failed for the following files',
      output: console.error,
    },
  ];

  for (const { exceptions, message, output } of levels) {
    if (!exceptions.length) continue;

    output(`${message}:`);

    const grouped = Object.groupBy(exceptions, (e) => e.message);

    for (const [message, exceptions] of Object.entries(grouped)) {
      exceptions!.sort((a, b) => (a.file > b.file ? 1 : b.file > a.file ? -1 : a.line - b.line));
      output(`  ${message}:`);

      for (const exception of exceptions!) {
        const file = path.relative(extractor.options.root, exception.file);
        output(`  - ${file}:${exception.line}`);
      }
    }
  }
}

const extract = defineCommand({
  description: 'Extract messages from source code',
  options: defineOptions(
    locationOptions.extend({
      fuzzy: z.boolean().optional().describe('Fuzzy message matching'),
      omitHeader: z.boolean().optional().describe('Omit gettext header'),
      noObsolete: z.boolean().optional().describe('Remove obsolete messages'),
    }),
  ),
  action: async (cliOptions) => {
    const extractor = await createExtractor(cliOptions);
    await extractor.updateMessages();
    printExceptions(extractor);
    extractor.throwOnErrors();
  },
});

const check = defineCommand({
  description: 'Check if translations are up to date',
  options: defineOptions(locationOptions),
  action: async (cliOptions) => {
    const extractor = await createExtractor(cliOptions);

    const { changed, untranslated } = await extractor.checkMessages();

    printExceptions(extractor);

    const groups = [
      {
        issues: changed,
        message: 'Messages have changed since the last extraction',
      },
      {
        issues: untranslated,
        message: 'Found untranslated messages',
      },
    ];

    for (const { issues, message } of groups) {
      if (!issues.length) continue;

      console.error(`${message}:`);

      const grouped = Object.groupBy(issues, (issue) => issue.file);

      for (const [file, issues] of Object.entries(grouped)) {
        console.error(`  ${path.relative(extractor.options.root, file)}:`);

        for (const issue of issues!) {
          const id = issue.context ? `${issue.context}: ${issue.messageId}` : issue.messageId;
          console.error(`  - ${id} (${issue.message})`);
        }
      }
    }

    extractor.throwOnErrors();

    if (changed.length || untranslated.length) {
      throw new Error('Translation check failed');
    }
  },
});

export const config = defineConfig({
  meta: { name: 'vite-gettext', version },
  commands: { extract, check },
});

if (import.meta.main) {
  const result = processConfig(config, process.argv.slice(2));
  await result.command.action(result.options, result.args);
}
