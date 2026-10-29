import type { GettextCall } from '../types';

export function serializeGettextCalls(gettextCalls: GettextCall[]): string {
  gettextCalls.sort((a, b) => a.line - b.line);

  let output = '';
  let currentLine = 1;

  for (const { line, method, args } of gettextCalls) {
    const call = `${method}(${args.join(', ')})`;
    const diff = line - currentLine;
    const lineCount = call.split('\n').length - 1;

    output += '\n'.repeat(diff);
    output += call;

    currentLine += diff + lineCount;
  }

  return output;
}
