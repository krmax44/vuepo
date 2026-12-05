import { expect, test } from 'vitest';
import { VuepoParser } from '../parse';
import { stringLocaleSchema } from '../types';

test('po file parsing', async () => {
  const locales = ['de', 'en'].map((l) => stringLocaleSchema.parse(l));
  const parser = new VuepoParser(locales, 'en', './fixtures/locale', __dirname);
  const translations = await parser.parseLocale(locales[0]);
  await expect(translations).toMatchFileSnapshot('__snapshots__/parser.json');
});
