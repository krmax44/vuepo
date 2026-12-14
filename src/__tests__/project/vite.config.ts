import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import vuepo from '@vuepo/core/vite-plugin';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig({
  root: __dirname,
  input: {
    vue: './vue.html',
    js: './js.html',
  },
  resolve: {
    alias: {
      '@vuepo/core/vite-client': import.meta.resolve('@vuepo/core/vite-client'),
    },
  },
  build: {
    manifest: true,
    sourcemap: true,
    emptyOutDir: true,
    // rolldownOptions: {
    //   experimental: {
    //     nativeMagicString: true,
    //   },
    // },
  },
  plugins: [
    vue(),
    vuepo({
      dependencies: [{ package: '@vuepo/nested-test-project', localeDir: 'src/locale' }],
      config: path.join(__dirname),
    }),
  ],
  logLevel: 'warn',
});
