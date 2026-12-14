import { expect, test } from 'vitest';
import { VuepoParser } from '../parse';
import { mkdir, mkdtempDisposable, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

test('po file parsing', async () => {
  const parser = new VuepoParser(['en', 'de'], 'en', './fixtures/locale', __dirname);
  const translations = await parser.parseLocale('de');
  await expect(translations).toMatchFileSnapshot('__snapshots__/parser.json');
});

test('parseLocale throws when the po file is missing', async () => {
  await using dir = await mkdtempDisposable(path.join(tmpdir(), 'vuepo-missing-po-'));

  const parser = new VuepoParser(['en', 'de'], 'en', 'locale', dir.path);

  await expect(parser.parseLocale('de')).rejects.toThrow('Could not open po file for locale "de"');
});

test('parseLocale throws when a translation has no source reference', async () => {
  await using dir = await mkdtempDisposable(path.join(tmpdir(), 'vuepo-no-reference-'));

  const file = path.join(dir.path, 'locale', 'de', 'LC_MESSAGES', 'messages.po');
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(
    file,
    'msgid ""\nmsgstr ""\n"Content-Type: text/plain; charset=UTF-8\\n"\n\nmsgid "Hello"\nmsgstr "Hallo"\n',
  );

  const parser = new VuepoParser(['en', 'de'], 'en', 'locale', dir.path);

  await expect(parser.parseLocale('de')).rejects.toThrow(
    'Translation "Hello" is missing source code reference',
  );
});

test('parseLocale skips the default locale when it does not need a file', async () => {
  const parser = new VuepoParser(['en'], 'en', 'locale', __dirname);

  await expect(parser.parseLocale('en')).resolves.toEqual([]);
});

test('parseLocale reads the default locale when it has plural forms', async () => {
  await using dir = await mkdtempDisposable(path.join(tmpdir(), 'vuepo-default-plural-'));

  const file = path.join(dir.path, 'locale', 'es', 'LC_MESSAGES', 'messages.po');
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
      'msgstr[0] "One (es)"',
      'msgstr[1] "Two (es)"',
      'msgstr[2] "Many (es)"',
      '',
    ].join('\n'),
  );

  const parser = new VuepoParser(['es'], 'es', 'locale', dir.path);

  await expect(parser.parseLocale('es')).resolves.toEqual([
    {
      messageId: 'One',
      context: '',
      messages: ['One (es)', 'Two (es)', 'Many (es)'],
      sources: ['src/main.js:1'],
    },
  ]);
});
