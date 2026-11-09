import type { GettextCall } from '../types';
import { type GettextFunctions } from '../types';
import { parseAndWalk } from 'oxc-walker';
import path from 'node:path';
import {
  functionByIdentifierMap,
  gnomeFormatQuasis,
  parseCallExpression,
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
      const line = getLine(node.start);

      const result = parseCallExpression(
        node,
        functionByIdentifier,
        file,
        line,
      );
      if (result) gettextCalls.push(result);
    }

    if (
      node.type === 'TaggedTemplateExpression' &&
      node.tag.type === 'Identifier' &&
      functionByIdentifier.get(node.tag.name) === 'gettext'
    ) {
      const line = getLine(node.start);

      gettextCalls.push({
        file,
        line,
        method: 'gettext',
        args: [gnomeFormatQuasis(node.quasi.quasis)],
      });
    }
  });

  return gettextCalls;
}
