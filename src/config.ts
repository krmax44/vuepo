import { z } from 'zod';
import { name } from '../package.json';
import { gettextFunctionsSchema, localeSchema, stringLocaleSchema } from './types';

const locale = z.union([localeSchema, stringLocaleSchema]);

export const extractionOptionsSchema = z.object({
  functions: gettextFunctionsSchema
    .default({
      gettext: ['gettext', '_'],
      ngettext: ['ngettext'],
      pgettext: ['pgettext'],
      npgettext: ['npgettext'],
    })
    .describe('Map gettext functions, i.e. gettext() → $gt()'),
  defaultLocale: locale.describe('Locale used in the source code, e.g., en'),
  locales: z.array(locale).describe('List of locales, e.g., en, ar, de'),
  outputDir: z.string().optional().default('./src/locale').describe('Path to save .po files to'),
  formatOutputPath: z
    .function({
      input: [z.string()],
      output: z.string(),
    })
    .optional()
    .describe('Function that given a locale, returns the path where the .po file should be saved'),
  fuzzy: z.boolean().optional().default(false).describe('Fuzzy message matching'),
  omitHeader: z.boolean().optional().default(false).describe('Omit gettext header'),
  noObsolete: z.boolean().optional().default(false).describe('Remove obsolete messages'),
  globPattern: z
    .string()
    .optional()
    .default('**/*.{js,ts,vue,jsx,tsx}')
    .describe('Files to scan for messages'),
  exclude: z
    .array(z.string())
    .optional()
    .default(['**/node_modules', '**/.git', 'dist', 'build'])
    .describe('Files to exclude when scanning'),
  root: z.string().optional().default(process.cwd()).describe('Root directory (defaults to cwd)'),
});

export type ExtractionOptionsInput = z.input<typeof extractionOptionsSchema>;
export type ExtractionOptions = z.infer<typeof extractionOptionsSchema>;

export function defineConfig(
  config: ExtractionOptionsInput | (() => ExtractionOptionsInput),
): ExtractionOptionsInput {
  return typeof config === 'function' ? config() : config;
}

export async function loadConfig(searchFrom?: string): Promise<ExtractionOptions> {
  const { cosmiconfig } = await import('cosmiconfig');
  const explorer = cosmiconfig(name);
  const result = await explorer.search(searchFrom);

  if (!result?.config) {
    throw new Error('Could not load vuepo config. Does the config file exist?');
  }

  return extractionOptionsSchema.parse(result.config);
}
