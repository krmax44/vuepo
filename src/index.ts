import { Omnibus } from '@hypersphere/omnibus';
import type {
  Locale,
  CodeTranslation,
  PoTranslation,
  ResolvedPoTranslation,
  Message,
  TemplateMessage,
  TranslationRequest,
} from './types';

interface EventDefinitions {
  'locale-changed': [locale: Locale];
  'pre-locale-change': [locale: Locale];
}

export class Vuepo extends Omnibus<EventDefinitions> {
  public messages: Record<string, PoTranslation[]>;
  public currentLocale: Locale;
  private messageMap?: Map<string, PoTranslation>;

  constructor(
    public locales: Locale[],
    public baseLocale: string,
    currentLocale: string,
  ) {
    super();
    this.messages = Object.fromEntries(locales.map((l) => [l.name, []]));
    this.currentLocale = this.getLocale(currentLocale);
  }

  public addMessages(localeCode: string, messages: PoTranslation[]) {
    if (!this.messages[localeCode]) throw new Error('Unknown locale');

    this.messages[localeCode].push(...messages);
    if (localeCode === this.currentLocale.name) this.updateMessageMap();
  }

  public hashTranslation({
    messageId,
    pluralId,
    context,
    module,
  }: CodeTranslation) {
    return [messageId, pluralId, context, module]
      .map((s) => s ?? '')
      .join('\0');
  }

  public getLocale(localeCode: string) {
    const locale = this.locales.find((l) => l.name === localeCode);
    if (!locale)
      throw new Error('The requested locale was not provided in `locales`.');

    return locale;
  }

  public async setLocale(localeCode: string) {
    const locale = this.getLocale(localeCode);
    await this.trigger('pre-locale-change', locale);

    this.currentLocale = locale;
    this.updateMessageMap();
    this.trigger('locale-changed', locale);
  }

  public updateMessageMap() {
    this.messageMap = new Map(
      this.messages[this.currentLocale.name]!.map((m) => [
        this.hashTranslation(m),
        m,
      ]),
    );
  }

  public interpolate(string: string, values: any[]): string {
    return values.reduce((s: string, v, i) => s.replace(`{${i}}`, v), string);
  }

  public getMessage({
    messageId,
    pluralId,
    context,
    n,
  }: TranslationRequest): string {
    const resolve = (m: Message): string =>
      typeof m === 'object' ? m.string : m;

    const resolvedMessage = resolve(messageId);
    const resolvedPlural = pluralId ? resolve(pluralId) : undefined;

    const hash = this.hashTranslation({
      messageId: resolvedMessage,
      pluralId: resolvedPlural,
      context,
    });

    let translation: PoTranslation | ResolvedPoTranslation | undefined =
      this.messageMap?.get(hash);

    const messageIndex = n === undefined ? 0 : +this.currentLocale.plural(n);
    const isPlural = n !== 0;

    let message = translation?.messages[messageIndex];

    if (message === undefined) {
      // fallback to base language
      message = isPlural && resolvedPlural ? resolvedPlural : resolvedMessage;

      if (this.currentLocale?.name !== this.baseLocale) {
        console.error(
          '[vuepo] Did not find translation for message',
          resolvedMessage,
        );
      }
    }

    const sourceString = isPlural ? messageId : pluralId;

    if (typeof sourceString === 'object') {
      return this.interpolate(message, sourceString.values);
    }

    return message;
  }

  public gettext(
    messageId: Message | TemplateStringsArray,
    ...values: any[]
  ): string | undefined {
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

  public ngettext<T extends Message>(
    messageId: T,
    pluralId: T,
    n: number,
  ): string | undefined {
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

export function t(
  strings: TemplateStringsArray,
  ...values: any[]
): TemplateMessage {
  return {
    string: strings
      .flatMap((s, i) => (i < values.length ? [s, `{${i}}`] : s))
      .join(''),
    values,
  };
}
