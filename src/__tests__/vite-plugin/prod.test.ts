import { expect, test } from 'vitest';
import { viteBuild } from './utils';
import { glob, mkdtempDisposable, readFile } from 'node:fs/promises';
import path from 'node:path';
import type { LocalizedTranslationTree } from '../../types';

test('prod', async () => {
  await using dir = await mkdtempDisposable(path.join(__dirname, 'vite-'));
  const outDir = dir.path;

  await viteBuild(outDir);

  const cwd = path.join(outDir);
  const files = glob('assets/*.js', { cwd });

  const regex = /await window\.__vuepo_vite\.register\((.*?)\);/;

  const manifest = JSON.parse(
    await readFile(path.join(outDir, '.vite', 'translations.json'), 'utf-8'),
  ) as Record<string, Record<string, string>>;

  const translationsByChunk: Record<string, LocalizedTranslationTree> = {};

  for (const file of Object.keys(manifest).sort()) {
    const code = await readFile(path.join(cwd, file), 'utf-8');
    const match = regex.exec(code);

    // every chunk that has translations registers them
    expect(match, `Expected ${file} to register translations`).toBeTruthy();

    // oxlint-disable-next-line no-eval
    const register = eval(`(${match![1]})`);
    expect(Object.keys(register)).toEqual(['de', 'fr']);

    // check that files are in the manifest
    expect(manifest[file]).toEqual(register);

    const chunkName = path.basename(file).replace(/-[^.]+\.js$/, '');
    translationsByChunk[chunkName] = {};

    for (const [locale, translationFile] of Object.entries(register)) {
      translationsByChunk[chunkName][locale] = JSON.parse(
        await readFile(path.join(cwd, translationFile as string), 'utf-8'),
      );
    }
  }

  expect(Object.keys(translationsByChunk).sort()).toEqual(['Lazy', 'js', 'vue']);

  for await (const file of files) {
    if (file in manifest) continue;

    // make sure there is no register call for chunks without translations
    const code = await readFile(path.join(cwd, file), 'utf-8');
    expect(regex.exec(code)).toBeNull();
    expect(code).not.toContain('__vuepo_vite.register');
  }

  await expect(translationsByChunk).toMatchFileSnapshot('__snapshots__/vite/prod.json');
});
