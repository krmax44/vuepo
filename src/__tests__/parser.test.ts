import { expect, test } from 'vitest';
import { VuepoParser } from '../parse';
import { stringLocaleSchema } from '../types';
import { mkdir, mkdtempDisposable, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

test('po file parsing', async () => {
  const locales = ['en', 'de'].map((l) => stringLocaleSchema.parse(l));
  const parser = new VuepoParser(locales, locales[0]!, './fixtures/locale', __dirname);
  const translations = await parser.parseLocale(locales[1]!);
  await expect(translations).toMatchFileSnapshot('__snapshots__/parser.json');
});

test('unknown locales are rejected', () => {
  expect(() => stringLocaleSchema.parse('not-a-locale')).toThrow(
    'Locale not-a-locale not recognized. Please define it manually.',
  );
});

test('parseLocale throws when the po file is missing', async () => {
  await using dir = await mkdtempDisposable(path.join(tmpdir(), 'vuepo-missing-po-'));
  const [en, de] = ['en', 'de'].map((l) => stringLocaleSchema.parse(l));

  const parser = new VuepoParser([en!, de!], en!, 'locale', dir.path);

  await expect(parser.parseLocale(de!)).rejects.toThrow('Could not open po file for locale "de"');
});

test('parseLocale throws when a translation has no source reference', async () => {
  await using dir = await mkdtempDisposable(path.join(tmpdir(), 'vuepo-no-reference-'));
  const [en, de] = ['en', 'de'].map((l) => stringLocaleSchema.parse(l));

  const file = path.join(dir.path, 'locale', 'de', 'LC_MESSAGES', 'messages.po');
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(
    file,
    'msgid ""\nmsgstr ""\n"Content-Type: text/plain; charset=UTF-8\\n"\n\nmsgid "Hello"\nmsgstr "Hallo"\n',
  );

  const parser = new VuepoParser([en!, de!], en!, 'locale', dir.path);

  await expect(parser.parseLocale(de!)).rejects.toThrow(
    'Translation "Hello" is missing source code reference',
  );
});

test('parseLocale skips the default locale when it does not need a file', async () => {
  const en = stringLocaleSchema.parse('en');
  const parser = new VuepoParser([en], en, 'locale', __dirname);

  await expect(parser.parseLocale(en)).resolves.toEqual([]);
});

test('parseLocale reads the default locale when it has plural forms', async () => {
  await using dir = await mkdtempDisposable(path.join(tmpdir(), 'vuepo-default-plural-'));

  const locale = {
    name: 'en',
    nPlurals: 3,
    plural: (n: number) => (n === 1 ? 0 : n === 2 ? 1 : 2),
  };

  const file = path.join(dir.path, 'locale', 'en', 'LC_MESSAGES', 'messages.po');
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(
    file,
    [
      'msgid ""',
      'msgstr ""',
      '"Content-Type: text/plain; charset=UTF-8\\n"',
      '',
      '#: src/main.js:1',
      'msgid "One"',
      'msgid_plural "Many"',
      'msgstr[0] "One (en)"',
      'msgstr[1] "Two (en)"',
      'msgstr[2] "Many (en)"',
      '',
    ].join('\n'),
  );

  const parser = new VuepoParser([locale], locale, 'locale', dir.path);

  await expect(parser.parseLocale(locale)).resolves.toEqual([
    {
      messageId: 'One',
      context: '',
      messages: ['One (en)', 'Two (en)', 'Many (en)'],
      sources: ['src/main.js:1'],
    },
  ]);
});
