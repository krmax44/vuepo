import { expect, test } from 'vitest';
import { loadConfig, defineConfig } from '../config';
import path from 'node:path';
import { mkdtempDisposable } from 'node:fs/promises';
import { tmpdir } from 'node:os';

test('po file parsing', async () => {
  const config = await loadConfig();

  // use relative path for snapshot testing
  const root = path.join(__dirname, '../../');
  config.root = path.relative(root, config.root);

  await expect(config).toMatchFileSnapshot('__snapshots__/config.json');
});

test('defineConfig accepts values and factories', () => {
  const value = { locales: ['de'], defaultLocale: 'en' };
  expect(defineConfig(value)).toBe(value);
  expect(defineConfig(() => value)).toBe(value);
});

test('loadConfig reports a missing configuration', async () => {
  await using dir = await mkdtempDisposable(path.join(tmpdir(), 'vuepo-config-'));

  await expect(loadConfig(dir.path)).rejects.toThrow(
    'Could not load vuepo config. Does the config file exist?',
  );
});
