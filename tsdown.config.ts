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
    'src/config.ts',
  ],
  dts: true,
  exports: true,
  deps: {
    neverBundle: true,
  },
  suppressWarnings: ["Could not resolve 'virtual:vuepo-vite-config' in src/vite-client.ts"],
});
