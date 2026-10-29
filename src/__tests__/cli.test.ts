import path from 'node:path';
import { expect, onTestFinished, test } from 'vitest';
import { access, cp, rm } from 'node:fs/promises';
import { config } from '../cli';
import { processConfig } from 'zodline';
import { checkPoFile } from './utils';

test('cli', async () => {
  onTestFinished(async () => {
    await rm(tmpPo, { recursive: true, force: true });
  });

  const locales = new Set(['en', 'de']);
  const defaultLocale = 'en';
  const tmpPo = path.resolve(__dirname, 'cli-tmp');

  async function extract(target: string) {
    const result = processConfig(config, [
      'extract',
      '--glob-pattern',
      './src/__tests__/fixtures/**/*.{vue,js,ts,jsx,tsx}',
      '--output-dir',
      tmpPo,
      ...[...locales].flatMap((l) => ['--locales', l]),
      '--default-locale',
      defaultLocale,
    ]);
    await result.command.action(result.options, result.args);

    for (const locale of locales) {
      const file = path.join(tmpPo, locale, 'LC_MESSAGES', 'messages.po');

      if (locale === defaultLocale) {
        await expect(access(file)).rejects.toThrow();
      } else {
        await checkPoFile(file, target, locale);
      }
    }
  }

  await extract('__snapshots__/extracted.po'); // create po initially
  await extract('__snapshots__/extracted.po'); // update po

  await cp(
    path.join(__dirname, '__snapshots__', 'translated.po'),
    path.join(tmpPo, 'de', 'LC_MESSAGES', 'messages.po'),
  );

  await extract('__snapshots__/translated.po'); // update po
});
