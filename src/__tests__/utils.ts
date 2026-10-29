import { readFile } from 'fs/promises';
import { expect } from 'vitest';

export async function checkPoFile(
  source: string,
  snapshot: string,
  locale?: string,
) {
  let content = await readFile(source, 'utf-8');
  content = content.replace(/^"POT-Creation-Date: .+"$/gm, '');

  if (locale) {
    const localeHeader = `"Language: ${locale}\\n"`;
    expect(content.split('\n')).toContain(localeHeader);
    content = content.replace(localeHeader, '');
  }

  await expect(content).toMatchFileSnapshot(snapshot);
}
