import { Vuepo } from 'vuepo';

class VuepoVite extends Vuepo {
  public loadedModules = new Set<string>();
  public registeredModules = new Set<string>();
}

export const vuepo = new VuepoVite(
  [
    { name: 'de', plural: (n) => n % 2 === 0 },
    { name: 'en', plural: (n) => n % 2 === 0 },
    { name: 'fr', plural: (n) => n % 2 === 0 },
  ],
  'en',
  'en',
);
