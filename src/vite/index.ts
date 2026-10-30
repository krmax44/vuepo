import type { Plugin, ResolvedConfig, ViteDevServer } from 'vite';
import { type VuepoPluginOptions, VuepoVite } from './handler';

export default function gettextPlugin(options: VuepoPluginOptions): Plugin {
  let config: ResolvedConfig;
  let server: ViteDevServer;
  let handler: VuepoVite;

  return {
    name: 'vite-gettext',
    resolveId: {
      filter: { id: /^vuepo.*$/ },
      handler(source, importer) {
        if (!importer) {
          throw new Error("Can't handle import when importer is unknown");
        }

        if (!handler) handler = new VuepoVite(options, config, server, this);

        let route = 'translations';

        if (source === 'vuepo:client') {
          route = 'client';
        }

        const params = new URLSearchParams(source.split('?')[1]);
        if (!params.has('moduleHash')) params.set('module', importer);

        return `\0vuepo:${route}?${params}`;
      },
    },
    load: {
      filter: { id: /^\0vuepo:(client|translations)\?.*$/ },
      async handler(id) {
        if (!handler) handler = new VuepoVite(options, config, server, this);

        const [_, route, params] = /^\0vuepo:(translations|client)\?(.*)$/.exec(
          id,
        )!;

        const urlParams = new URLSearchParams(params);

        const locale = urlParams.get('locale')!;

        if (id.startsWith('\0vuepo:client')) {
          const moduleId = urlParams.get('module')!;
          const module = handler.getModule(moduleId);
          const hash = await handler.getModuleHash(module);
          const loadableLocale = new Set(options.locales);
          loadableLocale.delete(options.defaultLocale);

          return `import { vuepo } from 'vuepo/vite-client';

          // ${moduleId}
          const moduleId = '${hash}';
          
          vuepo.registeredModules.add(moduleId);

          vuepo.on('pre-locale-change', async ({ name }) => {
          console.log('loading', name)
${[...loadableLocale].map((l, i) => `${i === 0 ? 'if' : 'else if'} (name === '${l}') await import('vuepo:translations?moduleHash=${hash}&locale=${l}');`).join('\n')}
          });
          
          export { vuepo, moduleId };`;
        } else {
          const moduleHash = urlParams.get('moduleHash')!;
          const module = handler.moduleHashes.get(moduleHash);

          if (!module || !module.id) {
            throw new Error(`Could not find module with hash "${moduleHash}"`);
          }

          const importedModules = [...handler.findImportedModules(module.id)];

          const moduleTranslations = await handler.getTranslations(
            locale,
            importedModules,
          );

          return `import { vuepo } from 'vuepo/vite-client';

          // translations for ${module.id}
          
        
        export const translations = ${JSON.stringify(moduleTranslations)}
        
        vuepo.addMessages(${JSON.stringify(locale)}, translations)`;
        }
      },
    },
    configureServer(_server) {
      server = _server;
    },
    async configResolved(_config) {
      config = _config;
    },
    watchChange(id) {
      // TODO: clear module cache when po file changes
    },
  };
}
