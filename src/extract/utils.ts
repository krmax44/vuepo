import type { TemplateElement as OxcTemplateElement } from '@oxc-project/types';
import type { TemplateElement as BabelTemplateElement } from '@babel/types';

type TemplateElement = OxcTemplateElement | BabelTemplateElement;

export function gnomeFormatQuasis(quasis: TemplateElement[]): string {
  return `\`${quasis
    .flatMap((s, i) => (s.tail ? s.value.raw : [s.value.raw, `{${i}}`]))
    .join('')}\``;
}

export function rawFormatQuasis(quasis: TemplateElement[]): string {
  return `\`${quasis.map((s) => s.value.raw).join('')}\``;
}
