import path from 'node:path';
import { VuepoParser } from '../parse';
import type { Locale, PoTranslation, ReferencedPoTranslation } from '../types';
import { localeNeedsFile, parseReference } from '../utils';
import { Cacheable } from '@type-cacheable/core';
import { LRUCache } from 'lru-cache';
import { useAdapter } from '@type-cacheable/lru-cache-adapter';

export const lruCache = new LRUCache<string, any>({ max: 512 });
export const client = useAdapter(lruCache, false, {
  excludeContext: false,
});
export interface Dependency {
  root: string;
  localeDir: string;
  packageName: string | symbol;
}

export class VuepoPackage {
  public parser: VuepoParser;
  // module id -> module file path (some differ, i.e., vite pre-optimized deps in dev mode)
  public aliases = new Map<string, string>();
  public ownedModules = new Set<string>();

  constructor(
    public dependency: Dependency,
    public locales: Locale[],
    public defaultLocale: Locale,
  ) {
    this.parser = new VuepoParser(locales, defaultLocale, dependency.localeDir, dependency.root);
  }

  public translationInModules(translation: ReferencedPoTranslation, modules: Set<string>) {
    const { root } = this.dependency;

    // normalize sources from the #: comment from the po files
    // and make them absolute paths
    const sources = translation.sources.map((s) => path.resolve(root, parseReference(s)[0]));

    return sources.some((s) => modules.has(s));
  }

  @Cacheable({ client })
  public async getTranslations(locale: Locale, modules: Set<string>): Promise<PoTranslation[]> {
    if (!localeNeedsFile(locale, this.defaultLocale)) return [];

    const translations = await this.parser.parseLocale(locale);

    const resolvedModules = this.ownedModules.intersection(modules);

    for (const module of this.ownedModules) {
      const target = this.aliases.get(module);
      if (target) {
        resolvedModules.delete(module);
        resolvedModules.add(target);
      }
    }

    return translations
      .filter((t) => this.translationInModules(t, resolvedModules))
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
    this.ownedModules.clear();
    this.aliases.clear();
    lruCache.clear();
  }
}
