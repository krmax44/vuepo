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
  const filesWithVuepo = ['assets/js-', 'assets/vue-'];

  const regex = /^import.*?;await window.__vuepo_vite.register\((.*?)\);/;

  const manifest = JSON.parse(
    await readFile(path.join(outDir, '.vite', 'translations.json'), 'utf-8'),
  );

  const translationsByFile: Record<string, LocalizedTranslationTree> = {};

  for await (const file of files) {
    const code = await readFile(path.join(cwd, file), 'utf-8');
    const match = regex.exec(code);
    const prefix = filesWithVuepo.find((m) => file.startsWith(m));

    if (prefix) {
      // check that register call is correct
      expect(match).toBeTruthy();
      // oxlint-disable-next-line no-eval
      const register = eval(`(${match![1]})`);
      const locales = Object.keys(register);
      expect(locales).toEqual(['de', 'fr']);

      // check that files are in manifest
      expect(manifest[file]).toEqual(register);

      translationsByFile[prefix] = {};

      for (const [locale, translationFile] of Object.entries(register)) {
        translationsByFile[prefix][locale] = JSON.parse(
          await readFile(path.join(cwd, translationFile as string), 'utf-8'),
        );
      }
    } else {
      // make sure there is no register call for chunks without translations
      expect(match).toBeNull();
      expect(code).not.toContain('__vuepo_vite.register');
    }
  }

  await expect(translationsByFile).toMatchFileSnapshot('__snapshots__/vite/prod.json');
});
