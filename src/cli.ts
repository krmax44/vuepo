import {
  defineCommand,
  defineConfig,
  defineOptions,
  processConfig,
} from 'zodline';
import { extractionOptionsSchema } from './types';
import path from 'node:path';
import { glob } from 'node:fs/promises';
import { MessageExtractor } from './extract';
import { version } from '../package.json';
import { fileURLToPath } from 'node:url';

const extract = defineCommand({
  description: 'Extract messages from source code',
  options: defineOptions(
    extractionOptionsSchema.omit({ functions: true, formatOutputPath: true }),
  ),
  action: async (options, args) => {
    options;

    const root = path.resolve(process.cwd(), options.root);

    const files = glob(options.globPattern, {
      cwd: root,
      exclude: options.exclude,
    });

    const paths = await Array.fromAsync(files);
    const extractor = new MessageExtractor(paths, {
      ...options,
      root,
    });

    await extractor.updateMessages();
  },
});

export const config = defineConfig({
  meta: { name: 'vite-gettext', version },
  commands: { extract },
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const result = processConfig(config, process.argv.slice(2));
  await result.command.action(result.options, result.args);
}
