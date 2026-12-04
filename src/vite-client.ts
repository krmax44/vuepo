import { Vuepo } from '.';
import type { PoTranslation } from './types';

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

window[VUEPO_VITE] ??= new VuepoVite(
  [
    { name: 'de', plural: (n) => n % 2 === 0 },
    { name: 'en', plural: (n) => n % 2 === 0 },
    { name: 'fr', plural: (n) => n % 2 === 0 },
  ],
  'en',
  'en',
);

export const vuepo = window[VUEPO_VITE];

async function fetchDev(locale: string): Promise<PoTranslation[]> {
  const response = await fetch(new URL(`/@translations/?locale=${locale}`, import.meta.url));

  if (response.status !== 200) {
    throw new Error(`Could not load locale ${locale}. Does it exist?`);
  }

  return await response.json();
}

vuepo.on('pre-locale-change', async (locale) => {
  if (locale.name === vuepo.baseLocale) return;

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

  if (localeName === vuepo.currentLocale.name && locale) {
    const messages = await fetchDev(localeName);
    vuepo.clearMessages();
    vuepo.addMessages(localeName, messages);
    await vuepo.trigger('locale-changed', locale);
  }
});
