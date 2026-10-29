import type { GettextFunctions } from './types';

export function functionByIdentifierMap(functions: GettextFunctions) {
  return new Map(
    Object.entries(functions).flatMap(([fn, ids]) =>
      ids.map((id) => [id, fn as keyof GettextFunctions]),
    ),
  );
}

export function serializeString(s: string) {
  return `\`${s.replaceAll('`', '\`').replaceAll('${', '\${')}\``;
}
