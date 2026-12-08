import { parseSync, type Plugin, type ResolvedConfig, type ViteDevServer } from 'vite';
import { type VuepoPluginOptions, VuepoVite } from './handler';
import { RolldownMagicString } from 'rolldown';
import path from 'node:path';
import { loadConfig } from '../config';
import type { Locale } from '../types';
import { VUEPO_VITE } from '../const';
import { afterImports } from './utils';

export type TranslationManifest = {
  [chunkName: string]: {
    [locale: string]: string;
  };
};

export default async function vuepo(pluginOptions: VuepoPluginOptions = {}): Promise<Plugin> {
  const vuepoConfig = await loadConfig(pluginOptions?.config);
  let config: ResolvedConfig;
  let server: ViteDevServer;
  let handler: VuepoVite;

  const emittedFiles: { locale: string; chunkName: string; translationFile: string }[] = [];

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

      const translationFiles: Record<string, string> = {};

      for (const [locale, tree] of Object.entries(translations)) {
        const name = `translations/${chunk.name}-${locale}.json`;

        const assetId = this.emitFile({
          type: 'asset',
          name,
          source: JSON.stringify(tree),
        });

        const translationFile = this.getFileName(assetId);
        translationFiles[locale] = translationFile;

        emittedFiles.push({
          locale,
          chunkName: chunk.name,
          translationFile,
        });
      }

      const parsed = parseSync(chunk.fileName, code);
      const pos = afterImports(parsed);

      const magicString = meta.magicString ?? new RolldownMagicString(code);
      magicString.appendLeft(
        pos,
        `await window.${VUEPO_VITE}.register(${JSON.stringify(translationFiles)});`,
      );

      if (meta.magicString) return magicString;
      return {
        code: magicString.toString(),
        map: magicString
          .generateMap({
            source: chunk.name,
          })
          .toString(),
      };
    },

    async generateBundle(_outputOptions, bundle) {
      const chunks = Object.values(bundle).filter((c) => c.type === 'chunk');

      if (config.build.manifest) {
        const fileName =
          typeof config.build.manifest === 'string'
            ? path.join(config.build.manifest, '../', 'translations.json')
            : '.vite/translations.json';

        const manifest: TranslationManifest = {};

        for (const { chunkName, locale, translationFile } of emittedFiles) {
          const { fileName } = chunks.find((c) => c.name === chunkName)!;
          manifest[fileName] ??= {};
          manifest[fileName][locale] = translationFile;
        }

        this.emitFile({
          type: 'asset',
          fileName,
          source: JSON.stringify(manifest),
        });
      }
    },
  };
}
