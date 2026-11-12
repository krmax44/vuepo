import path from 'node:path';
import { expect, onTestFinished, test, vi } from 'vitest';
import { MessageExtractor } from '../extract';
import { cp, glob, rm } from 'node:fs/promises';
import { extractVue } from '../extract/vue-sfc';
import fs from 'node:fs/promises';
import { serializeGettextCalls } from '../extract/serializer';
import { extractOxc } from '../extract/oxc';
import { checkPoFile } from './utils';

test('vue sfc', async () => {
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

    const consoleMock = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    if (file.includes('Error')) {
      expect(fn).toThrow();
    } else {
      const gettextCalls = fn();

      if (file.includes('Warning')) {
        expect(consoleMock).toHaveBeenCalledOnce();
        consoleMock.mockClear();
      }

      await expect(gettextCalls).toMatchFileSnapshot(
        path.join('__snapshots__', 'extraction', name + '.vue.json'),
        file,
      );

      const serialized = serializeGettextCalls(gettextCalls);

      await expect(serialized).toMatchFileSnapshot(
        path.join('__snapshots__', 'serialization', name + '.vue.js'),
      );
    }
  }
});

test('javascript/typescript/jsx/tsx', async () => {
  for await (const file of fs.glob('./fixtures/{js,ts}/*', {
    cwd: __dirname,
  })) {
    const src = await fs.readFile(path.join(__dirname, file), 'utf-8');
    const { base } = path.parse(file);

    const gettextCalls = extractOxc(file, src, {
      gettext: ['gettext'],
      ngettext: ['ngettext'],
      npgettext: ['npgettext'],
      pgettext: ['pgettext'],
    });

    await expect(gettextCalls).toMatchFileSnapshot(
      path.join('__snapshots__', 'extraction', base + '.json'),
      file,
    );

    const serialized = serializeGettextCalls(gettextCalls);

    await expect(serialized).toMatchFileSnapshot(
      path.join('__snapshots__', 'serialization', base + '.js'),
    );
  }
});

test.skip('debug individual file', async () => {
  const file = './fixtures/js/basic.jsx';

  const src = await fs.readFile(path.join(__dirname, file), 'utf-8');
  const { base } = path.parse(file);

  const gettextCalls = extractOxc(file, src, {
    gettext: ['gettext'],
    ngettext: ['ngettext'],
    npgettext: ['npgettext'],
    pgettext: ['pgettext'],
  });

  await expect(gettextCalls).toMatchFileSnapshot(
    path.join('__snapshots__', 'extraction', base + '.json'),
    file,
  );

  const serialized = serializeGettextCalls(gettextCalls);

  await expect(serialized).toMatchFileSnapshot(
    path.join('__snapshots__', 'serialization', base + '.js'),
  );
});

test('extraction', async () => {
  const outputDir = path.resolve(__dirname, 'extraction-tmp');
  const de = path.resolve(outputDir, 'de', 'LC_MESSAGES', 'messages.po');

  onTestFinished(async () => {
    await rm(outputDir, { recursive: true }).catch();
  });

  async function extract(snapshot: string) {
    const fixtures = glob(path.join(__dirname, './fixtures/**/*.{vue,js,ts,jsx,tsx}'));
    const paths = await Array.fromAsync(fixtures);
    const extractor = new MessageExtractor(paths, {
      root: path.resolve(__dirname, '../../'),
      locales: ['en', 'de'],
      defaultLocale: 'en',
      outputDir,
    });

    await extractor.updateMessages();

    await checkPoFile(de, snapshot, 'de');
  }

  await extract('__snapshots__/extracted.po'); // create po initially

  const translated = path.join(__dirname, '__snapshots__', 'translated.po');

  await cp(translated, de);
  await extract('__snapshots__/translated.po'); // update po
});
