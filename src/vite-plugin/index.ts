import type { Plugin, ResolvedConfig, ViteDevServer } from 'vite';
import { type VuepoPluginOptions, VuepoVite } from './handler';
import { RolldownMagicString, type OutputChunk } from 'rolldown';
import path from 'node:path';
import { loadConfig } from '../config';
import type { Locale, LocalizedTranslationTree } from '../types';
import { VUEPO_VITE, VUEPO_VITE_REGISTER } from '../const';

export default async function vuepo(pluginOptions: VuepoPluginOptions = {}): Promise<Plugin> {
  const vuepoConfig = await loadConfig(pluginOptions?.config);
  let config: ResolvedConfig;
  let server: ViteDevServer;
  let handler: VuepoVite;

  const vuepoChunks = new Map<string, LocalizedTranslationTree>();

  return {
    name: 'vite-gettext',
    enforce: 'post',

    resolveId: {
      filter: { id: /^virtual:vuepo-vite-config$/ },
      handler() {
        return '\0virtual:vuepo-vite-config';
      },
    },
    load: {
      filter: { id: /^\0virtual:vuepo-vite-config$/ },
      async handler() {
        await handler.mainPackage.getAllTranslations(new Set());

        const serializeLocale = (locale: Locale) => `{
          name: ${JSON.stringify(locale.name)},
          nPlurals: ${locale.nPlurals},
          plural: ${locale.plural.toString()}
        }`;

        return `export default {
          locales: [${vuepoConfig.locales.map(serializeLocale).join()}],
          defaultLocale: ${serializeLocale(vuepoConfig.defaultLocale)}
        }`;
      },
    },

    buildStart() {
      // @ts-expect-error vite and rolldown PluginContext type confusion
      handler ??= new VuepoVite(pluginOptions, vuepoConfig, config, server, this);
    },

    configureServer(_server) {
      server = _server;

      server.middlewares.use(async (req, res, next) => {
        if (req.url?.startsWith('/@translations/')) {
          const url = new URL(`http://localhost${req.url}`);
          const localeName = url.searchParams.get('locale')!;
          const locale = vuepoConfig.locales.find((l) => l.name === localeName);

          if (!locale) {
            res.statusCode = 404;
            return res.end();
          }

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

    async renderChunk(code, chunk, _outputOptions, meta) {
      const translations = await handler.getChunkTranslations(chunk);
      if (!translations) return;

      vuepoChunks.set(chunk.name, translations);

      const magicString = meta.magicString ?? new RolldownMagicString(code);
      magicString.appendLeft(
        0,
        `if (window.${VUEPO_VITE}) await window.${VUEPO_VITE}.register(import.meta.url);
        else if (window.${VUEPO_VITE_REGISTER}) window.${VUEPO_VITE_REGISTER}.push(import.meta.url);
        else window.${VUEPO_VITE_REGISTER} = [import.meta.url];`,
      );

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
      const chunks = Object.values(bundle).filter(
        (c) => c.type === 'chunk' && vuepoChunks.has(c.name),
      ) as OutputChunk[];
      const emittedTranslations: Record<string, Record<string, string>> = {};

      for (const chunk of chunks) {
        const translations = vuepoChunks.get(chunk.name)!;

        for (const [locale, tree] of Object.entries(translations)) {
          const fileName = `${chunk.fileName}.${locale}.json`;
          this.emitFile({
            type: 'asset',
            fileName,
            source: JSON.stringify(tree),
          });

          emittedTranslations[chunk.fileName] ??= {};
          emittedTranslations[chunk.fileName]![locale] = fileName;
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
