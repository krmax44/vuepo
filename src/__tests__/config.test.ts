import { expect, test } from 'vitest';
import { loadConfig } from '../config';
import path from 'node:path';

test('po file parsing', async () => {
  const config = await loadConfig();

  // use relative path for snapshot testing
  const root = path.join(__dirname, '../../');
  config.root = path.relative(root, config.root);

  await expect(config).toMatchFileSnapshot('__snapshots__/config.json');
});
