import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import vuepo from 'vuepo/vite-plugin';

export default defineConfig({
  input: {
    vue: './vue.html',
    js: './js.html',
  },
  resolve: {
    alias: {
      'vuepo/vite-client': import.meta.resolve('vuepo/vite-client'),
    },
  },
  build: {
    manifest: true,
    sourcemap: true,
    // rolldownOptions: {
    //   experimental: {
    //     nativeMagicString: true,
    //   },
    // },
  },
  plugins: [
    vue(),
    vuepo({
      localeDir: './src/locale',
      locales: ['de', 'en', 'fr'],
      defaultLocale: 'en',
      dependencies: [{ package: /gtxt-nested-test-project/, localeDir: 'src/locale' }],
    }),
  ],
});
