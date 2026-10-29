import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import gettextPlugin from '../../../../dist/vite/index.mjs';

export default defineConfig({
  input: {
    vue: './vue.html',
    js: './js.html',
  },
  build: {
    manifest: true,
  },
  plugins: [
    vue(),
    gettextPlugin({
      localeDir: './src/locale',
      locales: ['de', 'en', 'fr'],
      defaultLocale: 'en',
      dependencies: [
        { package: /gtxt-nested-test-project/, localeDir: 'src/locale' },
      ],
    }),
  ],
});
