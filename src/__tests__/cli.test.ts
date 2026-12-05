import path from 'node:path';
import { expect, onTestFinished, test, vi } from 'vitest';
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

  const consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

  async function extract(target: string) {
    const result = processConfig(config, ['extract', '--output-dir', tmpPo]);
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

  await expect([consoleWarn, consoleError].map((m) => m.mock.calls)).toMatchFileSnapshot(
    '__snapshots__/cli/output.json',
  );
});
