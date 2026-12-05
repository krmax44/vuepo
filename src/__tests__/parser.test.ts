import { expect, test } from 'vitest';
import { VuepoParser } from '../parse';
import { stringLocaleSchema } from '../types';

test('po file parsing', async () => {
  const locales = ['en', 'de'].map((l) => stringLocaleSchema.parse(l));
  const parser = new VuepoParser(locales, locales[0]!, './fixtures/locale', __dirname);
  const translations = await parser.parseLocale(locales[1]!);
  await expect(translations).toMatchFileSnapshot('__snapshots__/parser.json');
});
