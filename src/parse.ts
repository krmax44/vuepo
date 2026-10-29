import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { po } from 'gettext-parser';
import type { ReferencedPoTranslation } from './types';

export class VuepoParser {
  constructor(
    public locales: string[],
    public localeDir: string,
    public cwd: string,
  ) {}

  async parseLocale(locale: string): Promise<ReferencedPoTranslation[]> {
    const file = path.resolve(
      this.cwd,
      this.localeDir,
      locale,
      'LC_MESSAGES',
      'messages.po',
    );
    let data;
    try {
      data = await readFile(file, 'utf-8');
    } catch (e) {
      throw new Error(`Could not open po file for locale "${locale}"`);
    }

    const parsed = po.parse(data);
    const translations: ReferencedPoTranslation[] = [];

    for (const context in parsed.translations) {
      for (const messageId in parsed.translations[context]) {
        const translation = parsed.translations[context][messageId];
        if (messageId && translation) {
          if (!translation.comments?.reference) {
            console.warn(
              `Translation "${messageId}" is missing source code reference, skipping...`,
            );
            continue;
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

  async parse(): Promise<Record<string, ReferencedPoTranslation[]>> {
    const translations: Record<string, ReferencedPoTranslation[]> = {};
    for (const locale of this.locales) {
      translations[locale] = await this.parseLocale(locale);
    }
    return translations;
  }
}
