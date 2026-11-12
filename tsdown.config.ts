import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: [
    'src/index.ts',
    'src/extract/index.ts',
    'src/cli.ts',
    'src/vite-plugin/index.ts',
    'src/vite-client.ts',
    'src/vue.ts',
    'src/types.ts',
  ],
  dts: true,
  exports: true,
  deps: {
    neverBundle: true,
  },
});
