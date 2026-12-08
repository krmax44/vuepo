// Regenerates src/locale-list.ts and the plural examples used by its tests
// from the Unicode CLDR cardinal plural rules.
//
// Usage:
//   pnpm update-locale-list
//   node scripts/update-locale-list.ts path/to/plurals.json
//
// The optional path is useful for offline runs or for testing a specific CLDR
// release. Without it, the latest plurals.json from unicode-org/cldr-json is
// downloaded. The pnpm script also formats the generated files.

import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const VERSION = '48.1';
const RULES_URL = `https://raw.githubusercontent.com/php-gettext/Languages/refs/heads/main/gh-pages/public/data/versions/${VERSION}.min.json`;

const SOURCE_FILE = fileURLToPath(new URL('../src/locale-list.ts', import.meta.url));
const EXAMPLES_FILE = fileURLToPath(
  new URL('../src/__tests__/locale-list.examples.json', import.meta.url),
);

interface GettextLocale {
  name: string;
  formulas: {
    standard: string;
    php: string;
  };
  plurals: number;
  cases: string[];
  examples: {
    [key: string]: string;
  };
}

interface GettextLocales {
  [locale: string]: GettextLocale;
}

function pickHelper(fn: string) {
  if (fn === 'n != 1') return 'singularDualPlural';
  if (fn === 'n > 1') return 'singularPlural';
  if (fn === '0') return 'singular';
}

function formatEntry(id: string, locale: GettextLocale): string {
  const key = JSON.stringify(id);
  const helper = pickHelper(locale.formulas.php);

  if (helper) {
    return `  ${key}: ${helper},`;
  }

  const fn = locale.formulas.php.replaceAll(' == ', ' === ').replaceAll(' != ', ' !== ');

  const lines = [`  ${key}: {`, `    n: ${locale.plurals},`, `    fn: (n) => ${fn}`];
  lines.push(`  },`);

  return lines.join('\n');
}

function generateFile(locales: GettextLocales): string {
  return `// Generated from CLDR ${VERSION} plural rules by scripts/update-locale-list.ts.

interface PluralRule {
  /** Number of plural forms */
  n: number;
  /** Returns the msgstr index for a count, a boolean stands for 0 or 1 */
  fn: (n: number) => number | boolean;
}

const singularDualPlural: PluralRule = { n: 2, fn: (n) => n !== 1 };
const singularPlural: PluralRule = { n: 2, fn: (n) => n > 1 };
const singular: PluralRule = { n: 1, fn: () => 0 };

export const plurals: Record<string, PluralRule> = {
${Object.entries(locales)
  .map(([id, locale]) => formatEntry(id, locale))
  .join('\n')}
};

export const supportedLocales = Object.keys(plurals);

export function getPlural(locale: string): PluralRule | undefined {
  // handle sub-locales, like en_US
  const parentLocale = locale.toLowerCase().split(/[-_]/, 1)[0]!;
  return plurals[locale] ?? plurals[parentLocale];
}
`;
}

function expandExamples(input: string): number[] {
  if (!input) return [];

  let text = input.trim();
  if (text.endsWith(', …')) text = text.slice(0, -', …'.length);
  else if (text.endsWith('…')) text = text.slice(0, -1);

  const values = new Set<number>();

  for (let part of text.split(',')) {
    part = part.trim();
    if (!part) continue;

    const compact = /^(\d+)(?:c|e)(\d+)$/.exec(part);
    if (compact) {
      values.add(parseInt(compact[1] + '0'.repeat(parseInt(compact[2]!))));
      continue;
    }

    const range = /^(\d+)~(\d+)$/.exec(part);
    if (range) {
      const from = parseInt(range[1]!);
      const to = parseInt(range[2]!);
      for (let value = from; value <= to; value++) values.add(value);
      continue;
    }

    if (/^\d+$/.test(part)) {
      values.add(parseInt(part));
      continue;
    }

    throw new Error(`Unsupported CLDR example ${JSON.stringify(part)} in ${JSON.stringify(input)}`);
  }

  return [...values].sort((a, b) => a - b);
}

function generateExamples(locales: GettextLocales) {
  const examples: Record<string, [number, number][]> = {};

  for (const [id, locale] of Object.entries(locales)) {
    examples[id] = [];
    for (const [pluralCase, example] of Object.entries(locale.examples)) {
      const caseIndex = locale.cases.indexOf(pluralCase);
      const expanded = expandExamples(example);

      examples[id].push(...expanded.map((e) => [caseIndex, e] as [number, number]));
    }
  }

  return examples;
}

async function main() {
  const response = await fetch(RULES_URL);
  const rules: GettextLocales = await response.json();

  await writeFile(SOURCE_FILE, generateFile(rules));

  const examples = JSON.stringify(generateExamples(rules));
  await writeFile(EXAMPLES_FILE, examples);

  console.log(`Updated ${Object.keys(rules).length} locales.`);
}

if (import.meta.main) {
  main();
}
