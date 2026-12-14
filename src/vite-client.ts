import { Vuepo } from '.';
import { VUEPO_VITE } from './const';
import type { Locale } from './types';
import { localeNeedsFile } from './utils';

// @ts-expect-error
import VUEPO_CONFIG from 'virtual:vuepo-vite-config';

type RegisteredModules = {
  [locale: string]: Set<string>;
};

class VuepoVite extends Vuepo {
  private registeredModules: RegisteredModules = {};
  private loadedModules: Record<string, Set<string>> = {};
  private loadingModules: Record<string, Set<string>> = {};

  constructor(locales: Locale[], defaultLocale: Locale) {
    super(locales, defaultLocale);
    this.on('pre-locale-change', (l) => this.loadMessages(l));

    import.meta.hot?.on('vuepo-locale-updated', async (data) => {
      const localeId = data?.locale;
      const locale = vuepo.locales.find((l) => l.name === localeId);

      if (vuepo.currentLocale && locale && localeId === vuepo.currentLocale.name) {
        await this.loadMessagesDev(localeId);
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

    const comparor = _modules ?? this.registeredModules[locale] ?? new Set();
    const modules = comparor.difference(this.loadingModules[locale]);
    this.loadingModules[locale] = this.loadingModules[locale].union(modules);

    const base = new URL(import.meta.env.BASE_URL, import.meta.url);

    const promises: Promise<void>[] = [];
    for (const module of modules) {
      if (this.loadedModules[locale]?.has(module)) continue;

      const load = async () => {
        try {
          const url = new URL(module, base);
          const response = await fetch(url);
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

  public async register(fileByLocale: Record<string, string>) {
    try {
      // wrap in big try, this method is called at the top
      // of every chunk using vuepo!

      for (const [locale, file] of Object.entries(fileByLocale)) {
        this.registeredModules[locale] ??= new Set();
        this.registeredModules[locale].add(file);

        if (this.currentLocale?.name === locale) {
          await this.loadMessages(this.currentLocale, new Set([file]));
        }
      }
    } catch (e) {
      console.error('[vuepo] Could not register module', e);
    }
  }
}

declare global {
  interface Window {
    [VUEPO_VITE]: VuepoVite;
  }
}

window[VUEPO_VITE] ??= new VuepoVite(VUEPO_CONFIG.locales, VUEPO_CONFIG.defaultLocale);
export const vuepo = window[VUEPO_VITE];
