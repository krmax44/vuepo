import path from 'node:path';
import { VuepoParser } from '../parse';
import type { Locale, PoTranslation, ReferencedPoTranslation } from '../types';
import { localeNeedsFile, parseReference } from '../utils';

export interface Dependency {
  root: string;
  localePath: string;
  packageName: string | symbol;
}

export class VuepoPackage {
  public parser: VuepoParser;
  // module id -> module path (some differ, i.e., vite pre-optimized deps in dev mode)
  public ownedModules = new Map<string, string>();
  public translations: Record<string, ReferencedPoTranslation[]> = {};
  public aliases = new Map<string, string>();
  public seenModules = new Set<string>();

  constructor(
    public dependency: Dependency,
    public locales: Locale[],
    public defaultLocale: Locale,
  ) {
    this.parser = new VuepoParser(locales, defaultLocale, dependency.localePath, dependency.root);
  }

  public translationInModules(translation: ReferencedPoTranslation, modules: Set<string>) {
    const resolvedModules = new Set(modules);

    for (const module of modules) {
      const target = this.ownedModules.get(module);
      if (target) {
        resolvedModules.delete(module);
        resolvedModules.add(target);
      }
    }

    const { root } = this.dependency;

    // normalize sources from the #: comment from the po files
    // and make them absolute paths
    const sources = translation.sources.map((s) => path.resolve(root, parseReference(s)[0]));

    return sources.some((s) => resolvedModules.has(s));
  }

  public async getTranslations(locale: Locale, modules: Set<string>): Promise<PoTranslation[]> {
    const l = locale.name;
    if (!localeNeedsFile(locale, this.defaultLocale)) return [];

    if (modules.isSubsetOf(this.seenModules) && this.translations[l]) {
      return this.translations[l];
    }

    this.translations[l] = await this.parser.parseLocale(locale);

    this.seenModules = this.seenModules.union(modules);

    return this.translations[l]
      .filter((t) => this.translationInModules(t, modules))
      .map((_t) => {
        const translation = {
          ..._t,
          pluralId: undefined,
          sources: undefined,
        };

        // remove unused attributes
        for (const _key in translation) {
          const key = _key as keyof typeof translation; // typescript foolery
          if (translation[key] === undefined) delete translation[key];
        }
        return translation;
      });
  }

  public async getAllTranslations(modules: Set<string>): Promise<Record<string, PoTranslation[]>> {
    return Object.fromEntries(
      await Promise.all(this.locales.map(async (l) => [l, await this.getTranslations(l, modules)])),
    );
  }

  public clearCache() {
    this.seenModules.clear();
  }
}
