import type { ParseResult } from 'vite';

export function removeQueryString(s: string) {
  return s.split('?', 1)[0]!;
}

/**
 * get the position after the import section of a module
 */
export function afterImports(parsed: ParseResult): number {
  return Math.max(...parsed.module.staticImports.map((i) => i.end), 0);
}
