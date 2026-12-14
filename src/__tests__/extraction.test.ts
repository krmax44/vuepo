import path from 'node:path';
import { expect, onTestFinished, test, vi } from 'vitest';
import { MessageExtractor } from '../extract';
import { cp, glob, mkdtempDisposable, rm } from 'node:fs/promises';
import { extractVue } from '../extract/vue-sfc';
import fs from 'node:fs/promises';
import { extractOxc } from '../extract/oxc';
import { checkPoFile } from './utils';

const TRANSLATION_CALLS = 66; // the number of calls to gettext/pgettext etc. within the fixtures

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
      const { gettextCalls, warnings } = fn();

      await expect(gettextCalls).toMatchFileSnapshot(
        path.join('__snapshots__', 'extraction', name + '.vue.json'),
        file,
      );

      if (warnings.length) {
        await expect(warnings).toMatchFileSnapshot(
          path.join('__snapshots__', 'extraction', name + '.warnings.vue.json'),
          file,
        );
      }
    }
  }
});

test('oxc parser', async () => {
  for await (const file of fs.glob('./fixtures/{js,ts}/*', {
    cwd: __dirname,
  })) {
    const src = await fs.readFile(path.join(__dirname, file), 'utf-8');
    const { base } = path.parse(file);

    const { gettextCalls, warnings } = extractOxc(file, src, {
      gettext: ['gettext'],
      ngettext: ['ngettext'],
      npgettext: ['npgettext'],
      pgettext: ['pgettext'],
    });

    await expect(gettextCalls).toMatchFileSnapshot(
      path.join('__snapshots__', 'extraction', base + '.json'),
      file,
    );

    if (warnings.length) {
      await expect(warnings).toMatchFileSnapshot(
        path.join('__snapshots__', 'extraction', base + '.warnings.json'),
        file,
      );
    }
  }
});

test('oxc parser reports bad calls', () => {
  const functions = {
    gettext: ['gettext'],
    ngettext: ['ngettext'],
    npgettext: ['npgettext'],
    pgettext: ['pgettext'],
  };

  const { gettextCalls, warnings } = extractOxc(
    'bad.js',
    "gettext(42);\nngettext('One');",
    functions,
  );

  expect(gettextCalls).toEqual([]);
  expect(warnings).toEqual([
    { message: 'Bad call to gettext', file: 'bad.js', line: 1 },
    { message: 'Bad call to ngettext', file: 'bad.js', line: 2 },
  ]);
});

test('warns about conflicting plurals', async () => {
  await using dir = await mkdtempDisposable(path.join(__dirname, 'extract-conflict-'));
  const files = ['a.js', 'b.js', 'c.js'].map((file) => path.join(dir.path, file));

  await fs.writeFile(files[0]!, "gettext('Conflict');");
  await fs.writeFile(files[1]!, "ngettext('Conflict', 'Conflicts', 2);");
  await fs.writeFile(files[2]!, "ngettext('Conflict', 'Other conflicts', 2);");

  const extractor = new MessageExtractor(files, {
    root: dir.path,
    locales: ['de'],
    defaultLocale: 'en',
  });

  const translations = await extractor.getTranslations();

  expect(translations['']?.['Conflict']).toEqual({
    msgid: 'Conflict',
    msgid_plural: 'Conflicts',
    msgstr: ['', ''],
    msgctxt: '',
    comments: { reference: 'a.js:1\nb.js:1\nc.js:1' },
  });

  const warnings = extractor.warnings.map((warning) => ({
    ...warning,
    file: path.relative(dir.path, warning.file),
  }));

  expect(warnings).toEqual([
    { message: 'Conflicting plurals for message id Conflict', file: 'a.js', line: 1 },
    { message: 'Conflicting plurals for message id Conflict', file: 'b.js', line: 1 },
    { message: 'Conflicting plurals for message id Conflict', file: 'c.js', line: 1 },
  ]);
});

test('errors when messages cannot be merged', async () => {
  await using dir = await mkdtempDisposable(path.join(__dirname, 'extract-merge-'));
  await using tmp = await mkdtempDisposable(path.join(__dirname, 'extract-pot-'));

  const bin = path.join(dir.path, 'bin');
  const msgmerge = path.join(bin, 'msgmerge');

  await fs.mkdir(bin, { recursive: true });
  await fs.writeFile(msgmerge, '#!/bin/sh\nexit 1\n');
  await fs.chmod(msgmerge, 0o755);

  const poFile = path.join(dir.path, 'locale', 'de', 'LC_MESSAGES', 'messages.po');
  await fs.mkdir(path.dirname(poFile), { recursive: true });
  await fs.writeFile(poFile, '');

  const source = path.join(dir.path, 'source.js');
  await fs.writeFile(source, "gettext('Hello');");

  const extractor = new MessageExtractor([source], {
    root: dir.path,
    locales: ['de'],
    defaultLocale: 'en',
    outputDir: 'locale',
  });

  const originalPath = process.env.PATH;
  process.env.PATH = `${bin}${path.delimiter}${originalPath}`;

  try {
    await expect(extractor.createPoFiles(tmp.path)).rejects.toThrow('Could not merge messages');

    const fuzzyExtractor = new MessageExtractor([source], {
      root: dir.path,
      locales: ['de'],
      defaultLocale: 'en',
      outputDir: 'locale',
      fuzzy: true,
    });

    await expect(fuzzyExtractor.createPoFiles(tmp.path)).rejects.toThrow(
      'Could not merge messages',
    );
  } finally {
    process.env.PATH = originalPath;
  }
});

test('creates pot files without headers', async () => {
  await using dir = await mkdtempDisposable(path.join(__dirname, 'extract-header-'));
  const file = path.join(dir.path, 'source.js');

  await fs.writeFile(file, "gettext('Hello');");

  const extractor = new MessageExtractor([file], {
    root: dir.path,
    locales: ['de'],
    defaultLocale: 'en',
    omitHeader: true,
  });

  const potFile = await extractor.createPotFile(dir.path);
  const content = await fs.readFile(potFile, 'utf-8');

  expect(content).not.toContain('Project-Id-Version');
  expect(content).toContain('msgid "Hello"');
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

test('resets warnings between extraction runs', async () => {
  await using dir = await mkdtempDisposable(path.join(__dirname, 'extract-reset-'));

  const warningFile = path.join(dir.path, 'warning.js');
  const brokenFile = path.join(dir.path, 'broken.vue');

  await fs.writeFile(warningFile, 'gettext(42);');
  await fs.writeFile(brokenFile, '<te');

  const extractor = new MessageExtractor([warningFile, brokenFile], {
    root: dir.path,
    locales: ['de'],
    defaultLocale: 'en',
  });

  for (let i = 0; i < 2; i++) {
    await expect(Array.fromAsync(extractor.getGettextCalls())).resolves.toEqual([]);
    expect(extractor.warnings).toEqual([
      { message: 'Bad call to gettext', file: warningFile, line: 1 },
      {
        file: brokenFile,
        line: 1,
        message: 'Invalid Vue file',
      },
    ]);
  }
});

test('pot header reflects the local timezone offset', async () => {
  await using dir = await mkdtempDisposable(path.join(__dirname, 'extract-timezone-'));
  const file = path.join(dir.path, 'source.js');

  await fs.writeFile(file, "gettext('Hello');");

  const extractor = new MessageExtractor([file], {
    root: dir.path,
    locales: ['de'],
    defaultLocale: 'en',
  });

  const originalTZ = process.env.TZ;

  vi.useFakeTimers();

  try {
    vi.setSystemTime(new Date('2024-07-04T12:00:00Z'));

    process.env.TZ = 'America/New_York';
    const west = await fs.readFile(await extractor.createPotFile(dir.path), 'utf-8');
    expect(west).toContain('"POT-Creation-Date: 2024-07-04 08:00-0400\\n"');

    process.env.TZ = 'Europe/Berlin';
    const east = await fs.readFile(await extractor.createPotFile(dir.path), 'utf-8');
    expect(east).toContain('"POT-Creation-Date: 2024-07-04 14:00+0200\\n"');
  } finally {
    vi.useRealTimers();

    if (originalTZ === undefined) delete process.env.TZ;
    else process.env.TZ = originalTZ;
  }
});

test('uses a custom locale output path', async () => {
  await using dir = await mkdtempDisposable(path.join(__dirname, 'extract-output-path-'));
  const file = path.join(dir.path, 'source.js');

  await fs.writeFile(file, "gettext('Hello');");

  const extractor = new MessageExtractor([file], {
    root: dir.path,
    locales: ['de'],
    defaultLocale: 'en',
    outputDir: '.',
    formatOutputPath: (locale) => path.join('translations', `${locale}.po`),
  });

  await extractor.updateMessages();

  const poFile = path.join(dir.path, 'translations', 'de.po');
  await expect(fs.access(poFile)).resolves.toBeUndefined();
  await expect(fs.readFile(poFile, 'utf-8')).resolves.toContain('msgid "Hello"');
});

test('checks that translations are up to date', async () => {
  await using dir = await mkdtempDisposable(path.join(__dirname, 'extract-check-'));
  const file = path.join(dir.path, 'source.js');

  await fs.writeFile(file, "gettext('Hello');");

  const options = {
    root: dir.path,
    locales: ['de'],
    defaultLocale: 'en',
    outputDir: 'locale',
  };

  const extractor = new MessageExtractor([file], options);
  await extractor.updateMessages();

  const poFile = extractor.getPoFilePath('de');

  await expect(extractor.checkMessages()).resolves.toEqual({
    changed: [],
    untranslated: [
      {
        file: poFile,
        locale: 'de',
        messageId: 'Hello',
        context: '',
        message: 'Message is not translated',
      },
    ],
  });

  const translated = (await fs.readFile(poFile, 'utf-8')).replace(
    'msgid "Hello"\nmsgstr ""',
    'msgid "Hello"\nmsgstr "Hallo"',
  );
  await fs.writeFile(poFile, translated);

  await expect(extractor.checkMessages()).resolves.toEqual({
    changed: [],
    untranslated: [],
  });

  await fs.writeFile(file, "gettext('Hello');\ngettext('Goodbye');");

  const checkExtractor = new MessageExtractor([file], options);
  const { changed, untranslated } = await checkExtractor.checkMessages();

  expect(untranslated).toEqual([
    {
      file: poFile,
      locale: 'de',
      messageId: 'Goodbye',
      context: '',
      message: 'Missing message in locale',
    },
  ]);
  expect(changed).toEqual([]);

  await fs.writeFile(file, "gettext('Goodbye');");

  const obsoleteExtractor = new MessageExtractor([file], options);
  const obsolete = await obsoleteExtractor.checkMessages();

  expect(obsolete.changed).toEqual([
    {
      file: poFile,
      locale: 'de',
      messageId: 'Hello',
      context: '',
      message: 'No longer used in source code',
    },
  ]);
  expect(obsolete.untranslated).toEqual([
    {
      file: poFile,
      locale: 'de',
      messageId: 'Goodbye',
      context: '',
      message: 'Missing message in locale',
    },
  ]);
});

test('checks fuzzy translations', async () => {
  await using dir = await mkdtempDisposable(path.join(__dirname, 'extract-check-fuzzy-'));
  const file = path.join(dir.path, 'source.js');

  await fs.writeFile(file, "gettext('Hello');");

  const extractor = new MessageExtractor([file], {
    root: dir.path,
    locales: ['de'],
    defaultLocale: 'en',
    outputDir: 'locale',
  });

  await extractor.updateMessages();

  const poFile = extractor.getPoFilePath('de');
  const content = (await fs.readFile(poFile, 'utf-8'))
    .replace('msgid "Hello"\nmsgstr ""', 'msgid "Hello"\nmsgstr "Hallo"')
    .replace('msgid "Hello"', '#, fuzzy\nmsgid "Hello"');

  await fs.writeFile(poFile, content);

  const { changed, untranslated } = await extractor.checkMessages();

  expect(untranslated).toEqual([]);
  expect(changed).toEqual([
    {
      file: poFile,
      locale: 'de',
      messageId: 'Hello',
      context: '',
      message: 'Translation is fuzzy',
    },
  ]);
});

test('checks plural messages', async () => {
  await using dir = await mkdtempDisposable(path.join(__dirname, 'extract-check-plural-'));
  const file = path.join(dir.path, 'source.js');

  await fs.writeFile(file, "ngettext('One', 'Many', 2);");

  const options = {
    root: dir.path,
    locales: ['de'],
    defaultLocale: 'en',
    outputDir: 'locale',
  };

  const extractor = new MessageExtractor([file], options);
  await extractor.updateMessages();

  const poFile = extractor.getPoFilePath('de');
  const translated = (await fs.readFile(poFile, 'utf-8'))
    .replace('msgstr[0] ""', 'msgstr[0] "Eins"')
    .replace('msgstr[1] ""', 'msgstr[1] "Viele"');
  await fs.writeFile(poFile, translated);

  await expect(extractor.checkMessages()).resolves.toEqual({
    changed: [],
    untranslated: [],
  });

  await fs.writeFile(file, "ngettext('One', 'Several', 2);");

  const checkExtractor = new MessageExtractor([file], options);
  const { changed } = await checkExtractor.checkMessages();

  expect(changed).toEqual([
    {
      file: poFile,
      locale: 'de',
      messageId: 'One',
      context: '',
      message: 'Plural message has changed',
    },
  ]);
});
