import type {
  CallExpression as OxcCallExpression,
  TemplateElement as OxcTemplateElement,
} from '@oxc-project/types';
import type {
  TemplateElement as BabelTemplateElement,
  CallExpression as BabelCallExpression,
} from '@babel/types';
import {
  INTERPOLATION_FN,
  type GettextFunction,
  type GettextFunctions,
} from '../types';

type TemplateElement = OxcTemplateElement | BabelTemplateElement;

export function functionByIdentifierMap(functions: GettextFunctions) {
  return new Map(
    Object.entries(functions).flatMap(([fn, ids]) =>
      ids.map((id) => [id, fn as keyof GettextFunctions]),
    ),
  );
}

type FunctionByIdentifierMap = ReturnType<typeof functionByIdentifierMap>;

export function serializeString(s: string) {
  return `\`${s.replaceAll('`', '\`').replaceAll('${', '\${')}\``;
}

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

export function parseCallExpression(
  node: OxcCallExpression | BabelCallExpression,
  functionByIdentifier: FunctionByIdentifierMap,
  file: string,
  line: number,
) {
  let method;

  if (node.callee.type === 'Identifier') {
    method = functionByIdentifier.get(node.callee.name);
  } else if (
    node.callee.type === 'MemberExpression' &&
    node.callee.property.type === 'Identifier'
  ) {
    method = functionByIdentifier.get(node.callee.property.name);
  }

  if (!method) return;

  if (!validArgCount(method, node.arguments.length)) {
    return logError(method, file, line);
  }

  const args = [];
  let i = 0;

  for (const arg of node.arguments) {
    if (argsExhausted(method, i)) break;

    if (arg.type === 'Literal' && arg.raw) {
      // oxc literal
      args.push(arg.raw);
    } else if (arg.type === 'StringLiteral' && arg.extra?.raw) {
      // babel literal
      args.push(arg.extra.raw as string);
    } else if (arg.type === 'TemplateLiteral' && arg.expressions.length === 0) {
      args.push(rawFormatQuasis(arg.quasis));
    } else if (
      arg.type === 'TaggedTemplateExpression' &&
      arg.tag.type === 'Identifier' &&
      arg.tag.name === INTERPOLATION_FN
    ) {
      args.push(gnomeFormatQuasis(arg.quasi.quasis));
    } else {
      return logError(method, file, line);
    }

    i++;
  }

  return { method, file, line, args };
}

export function logError(
  method: GettextFunction,
  file: string,
  line: number,
): void {
  console.warn(`[vuepo] bad call to ${method} in ${file}:${line}`);
}
