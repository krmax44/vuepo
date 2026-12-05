import { Vuepo } from '.';
import type { TranslationTree } from './types';
import { localeNeedsFile } from './utils';

// @ts-expect-error
import VUEPO_CONFIG from 'virtual:vuepo-vite-config';

class VuepoVite extends Vuepo {
  public registeredModules = new Set<string>();
  public loadedModules: Record<string, Set<string>> = {};

  register(module: string) {
    this.registeredModules.add(module);
  }
}

const VUEPO_VITE = '__vuepo_vite';

declare global {
  interface Window {
    [VUEPO_VITE]: VuepoVite;
  }
}

window[VUEPO_VITE] ??= new VuepoVite(VUEPO_CONFIG.locales, VUEPO_CONFIG.defaultLocale);

export const vuepo = window[VUEPO_VITE];

async function fetchDev(locale: string): Promise<TranslationTree> {
  const base = new URL(import.meta.url);
  const url = new URL('/@translations/', base.origin); // using import.meta.url as base directly is unstable
  url.searchParams.append('locale', locale);
  const response = await fetch(url);

  if (response.status !== 200) {
    throw new Error(`Could not load locale ${locale}. Does it exist?`);
  }

  return await response.json();
}

vuepo.on('pre-locale-change', async (locale) => {
  if (!localeNeedsFile(locale, vuepo.defaultLocale)) return;

  if (import.meta.env.MODE === 'development') {
    const messages = await fetchDev(locale.name);
    vuepo.addMessages(locale.name, messages);
  } else {
    const loadedModules = vuepo.loadedModules[locale.name] ?? new Set<string>();

    if (loadedModules.isSupersetOf(vuepo.registeredModules)) return;

    for (const module of vuepo.registeredModules) {
      const response = await fetch(`${module}.${locale.name}.json`);

      if (response.status !== 200) {
        console.error(`[vuepo] Could not load locale ${locale.name} for module ${module}`);
      } else {
        const messages = await response.json();
        vuepo.addMessages(locale.name, messages);
      }
    }

    vuepo.loadedModules[locale.name] = loadedModules.union(vuepo.registeredModules);
  }
});

import.meta.hot?.on('vuepo-locale-updated', async (data) => {
  const localeName = data?.locale;
  const locale = vuepo.locales.find((l) => l.name === localeName);

  if (localeName === vuepo.currentLocale?.name && locale) {
    const messages = await fetchDev(localeName);
    vuepo.clearMessages();
    vuepo.addMessages(localeName, messages);
    await vuepo.trigger('locale-changed', locale);
  }
});
