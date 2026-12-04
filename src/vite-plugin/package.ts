import path from 'node:path';
import { VuepoParser } from '../parse';
import type { PoTranslation, ReferencedPoTranslation } from '../types';
import { parseReference } from '../utils';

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
    public locales: string[],
  ) {
    this.parser = new VuepoParser(locales, dependency.localePath, dependency.root);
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
    const sources = translation.sources.map((s) => path.resolve(root, parseReference(s)));

    return sources.some((s) => resolvedModules.has(s));
  }

  public async getTranslations(locale: string, modules: Set<string>): Promise<PoTranslation[]> {
    if (modules.isSubsetOf(this.seenModules) && this.translations[locale]) {
      return this.translations[locale];
    }

    this.translations[locale] = await this.parser.parseLocale(locale);

    this.seenModules = this.seenModules.union(modules);

    return this.translations[locale]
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

  public clearCache() {
    this.seenModules.clear();
  }
}
