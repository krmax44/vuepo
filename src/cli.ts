import { defineCommand, defineConfig, defineOptions, processConfig } from 'zodline';
import { extractionOptionsSchema } from './extract/types';
import path from 'node:path';
import { glob } from 'node:fs/promises';
import { MessageExtractor } from './extract';
import { version } from '../package.json';

const extract = defineCommand({
  description: 'Extract messages from source code',
  options: defineOptions(extractionOptionsSchema.omit({ functions: true, formatOutputPath: true })),
  action: async (options) => {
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
