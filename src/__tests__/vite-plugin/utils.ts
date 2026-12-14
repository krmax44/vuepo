import { build, createServer, type InlineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import vuepoVite from '../../vite-plugin';
import path from 'path';

export const projectDir = path.join(__dirname, '..', 'project');

async function viteConfig(outDir?: string, root?: string): Promise<InlineConfig> {
  const config = (await import('../project/vite.config')).default;
  return {
    ...config,
    root: root ?? config.root,
    build: {
      ...config.build,
      outDir,
    },
    plugins: [
      vue(),
      vuepoVite({
        dependencies: [{ package: '@vuepo/nested-test-project', localeDir: 'src/locale' }],
        config: root ?? config.root,
      }),
    ],
    configFile: false,
  };
}

export async function viteBuild(outDir: string) {
  const config = await viteConfig(outDir);
  await build(config);
}

export async function viteDev(root?: string) {
  const config = await viteConfig(undefined, root);
  const server = await createServer(config);
  await server.listen();
  return server;
}
