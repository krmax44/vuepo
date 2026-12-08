import { readFile } from 'fs/promises';
import path from 'path';
import { build, createServer, preview, type InlineConfig } from 'vite';
import { expect } from 'vitest';
import vue from '@vitejs/plugin-vue';
import vuepoVite from '../vite-plugin';

export async function checkPoFile(source: string, snapshot: string, locale: string) {
  let content = await readFile(source, 'utf-8');
  content = content.replace(/^"POT-Creation-Date: .+"$/gm, '');

  const localeHeader = `"Language: ${locale}\\n"`;
  expect(content.split('\n')).toContain(localeHeader);
  content = content.replace(localeHeader, '');

  await expect(content).toMatchFileSnapshot(snapshot);
}

async function viteConfig(outDir?: string): Promise<InlineConfig> {
  const config = (await import('./project/vite.config')).default;
  return {
    ...config,
    build: {
      ...config.build,
      outDir,
    },
    plugins: [
      vue(),
      vuepoVite({
        dependencies: [{ package: /gtxt-nested-test-project/, localeDir: 'src/locale' }],
        config: config.root,
      }),
    ],
    configFile: false,
  };
}

export async function viteBuild(outDir: string) {
  const config = await viteConfig(outDir);
  await build(config);
}

export async function vitePreview(outDir: string) {
  const config = await viteConfig(outDir);
  return await preview(config);
}

export async function viteDev() {
  const config = await viteConfig();
  const server = await createServer(config);
  await server.listen();
  return server;
}
