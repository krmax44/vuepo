import path from 'node:path';
import { lstat, readFile } from 'node:fs/promises';
import type { ModuleNode, OptimizedDepInfo, ResolvedConfig, ViteDevServer } from 'vite';
import type { Locale, LocalizedTranslationTree, TranslationTree } from '../types';
import type { ModuleInfo, PluginContext, RenderedChunk } from 'rolldown';
import { isDependency, removeQueryString } from './utils';
import { VuepoPackage } from './package';
import type { ExtractionOptions } from '../config';
import { localeNeedsFile, translationsToTree } from '../utils';
import { fileURLToPath } from 'node:url';

const MAIN_PACKAGE = Symbol();

export interface VuepoPluginOptions {
  dependencies?: Array<string | RegExp | { package: string | RegExp; localeDir?: string }>;
  config?: string;
}

const vuepoClientImports = new Set(
  ['vuepo', 'vuepo/vue', 'vuepo/vite-client'].map((m) => fileURLToPath(import.meta.resolve(m))),
);

export class VuepoVite {
  public mainPackage: VuepoPackage;
  public packages = new Map<string, VuepoPackage>();
  public packagesByModule = new Map<string, VuepoPackage>();
  public moduleHashes = new Map<string, ModuleInfo | ModuleNode>();
  public dev: boolean;

  constructor(
    public options: VuepoPluginOptions,
    public vuepoConfig: ExtractionOptions,
    public config: ResolvedConfig,
    public server: ViteDevServer,
    public pluginCtx: PluginContext,
  ) {
    this.mainPackage = new VuepoPackage(
      {
        root: config.root,
        localePath: vuepoConfig.outputDir,
        packageName: MAIN_PACKAGE,
      },
      vuepoConfig.locales,
      vuepoConfig.defaultLocale,
    );
    // @ts-expect-error rolldown / vite type confusion
    this.dev = this.pluginCtx.environment.mode === 'dev';
  }

  public getModule(moduleId: string): ModuleNode | ModuleInfo | undefined {
    return this.dev ? this.getModuleDev(moduleId) : this.getModuleProd(moduleId);
  }

  private getModuleDev(moduleId: string): ModuleNode | undefined {
    return this.server.moduleGraph.getModuleById(moduleId);
  }

  private getModuleProd(moduleId: string): ModuleInfo | undefined {
    return this.pluginCtx.getModuleInfo(moduleId) ?? undefined;
  }

  public *findImportedModules(moduleId: string) {
    if (this.dev) {
      const module = this.getModuleDev(moduleId);
      if (module) yield* this.findImportedModulesDev(module);
    } else {
      const module = this.getModuleProd(moduleId);
      if (module) yield* this.findImportedModulesProd(module);
    }
  }

  private *findImportedModulesProd(
    node: ModuleInfo,
    foundIds: Set<string> = new Set([node.id]),
  ): Generator<ModuleInfo> {
    for (const importedId of node.importedIds) {
      const imported = this.pluginCtx.getModuleInfo(importedId);

      if (imported && !foundIds.has(importedId)) {
        foundIds.add(importedId);
        yield* this.findImportedModulesProd(imported, foundIds);
      }
    }

    yield node;
  }

  private *findImportedModulesDev(
    node: ModuleNode,
    found: Set<ModuleNode> = new Set([node]),
  ): Generator<ModuleNode> {
    for (const imported of node.importedModules) {
      if (!found.has(imported)) {
        found.add(imported);
        yield* this.findImportedModulesDev(imported, found);
      }
    }

    yield node;
  }

  public chunkUsesVuepo(
    chunk: RenderedChunk,
    chunks: Record<string, RenderedChunk>,
    chunksUsingVuepo = new Set<string>(),
  ): Set<string> | undefined {
    // check if the chunk imports a client-facing vuepo module directly,
    // or recursively check if any imported chunks do
    if (chunk.moduleIds.some((m) => vuepoClientImports.has(m))) {
      chunksUsingVuepo.add(chunk.name);
      return chunksUsingVuepo;
    }

    if (chunk.imports.some((imported) => chunksUsingVuepo.has(imported))) {
      return chunksUsingVuepo;
    }

    if (
      chunk.imports.some(
        (imported) =>
          chunks[imported] && this.chunkUsesVuepo(chunks[imported], chunks, chunksUsingVuepo),
      )
    ) {
      return chunksUsingVuepo;
    }
  }

  public async getModulePackage(moduleId: string) {
    // normalize dependency array
    const validDeps = this.options.dependencies?.map((d) =>
      typeof d === 'string' || d instanceof RegExp ? { package: d } : d,
    );

    const dependency = validDeps?.find((d) => isDependency(moduleId, d.package));

    if (!dependency) return;

    let modulePath = moduleId;

    // in dev mode, some deps may be optimized by vite and need to be resolved first
    // @ts-expect-error
    const { environment } = this.pluginCtx;

    if (environment.mode === 'dev') {
      const normalizedModuleId = removeQueryString(moduleId);
      const depInfoList = environment.depsOptimizer?.metadata.depInfoList;
      const match = depInfoList?.find((d: OptimizedDepInfo) => d.file === normalizedModuleId);

      if (match && match.src) {
        modulePath = match.src;
      }
    }

    return { modulePath, localeDir: dependency.localeDir };
  }

  public async findPackage(moduleSrc: string, localeDir = 'locale') {
    let dir = path.dirname(moduleSrc);
    let parentDir: string;

    while ((parentDir = path.dirname(dir)) !== dir) {
      const packageJson = path.join(dir, 'package.json');

      try {
        // check if this dir contains package.json, i.e. is the package root, throws if not
        const packageJsonText = await readFile(packageJson, 'utf-8');
        const packageName = JSON.parse(packageJsonText).name as string;

        const localePath = path.join(dir, localeDir);
        const stats = await lstat(localePath);

        if (stats.isDirectory()) return { root: dir, localePath, packageName };
      } catch {}

      dir = parentDir;
    }

    throw new Error(`Could not find locale directory ("${localeDir}") of module "${moduleSrc}"`);
  }

  public async getTranslations(
    locale: Locale,
    modules: Iterable<ModuleInfo | ModuleNode>,
  ): Promise<TranslationTree> {
    const moduleIds = new Set<string>();

    const neededPackages = new Set<VuepoPackage>();

    for (const module of modules) {
      if (!module.id) continue;
      const moduleId = removeQueryString(module.id);
      moduleIds.add(moduleId);

      let modulePath = moduleId;
      let vuepoPackage = this.packagesByModule.get(moduleId);

      if (!vuepoPackage) {
        const pkg = await this.getModulePackage(moduleId);

        if (pkg) {
          const { localeDir } = pkg;
          modulePath = pkg.modulePath;

          const dependency = await this.findPackage(modulePath, localeDir);
          const { packageName } = dependency;

          vuepoPackage = this.packages.get(packageName);

          if (!vuepoPackage) {
            vuepoPackage = new VuepoPackage(
              dependency,
              this.vuepoConfig.locales,
              this.vuepoConfig.defaultLocale,
            );
            this.packages.set(packageName, vuepoPackage);
          }
        } else {
          vuepoPackage = this.mainPackage;
        }

        vuepoPackage.ownedModules.set(moduleId, modulePath);
        this.packagesByModule.set(moduleId, vuepoPackage);
      }

      neededPackages.add(vuepoPackage);
    }

    const translations = [];

    for (const vuepoPackage of neededPackages) {
      translations.push(...(await vuepoPackage.getTranslations(locale, moduleIds)));
    }

    return translationsToTree(translations);
  }

  public async getChunkTranslations(chunk: RenderedChunk) {
    const modules = chunk.moduleIds.map((id) => this.getModule(id)).filter((m) => m !== undefined);

    let tree: LocalizedTranslationTree = {};
    let hasMessages = false;

    for (const locale of this.vuepoConfig.locales) {
      if (!localeNeedsFile(locale, this.vuepoConfig.defaultLocale)) continue;

      const translations = await this.getTranslations(locale, modules);
      tree[locale.name] = translations;

      if (Object.keys(translations).length) hasMessages = true;
    }

    if (hasMessages) return tree;
  }

  public clearCache() {
    [this.mainPackage, ...this.packagesByModule.values()].forEach((p) => p.clearCache());
  }
}
