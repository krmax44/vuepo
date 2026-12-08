import path from 'node:path';
import { tmpdir } from 'node:os';
import { mkdir, mkdtempDisposable, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import type { ModuleInfo, PluginContext, RenderedChunk } from 'rolldown';
import type { ModuleNode, ResolvedConfig, ViteDevServer } from 'vite';
import { extractionOptionsSchema } from '../../config';
import { VuepoVite, type VuepoPluginOptions } from '../../vite-plugin/handler';
import type { Locale } from '../../types';

const en: Locale = { name: 'en', nPlurals: 2, plural: (n) => (n === 1 ? 0 : 1) };
const de: Locale = { name: 'de', nPlurals: 2, plural: (n) => (n === 1 ? 0 : 1) };

const clientModule = fileURLToPath(import.meta.resolve('vuepo/vite-client'));

function createHandler(
  options: {
    mode?: 'dev' | 'build';
    root?: string;
    dependencies?: VuepoPluginOptions['dependencies'];
    modules?: Map<string, ModuleNode>;
    moduleInfo?: Map<string, ModuleInfo>;
    depsOptimizer?: unknown;
  } = {},
) {
  const root = options.root ?? '/main';

  const config = { root } as ResolvedConfig;

  const server = {
    moduleGraph: {
      getModuleById: (id: string) => options.modules?.get(id),
    },
  } as unknown as ViteDevServer;

  const pluginCtx = {
    environment: {
      mode: options.mode ?? 'dev',
      depsOptimizer: options.depsOptimizer,
    },
    getModuleInfo: (id: string) => options.moduleInfo?.get(id) ?? null,
  } as unknown as PluginContext;

  return new VuepoVite(
    { dependencies: options.dependencies },
    extractionOptionsSchema.parse({
      root,
      outputDir: 'locale',
      defaultLocale: en,
      locales: [en, de],
    }),
    config,
    server,
    pluginCtx,
  );
}

function chunk(name: string, moduleIds: string[], imports: string[] = []) {
  return { name, moduleIds, imports } as unknown as RenderedChunk;
}

async function createPoPackage(prefix: string, packageName?: string) {
  const dir = await mkdtempDisposable(path.join(tmpdir(), prefix));

  if (packageName) {
    await writeFile(path.join(dir.path, 'package.json'), JSON.stringify({ name: packageName }));
  }

  return dir;
}

async function writePoFile(
  root: string,
  locale: string,
  entries: Array<{ source: string; msgid: string; msgstr: string }>,
) {
  const dir = path.join(root, 'locale', locale, 'LC_MESSAGES');
  await mkdir(dir, { recursive: true });

  const body = entries
    .map((entry) => `#: ${entry.source}:1\nmsgid "${entry.msgid}"\nmsgstr "${entry.msgstr}"`)
    .join('\n\n');

  await writeFile(
    path.join(dir, 'messages.po'),
    `msgid ""\nmsgstr ""\n"Content-Type: text/plain; charset=UTF-8\\n"\n\n${body}\n`,
  );
}

test('chunkUsesVuepo detects direct, transitive, and missing imports', () => {
  const handler = createHandler();

  expect(handler.chunkUsesVuepo(chunk('direct', [clientModule]), {})).toEqual(new Set(['direct']));

  const chunks = {
    entry: chunk('entry', ['/entry'], ['middle']),
    middle: chunk('middle', [clientModule]),
  };
  expect(handler.chunkUsesVuepo(chunks.entry, chunks)).toEqual(new Set(['middle']));

  const used = new Set(['dep']);
  expect(handler.chunkUsesVuepo(chunk('entry', ['/entry'], ['dep']), {}, used)).toBe(used);
  expect(handler.chunkUsesVuepo(chunk('none', ['/none'], ['missing']), {})).toBeUndefined();
});

test('findImportedModules walks the dev module graph', () => {
  const a = { id: '/a', importedModules: new Set<ModuleNode>() } as unknown as ModuleNode;
  const b = { id: '/b', importedModules: new Set([a]) } as unknown as ModuleNode;
  a.importedModules.add(b);

  const handler = createHandler({
    mode: 'dev',
    modules: new Map([
      ['/a', a],
      ['/b', b],
    ]),
  });

  expect(handler.getModule('/a')).toBe(a);
  expect([...handler.findImportedModules('/a')]).toEqual([b, a]);
  expect([...handler.findImportedModules('/missing')]).toEqual([]);
});

test('findImportedModules walks the prod module graph and avoids cycles', () => {
  const a = { id: '/a', importedIds: ['/b', '/c'] } as ModuleInfo;
  const b = { id: '/b', importedIds: ['/a'] } as ModuleInfo;
  const c = { id: '/c', importedIds: ['/missing'] } as ModuleInfo;

  const handler = createHandler({
    mode: 'build',
    moduleInfo: new Map([
      ['/a', a],
      ['/b', b],
      ['/c', c],
    ]),
  });

  expect(handler.getModule('/a')).toBe(a);
  expect(handler.getModule('/missing')).toBeUndefined();
  expect([...handler.findImportedModules('/a')]).toEqual([b, c, a]);
  expect([...handler.findImportedModules('/missing')]).toEqual([]);
});

test('getModulePackage normalizes dependency options', async () => {
  const handler = createHandler({
    dependencies: ['/project', /regex/, { package: /object/, localeDir: 'custom' }],
  });

  expect(await handler.getModulePackage('/project/file.js')).toBeUndefined();
  expect(await handler.getModulePackage('/regex/file.js')).toEqual({
    modulePath: '/regex/file.js',
    localeDir: undefined,
  });
  expect(await handler.getModulePackage('/object/file.js')).toEqual({
    modulePath: '/object/file.js',
    localeDir: 'custom',
  });
  expect(await handler.getModulePackage('/unrelated/file.js')).toBeUndefined();
});

test('getModulePackage resolves optimized dependencies in dev', async () => {
  const file = '/project/node_modules/.vite/deps/foo.js';
  const source = '/project/node_modules/foo/index.js';

  const handler = createHandler({
    mode: 'dev',
    dependencies: [{ package: /foo/, localeDir: 'locale' }],
    depsOptimizer: { metadata: { depInfoList: [{ file, src: source }] } },
  });

  expect(await handler.getModulePackage(`${file}?v=123`)).toEqual({
    modulePath: source,
    localeDir: 'locale',
  });

  expect(await handler.getModulePackage('/project/node_modules/foo/index.js')).toEqual({
    modulePath: '/project/node_modules/foo/index.js',
    localeDir: 'locale',
  });

  const buildHandler = createHandler({
    mode: 'build',
    dependencies: [{ package: /foo/, localeDir: 'locale' }],
    depsOptimizer: { metadata: { depInfoList: [{ file, src: source }] } },
  });

  expect(await buildHandler.getModulePackage(`${file}?v=123`)).toEqual({
    modulePath: `${file}?v=123`,
    localeDir: 'locale',
  });
});

test('findPackage locates the package root and locale directory', async () => {
  await using dir = await createPoPackage('vuepo-package-', 'test-package');
  await mkdir(path.join(dir.path, 'locale'), { recursive: true });

  const handler = createHandler();
  const moduleSrc = path.join(dir.path, 'src/foo.js');

  await expect(handler.findPackage(moduleSrc)).resolves.toEqual({
    root: dir.path,
    localePath: path.join(dir.path, 'locale'),
    packageName: 'test-package',
  });
});

test('findPackage throws when no locale directory can be found', async () => {
  await using dir = await createPoPackage('vuepo-no-package-', 'test-package');
  await mkdir(path.join(dir.path, 'src'), { recursive: true });
  // A file instead of a directory must be ignored.
  await writeFile(path.join(dir.path, 'locale'), '');

  const handler = createHandler();

  await expect(handler.findPackage(path.join(dir.path, 'src/foo.js'))).rejects.toThrow(
    'Could not find locale directory',
  );
});

test('getTranslations merges main and dependency package translations', async () => {
  await using mainPackage = await createPoPackage('vuepo-main-');
  await using dependency = await createPoPackage('vuepo-dep-', 'dep-package');

  const mainModule = path.join(mainPackage.path, 'src/main.js');
  const dependencyModule = path.join(dependency.path, 'src/foo.js');

  await mkdir(path.dirname(mainModule), { recursive: true });
  await mkdir(path.dirname(dependencyModule), { recursive: true });
  await writeFile(mainModule, '');
  await writeFile(dependencyModule, '');

  await writePoFile(mainPackage.path, 'de', [
    { source: 'src/main.js', msgid: 'Main message', msgstr: 'Hauptnachricht' },
  ]);
  await writePoFile(dependency.path, 'de', [
    { source: 'src/foo.js', msgid: 'Dependency message', msgstr: 'Abhängigkeit' },
  ]);

  const handler = createHandler({
    root: mainPackage.path,
    dependencies: [{ package: /vuepo-dep-/, localeDir: 'locale' }],
  });

  const deLocale = handler.vuepoConfig.locales.find((locale) => locale.name === 'de')!;
  const enLocale = handler.vuepoConfig.locales.find((locale) => locale.name === 'en')!;

  const modules = [
    { id: mainModule },
    { id: undefined },
    { id: dependencyModule },
  ] as unknown as ModuleNode[];

  await expect(handler.getTranslations(deLocale, modules)).resolves.toEqual({
    '': {
      'Main message': ['Hauptnachricht'],
      'Dependency message': ['Abhängigkeit'],
    },
  });

  await expect(handler.getTranslations(enLocale, modules)).resolves.toEqual({});

  // Query strings are stripped and the package lookup is cached.
  await expect(
    handler.getTranslations(deLocale, [{ id: `${dependencyModule}?v=1` }] as ModuleNode[]),
  ).resolves.toEqual({
    '': {
      'Dependency message': ['Abhängigkeit'],
    },
  });

  // Reuse an already discovered package for a previously unseen module.
  handler.packagesByModule.clear();
  await expect(
    handler.getTranslations(deLocale, [{ id: dependencyModule }] as ModuleNode[]),
  ).resolves.toEqual({
    '': {
      'Dependency message': ['Abhängigkeit'],
    },
  });

  expect(handler.packages.has('dep-package')).toBe(true);
});

test('getChunkTranslations only emits locales with messages', async () => {
  await using mainPackage = await createPoPackage('vuepo-chunk-');

  const mainModule = path.join(mainPackage.path, 'src/main.js');
  const emptyModule = path.join(mainPackage.path, 'src/empty.js');

  await mkdir(path.dirname(mainModule), { recursive: true });
  await writeFile(mainModule, '');
  await writeFile(emptyModule, '');

  await writePoFile(mainPackage.path, 'de', [
    { source: 'src/main.js', msgid: 'Chunk message', msgstr: 'Chunk-Nachricht' },
  ]);

  const handler = createHandler({
    mode: 'build',
    root: mainPackage.path,
    moduleInfo: new Map([
      [mainModule, { id: mainModule, importedIds: [] } as unknown as ModuleInfo],
      [emptyModule, { id: emptyModule, importedIds: [] } as unknown as ModuleInfo],
    ]),
  });

  await expect(handler.getChunkTranslations(chunk('main', [mainModule]))).resolves.toEqual({
    de: {
      '': {
        'Chunk message': ['Chunk-Nachricht'],
      },
    },
  });

  await expect(
    handler.getChunkTranslations(chunk('empty', [emptyModule])),
  ).resolves.toBeUndefined();
  await expect(
    handler.getChunkTranslations(chunk('missing', ['/missing'])),
  ).resolves.toBeUndefined();
});
