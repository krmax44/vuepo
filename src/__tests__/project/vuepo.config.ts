import { defineConfig } from '@vuepo/core/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig({
  outputDir: './src/locale',
  locales: ['de', 'en', 'fr'],
  defaultLocale: 'en',
  root: __dirname,
});
