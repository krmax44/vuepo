export function isDependency(moduleId: string, pkg: string | RegExp): boolean {
  if (typeof pkg === 'string') return pkg.startsWith(moduleId);
  return pkg.test(moduleId);
}

export function removeQueryString(s: string) {
  return s.split('?', 1)[0]!;
}
