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

  public getMessage(
    messageId: Message,
    pluralId?: Message,
    context?: string,
  ): ResolvedPoTranslation {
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

    if (!translation) {
      // fallback to base language
      translation = {
        messages: resolvedPlural
          ? [resolvedMessage, resolvedPlural]
          : [resolvedMessage],
        context,
        fallback: true,
      };

      if (this.currentLocale?.name !== this.baseLocale) {
        console.error(
          '[vuepo] Did not find translation for message',
          resolvedMessage,
        );
      }
    }

    const messages =
      typeof messageId === 'object'
        ? translation.messages.map((p) => this.interpolate(p, messageId.values))
        : translation.messages;

    return { messages, context };
  }

  public gettext(
    message: Message | TemplateStringsArray,
    ...values: any[]
  ): string | undefined {
    if (Array.isArray(message)) {
      return this.getMessage(t(message as TemplateStringsArray, ...values))
        ?.messages[0];
    } else {
      return this.getMessage(message as Message)?.messages[0];
    }
  }

  public pgettext(context: string, message: Message): string | undefined {
    return this.getMessage(message, undefined, context)?.messages[0];
  }

  public ngettext<T extends Message>(
    message: T,
    plural: T,
    number: number,
  ): string | undefined {
    return this._npgettext(undefined, message, plural, number);
  }

  public npgettext<T extends Message>(
    context: string,
    message: T,
    plural: T,
    number: number,
  ): string | undefined {
    return this._npgettext(context, message, plural, number);
  }

  private _npgettext<T extends Message>(
    context: string | undefined,
    message: T,
    plural: T,
    number: number,
  ): string | undefined {
    const translation = this.getMessage(message, plural, context);
    const n = +this.currentLocale.plural(number);
    return translation.messages[n];
  }

  public auto({ messageId, pluralId, context, n }: TranslationRequest) {
    if (pluralId !== undefined && context !== undefined && n !== undefined) {
      return this.npgettext(context, messageId, pluralId, n);
    } else if (pluralId !== undefined && n !== undefined) {
      return this.ngettext(messageId, pluralId, n);
    } else if (context !== undefined) {
      return this.pgettext(context, messageId);
    }

    return this.gettext(messageId);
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
