import { defineCommand, defineConfig, defineOptions, processConfig } from 'zodline';
import { loadConfig } from './config';
import path from 'node:path';
import { glob } from 'node:fs/promises';
import { MessageExtractor } from './extract';
import { version } from '../package.json';
import { z } from 'zod';

const extract = defineCommand({
  description: 'Extract messages from source code',
  options: defineOptions(
    z.object({
      outputDir: z.string().optional().describe('Path to save .po files to'),
      fuzzy: z.boolean().optional().describe('Fuzzy message matching'),
      omitHeader: z.boolean().optional().describe('Omit gettext header'),
      noObsolete: z.boolean().optional().describe('Remove obsolete messages'),
      exclude: z.array(z.string()).optional().describe('Files to exclude when scanning'),
      root: z.string().optional().describe('Root directory (defaults to cwd)'),
    }),
  ),
  action: async (cliOptions) => {
    const options = { ...(await loadConfig()), ...cliOptions };

    const root = path.resolve(process.cwd(), options.root);

    const paths = glob(options.globPattern, {
      cwd: root,
      exclude: options.exclude,
    });

    const extractor = new MessageExtractor(paths, {
      ...options,
      root,
    });

    await extractor.updateMessages();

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
      if (exceptions.length) {
        output(`${message}:`);

        const grouped = Object.groupBy(exceptions, (e) => e.message);

        for (const [message, exceptions] of Object.entries(grouped)) {
          exceptions!.sort((a, b) =>
            a.file > b.file ? 1 : b.file > a.file ? -1 : a.line - b.line,
          );
          output(`  ${message}:`);

          for (const exception of exceptions!) {
            const file = path.relative(root, exception.file);
            output(`  - ${file}:${exception.line}`);
          }
        }
      }
    }
  },
});

export const config = defineConfig({
  meta: { name: 'vite-gettext', version },
  commands: { extract },
});

if (import.meta.main) {
  const result = processConfig(config, process.argv.slice(2));
  await result.command.action(result.options, result.args);
}
