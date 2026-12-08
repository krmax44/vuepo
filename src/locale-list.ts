// Generated from CLDR 48.1 plural rules by scripts/update-locale-list.ts.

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
              : n % 100 >= 11 && n % 100 <= 99
                ? 4
                : 5,
  },
  ars: {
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
              : n % 100 >= 11 && n % 100 <= 99
                ? 4
                : 5,
  },
  as: singularPlural,
  asa: singularDualPlural,
  ast: singularDualPlural,
  az: singularDualPlural,
  bal: singularDualPlural,
  be: {
    n: 3,
    fn: (n) =>
      n % 10 === 1 && n % 100 !== 11
        ? 0
        : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)
          ? 1
          : 2,
  },
  bem: singularDualPlural,
  bez: singularDualPlural,
  bg: singularDualPlural,
  bho: singularPlural,
  blo: {
    n: 3,
    fn: (n) => (n === 0 ? 0 : n === 1 ? 1 : 2),
  },
  bm: singular,
  bn: singularPlural,
  bo: singular,
  br: {
    n: 5,
    fn: (n) =>
      n % 10 === 1 && n % 100 !== 11 && n % 100 !== 71 && n % 100 !== 91
        ? 0
        : n % 10 === 2 && n % 100 !== 12 && n % 100 !== 72 && n % 100 !== 92
          ? 1
          : (n % 10 === 3 || n % 10 === 4 || n % 10 === 9) &&
              (n % 100 < 10 || n % 100 > 19) &&
              (n % 100 < 70 || n % 100 > 79) &&
              (n % 100 < 90 || n % 100 > 99)
            ? 2
            : n !== 0 && n % 1000000 === 0
              ? 3
              : 4,
  },
  brx: singularDualPlural,
  bs: {
    n: 3,
    fn: (n) =>
      n % 10 === 1 && n % 100 !== 11
        ? 0
        : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)
          ? 1
          : 2,
  },
  ca: {
    n: 3,
    fn: (n) => (n === 1 ? 0 : n !== 0 && n % 1000000 === 0 ? 1 : 2),
  },
  ce: singularDualPlural,
  ceb: {
    n: 2,
    fn: (n) => n !== 1 && n !== 2 && n !== 3 && (n % 10 === 4 || n % 10 === 6 || n % 10 === 9),
  },
  cgg: singularDualPlural,
  chr: singularDualPlural,
  ckb: singularDualPlural,
  cs: {
    n: 3,
    fn: (n) => (n === 1 ? 0 : n >= 2 && n <= 4 ? 1 : 2),
  },
  csw: singularPlural,
  cv: {
    n: 3,
    fn: (n) => (n === 0 ? 0 : n === 1 ? 1 : 2),
  },
  cy: {
    n: 6,
    fn: (n) => (n === 0 ? 0 : n === 1 ? 1 : n === 2 ? 2 : n === 3 ? 3 : n === 6 ? 4 : 5),
  },
  da: singularDualPlural,
  de: singularDualPlural,
  doi: singularPlural,
  dsb: {
    n: 4,
    fn: (n) => (n % 100 === 1 ? 0 : n % 100 === 2 ? 1 : n % 100 === 3 || n % 100 === 4 ? 2 : 3),
  },
  dv: singularDualPlural,
  dz: singular,
  ee: singularDualPlural,
  el: singularDualPlural,
  en: singularDualPlural,
  eo: singularDualPlural,
  es: {
    n: 3,
    fn: (n) => (n === 1 ? 0 : n !== 0 && n % 1000000 === 0 ? 1 : 2),
  },
  et: singularDualPlural,
  eu: singularDualPlural,
  fa: singularPlural,
  ff: singularPlural,
  fi: singularDualPlural,
  fil: {
    n: 2,
    fn: (n) => n !== 1 && n !== 2 && n !== 3 && (n % 10 === 4 || n % 10 === 6 || n % 10 === 9),
  },
  fo: singularDualPlural,
  fr: {
    n: 3,
    fn: (n) => (n === 0 || n === 1 ? 0 : n !== 0 && n % 1000000 === 0 ? 1 : 2),
  },
  fur: singularDualPlural,
  fy: singularDualPlural,
  ga: {
    n: 5,
    fn: (n) => (n === 1 ? 0 : n === 2 ? 1 : n >= 3 && n <= 6 ? 2 : n >= 7 && n <= 10 ? 3 : 4),
  },
  gd: {
    n: 4,
    fn: (n) =>
      n === 1 || n === 11
        ? 0
        : n === 2 || n === 12
          ? 1
          : (n >= 3 && n <= 10) || (n >= 13 && n <= 19)
            ? 2
            : 3,
  },
  gl: singularDualPlural,
  gsw: singularDualPlural,
  gu: singularPlural,
  guw: singularPlural,
  gv: {
    n: 4,
    fn: (n) =>
      n % 10 === 1
        ? 0
        : n % 10 === 2
          ? 1
          : n % 100 === 0 || n % 100 === 20 || n % 100 === 40 || n % 100 === 60 || n % 100 === 80
            ? 2
            : 3,
  },
  ha: singularDualPlural,
  haw: singularDualPlural,
  he: {
    n: 3,
    fn: (n) => (n === 1 ? 0 : n === 2 ? 1 : 2),
  },
  hi: singularPlural,
  hnj: singular,
  hr: {
    n: 3,
    fn: (n) =>
      n % 10 === 1 && n % 100 !== 11
        ? 0
        : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)
          ? 1
          : 2,
  },
  hsb: {
    n: 4,
    fn: (n) => (n % 100 === 1 ? 0 : n % 100 === 2 ? 1 : n % 100 === 3 || n % 100 === 4 ? 2 : 3),
  },
  hu: singularDualPlural,
  hy: singularPlural,
  ia: singularDualPlural,
  id: singular,
  ie: singularDualPlural,
  ig: singular,
  ii: singular,
  io: singularDualPlural,
  is: {
    n: 2,
    fn: (n) => n % 10 !== 1 || n % 100 === 11,
  },
  it: {
    n: 3,
    fn: (n) => (n === 1 ? 0 : n !== 0 && n % 1000000 === 0 ? 1 : 2),
  },
  iu: {
    n: 3,
    fn: (n) => (n === 1 ? 0 : n === 2 ? 1 : 2),
  },
  ja: singular,
  jbo: singular,
  jgo: singularDualPlural,
  jmc: singularDualPlural,
  jv: singular,
  ka: singularDualPlural,
  kab: singularPlural,
  kaj: singularDualPlural,
  kcg: singularDualPlural,
  kde: singular,
  kea: singular,
  kk: singularDualPlural,
  kkj: singularDualPlural,
  kl: singularDualPlural,
  km: singular,
  kn: singularPlural,
  ko: singular,
  kok: singularPlural,
  ks: singularDualPlural,
  ksb: singularDualPlural,
  ksh: {
    n: 3,
    fn: (n) => (n === 0 ? 0 : n === 1 ? 1 : 2),
  },
  ku: singularDualPlural,
  kw: {
    n: 6,
    fn: (n) =>
      n === 0
        ? 0
        : n === 1
          ? 1
          : n % 100 === 2 ||
              n % 100 === 22 ||
              n % 100 === 42 ||
              n % 100 === 62 ||
              n % 100 === 82 ||
              (n % 1000 === 0 &&
                ((n % 100000 >= 1000 && n % 100000 <= 20000) ||
                  n % 100000 === 40000 ||
                  n % 100000 === 60000 ||
                  n % 100000 === 80000)) ||
              (n !== 0 && n % 1000000 === 100000)
            ? 2
            : n % 100 === 3 || n % 100 === 23 || n % 100 === 43 || n % 100 === 63 || n % 100 === 83
              ? 3
              : n !== 1 &&
                  (n % 100 === 1 ||
                    n % 100 === 21 ||
                    n % 100 === 41 ||
                    n % 100 === 61 ||
                    n % 100 === 81)
                ? 4
                : 5,
  },
  ky: singularDualPlural,
  lag: {
    n: 3,
    fn: (n) => (n === 0 ? 0 : n === 1 ? 1 : 2),
  },
  lb: singularDualPlural,
  lg: singularDualPlural,
  lij: singularDualPlural,
  lkt: singular,
  lld: {
    n: 3,
    fn: (n) => (n === 1 ? 0 : n !== 0 && n % 1000000 === 0 ? 1 : 2),
  },
  ln: singularPlural,
  lo: singular,
  lt: {
    n: 3,
    fn: (n) =>
      n % 10 === 1 && (n % 100 < 11 || n % 100 > 19)
        ? 0
        : n % 10 >= 2 && n % 10 <= 9 && (n % 100 < 11 || n % 100 > 19)
          ? 1
          : 2,
  },
  lv: {
    n: 3,
    fn: (n) =>
      n % 10 === 0 || (n % 100 >= 11 && n % 100 <= 19) ? 0 : n % 10 === 1 && n % 100 !== 11 ? 1 : 2,
  },
  mas: singularDualPlural,
  mg: singularPlural,
  mgo: singularDualPlural,
  mk: {
    n: 2,
    fn: (n) => n % 10 !== 1 || n % 100 === 11,
  },
  ml: singularDualPlural,
  mn: singularDualPlural,
  mr: singularDualPlural,
  ms: singular,
  mt: {
    n: 5,
    fn: (n) =>
      n === 1
        ? 0
        : n === 2
          ? 1
          : n === 0 || (n % 100 >= 3 && n % 100 <= 10)
            ? 2
            : n % 100 >= 11 && n % 100 <= 19
              ? 3
              : 4,
  },
  my: singular,
  nah: singularDualPlural,
  naq: {
    n: 3,
    fn: (n) => (n === 1 ? 0 : n === 2 ? 1 : 2),
  },
  nb: singularDualPlural,
  nd: singularDualPlural,
  ne: singularDualPlural,
  nl: singularDualPlural,
  nn: singularDualPlural,
  nnh: singularDualPlural,
  no: singularDualPlural,
  nqo: singular,
  nr: singularDualPlural,
  nso: singularPlural,
  ny: singularDualPlural,
  nyn: singularDualPlural,
  om: singularDualPlural,
  or: singularDualPlural,
  os: singularDualPlural,
  osa: singular,
  pa: singularPlural,
  pap: singularDualPlural,
  pcm: singularPlural,
  pl: {
    n: 3,
    fn: (n) => (n === 1 ? 0 : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 1 : 2),
  },
  prg: {
    n: 3,
    fn: (n) =>
      n % 10 === 0 || (n % 100 >= 11 && n % 100 <= 19) ? 0 : n % 10 === 1 && n % 100 !== 11 ? 1 : 2,
  },
  ps: singularDualPlural,
  pt: {
    n: 3,
    fn: (n) => (n === 0 || n === 1 ? 0 : n !== 0 && n % 1000000 === 0 ? 1 : 2),
  },
  pt_PT: {
    n: 3,
    fn: (n) => (n === 1 ? 0 : n !== 0 && n % 1000000 === 0 ? 1 : 2),
  },
  rm: singularDualPlural,
  ro: {
    n: 3,
    fn: (n) => (n === 1 ? 0 : n === 0 || (n !== 1 && n % 100 >= 1 && n % 100 <= 19) ? 1 : 2),
  },
  rof: singularDualPlural,
  ru: {
    n: 3,
    fn: (n) =>
      n % 10 === 1 && n % 100 !== 11
        ? 0
        : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)
          ? 1
          : 2,
  },
  rwk: singularDualPlural,
  sah: singular,
  saq: singularDualPlural,
  sat: {
    n: 3,
    fn: (n) => (n === 1 ? 0 : n === 2 ? 1 : 2),
  },
  sc: singularDualPlural,
  scn: {
    n: 3,
    fn: (n) => (n === 1 ? 0 : n !== 0 && n % 1000000 === 0 ? 1 : 2),
  },
  sd: singularDualPlural,
  sdh: singularDualPlural,
  se: {
    n: 3,
    fn: (n) => (n === 1 ? 0 : n === 2 ? 1 : 2),
  },
  seh: singularDualPlural,
  ses: singular,
  sg: singular,
  sgs: {
    n: 4,
    fn: (n) =>
      n % 10 === 1 && n % 100 !== 11
        ? 0
        : n === 2
          ? 1
          : n !== 2 && n % 10 >= 2 && n % 10 <= 9 && (n % 100 < 11 || n % 100 > 19)
            ? 2
            : 3,
  },
  sh: {
    n: 3,
    fn: (n) =>
      n % 10 === 1 && n % 100 !== 11
        ? 0
        : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)
          ? 1
          : 2,
  },
  shi: {
    n: 3,
    fn: (n) => (n === 0 || n === 1 ? 0 : n >= 2 && n <= 10 ? 1 : 2),
  },
  si: singularPlural,
  sk: {
    n: 3,
    fn: (n) => (n === 1 ? 0 : n >= 2 && n <= 4 ? 1 : 2),
  },
  sl: {
    n: 4,
    fn: (n) => (n % 100 === 1 ? 0 : n % 100 === 2 ? 1 : n % 100 === 3 || n % 100 === 4 ? 2 : 3),
  },
  sma: {
    n: 3,
    fn: (n) => (n === 1 ? 0 : n === 2 ? 1 : 2),
  },
  smi: {
    n: 3,
    fn: (n) => (n === 1 ? 0 : n === 2 ? 1 : 2),
  },
  smj: {
    n: 3,
    fn: (n) => (n === 1 ? 0 : n === 2 ? 1 : 2),
  },
  smn: {
    n: 3,
    fn: (n) => (n === 1 ? 0 : n === 2 ? 1 : 2),
  },
  sms: {
    n: 3,
    fn: (n) => (n === 1 ? 0 : n === 2 ? 1 : 2),
  },
  sn: singularDualPlural,
  so: singularDualPlural,
  sq: singularDualPlural,
  sr: {
    n: 3,
    fn: (n) =>
      n % 10 === 1 && n % 100 !== 11
        ? 0
        : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)
          ? 1
          : 2,
  },
  ss: singularDualPlural,
  ssy: singularDualPlural,
  st: singularDualPlural,
  su: singular,
  sv: singularDualPlural,
  sw: singularDualPlural,
  syr: singularDualPlural,
  ta: singularDualPlural,
  te: singularDualPlural,
  teo: singularDualPlural,
  th: singular,
  ti: singularPlural,
  tig: singularDualPlural,
  tk: singularDualPlural,
  tl: {
    n: 2,
    fn: (n) => n !== 1 && n !== 2 && n !== 3 && (n % 10 === 4 || n % 10 === 6 || n % 10 === 9),
  },
  tn: singularDualPlural,
  to: singular,
  tpi: singular,
  tr: singularDualPlural,
  ts: singularDualPlural,
  tzm: {
    n: 2,
    fn: (n) => n >= 2 && (n < 11 || n > 99),
  },
  ug: singularDualPlural,
  uk: {
    n: 3,
    fn: (n) =>
      n % 10 === 1 && n % 100 !== 11
        ? 0
        : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)
          ? 1
          : 2,
  },
  ur: singularDualPlural,
  uz: singularDualPlural,
  ve: singularDualPlural,
  vec: {
    n: 3,
    fn: (n) => (n === 1 ? 0 : n !== 0 && n % 1000000 === 0 ? 1 : 2),
  },
  vi: singular,
  vo: singularDualPlural,
  vun: singularDualPlural,
  wa: singularPlural,
  wae: singularDualPlural,
  wo: singular,
  xh: singularDualPlural,
  xog: singularDualPlural,
  yi: singularDualPlural,
  yo: singular,
  yue: singular,
  zh: singular,
  zu: singularPlural,
};

export const supportedLocales = Object.keys(plurals);

export function getPlural(locale: string): PluralRule | undefined {
  // handle sub-locales, like en_US
  const parentLocale = locale.toLowerCase().split(/[-_]/, 1)[0]!;
  return plurals[locale] ?? plurals[parentLocale];
}
