import { expect, test } from 'vitest';
import { localeNeedsFile, parseReference, translationsToTree } from '../utils';

test('parseReference splits file names and line numbers', () => {
  expect(parseReference('src/file.js:12')).toEqual(['src/file.js', 12]);
  expect(parseReference('src/file.js')).toEqual(['src/file.js', undefined]);
  expect(parseReference('src/with:colon.js:3')).toEqual(['src/with:colon.js', 3]);
  expect(parseReference(':3')).toEqual([':3', undefined]);
});

test('localeNeedsFile requires files for translations and non-binary plurals', () => {
  expect(localeNeedsFile('en', 'en')).toBe(false);

  expect(localeNeedsFile('de', 'en')).toBe(true);

  expect(localeNeedsFile('ar', 'ar')).toBe(true);
});

test('translationsToTree rejects duplicate message ids', () => {
  expect(() =>
    translationsToTree([
      { messageId: 'Hello', context: '', messages: ['Hallo'] },
      { messageId: 'Hello', context: '', messages: ['Hallo again'] },
    ]),
  ).toThrow('Duplicate message id "Hello"');
});
