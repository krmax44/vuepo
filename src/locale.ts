const locales = new Map<string, Locale>();

export class Locale {
  readonly locale: Intl.PluralRules;
  readonly pluralCategories: Intl.LDMLPluralRule[];
  readonly nPlurals: number;

  constructor(public readonly id: string) {
    this.locale = new Intl.PluralRules(id.replaceAll('_', '-'), {
      type: 'cardinal',
    });
    this.pluralCategories = this.locale.resolvedOptions().pluralCategories;
    this.nPlurals = this.pluralCategories.length;
  }

  public messageIndex(n: number | boolean): number {
    const i = this.locale.select(+n);
    return this.pluralCategories.indexOf(i);
  }
}

export function getLocale(id: string) {
  let locale = locales.get(id);

  if (!locale) {
    locale = new Locale(id);
    locales.set(id, locale);
  }

  return locale;
}
