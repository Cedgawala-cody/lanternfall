/* bignum.js - thin wrapper around break_infinity.js plus number formatting.
   To use the CDN build instead of the vendored copy, swap the import for:
   https://cdn.jsdelivr.net/npm/break_infinity.js@2/+esm */
import Decimal from '../vendor/break_infinity.esm.js';

export { Decimal };
export const ZERO = new Decimal(0);

/** Convert anything to a finite Decimal; bad input becomes `fallback`. */
export function D(v, fallback = 0) {
  if (v instanceof Decimal) return isBad(v) ? new Decimal(fallback) : v;
  if (v === null || v === undefined || v === '') return new Decimal(fallback);
  const d = new Decimal(v);
  return isBad(d) ? new Decimal(fallback) : d;
}
export const isBad = (d) => !Number.isFinite(d.mantissa) || !Number.isFinite(d.exponent);

/** base * growth^n without ever touching native Infinity. */
export const curve = (c, n) => Decimal.pow(c.growth, n).mul(c.base ?? 1);

/** Safe ratio 0..1 of two Decimals, for bars. */
export function ratio(a, b) {
  if (b.lte(0)) return 0;
  const r = a.div(b).toNumber();
  return r > 1 ? 1 : r > 0 ? r : 0;
}

let notation = 'suffix';
export const setNotation = (n) => { notation = n; };

const SUFFIX = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
const trim = (n) => (n >= 100 ? n.toFixed(0) : n >= 10 ? n.toFixed(1) : n.toFixed(2));

/** Format a number or Decimal. Whole numbers under 1000 stay whole. */
export function fmt(value) {
  const d = value instanceof Decimal ? value : new Decimal(value);
  if (isBad(d)) return '0';
  if (d.lt(0)) return '-' + fmt(d.neg());
  if (d.lt(1000)) {
    const n = d.toNumber();
    return n < 10 && n % 1 > 0.05 ? n.toFixed(1) : String(Math.floor(n + 1e-9));
  }
  let e = d.exponent, m = d.mantissa;
  if (notation === 'scientific') return sci(m, e);
  const group = Math.floor(e / 3);
  let lead = m * 10 ** (e - group * 3);
  if (notation === 'engineering') return `${trim(lead)}e${group * 3}`;
  if (group < SUFFIX.length) {
    return lead >= 999.5 && group + 1 < SUFFIX.length ? `1.00${SUFFIX[group + 1]}` : trim(lead) + SUFFIX[group];
  }
  return sci(m, e);
}
const sci = (m, e) => (e >= 1e6 ? `e${fmt(e)}` : `${m.toFixed(2)}e${e}`);

export const pct = (n) => `${n >= 1000 ? fmt(n) : Math.round(n * 10) / 10}%`;

export function duration(sec) {
  sec = Math.max(0, Math.floor(sec));
  const d = Math.floor(sec / 86400), h = Math.floor(sec / 3600) % 24, m = Math.floor(sec / 60) % 60, s = sec % 60;
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${m}m`;
  if (m) return `${m}m ${s}s`;
  return `${s}s`;
}
