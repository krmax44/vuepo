import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import gettextPlugin from 'vuepo/vite';

console.log(import.meta.resolve('vuepo/vite-client'));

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
    gettextPlugin({
      localeDir: './src/locale',
      locales: ['de', 'en', 'fr'],
      defaultLocale: 'en',
      dependencies: [{ package: /gtxt-nested-test-project/, localeDir: 'src/locale' }],
    }),
  ],
});
