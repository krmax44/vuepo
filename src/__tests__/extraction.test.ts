import path from 'node:path';
import { expect, onTestFinished, test } from 'vitest';
import { MessageExtractor } from '../extract';
import { cp, glob, mkdtempDisposable, rm } from 'node:fs/promises';
import { extractVue } from '../extract/vue-sfc';
import fs from 'node:fs/promises';
import { extractOxc } from '../extract/oxc';
import { checkPoFile } from './utils';

const TRANSLATION_CALLS = 35; // the number of calls to gettext/pgettext etc. within the fixtures

test('vue sfc parser', async () => {
  for await (const file of fs.glob('./fixtures/vue/*.vue', {
    cwd: __dirname,
  })) {
    const src = await fs.readFile(path.join(__dirname, file), 'utf-8');
    const { name } = path.parse(file);

    const fn = () =>
      extractVue(file, src, {
        gettext: ['gettext'],
        ngettext: ['ngettext'],
        npgettext: ['npgettext'],
        pgettext: ['pgettext'],
      });

    if (file.includes('Error')) {
      expect(fn).toThrow();
    } else {
      const { gettextCalls } = fn();

      await expect(gettextCalls).toMatchFileSnapshot(
        path.join('__snapshots__', 'extraction', name + '.vue.json'),
        file,
      );
    }
  }
});

test('oxc parser', async () => {
  for await (const file of fs.glob('./fixtures/{js,ts}/*', {
    cwd: __dirname,
  })) {
    const src = await fs.readFile(path.join(__dirname, file), 'utf-8');
    const { base } = path.parse(file);

    const { gettextCalls } = extractOxc(file, src, {
      gettext: ['gettext'],
      ngettext: ['ngettext'],
      npgettext: ['npgettext'],
      pgettext: ['pgettext'],
    });

    await expect(gettextCalls).toMatchFileSnapshot(
      path.join('__snapshots__', 'extraction', base + '.json'),
      file,
    );
  }
});

test('po file generation', async () => {
  const root = path.resolve(__dirname, '../../');
  const outputDir = path.resolve(__dirname, 'extraction-tmp');
  const de = path.resolve(outputDir, 'de', 'LC_MESSAGES', 'messages.po');

  onTestFinished(async () => {
    await rm(outputDir, { recursive: true }).catch();
  });

  async function extract(snapshot: string) {
    const fixtures = glob(path.join(__dirname, './fixtures/**/*.{vue,js,ts,jsx,tsx}'));
    const files = await Array.fromAsync(fixtures);
    const extractor = new MessageExtractor(files, {
      root,
      locales: ['en', 'de'],
      defaultLocale: 'en',
      outputDir,
    });

    await using tmp = await mkdtempDisposable('extractor');

    const calls = await Array.fromAsync(extractor.getGettextCalls());
    expect(calls).toHaveLength(TRANSLATION_CALLS);

    const translations = await extractor.getTranslations();
    const references = Object.values(translations)
      .flatMap((context) =>
        Object.values(context).flatMap(
          (message) => message.comments!.reference!.split('\n').length,
        ),
      )
      .reduce((a, b) => a + b, 0);
    expect(references).toBe(TRANSLATION_CALLS);

    await extractor.createPoFiles(tmp.path);

    await checkPoFile(de, snapshot, 'de');

    const exceptions = [extractor.errors, extractor.warnings].map((e) =>
      e.map((i) => ({ ...i, file: path.relative(root, i.file) })),
    );

    await expect(exceptions).toMatchFileSnapshot(
      '__snapshots__/extraction/extractionExceptions.json',
    );
  }

  await extract('__snapshots__/extracted.po'); // create po initially

  const translated = path.join(__dirname, '__snapshots__', 'translated.po');

  await cp(translated, de);
  await extract('__snapshots__/translated.po'); // update po
});
