/* armour.js - everything that arrives from other players passes through here first.
   JavaScript objects answer to a few built-in words ("constructor", "__proto__" ...). Used as the name of a hat or a
   symbol, such a word would find something that is not a hat. Keys like that are thrown away and values are made harmless. */
const WORDS = new Set([...Object.getOwnPropertyNames(Object.prototype), 'prototype']);
export function defuse(v, deep = 0) {
  if (typeof v === 'string') return WORDS.has(v.trim()) ? `${v.trim()}\u00a0` : v;
  if (!v || typeof v !== 'object' || deep > 12) return deep > 12 ? null : v;
  if (Array.isArray(v)) return v.slice(0, 5000).map((x) => defuse(x, deep + 1));
  const proto = Object.getPrototypeOf(v); if (proto !== Object.prototype && proto !== null) return v;          // a server time, for example
  const out = {}; for (const k of Object.keys(v)) if (!WORDS.has(k)) out[k] = defuse(v[k], deep + 1); return out;
}
/** JSON from somebody else, or null. */
export const parseSafe = (t) => { if (typeof t !== 'string' || t.length > 20000) return null; try { return defuse(JSON.parse(t)); } catch { return null; } };
/** Wrap a connection: whatever it returns or calls back with is defused. */
export const shield = (api, skip = []) => new Proxy(api, { get(o, k) {
  const f = o[k]; if (typeof f !== 'function' || skip.includes(k)) return f;
  return (...a) => { const r = f.apply(o, a.map((x) => (typeof x === 'function' ? (...y) => x(...y.map((z) => defuse(z))) : x))); return r instanceof Promise ? r.then((z) => defuse(z)) : defuse(r); };
} });
