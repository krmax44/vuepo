import { Omnibus } from '@hypersphere/omnibus';
import type { Message, TemplateMessage, TranslationRequest, TranslationTree } from './types';
import { localeNeedsFile } from './utils';
import { getLocale, type Locale } from './locale';

interface EventDefinitions {
  'locale-changed': [locale: string];
  'pre-locale-change': [locale: string];
}

export class Vuepo extends Omnibus<EventDefinitions> {
  public messages: Record<string, TranslationTree>;
  public currentLocale?: Locale;

  constructor(
    public locales: string[],
    public defaultLocale: string,
  ) {
    super();
    this.messages = Object.fromEntries(locales.map((l) => [l, {}]));
  }

  public clearMessages() {
    this.messages = {};
  }

  public async addMessages(localeCode: string, messages: TranslationTree) {
    if (!this.messages[localeCode]) throw new Error('Unknown locale');

    this.messages[localeCode] ??= {};

    for (const [context, translations] of Object.entries(messages)) {
      this.messages[localeCode][context] = Object.assign(
        this.messages[localeCode][context] ?? {},
        translations,
      );
    }

    if (this.currentLocale && localeCode === this.currentLocale.id) {
      await this.trigger('locale-changed', this.currentLocale.id);
    }
  }

  public async setLocale(localeCode: string) {
    if (!this.locales.includes(localeCode))
      throw new Error('The requested locale was not provided in `locales`.');

    await this.trigger('pre-locale-change', localeCode);

    this.currentLocale = getLocale(localeCode);
    await this.trigger('locale-changed', localeCode);
  }

  public interpolate(string: string, values: any[]): string {
    return values.reduce((s: string, v, i) => s.replace(`{${i}}`, v), string);
  }

  public isPlural(n: number | boolean | undefined): boolean {
    if (!this.currentLocale) throw new Error('No locale is currently set');
    return n !== undefined && this.currentLocale.messageIndex(n) !== 0;
  }

  public getMessage({ messageId, pluralId, context, n }: TranslationRequest): string {
    if (!this.currentLocale) throw new Error('No locale is currently set');
    const locale = this.currentLocale.id;

    const resolve = (m: Message): string => (typeof m === 'object' ? m.string : m);

    const resolvedMessage = resolve(messageId);
    const resolvedPlural = pluralId ? resolve(pluralId) : undefined;

    let messages = this.messages[locale]?.[context ?? '']?.[resolvedMessage];

    const messageIndex = this.currentLocale.messageIndex(n ?? 1);
    const isPlural = messageIndex !== 0;

    let message = messages?.[messageIndex];

    if (message === undefined) {
      // fallback to base language
      message = isPlural && resolvedPlural ? resolvedPlural : resolvedMessage;

      if (
        locale !== this.defaultLocale ||
        localeNeedsFile(this.defaultLocale, this.defaultLocale)
      ) {
        console.error('[vuepo] Did not find translation for message', resolvedMessage);
      }
    }

    const sourceString = isPlural ? pluralId : messageId;
    if (typeof sourceString === 'object') {
      return this.interpolate(message, sourceString.values);
    }

    return message;
  }

  public gettext(messageId: Message | TemplateStringsArray, ...values: any[]): string | undefined {
    if (Array.isArray(messageId)) {
      return this.getMessage({
        messageId: t(messageId as TemplateStringsArray, ...values),
      });
    } else {
      return this.getMessage({ messageId: messageId as Message });
    }
  }

  public pgettext(context: string, messageId: Message): string | undefined {
    return this.getMessage({ context, messageId });
  }

  public ngettext<T extends Message>(messageId: T, pluralId: T, n: number): string | undefined {
    return this.getMessage({ messageId, pluralId, n });
  }

  public npgettext<T extends Message>(
    context: string,
    messageId: T,
    pluralId: T,
    n: number,
  ): string | undefined {
    return this.getMessage({ messageId, pluralId, context, n });
  }
}

export function t(strings: TemplateStringsArray, ...values: any[]): TemplateMessage {
  return {
    string: strings.flatMap((s, i) => (i < values.length ? [s, `{${i}}`] : s)).join(''),
    values,
  };
}
