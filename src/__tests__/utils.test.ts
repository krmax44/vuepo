import { expect, test } from 'vitest';
import { localeNeedsFile, parseReference, translationsToTree } from '../utils';
import type { Locale } from '../types';

const en: Locale = { name: 'en', nPlurals: 2, plural: (n) => (n === 1 ? 0 : 1) };

test('parseReference splits file names and line numbers', () => {
  expect(parseReference('src/file.js:12')).toEqual(['src/file.js', 12]);
  expect(parseReference('src/file.js')).toEqual(['src/file.js', undefined]);
  expect(parseReference('src/with:colon.js:3')).toEqual(['src/with:colon.js', 3]);
  expect(parseReference(':3')).toEqual([':3', undefined]);
});

test('localeNeedsFile requires files for translations and non-binary plurals', () => {
  expect(localeNeedsFile(en, en)).toBe(false);

  const de: Locale = { ...en, name: 'de' };
  expect(localeNeedsFile(de, en)).toBe(true);

  const ar: Locale = { name: 'ar', nPlurals: 6, plural: () => 0 };
  expect(localeNeedsFile(ar, ar)).toBe(true);
});

test('translationsToTree rejects duplicate message ids', () => {
  expect(() =>
    translationsToTree([
      { messageId: 'Hello', context: '', messages: ['Hallo'] },
      { messageId: 'Hello', context: '', messages: ['Hallo again'] },
    ]),
  ).toThrow('Duplicate message id "Hello"');
});
