import type { Plugin, ResolvedConfig, ViteDevServer } from 'vite';
import { type VuepoPluginOptions, VuepoVite } from './handler';
import { parseSync } from 'rolldown/utils';
import { RolldownMagicString } from 'rolldown';
import path from 'node:path';

export default function gettextPlugin(options: VuepoPluginOptions): Plugin {
  let config: ResolvedConfig;
  let server: ViteDevServer;
  let handler: VuepoVite;

  return {
    name: 'vite-gettext',
    enforce: 'post',
    buildStart() {
      handler = new VuepoVite(options, config, server, this);
    },
    // moduleParsed(module) {
    //   try {
    //     const match = module.importedIds.find(
    //       (m) => m.includes('dist/vite-client') || m.includes('dist/vue.mjs'),
    //     );
    //     debugger;
    //     if (match) {
    //       console.log('found vuepo', match);
    //       debugger;
    //     }
    //   } catch {}
    // },
    configureServer(_server) {
      server = _server;

      server.middlewares.use(async (req, res, next) => {
        if (req.url?.startsWith('/@translations/')) {
          const url = new URL(`http://localhost${req.url}`);
          const locale = url.searchParams.get('locale')!;

          const modules = server.moduleGraph.idToModuleMap.values();
          const translations = await handler.getTranslations(locale, modules);
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(translations));
        } else next();
      });
    },
    async configResolved(_config) {
      config = _config;
    },
    watchChange(id) {
      if (id.endsWith('.po')) {
        handler.clearCache();

        const parts = path.normalize(id).split(path.sep);
        const locale = parts[parts.length - 3];

        if (locale)
          server.hot.send({
            type: 'custom',
            event: 'vuepo-locale-updated',
            data: { locale },
          });
      }
    },
    // @ts-expect-error somehow there are two incompatible types of RolldownMagicString
    renderChunk(code, chunk, _outputOptions, meta) {
      const { program } = parseSync(chunk.fileName, code);
      const magicString = meta.magicString ?? new RolldownMagicString(code);

      for (const node of program.body) {
        if (node.type === 'ImportDeclaration') {
          // TODO: make sure to catch all vuepo imports
          const imported = node.specifiers.find(
            (s) => s.type === 'ImportSpecifier' && s.local.name === 'vuepo',
          );

          if (imported) {
            magicString.appendLeft(node.end, `\n${imported.local.name}.register(import.meta.url);`);
          }
        }
      }

      if (!magicString.hasChanged()) return;
      if (meta.magicString) return magicString;

      return {
        code: magicString.toString(),
        map: magicString
          .generateMap({
            source: chunk.fileName,
          })
          .toString(),
      };
    },
    async generateBundle(_outputOptions, bundle, _isWrite) {
      const chunks = Object.values(bundle).filter((i) => i.type === 'chunk');
      const emittedTranslations: Record<string, Record<string, string>> = {};

      for (const chunk of chunks) {
        const modules = chunk.moduleIds.map((id) => handler.getModule(id));
        for (const locale of options.locales) {
          if (locale === options.defaultLocale) continue;

          const translations = await handler.getTranslations(locale, modules);
          if (translations.length !== 0) {
            const fileName = `${chunk.fileName}.${locale}.json`;
            this.emitFile({
              type: 'asset',
              fileName,
              source: JSON.stringify(translations),
            });

            emittedTranslations[chunk.fileName] ??= {};
            emittedTranslations[chunk.fileName]![locale] = fileName;
          }
        }
      }

      if (config.build.manifest) {
        const fileName =
          typeof config.build.manifest === 'string'
            ? path.join(config.build.manifest, '../', 'translations.json')
            : '.vite/translations.json';

        this.emitFile({
          type: 'asset',
          fileName,
          source: JSON.stringify(emittedTranslations),
        });
      }
    },
  };
}
