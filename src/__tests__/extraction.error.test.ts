import path from 'node:path';
import { expect, test, vi } from 'vitest';
import { mkdtempDisposable, writeFile } from 'node:fs/promises';

vi.mock('../extract/oxc', () => ({
  extractOxc() {
    throw new Error('Unexpected parser failure');
  },
}));

test('reports unexpected extraction errors', async () => {
  const { MessageExtractor } = await import('../extract');

  await using dir = await mkdtempDisposable(path.join(__dirname, 'extract-error-'));
  const file = path.join(dir.path, 'broken.js');

  await writeFile(file, "gettext('Hello');");

  const extractor = new MessageExtractor([file], {
    root: dir.path,
    locales: ['de'],
    defaultLocale: 'en',
  });

  await expect(Array.fromAsync(extractor.getGettextCalls())).resolves.toEqual([]);
  expect(extractor.errors).toEqual([{ message: 'Unknown error', file, line: 1 }]);
});
