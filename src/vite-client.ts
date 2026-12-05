import { Vuepo } from '.';
import { VUEPO_VITE, VUEPO_VITE_REGISTER } from './const';
import type { Locale } from './types';
import { localeNeedsFile } from './utils';

// @ts-expect-error
import VUEPO_CONFIG from 'virtual:vuepo-vite-config';

class VuepoVite extends Vuepo {
  private registeredModules = new Set<string>();
  private loadedModules: Record<string, Set<string>> = {};
  private loadingModules: Record<string, Set<string>> = {};

  constructor(locales: Locale[], defaultLocale: Locale) {
    super(locales, defaultLocale);
    this.on('pre-locale-change', (l) => void this.loadMessages(l));

    import.meta.hot?.on('vuepo-locale-updated', async (data) => {
      const localeName = data?.locale;
      const locale = vuepo.locales.find((l) => l.name === localeName);

      if (vuepo.currentLocale && locale && localeName === vuepo.currentLocale.name) {
        await this.loadMessagesDev(localeName);
      }
    });
  }

  public async loadMessages(locale: Locale, modules?: Set<string>) {
    if (!localeNeedsFile(locale, this.defaultLocale)) return;

    return import.meta.env.MODE === 'development'
      ? await this.loadMessagesDev(locale.name)
      : await this.loadMessagesProd(locale.name, modules);
  }

  private async loadMessagesDev(locale: string) {
    const base = new URL(import.meta.url);
    const url = new URL('/@translations/', base.origin); // using import.meta.url as base directly is unstable
    url.searchParams.append('locale', locale);
    const response = await fetch(url);

    if (response.status !== 200) {
      throw new Error(`Could not load locale ${locale}. Does it exist?`);
    }

    const messages = await response.json();
    await this.addMessages(locale, messages);
  }

  private async loadMessagesProd(locale: string, _modules?: Set<string>) {
    this.loadingModules[locale] ??= new Set();

    const modules = (_modules ?? this.registeredModules).difference(this.loadingModules[locale]);
    this.loadingModules[locale] = this.loadingModules[locale].union(modules);

    const promises: Promise<void>[] = [];
    for (const module of modules) {
      if (this.loadedModules[locale]?.has(module)) continue;

      const load = async () => {
        try {
          const response = await fetch(`${module}.${locale}.json`);
          if (response.status !== 200) {
            throw new Error(`Bad HTTP status ${response.status}`);
          } else {
            const messages = await response.json();
            this.loadedModules[locale] ??= new Set<string>();
            this.loadedModules[locale].add(module);
            await this.addMessages(locale, messages);
          }
        } catch (e) {
          console.error(`[vuepo] Could not load locale ${locale} for module ${module}`, e);
        } finally {
          this.loadingModules[locale]?.delete(module);
        }
      };

      promises.push(load());
    }

    await Promise.all(promises);
  }

  public async register(module: string) {
    this.registeredModules.add(module);
    if (this.currentLocale) {
      await this.loadMessages(this.currentLocale, new Set([module]));
    }
  }
}

declare global {
  interface Window {
    [VUEPO_VITE]: VuepoVite;
    [VUEPO_VITE_REGISTER]: string[];
  }
}

window[VUEPO_VITE] ??= new VuepoVite(VUEPO_CONFIG.locales, VUEPO_CONFIG.defaultLocale);
export const vuepo = window[VUEPO_VITE];

window[VUEPO_VITE_REGISTER]?.forEach((m) => vuepo.register(m));
