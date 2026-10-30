export function removeLineNo(s: string): string {
  return /(.*?):\d+/.exec(s)?.[1] ?? s;
}

export function isDependency(moduleId: string, pkg: string | RegExp): boolean {
  if (typeof pkg === 'string') return pkg.startsWith(moduleId);
  return pkg.test(moduleId);
}

// /**
//  * Returns the package name of module ids
//  * @example "foo/bar/baz.js" -> "foo"
//  * @example "@foo/bar/baz.jz" -> "@foo/bar"
//  */
// export function parsePackageName(moduleId: string): string {
//   const slashSegments = moduleId.startsWith('@') ? 2 : 1;
//   return moduleId.split('/', slashSegments).join('');
// }

export async function hashString(data: string): Promise<string> {
  const encoder = new TextEncoder();
  const hashBuffer = await crypto.subtle.digest(
    'sha-256',
    encoder.encode(data),
  );
  const hashArray = new Uint8Array(hashBuffer).slice(0, 4);

  return [...hashArray].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function removeQueryString(s: string) {
  return s.split('?', 1)[0]!;
}
