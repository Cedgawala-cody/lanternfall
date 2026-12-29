/* clean.js - helpers every feature uses to read its part of a save safely. */
import { seeded } from '../config/bosses.js';
export const num = (v, def = 0, min = 0, max = Number.MAX_SAFE_INTEGER) => { const n = Number(v); return v !== null && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def; };
export const int = (v, def = 0, min = 0, max) => Math.floor(num(v, def, min, max));
export const list = (l, fn, cap = Infinity) => (Array.isArray(l) ? l : []).map(fn).filter((x) => x !== null && x !== undefined && x !== false).slice(0, cap);
export const map = (o, ok, fn) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k]) => ok(k)).map(([k, v]) => [k, fn(v)]).filter(([, v]) => v !== null));
export const str = (v, n = 40) => (typeof v === 'string' ? v.slice(0, n) : '');
export const newSeed = (rng = Math.random) => 1 + Math.floor(rng() * 2147483000);
/** Mix numbers into one seed. */
export const hash = (...n) => { let h = 2166136261; for (const x of n) { h = Math.imul(h ^ (x | 0), 16777619); h ^= h >>> 13; } return (h >>> 0) % 2147483000 + 1; };
export const picker = (seed) => { const r = seeded(seed), pick = (l) => l[Math.floor(r() * l.length)]; return { r, pick }; };
/** Days and weeks by the player's own clock. */
export const dayOf = (now = Date.now()) => Math.floor((now - new Date(now).getTimezoneOffset() * 60000) / 864e5);
export const weekOf = (now = Date.now()) => Math.floor((dayOf(now) + 3) / 7);          // weeks start on Monday
export const weekEnds = (now = Date.now()) => ((weekOf(now) + 1) * 7 - 3) * 864e5 + new Date(now).getTimezoneOffset() * 60000 - now;
export const dayEnds = (now = Date.now()) => (dayOf(now) + 1) * 864e5 + new Date(now).getTimezoneOffset() * 60000 - now;
/** A lasting measure of strength that no reset takes away. Used where rivals are matched to you. */
export const prowess = (s) => s.cls.score * 0.5 + Math.sqrt(s.bestFloor) * 0.55;
