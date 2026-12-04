export function parseReference(s: string): [string, number | undefined] {
  const result = /^(.*?):(\d+)$/.exec(s);
  return result?.[1] ? [result[1], parseInt(result[2]!)] : [s, undefined];
}
