import path from 'node:path';
import { expect, test, vi } from 'vitest';
import type { PluginContext, RenderedChunk } from 'rolldown';
import type { ResolvedConfig } from 'vite';
import vuepo from '../../vite-plugin';
import { projectDir } from './utils';

const appModule = path.join(projectDir, 'src/App.vue');

async function createPlugin(manifest: boolean | string = true) {
  const plugin = await vuepo({ config: projectDir });
  const emitted: Array<{ fileName?: string; source?: string }> = [];

  const pluginCtx = {
    environment: { mode: 'build' },
    getModuleInfo: (id: string) => (id === appModule ? { id, importedIds: [] } : null),
    emitFile: (asset: { fileName?: string; source?: string }) => {
      emitted.push(asset);
      return emitted.length;
    },
    getFileName: (id: string) => `asset-${id}`,
  } as unknown as PluginContext;

  await (plugin.configResolved as any)?.call(plugin, {
    root: projectDir,
    build: { manifest },
  } as ResolvedConfig);

  (plugin.buildStart as any).call(pluginCtx);

  return { plugin, pluginCtx, emitted };
}

async function renderChunk(
  plugin: Awaited<ReturnType<typeof createPlugin>>['plugin'],
  pluginCtx: PluginContext,
) {
  const chunk = {
    name: 'app',
    fileName: 'assets/app.js',
    moduleIds: [appModule],
    imports: [],
  } as unknown as RenderedChunk;
  const magicString = { appendLeft: vi.fn() };

  const result = await (plugin.renderChunk as any).call(
    pluginCtx,
    'import "./x";\nexport const a = 1;',
    chunk,
    {},
    { magicString },
  );

  return { chunk, magicString, result };
}

test('renderChunk returns the provided magic string', async () => {
  const { plugin, pluginCtx } = await createPlugin();
  const { magicString, result } = await renderChunk(plugin, pluginCtx);

  expect(result).toBe(magicString);
  expect(magicString.appendLeft).toHaveBeenCalledWith(
    expect.any(Number),
    expect.stringContaining('__vuepo_vite.register'),
  );
});

test('generateBundle does nothing when the manifest is disabled', async () => {
  const { plugin, pluginCtx, emitted } = await createPlugin(false);
  await renderChunk(plugin, pluginCtx);

  const emittedBefore = emitted.length;

  await (plugin.generateBundle as any).call(pluginCtx, {}, {});

  expect(emitted).toHaveLength(emittedBefore);
});

test('generateBundle writes the manifest next to a custom manifest file', async () => {
  const { plugin, pluginCtx, emitted } = await createPlugin('custom/manifest.json');
  const { chunk } = await renderChunk(plugin, pluginCtx);

  await (plugin.generateBundle as any).call(
    pluginCtx,
    {},
    {
      'assets/app.js': {
        type: 'chunk',
        name: chunk.name,
        fileName: 'assets/app.js',
      },
    },
  );

  const manifest = emitted.find((asset) => asset.fileName === 'custom/translations.json');

  expect(manifest).toBeTruthy();
  expect(JSON.parse(manifest!.source!)).toEqual({
    'assets/app.js': {
      de: 'asset-1',
      fr: 'asset-2',
    },
  });
});
