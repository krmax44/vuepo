import type { GettextCall } from '../types';
import { type GettextFunctions } from '../types';
import { parseAndWalk } from 'oxc-walker';
import path from 'node:path';
import { functionByIdentifierMap } from '../utils';
import {
  argsExhausted,
  gnomeFormatQuasis,
  logError,
  rawFormatQuasis,
  validArgCount,
} from './utils';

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

  parseAndWalk(source, base, function (node, _parent, _ctx) {
    if (node.type === 'CallExpression') {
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

      const line = getLine(node.start);

      if (!validArgCount(method, node.arguments.length)) {
        console.log(node);
        return logError(method, file, line);
      }

      const args = [];
      let i = 0;

      for (const arg of node.arguments) {
        if (argsExhausted(method, i)) break;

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
          return logError(method, file, line);
        }

        i++;
      }

      gettextCalls.push({
        file,
        line,
        method,
        args,
      });
    }

    if (
      node.type === 'TaggedTemplateExpression' &&
      node.tag.type === 'Identifier'
    ) {
      const method = functionByIdentifier.get(node.tag.name);
      const line = getLine(node.start);

      if (method === 'gettext') {
        gettextCalls.push({
          file,
          line,
          method,
          args: [gnomeFormatQuasis(node.quasi.quasis)],
        });
      }
    }
  });

  return gettextCalls;
}
