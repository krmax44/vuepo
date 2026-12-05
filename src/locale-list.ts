// adapted from https://github.com/postalsys/gettext/blob/e9091c43801adc57c0ad1934c557eef3a6ed9315/src/plurals.ts
// (c) 2011-2024 Andris Reinman -- MIT LICENSE

interface PluralRule {
  /** Number of plural forms */
  n: number;
  /** Returns the msgstr index for a count, a boolean stands for 0 or 1 */
  fn: (n: number) => number | boolean;
}

const singularDualPlural: PluralRule = { n: 2, fn: (n) => n !== 1 };
const singularPlural: PluralRule = { n: 2, fn: (n) => n > 1 };
const singular: PluralRule = { n: 1, fn: () => 0 };

export const plurals: Record<string, PluralRule> = {
  ach: singularPlural,
  af: singularDualPlural,
  ak: singularPlural,
  am: singularPlural,
  an: singularDualPlural,
  ar: {
    n: 6,
    fn: (n) =>
      n === 0
        ? 0
        : n === 1
          ? 1
          : n === 2
            ? 2
            : n % 100 >= 3 && n % 100 <= 10
              ? 3
              : n % 100 >= 11
                ? 4
                : 5,
  },
  arn: singularPlural,
  ast: singularDualPlural,
  ay: singular,
  az: singularDualPlural,
  be: {
    n: 3,
    fn: (n) =>
      n % 10 === 1 && n % 100 !== 11
        ? 0
        : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)
          ? 1
          : 2,
  },
  bg: singularDualPlural,
  bn: singularDualPlural,
  bo: singular,
  br: singularPlural,
  brx: singularDualPlural,
  bs: {
    n: 3,
    fn: (n) =>
      n % 10 === 1 && n % 100 !== 11
        ? 0
        : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)
          ? 1
          : 2,
  },
  ca: singularDualPlural,
  cgg: singular,
  cs: {
    n: 3,
    fn: (n) => (n === 1 ? 0 : n >= 2 && n <= 4 ? 1 : 2),
  },
  csb: {
    n: 3,
    fn: (n) =>
      n === 1 ? 0 : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 1 : 2,
  },
  cy: {
    n: 4,
    fn: (n) => (n === 1 ? 0 : n === 2 ? 1 : n !== 8 && n !== 11 ? 2 : 3),
  },
  da: singularDualPlural,
  de: singularDualPlural,
  doi: singularDualPlural,
  dz: singular,
  el: singularDualPlural,
  en: singularDualPlural,
  eo: singularDualPlural,
  es: singularDualPlural,
  et: singularDualPlural,
  eu: singularDualPlural,
  fa: singular,
  ff: singularDualPlural,
  fi: singularDualPlural,
  fil: singularPlural,
  fo: singularDualPlural,
  fr: singularPlural,
  fur: singularDualPlural,
  fy: singularDualPlural,
  ga: {
    n: 5,
    fn: (n) => (n === 1 ? 0 : n === 2 ? 1 : n < 7 ? 2 : n < 11 ? 3 : 4),
  },
  gd: {
    n: 4,
    fn: (n) => (n === 1 || n === 11 ? 0 : n === 2 || n === 12 ? 1 : n > 2 && n < 20 ? 2 : 3),
  },
  gl: singularDualPlural,
  gu: singularDualPlural,
  gun: singularPlural,
  ha: singularDualPlural,
  he: singularDualPlural,
  hi: singularDualPlural,
  hne: singularDualPlural,
  hr: {
    n: 3,
    fn: (n) =>
      n % 10 === 1 && n % 100 !== 11
        ? 0
        : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)
          ? 1
          : 2,
  },
  hu: singularDualPlural,
  hy: singularDualPlural,
  id: singular,
  is: {
    n: 2,
    fn: (n) => n % 10 !== 1 || n % 100 === 11,
  },
  it: singularDualPlural,
  ja: singular,
  jbo: singular,
  jv: {
    n: 2,
    fn: (n) => n !== 0,
  },
  ka: singular,
  kk: singular,
  km: singular,
  kn: singularDualPlural,
  ko: singular,
  ku: singularDualPlural,
  kw: {
    n: 4,
    fn: (n) => (n === 1 ? 0 : n === 2 ? 1 : n === 3 ? 2 : 3),
  },
  ky: singular,
  lb: singularDualPlural,
  ln: singularPlural,
  lo: singular,
  lt: {
    n: 3,
    fn: (n) =>
      n % 10 === 1 && n % 100 !== 11 ? 0 : n % 10 >= 2 && (n % 100 < 10 || n % 100 >= 20) ? 1 : 2,
  },
  lv: {
    n: 3,
    fn: (n) => (n % 10 === 1 && n % 100 !== 11 ? 0 : n !== 0 ? 1 : 2),
  },
  mai: singularDualPlural,
  mfe: singularPlural,
  mg: singularPlural,
  mi: singularPlural,
  mk: {
    n: 2,
    fn: (n) => (n === 1 || n % 10 === 1 ? 0 : 1),
  },
  ml: singularDualPlural,
  mn: singularDualPlural,
  mni: singularDualPlural,
  mnk: {
    n: 3,
    fn: (n) => (n === 0 ? 0 : n === 1 ? 1 : 2),
  },
  mr: singularDualPlural,
  ms: singular,
  mt: {
    n: 4,
    fn: (n) =>
      n === 1
        ? 0
        : n === 0 || (n % 100 > 1 && n % 100 < 11)
          ? 1
          : n % 100 > 10 && n % 100 < 20
            ? 2
            : 3,
  },
  my: singular,
  nah: singularDualPlural,
  nap: singularDualPlural,
  nb: singularDualPlural,
  ne: singularDualPlural,
  nl: singularDualPlural,
  nn: singularDualPlural,
  no: singularDualPlural,
  nso: singularDualPlural,
  oc: singularPlural,
  or: singularDualPlural,
  pa: singularDualPlural,
  pap: singularDualPlural,
  pl: {
    n: 3,
    fn: (n) =>
      n === 1 ? 0 : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 1 : 2,
  },
  pms: singularDualPlural,
  ps: singularDualPlural,
  pt: singularDualPlural,
  rm: singularDualPlural,
  ro: {
    n: 3,
    fn: (n) => (n === 1 ? 0 : n === 0 || (n % 100 > 0 && n % 100 < 20) ? 1 : 2),
  },
  ru: {
    n: 3,
    fn: (n) =>
      n % 10 === 1 && n % 100 !== 11
        ? 0
        : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)
          ? 1
          : 2,
  },
  rw: singularDualPlural,
  sah: singular,
  sat: singularDualPlural,
  sco: singularDualPlural,
  sd: singularDualPlural,
  se: singularDualPlural,
  si: singularDualPlural,
  sk: {
    n: 3,
    fn: (n) => (n === 1 ? 0 : n >= 2 && n <= 4 ? 1 : 2),
  },
  sl: {
    n: 4,
    fn: (n) => (n % 100 === 1 ? 0 : n % 100 === 2 ? 1 : n % 100 === 3 || n % 100 === 4 ? 2 : 3),
  },
  so: singularDualPlural,
  son: singularDualPlural,
  sq: singularDualPlural,
  sr: {
    n: 3,
    fn: (n) =>
      n % 10 === 1 && n % 100 !== 11
        ? 0
        : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)
          ? 1
          : 2,
  },
  su: singular,
  sv: singularDualPlural,
  sw: singularDualPlural,
  ta: singularDualPlural,
  te: singularDualPlural,
  tg: singularPlural,
  th: singular,
  ti: singularPlural,
  tk: singularDualPlural,
  tr: singularPlural,
  tt: singular,
  ug: singular,
  uk: {
    n: 3,
    fn: (n) =>
      n % 10 === 1 && n % 100 !== 11
        ? 0
        : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)
          ? 1
          : 2,
  },
  ur: singularDualPlural,
  uz: singularPlural,
  vi: singular,
  wa: singularPlural,
  wo: singular,
  yo: singularDualPlural,
  zh: singular,
};

export const supportedLocales = Object.keys(plurals);

export function getPlural(_locale: string) {
  // handle sub-locales, like en-US
  const locale = _locale.toLowerCase().split('-', 1)[0]!;
  return plurals[locale];
}
