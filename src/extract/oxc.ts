import type { GettextCall } from '../types';
import { type GettextFunctions } from '../types';
import { parseAndWalk } from 'oxc-walker';
import path from 'node:path';
import { functionByIdentifierMap } from '../utils';
import { gnomeFormatQuasis, rawFormatQuasis } from './utils';

export function extractOxc(
  file: string,
  source: string,
  functions: GettextFunctions,
): GettextCall[] {
  const { base } = path.parse(file);

  const gettextCalls: GettextCall[] = [];

  const functionByIdentifier = functionByIdentifierMap(functions);

  const lineStarts = [0];
  for (let i = 0; i < source.length; i++) {
    if (source[i] === '\n') lineStarts.push(i + 1);
  }

  function getLine(offset: number) {
    let lo = 0,
      hi = lineStarts.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (lineStarts[mid]! <= offset) lo = mid + 1;
      else hi = mid - 1;
    }
    return hi + 1;
  }

  parseAndWalk(source, base, function (node, parent, ctx) {
    if (
      node.type === 'CallExpression' &&
      node.callee.type === 'Identifier' &&
      functionByIdentifier.has(node.callee.name)
    ) {
      const fn = node.callee.name;
      const args = [];

      for (const arg of node.arguments) {
        if (arg.type === 'Literal' && arg.raw) {
          args.push(arg.raw);
        } else if (
          arg.type === 'TemplateLiteral' &&
          arg.expressions.length === 0
        ) {
          args.push(rawFormatQuasis(arg.quasis));
        } else if (
          arg.type === 'TaggedTemplateExpression' &&
          arg.tag.type === 'Identifier' &&
          arg.tag.name === 't'
        ) {
          args.push(gnomeFormatQuasis(arg.quasi.quasis));
        } else {
          console.warn(
            `[vuepo] bad call to ${fn} in ${file}:${getLine(node.start)}`,
          );
          return;
        }
      }

      gettextCalls.push({
        file,
        line: getLine(node.start),
        method: functionByIdentifier.get(fn)!,
        args,
      });
    }

    if (
      node.type === 'TaggedTemplateExpression' &&
      node.tag.type === 'Identifier' &&
      functionByIdentifier.has(node.tag.name)
    ) {
      gettextCalls.push({
        file,
        line: getLine(node.start),
        method: functionByIdentifier.get(node.tag.name)!,
        args: [gnomeFormatQuasis(node.quasi.quasis)],
      });
    }
  });

  return gettextCalls;
}
