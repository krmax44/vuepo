import type { ModuleNode, ResolvedConfig, ViteDevServer } from 'vite';
import { VuepoParser } from '../parse';
import type { PoTranslation, ReferencedPoTranslation } from '../types';
import path from 'node:path';
import type { ModuleInfo, PluginContext } from 'rolldown';
import { lstat, readFile } from 'node:fs/promises';
import { hashString, isDependency, removeLineNo } from './utils';
import { removeVersionQueryString } from '../utils';

export interface VuepoPluginOptions {
  locales: string[];
  defaultLocale: string;
  localeDir: string;
  dependencies?: Array<
    string | RegExp | { package: string | RegExp; localeDir?: string }
  >;
}

type PackagedTranslation = {
  translation: ReferencedPoTranslation;
  dependency?: Dependency;
};

interface Dependency {
  root: string;
  localePath: string;
  packageName: string;
}

export class VuepoVite {
  public parser: VuepoParser;
  private packageParsers = new Map<string, VuepoParser>();
  private translations: Record<string, PackagedTranslation[]> = {};
  private dependencies = new Map<string, Dependency>();
  public foundModules = new Set<string>();
  public moduleHashes = new Map<string, ModuleInfo | ModuleNode>();
  private dev: boolean;

  constructor(
    private options: VuepoPluginOptions,
    private config: ResolvedConfig,
    private server: ViteDevServer,
    private pluginCtx: PluginContext,
  ) {
    this.parser = new VuepoParser(
      options.locales,
      options.localeDir,
      config.root,
    );
    this.dev = this.pluginCtx.environment.mode === 'dev';
  }

  public getModule(moduleId: string): ModuleNode | ModuleInfo {
    return this.dev
      ? this.getModuleDev(moduleId)
      : this.getModuleProd(moduleId);
  }

  public getModuleDev(moduleId: string): ModuleNode {
    const module = this.server.moduleGraph.getModuleById(moduleId);

    if (!module) {
      throw new Error(`Can't find module "${moduleId}"`);
    }

    return module;
  }

  public getModuleProd(moduleId: string): ModuleInfo {
    const module = this.pluginCtx.getModuleInfo(moduleId);
    if (!module) {
      throw new Error(`Can't find module "${moduleId}"`);
    }

    return module;
  }

  public *findParentModules(moduleId: string) {
    if (this.dev) {
      const module = this.getModuleDev(moduleId);
      yield* this.findParentModulesDev(module);
    } else {
      const module = this.getModuleProd(moduleId);
      yield* this.findParentModulesProd(module);
    }
  }

  private *findParentModulesProd(
    node: ModuleInfo,
    found: Set<ModuleInfo> = new Set([node]),
  ): Generator<ModuleInfo> {
    for (const importerId of node.importers) {
      const importer = this.pluginCtx.getModuleInfo(importerId);

      if (importer && !found.has(importer)) {
        found.add(importer);
        yield* this.findParentModulesProd(importer, found);
      }
    }

    yield node;
  }

  private *findParentModulesDev(
    node: ModuleNode,
    found: Set<ModuleNode> = new Set([node]),
  ): Generator<ModuleNode> {
    for (const importer of node.importers) {
      if (!found.has(importer)) {
        found.add(importer);
        yield* this.findParentModulesDev(importer, found);
      }
    }

    yield node;
  }

  public *findImportedModules(moduleId: string) {
    if (this.dev) {
      const module = this.getModuleDev(moduleId);
      yield* this.findImportedModulesDev(module);
    } else {
      const module = this.getModuleProd(moduleId);
      yield* this.findImportedModulesProd(module);
    }
  }

  private *findImportedModulesProd(
    node: ModuleInfo,
    found: Set<ModuleInfo> = new Set([node]),
  ): Generator<ModuleInfo> {
    for (const importedId of node.importedIds) {
      const imported = this.pluginCtx.getModuleInfo(importedId);

      if (imported && !found.has(imported)) {
        found.add(imported);
        yield* this.findImportedModulesProd(imported, found);
      }
    }

    yield node;
  }

  private *findImportedModulesDev(
    node: ModuleNode,
    found: Set<ModuleNode> = new Set([node]),
  ): Generator<ModuleNode> {
    if (node.id?.startsWith('\0vuepo:')) return;

    for (const imported of node.importedModules) {
      if (!found.has(imported)) {
        found.add(imported);
        yield* this.findImportedModulesDev(imported, found);
      }
    }

    yield node;
  }

  public async getModuleHash(module: ModuleInfo | ModuleNode): Promise<string> {
    const data = this.dev ? module.id! : (module as ModuleInfo).code!;
    const hash = await hashString(data);

    this.moduleHashes.set(hash, module);

    return hash;
  }

  public idsOfModules(modules: Iterable<ModuleInfo | ModuleNode>): Set<string> {
    const files = new Set<string>();

    for (const module of modules) {
      if (module.id) files.add(module.id);
    }

    return files;
  }

  public translationInModules(
    { translation, dependency }: PackagedTranslation,
    moduleFiles: Set<string>,
  ) {
    const root = dependency?.root ?? this.config.root;

    const sources = translation.sources.map((s) =>
      path.resolve(root, removeLineNo(s)),
    );
    return sources.some((s) => moduleFiles.has(path.resolve(root, s)));
  }

  public async getModulePackage(moduleId: string) {
    // normalize dependency array
    const validDeps = this.options.dependencies?.map((d) =>
      typeof d === 'string' || d instanceof RegExp ? { package: d } : d,
    );

    const dependency = validDeps?.find((d) =>
      isDependency(moduleId, d.package),
    );

    if (!dependency) return;

    let modulePath = moduleId;

    // in dev mode, some deps may be optimized by vite and need to be resolved first
    const { environment } = this.pluginCtx;

    if (environment.mode === 'dev') {
      debugger;
      const normalizedModuleId = removeVersionQueryString(moduleId);
      const depInfoList = environment.depsOptimizer?.metadata.depInfoList;
      const match = depInfoList?.find((d) => d.file === normalizedModuleId);

      if (match && match.src) {
        modulePath = match.src;
      }
    }

    return this.findModuleLocaleRoot(modulePath, dependency.localeDir);
  }

  public async findModuleLocaleRoot(moduleSrc: string, localeDir = 'locale') {
    let dir = path.dirname(moduleSrc);
    const { root } = path.parse(moduleSrc);

    while (dir !== root) {
      const packageJson = path.join(dir, 'package.json');

      try {
        // check if this dir contains package.json, i.e. is the package root, throws if not
        const packageJsonText = await readFile(packageJson, 'utf-8');
        const packageName = JSON.parse(packageJsonText).name as string;

        const localePath = path.join(dir, localeDir);
        const stats = await lstat(localePath);

        if (stats.isDirectory()) return { root: dir, localePath, packageName };
      } catch {}

      dir = path.dirname(dir);
    }

    throw new Error(
      `Could not find locale directory ("${localeDir}") of module "${moduleSrc}"`,
    );
  }

  public async updateTranslations(locale: string) {
    this.translations[locale] = (await this.parser.parseLocale(locale)).map(
      (translation) => ({ translation }),
    );

    for (const [pkg, parser] of this.packageParsers.entries()) {
      const dependency = this.dependencies.get(pkg);

      const translations = (await parser.parseLocale(locale)).map(
        (translation) => ({ translation, dependency }),
      );
      this.translations[locale].push(...translations);
    }
  }

  public async getTranslations(
    locale: string,
    modules: Iterable<ModuleInfo | ModuleNode>,
  ): Promise<PoTranslation[]> {
    const moduleFiles = this.idsOfModules(modules);

    for (const module of moduleFiles) {
      const dependency = await this.getModulePackage(module);

      if (dependency) {
        const { packageName, localePath, root } = dependency;

        if (!this.packageParsers.has(packageName)) {
          const parser = new VuepoParser(
            this.options.locales,
            localePath,
            root,
          );
          this.dependencies.set(packageName, dependency);
          this.packageParsers.set(packageName, parser);
        }
      }
    }

    if (moduleFiles.difference(this.foundModules)) {
      await this.updateTranslations(locale);
      this.foundModules = this.foundModules.union(moduleFiles);
    }

    return this.translations[locale]!.filter((t) =>
      this.translationInModules(t, moduleFiles),
    ).map(({ translation: _t }) => {
      const translation = {
        ..._t,
        pluralId: undefined,
        sources: undefined,
      };

      // remove unused attributes
      for (const _key in translation) {
        const key = _key as keyof typeof translation; // typescript foolery
        if (translation[key] === undefined) delete translation[key];
      }
      return translation;
    });
  }
}
