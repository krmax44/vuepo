import type {
  CallExpression as OxcCallExpression,
  TemplateElement as OxcTemplateElement,
} from '@oxc-project/types';
import type {
  TemplateElement as BabelTemplateElement,
  CallExpression as BabelCallExpression,
} from '@babel/types';
import { INTERPOLATION_FN, type GettextFunction, type GettextFunctions } from '../types';
import { ExtractionError } from './types';

type TemplateElement = OxcTemplateElement | BabelTemplateElement;

export function functionByIdentifierMap(functions: GettextFunctions): Map<string, GettextFunction> {
  return new Map(
    Object.entries(functions).flatMap(([fn, ids]) =>
      ids.map((id) => [id, fn as keyof GettextFunctions]),
    ),
  );
}

type FunctionByIdentifierMap = ReturnType<typeof functionByIdentifierMap>;

export function gnomeFormatQuasis(quasis: TemplateElement[]): string {
  return quasis.flatMap((s, i) => (s.tail ? s.value.raw : [s.value.raw, `{${i}}`])).join('');
}

export function rawFormatQuasis(quasis: TemplateElement[]): string {
  return quasis.map((s) => s.value.raw).join('');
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
    raiseError(method, file, line);
  }

  const args = [];
  let i = 0;

  for (const arg of node.arguments) {
    if (argsExhausted(method, i)) break;

    if (arg.type === 'Literal' && typeof arg.value === 'string') {
      // oxc literal
      args.push(arg.value);
    } else if (arg.type === 'StringLiteral') {
      // babel literal
      args.push(arg.value);
    } else if (arg.type === 'TemplateLiteral' && arg.expressions.length === 0) {
      args.push(rawFormatQuasis(arg.quasis));
    } else if (
      arg.type === 'TaggedTemplateExpression' &&
      arg.tag.type === 'Identifier' &&
      arg.tag.name === INTERPOLATION_FN
    ) {
      args.push(gnomeFormatQuasis(arg.quasi.quasis));
    } else {
      raiseError(method, file, line);
    }

    i++;
  }

  return { method, file, line, args };
}

function raiseError(method: GettextFunction, file: string, line: number): void {
  throw new ExtractionError(`Bad call to ${method}`, file, line);
}

export function createHeader() {
  const date = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');

  const offsetMinutes = -date.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const offset = Math.abs(offsetMinutes);
  const timezone = `${sign}${pad(Math.floor(offset / 60))}${pad(offset % 60)}`;

  const dateStr =
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}${timezone}`;

  return {
    'Project-Id-Version': 'PACKAGE VERSION',
    'Report-Msgid-Bugs-To': '',
    'POT-Creation-Date': dateStr,
    'PO-Revision-Date': 'YEAR-MO-DA HO:MI+ZONE',
    'Last-Translator': 'FULL NAME <EMAIL@ADDRESS>',
    'Language-Team': 'LANGUAGE <LL@li.org>',
    'MIME-Version': '1.0',
    'Content-Type': 'text/plain; charset=UTF-8',
    'Content-Transfer-Encoding': '8bit',
    'Plural-Forms': 'nplurals=INTEGER; plural=EXPRESSION;',
  };
}
