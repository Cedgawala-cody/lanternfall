/* crest.js - what a guild crest is made of. A crest is a colour plus a short word: either one symbol ("lantern")
   or "~" and thirteen letters for everything chosen in the crest maker. Only ever ADD to the end of these lists,
   because the letters are positions in them. */
import { EMBLEMS } from './guild.js';

export const SYMBOLS = [...EMBLEMS, 'swords', 'skull', 'dragon', 'wolf', 'cat', 'owl', 'bear', 'snake', 'rabbit', 'phoenix', 'fox', 'whale', 'spider', 'bat', 'sun', 'snow', 'wave', 'mountain', 'anchor', 'wings', 'rose', 'mushroom', 'axe', 'helm', 'castle', 'potion', 'dice', 'ghost', 'pumpkin', 'cherry', 'ship', 'tent',
  'moon', 'bolt', 'fish', 'paw', 'egg', 'tree', 'hook', 'chest', 'pick', 'clover', 'pearls', 'quartz', 'hammer', 'hearts', 'gems', 'embers', 'flag', 'scroll', 'mug', 'hat', 'heart', 'star', 'glimmer', 'comets', 'herb', 'gift'];
export const SHAPES = ['Shield', 'Round', 'Square', 'Swallowtail', 'Pennant', 'Hexagon', 'Diamond', 'Kite', 'Knight', 'Ornate', 'Seal', 'Arch'];
export const PATTERNS = ['Plain', 'Halves', 'Split', 'Quarters', 'Slanted', 'Pillars', 'Bars', 'Checks', 'Cross', 'Saltire', 'Chevron', 'Sunburst', 'Dots', 'Rim', 'Fade', 'Waves', 'Scales', 'Night sky'];
export const FRAMES = [['Gold', '#ffd257'], ['Silver', '#d5deea'], ['Bronze', '#c98350'], ['Black', '#2a2440'], ['Ivory', '#fff3d6'], ['Ruby', '#ff5c6e'], ['Emerald', '#5fd38a'], ['Sapphire', '#5a9dff'], ['Amethyst', '#b98aff'], ['Rose', '#ff9cc8'], ['Aqua', '#6fe6e0'], ['Ember', '#ff9a4d'], ['None', '']];
export const TINTS = [['As it is', ''], ['Gold', '#ffc94d'], ['Silver', '#cfd8e6'], ['White', '#ffffff'], ['Black', '#3a3352'], ['Red', '#f0525f'], ['Orange', '#ff9646'], ['Green', '#66cc66'], ['Aqua', '#5fd8d0'], ['Blue', '#5b97f5'], ['Purple', '#a878f0'], ['Pink', '#ff8fc0']];
const LISTS = { shape: SHAPES, pattern: PATTERNS, frame: FRAMES, tint: TINTS };
export const PLAIN = { symbol: 'lantern', shape: 0, pattern: 0, frame: 0, tint: 0, color2: '#2f2a55' };

/** Letters to parts, or null when they mean nothing. */
export function readCrest(e) {
  if (typeof e !== 'string') return null; if (EMBLEMS.includes(e)) return { ...PLAIN, symbol: e };
  const m = /^~([0-9a-z]{2})([0-9a-z])([0-9a-z])([0-9a-z])([0-9a-z])([0-9a-f]{6})$/.exec(e); if (!m) return null;
  const n = m.slice(1, 6).map((x) => parseInt(x, 36)), out = { symbol: SYMBOLS[n[0]], shape: n[1], pattern: n[2], frame: n[3], tint: n[4], color2: `#${m[6]}` };
  return out.symbol && Object.keys(LISTS).every((k) => LISTS[k][out[k]] !== undefined) ? out : null;
}
export function packCrest(c) {
  const d = { ...PLAIN, ...c }; if (EMBLEMS.includes(d.symbol) && !d.shape && !d.pattern && !d.frame && !d.tint) return d.symbol;
  return `~${SYMBOLS.indexOf(d.symbol).toString(36).padStart(2, '0')}${[d.shape, d.pattern, d.frame, d.tint].map((x) => x.toString(36)).join('')}${d.color2.slice(1).toLowerCase()}`;
}
/** Safe to use, whoever sent it. */
export const okCrest = (e, other = EMBLEMS[0]) => (readCrest(e) ? e : other);
const hex = (h, s, l) => { const f = (n) => { const k = (n + h / 30) % 12, v = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(255 * v).toString(16).padStart(2, '0'); }; return `#${f(0)}${f(8)}${f(4)}`; };
export function randomCrest(rng = Math.random) {
  const n = (l) => Math.floor(rng() * l.length), h = rng() * 360, h2 = h + [30, 150, 180, 210, 330][Math.floor(rng() * 5)];
  return { color: hex(h, 0.45 + rng() * 0.3, 0.38 + rng() * 0.18), emblem: packCrest({ symbol: SYMBOLS[n(SYMBOLS)], shape: n(SHAPES), pattern: n(PATTERNS), frame: n(FRAMES), tint: rng() < 0.55 ? 0 : n(TINTS), color2: hex(h2 % 360, 0.35 + rng() * 0.35, 0.22 + rng() * 0.3) }) };
}
