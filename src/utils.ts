import type { Locale, PoTranslation, TranslationTree } from './types';

export function parseReference(s: string): [string, number | undefined] {
  const result = /^(.*?):(\d+)$/.exec(s);
  return result?.[1] ? [result[1], parseInt(result[2]!)] : [s, undefined];
}

export function localeNeedsFile(locale: Locale, defaultLocale?: Locale): boolean {
  return locale.name !== defaultLocale?.name || locale.nPlurals > 2;
}

export function translationsToTree(translations: PoTranslation[]): TranslationTree {
  const tree: TranslationTree = {};

  for (const { context, messageId, messages } of translations) {
    tree[context] ??= {};

    if (tree[context][messageId]) {
      throw new Error(`Duplicate message id "${messageId}"`);
    }

    tree[context][messageId] = messages;
  }

  return tree;
}
