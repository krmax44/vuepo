import { Vuepo } from '.';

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

vuepo.on('pre-locale-change', async (locale) => {
  if (locale.name === vuepo.baseLocale) return;

  if (import.meta.env.MODE === 'development') {
    const response = await fetch(`${import.meta.env.BASE_URL}@translations/?locale=${locale.name}`);

    if (response.status !== 200) {
      throw new Error(`Could not load locale ${locale.name}. Does it exist?`);
    }

    const messages = await response.json();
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
