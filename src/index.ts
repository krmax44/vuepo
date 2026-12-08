import { Omnibus } from '@hypersphere/omnibus';
import type {
  Locale,
  Message,
  TemplateMessage,
  TranslationRequest,
  TranslationTree,
} from './types';
import { localeNeedsFile } from './utils';

interface EventDefinitions {
  'locale-changed': [locale: Locale];
  'pre-locale-change': [locale: Locale];
}

export class Vuepo extends Omnibus<EventDefinitions> {
  public messages: Record<string, TranslationTree>;
  public currentLocale?: Locale;

  constructor(
    public locales: Locale[],
    public defaultLocale: Locale,
  ) {
    super();
    this.messages = Object.fromEntries(locales.map((l) => [l.name, {}]));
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

    if (this.currentLocale && localeCode === this.currentLocale.name) {
      await this.trigger('locale-changed', this.currentLocale);
    }
  }

  public getLocale(localeCode: string) {
    const locale = this.locales.find((l) => l.name === localeCode);
    if (!locale) throw new Error('The requested locale was not provided in `locales`.');

    return locale;
  }

  public async setLocale(localeCode: string) {
    const locale = this.getLocale(localeCode);
    await this.trigger('pre-locale-change', locale);

    this.currentLocale = locale;
    await this.trigger('locale-changed', locale);
  }

  public interpolate(string: string, values: any[]): string {
    return values.reduce((s: string, v, i) => s.replace(`{${i}}`, v), string);
  }

  public isPlural(n: number | undefined, locale: Locale): boolean {
    return n !== undefined && locale.plural(n) != 0;
  }

  public getMessageIndex(n: number, locale: Locale): number {
    // adapted from https://github.com/postalsys/gettext/blob/e9091c43801adc57c0ad1934c557eef3a6ed9315/src/plural-forms.ts
    // (c) 2011-2024 Andris Reinman -- MIT LICENSE
    const index = Math.trunc(+locale.plural(n));
    if (!Number.isFinite(index) || index < 0) {
      return 0;
    }
    return Math.min(index, locale.nPlurals - 1);
  }

  public getMessage({ messageId, pluralId, context, n }: TranslationRequest): string {
    const locale = this.currentLocale;
    if (!locale) throw new Error('No locale is currently set');

    const resolve = (m: Message): string => (typeof m === 'object' ? m.string : m);

    const resolvedMessage = resolve(messageId);
    const resolvedPlural = pluralId ? resolve(pluralId) : undefined;

    let messages = this.messages[locale.name]?.[context ?? '']?.[resolvedMessage];

    const messageIndex = this.getMessageIndex(n ?? 1, locale);
    const isPlural = messageIndex !== 0;

    let message = messages?.[messageIndex];

    if (message === undefined) {
      // fallback to base language
      message = isPlural && resolvedPlural ? resolvedPlural : resolvedMessage;

      if (
        this.currentLocale?.name !== this.defaultLocale.name ||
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
