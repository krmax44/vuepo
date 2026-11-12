import { defineConfig } from 'vite-plus';

const ignorePatterns = ['src/__tests__/__snapshots__/**', 'src/__tests__/fixtures/**'];

export default defineConfig({
  fmt: {
    singleQuote: true,
    ignorePatterns,
  },
  lint: {
    ignorePatterns,
    options: {
      typeAware: true,
      typeCheck: true,
    },
  },
  staged: { '*': 'vp check --fix' },
});
