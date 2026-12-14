import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from '@vuepo/core/config';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig({
  locales: ['en', 'de'],
  defaultLocale: 'en',
  globPattern: './src/__tests__/fixtures/**/*.{vue,js,ts,jsx,tsx}',
  root: __dirname,
});
