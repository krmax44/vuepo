import type { TemplateElement as OxcTemplateElement } from '@oxc-project/types';
import type { TemplateElement as BabelTemplateElement } from '@babel/types';
import type { GettextFunction } from '../types';

type TemplateElement = OxcTemplateElement | BabelTemplateElement;

export function gnomeFormatQuasis(quasis: TemplateElement[]): string {
  return `\`${quasis
    .flatMap((s, i) => (s.tail ? s.value.raw : [s.value.raw, `{${i}}`]))
    .join('')}\``;
}

export function rawFormatQuasis(quasis: TemplateElement[]): string {
  return `\`${quasis.map((s) => s.value.raw).join('')}\``;
}

const argumentMap: {
  [K in GettextFunction]: { args: number; stopAfter?: number };
} = {
  gettext: { args: 1 },
  ngettext: { args: 3, stopAfter: 2 },
  pgettext: { args: 2 },
  npgettext: { args: 4, stopAfter: 3 },
};

export function argsExhausted(method: GettextFunction, i: number): boolean {
  const { args, stopAfter } = argumentMap[method];
  return (stopAfter ?? args) <= i;
}

export function validArgCount(method: GettextFunction, count: number): boolean {
  return argumentMap[method].args === count;
}

export function logError(
  method: GettextFunction,
  file: string,
  line: number,
): void {
  console.warn(`[vuepo] bad call to ${method} in ${file}:${line}`);
}
