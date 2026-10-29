import type { Plugin, ResolvedConfig, ViteDevServer } from 'vite';
import { type VuepoPluginOptions, VuepoVite } from './handler';

export default function gettextPlugin(options: VuepoPluginOptions): Plugin {
  let config: ResolvedConfig;
  let server: ViteDevServer;
  let handler: VuepoVite;

  return {
    name: 'vite-gettext',
    // enforce: 'pre',
    resolveId: {
      filter: { id: /^vuepo.*$/ },
      handler(source, importer) {
        console.log('foo', source, importer);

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

        // handler.resolvedModules.add(importer);

        return `\0vuepo:${route}?${params}`;
      },
    },
    load: {
      filter: { id: /^\0vuepo:(client|translations)\?.*$/ },
      async handler(id) {
        console.log('load handler', id);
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
    generateBundle(options, bundle) {
      console.log('bundling!');
      // console.log(util.inspect(bundle, false, null, false));
    },
    // async buildEnd() {
    //   if (!handler) handler = new VuepoVite(options, config, server, this);
    //   const data: any = {};

    //   for (const moduleId of resolvedModules) {
    //     data[moduleId] = {};
    //     for (const locale of options.locales) {
    //       if (locale === options.defaultLocale) continue;

    //       const modules = new Set(handler.findParentModules(moduleId));
    //       const moduleFiles = handler.idsOfModules(modules);

    //       const translations = await handler.parser.parseLocale(locale!);

    //       const moduleTranslations: PoTranslation[] = translations
    //         .filter((t) =>
    //           handler.translationInModules(t, moduleFiles, config.root),
    //         )
    //         .map(({ messageId, messages, context }) => ({
    //           messageId,
    //           messages,
    //           context,
    //         }));

    //       data[moduleId][locale] = moduleTranslations;
    //     }
    //   }

    //   this.emitFile({
    //     fileName: '.vite/translations.json',
    //     source: JSON.stringify(data),
    //     type: 'asset',
    //   });
    // },
    handleHotUpdate(ctx) {
      // const mod = ctx.server.moduleGraph.getModuleById('src/foo');
      // mod?.importedModules;
    },
    watchChange(id) {
      if (id.endsWith('.po')) {
        // TODO: rebuild translations
      }

      console.log('WATCH', id);
    },
  };
}
