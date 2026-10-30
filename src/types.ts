import { z } from 'zod';
import type { SourceLocation } from '@vue/compiler-core';
import type { InjectionKey } from 'vue';

export interface GettextCall {
  args: Array<string | number>;
  method: GettextFunction;
  file: string;
  line: number;
}

export interface CodeTranslation {
  messageId: string;
  pluralId?: string;
  context?: string;
  module?: string;
}

export type PoTranslation = {
  messageId: string;
  pluralId?: string;
  messages: string[];
  context?: string;
  module?: string;
};

export type ResolvedPoTranslation = Pick<
  PoTranslation,
  'messages' | 'context'
> & { fallback?: boolean };

export type ReferencedPoTranslation = PoTranslation & { sources: string[] };

export type TranslationRequest = {
  messageId: string;
  pluralId?: string;
  context?: string;
  n?: number;
};

export interface TemplateMessage {
  string: string;
  values: any[];
}

export type Message = string | TemplateMessage;

export interface Locale {
  name: string;
  plural: (n: number) => number | boolean;
}

export const gettextFunctions = [
  'gettext',
  'ngettext',
  'pgettext',
  'npgettext',
] as const;
export type GettextFunction = (typeof gettextFunctions)[number];

export const gettextFunctionsSchema = z.record(
  z.union(gettextFunctions.map((fn) => z.literal(fn))),
  z.array(z.string()),
);
export type GettextFunctions = z.infer<typeof gettextFunctionsSchema>;

export const extractionOptionsSchema = z.object({
  functions: gettextFunctionsSchema
    .default({
      gettext: ['gettext', '_'],
      ngettext: ['ngettext'],
      pgettext: ['pgettext'],
      npgettext: ['npgettext'],
    })
    .describe('Map gettext functions, i.e. gettext() → $gt()'),
  defaultLocale: z
    .string()
    .describe('Locale used in your calls to gettext, e.g., en'),
  locales: z.array(z.string()).describe('List of locales, e.g., en,ar,de'),
  outputDir: z
    .string()
    .optional()
    .default('./src/locale')
    .describe('Path to save .po files to'),
  formatOutputPath: z
    .function({
      input: [z.string()],
      output: z.string(),
    })
    .optional()
    .describe(
      'Function that given a locale, returns the path where the .po file should be saved',
    ),
  fuzzy: z
    .boolean()
    .optional()
    .default(true)
    .describe('Fuzzy message matching'),
  omitHeader: z
    .boolean()
    .optional()
    .default(false)
    .describe('Omit gettext header'),
  noObsolete: z
    .boolean()
    .optional()
    .default(false)
    .describe('Remove obsolete messages'),
  globPattern: z
    .string()
    .optional()
    .default('**/*.{js,ts,vue,jsx,tsx}')
    .describe('Files to scan for messages'),
  exclude: z
    .array(z.string())
    .optional()
    .default(['**/node_modules', '**/.git'])
    .describe('Files to exclude when scanning'),
  root: z
    .string()
    .optional()
    .default(process.cwd())
    .describe('Root directory (defaults to cwd)'),
});

export type ExtractionOptionsInput = z.input<typeof extractionOptionsSchema>;
export type ExtractionOptions = z.infer<typeof extractionOptionsSchema>;

export interface Warning {
  message: string;
  file: string;
  line: number;
}

export class ExtractionWarning extends Error {
  constructor(
    public override message: string,
    public loc: SourceLocation,
  ) {
    super(message);
  }
}

export const MessageKey: InjectionKey<string> = Symbol('Messages');

// extracted from @vue/compiler-core
// tsdown would inline the entire package when importing directly
export enum NodeTypes {
  ROOT = 0,
  ELEMENT = 1,
  TEXT = 2,
  COMMENT = 3,
  SIMPLE_EXPRESSION = 4,
  INTERPOLATION = 5,
  ATTRIBUTE = 6,
  DIRECTIVE = 7,
  COMPOUND_EXPRESSION = 8,
  IF = 9,
  IF_BRANCH = 10,
  FOR = 11,
  TEXT_CALL = 12,
  VNODE_CALL = 13,
  JS_CALL_EXPRESSION = 14,
  JS_OBJECT_EXPRESSION = 15,
  JS_PROPERTY = 16,
  JS_ARRAY_EXPRESSION = 17,
  JS_FUNCTION_EXPRESSION = 18,
  JS_CONDITIONAL_EXPRESSION = 19,
  JS_CACHE_EXPRESSION = 20,
  JS_BLOCK_STATEMENT = 21,
  JS_TEMPLATE_LITERAL = 22,
  JS_IF_STATEMENT = 23,
  JS_ASSIGNMENT_EXPRESSION = 24,
  JS_SEQUENCE_EXPRESSION = 25,
  JS_RETURN_STATEMENT = 26,
}
