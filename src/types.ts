import { z } from 'zod';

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
}

export type PoTranslation = {
  messageId: string;
  pluralId?: string;
  messages: string[];
  context: string;
};

export type TranslationTree = {
  [context: string]: {
    [messageId: string]: PoTranslation['messages'];
  };
};

export type LocalizedTranslationTree = {
  [locale: string]: TranslationTree;
};

export type ResolvedPoTranslation = Pick<PoTranslation, 'messages' | 'context'> & {
  fallback?: boolean;
};

export type ReferencedPoTranslation = PoTranslation & { sources: string[] };

export interface TemplateMessage {
  string: string;
  values: any[];
}

export type Message = string | TemplateMessage;

export type TranslationRequest = {
  messageId: Message;
  pluralId?: Message;
  context?: string;
  n?: number;
  module?: string;
};

export const localeNameSchema = z.string().regex(/[a-zA-Z-_]+/);

export const gettextFunctions = ['gettext', 'ngettext', 'pgettext', 'npgettext'] as const;
export type GettextFunction = (typeof gettextFunctions)[number];

export const gettextFunctionsSchema = z.record(
  z.union(gettextFunctions.map((fn) => z.literal(fn))),
  z.array(z.string()),
);
export type GettextFunctions = z.infer<typeof gettextFunctionsSchema>;

// function name used for interpolating messages, i.e.
// pgettext('Greeting', t`Hello ${user}!`)
export const INTERPOLATION_FN = 't';
