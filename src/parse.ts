import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { po } from 'gettext-parser';
import type { Locale, ReferencedPoTranslation } from './types';
import { localeNeedsFile } from './utils';

export class VuepoParser {
  constructor(
    public locales: Locale[],
    public defaultLocale: Locale,
    public localeDir: string,
    public cwd: string,
  ) {}

  async parseLocale(locale: Locale): Promise<ReferencedPoTranslation[]> {
    if (!localeNeedsFile(locale, this.defaultLocale)) return [];

    const file = path.resolve(this.cwd, this.localeDir, locale.name, 'LC_MESSAGES', 'messages.po');
    let data;
    try {
      data = await readFile(file, 'utf-8');
    } catch (e) {
      throw new Error(`Could not open po file for locale "${locale.name}"`, { cause: e });
    }

    const parsed = po.parse(data);
    const translations: ReferencedPoTranslation[] = [];

    for (const context in parsed.translations) {
      for (const messageId in parsed.translations[context]) {
        const translation = parsed.translations[context][messageId];
        if (messageId && translation) {
          if (!translation.comments?.reference?.length) {
            throw new Error(
              `Translation "${messageId}" is missing source code reference (${file})`,
            );
          }

          translations.push({
            messageId,
            context,
            messages: translation.msgstr,
            sources: translation.comments?.reference.split('\n'),
          });
        }
      }
    }

    return translations;
  }
}
