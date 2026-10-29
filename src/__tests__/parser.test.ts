import { expect, test } from 'vitest';
import { VuepoParser } from '../parse';

test('po file parsing', async () => {
  const parser = new VuepoParser(['de', 'en'], './fixtures/locale', __dirname);
  const result = await parser.parseLocale('de');
  await expect(result).toMatchFileSnapshot('__snapshots__/parser.json');
});
