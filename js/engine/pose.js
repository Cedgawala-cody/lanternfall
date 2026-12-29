/* pose.js - the movement of every figure, as numbers. No drawing on screen happens here.
   A person is a set of loose parts (from art.js) that are turned and shifted into each frame,
   then outlined as one, so a swing keeps the same crisp pixels as the standing picture.
   Everyone else (monsters, pets, companions) is one picture that is bent row by row. */
import { figureParts } from './art.js';

export const FW = 88, FH = 64;                          // a person's frame; their 48x48 picture sits at the bottom centre
const OX = 28, OY = 32, INK = 0xff240f14;
const ORDER = ['back', 'halo', 'cloak', 'lamp', 'legB', 'legF', 'body', 'head', 'weapon', 'charm', 'arm'];

/* ================= Moves =================
   Each frame: [milliseconds, pose]. arm: degrees, negative is up and back, positive is down and forward.
   lean: how far the shoulders go ahead of the feet. lift: off the ground. legs: [back x, back y, front x, front y].
   smear: [from, to] degrees, the bright trail behind a weapon. hit marks the frame where the blow lands. */
const M = {
  idle: [[240, { arm: 0 }], [200, { arm: 1.5, bob: 0.4, cape: 0.6 }], [200, { arm: 4, bob: 1, cape: 1.2, lamp: 2 }], [260, { arm: 5, bob: 1, cape: 1, lamp: 3 }], [200, { arm: 3, bob: 0.6, cape: 0.4, lamp: 1 }], [200, { arm: 1, cape: 0, lamp: -1 }]],
  walk: [[90, { legs: [3, 0, -3, 0], arm: -6, bob: 1, lean: 1.5, cape: 2, lamp: 5 }], [90, { legs: [1, 0, -1, -3], arm: -2, lean: 1.5, cape: 2.6, lamp: 2 }], [90, { legs: [-2, 0, 2, -2], arm: 4, lean: 1.5, cape: 2, lamp: -3 }], [90, { legs: [-3, 0, 3, 0], arm: 8, bob: 1, lean: 1.5, cape: 2, lamp: -5 }], [90, { legs: [-1, -3, 1, 0], arm: 4, lean: 1.5, cape: 2.6, lamp: -2 }], [90, { legs: [2, -2, -2, 0], arm: -2, lean: 1.5, cape: 2, lamp: 3 }]],
  /* over the head and down */
  chop: [[70, { arm: -45, lean: -2, bob: 1, legs: [-1, 0, 1, 0], cape: -1 }], [110, { arm: -112, lean: -4, bob: 0, legs: [-2, 0, 2, 0], cape: -2, lamp: -8, head: [-1, 0] }], [45, { arm: -20, lean: 1, legs: [-2, 0, 3, -2], smear: [-112, -10], cape: 2 }], [55, { hit: 1, arm: 62, lean: 6, bob: 1, legs: [-3, 0, 5, 0], smear: [-70, 66], cape: 5, lamp: 10, head: [1, 1] }], [110, { arm: 84, lean: 6, bob: 2, legs: [-3, 0, 5, 0], cape: 3, lamp: 6, head: [1, 1] }], [80, { arm: 48, lean: 3, bob: 1, legs: [-1, 0, 3, 0], cape: 1 }], [60, { arm: 16, lean: 1 }]],
  /* from the ground up */
  rise: [[80, { arm: 58, lean: 2, bob: 2, legs: [-2, 0, 2, 0], cape: 1 }], [100, { arm: 98, lean: 3, bob: 3, legs: [-3, 0, 3, 0], cape: 2, lamp: 5, head: [1, 1] }], [45, { arm: 20, lean: 3, bob: 1, legs: [-2, 0, 4, 0], smear: [98, 10], cape: 3 }], [55, { hit: 1, arm: -58, lean: 2, bob: -1, legs: [-3, 0, 4, 0], smear: [70, -62], cape: 5, lamp: -10 }], [120, { arm: -84, lean: -1, bob: -1, legs: [-2, 0, 3, 0], cape: 3, lamp: -6, head: [0, -1] }], [80, { arm: -40, bob: 0, legs: [-1, 0, 1, 0], cape: 1 }], [60, { arm: -12 }]],
  /* straight ahead */
  stab: [[90, { arm: 30, push: -4, lean: -3, bob: 1, legs: [-2, 0, 1, 0], cape: -1 }], [90, { arm: 44, push: -7, lean: -4, bob: 2, legs: [-3, 0, 1, 0], cape: -2, lamp: -6 }], [40, { arm: 46, push: 3, lean: 4, bob: 1, legs: [-3, 0, 5, 0], line: 1, cape: 4 }], [70, { hit: 1, arm: 46, push: 10, lean: 7, bob: 1, legs: [-4, 0, 6, 0], line: 1, cape: 6, lamp: 9, head: [1, 0] }], [90, { arm: 42, push: 7, lean: 5, bob: 1, legs: [-3, 0, 5, 0], cape: 3 }], [80, { arm: 20, push: 1, lean: 2, legs: [-1, 0, 2, 0], cape: 1 }]],
  /* all the way round */
  whirl: [[70, { arm: 40, lean: 2, bob: 2, legs: [-2, 0, 2, 0] }], [45, { arm: -50, lean: 0, legs: [-2, 0, 2, 0], smear: [40, -60], cape: 3 }], [45, { arm: -140, lean: -3, lift: -2, legs: [-1, -1, 1, -1], smear: [-40, -145], cape: -4 }], [45, { arm: -230, lean: 0, lift: -4, legs: [1, -2, -1, -2], smear: [-130, -235], cape: 4 }], [45, { arm: -320, lean: 3, lift: -3, legs: [2, 0, -2, -2], smear: [-220, -325], cape: 5 }], [60, { hit: 1, arm: -300, lean: 6, bob: 1, legs: [-3, 0, 5, 0], smear: [-430, -300], cape: 5, lamp: 10 }], [110, { arm: -282, lean: 5, bob: 2, legs: [-3, 0, 5, 0], cape: 2, lamp: 5 }], [80, { arm: 24, lean: 2, legs: [-1, 0, 2, 0] }]],
  /* two quick cuts */
  flurry: [[60, { arm: -70, lean: -2, legs: [-1, 0, 1, 0] }], [45, { arm: 0, lean: 2, smear: [-80, 5], legs: [-2, 0, 3, 0], cape: 3 }], [70, { arm: 70, lean: 5, bob: 1, smear: [-20, 74], legs: [-3, 0, 4, 0], cape: 4, lamp: 7 }], [45, { arm: 10, lean: 4, smear: [72, 0], legs: [-3, 0, 4, 0], cape: 2 }], [60, { hit: 1, arm: -60, lean: 3, bob: -1, smear: [40, -66], legs: [-3, 0, 5, 0], cape: 5, lamp: -8 }], [100, { arm: -76, lean: 1, legs: [-2, 0, 3, 0], cape: 2 }], [70, { arm: -26, legs: [-1, 0, 1, 0] }]],
  /* weapon high, light gathers, then it is thrown forward */
  cast: [[90, { arm: -20, bob: 1, lean: -1 }], [90, { arm: -42, bob: 0, lean: -2, glow: 2, cape: 2, lamp: 4 }], [90, { arm: -46, bob: -1, lean: -2, glow: 4, cape: 3, lamp: 6, head: [0, -1] }], [45, { arm: 6, lean: 3, glow: 5, smear: [-46, 10], legs: [-2, 0, 3, 0], cape: -2 }], [90, { hit: 1, arm: 40, push: 4, lean: 5, glow: 3, legs: [-3, 0, 4, 0], cape: -4, lamp: 9 }], [90, { arm: 34, push: 2, lean: 3, glow: 1, legs: [-2, 0, 3, 0] }], [70, { arm: 12, lean: 1 }]],
  cheer: [[80, { bob: 3, arm: 20, legs: [-2, 0, 2, 0] }], [80, { lift: -4, arm: -40, legs: [-1, 0, 1, 0], cape: -3, lamp: -6 }], [100, { lift: -7, arm: -50, legs: [-3, -1, 3, -1], cape: -4, lamp: -9, head: [0, -1] }], [80, { lift: -4, arm: -44, legs: [-2, 0, 2, 0], cape: 2 }], [80, { bob: 3, arm: -30, legs: [-2, 0, 2, 0], cape: 4, lamp: 5 }], [80, { lift: -3, arm: -50, legs: [-1, 0, 1, 0], cape: -2 }], [80, { bob: 2, arm: -20, cape: 2 }], [70, { arm: 0 }]],
  hurt: [[60, { lean: -5, arm: -18, bob: 1, legs: [-2, 0, 1, 0], head: [-2, 0], cape: 4, lamp: -10 }], [90, { lean: -3, arm: -8, bob: 1, legs: [-2, 0, 1, 0], head: [-1, 0], lamp: -5 }], [60, { lean: -1 }]],
};
/** How each kind of weapon is used. Seeds make people prefer one of their moves. */
const POLE = /spear|trident|lance|pike|halberd|glaive|umbrella|broom|fork/, MAGIC = /staff|wand|rod|orb|scepter|sceptre|tome|guitar|crook/, HEAVY = /axe|hammer|mace|great|maul|pan|pick|scythe|saw/;
export function movesFor(shape = 'sword') { return MAGIC.test(shape) ? ['cast', 'cast', 'whirl', 'chop'] : POLE.test(shape) ? ['stab', 'whirl', 'stab', 'chop'] : HEAVY.test(shape) ? ['chop', 'whirl', 'rise', 'chop'] : ['chop', 'rise', 'flurry', 'whirl', 'stab']; }
export const isMagic = (shape = '') => MAGIC.test(shape);
export const MOVES = M;
export const lengthOf = (name, table = M) => table[name].reduce((n, f) => n + f[0], 0);
/** When the blow of a move lands, in milliseconds. */
export function strikeAt(name) { let t = 0; for (const [ms, p] of M[name]) { if (p.hit) return t; t += ms; } return t / 2; }
export function frameAt(name, t, loop, table = M) { const f = table[name], all = lengthOf(name, table); if (t >= all && !loop) return -1; t %= all; for (let i = 0; i < f.length; i++) { if (t < f[i][0]) return i; t -= f[i][0]; } return f.length - 1; }

const pack = (c) => (c ? ((c[3] ?? 255) << 24 | c[2] << 16 | c[1] << 8 | c[0]) >>> 0 : 0);
/** The loose parts of one figure, ready to pose. */
export function rig(look, tier, glow = [255, 255, 255]) {
  const cut = figureParts(look, tier), parts = [];
  for (const name of ORDER) {
    const d = Uint32Array.from(cut[name], pack); let x0 = FW, y0 = FH, x1 = -1, y1 = -1;
    for (let i = 0; i < d.length; i++) if (d[i]) { const x = i % FW, y = (i / FW) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 >= 0) parts.push({ name, d, x0, y0, x1, y1 });
  }
  /* the far end of the weapon: where glows sit and how wide a trail is */
  const w = parts.find((p) => p.name === 'weapon'), sx = OX + 17.5, sy = OY + 18.5; let reach = 14, ang = -0.85;
  if (w) for (let y = w.y0; y <= w.y1; y++) for (let x = w.x0; x <= w.x1; x++) if (w.d[y * FW + x]) { const r = Math.hypot(x - sx, y - sy); if (r > reach && y < sy) { reach = r; ang = Math.atan2(y - sy, x - sx); } }
  return { parts, reach: Math.min(32, reach + 3), ang, glow };
}
const RAD = Math.PI / 180;
/** One frame of a person, as packed pixels. */
export function posed(r, name, i) {
  const o = M[name][i][1], out = new Uint32Array(FW * FH), { arm = 0, lean = 0, bob = 0, lift = 0, cape = 0, lamp = 0, push = 0, legs = [0, 0, 0, 0], head = [0, 0] } = o, foot = OY + 28, sx = OX + 17.5, sy = OY + 18.5;
  for (const p of r.parts) {
    const n = p.name, leg = n === 'legB' ? 0 : n === 'legF' ? 2 : -1, swing = n === 'weapon' || n === 'arm', up = Math.round(bob) + lift, turn = swing ? -arm * RAD : n === 'lamp' ? -lamp * RAD : 0, C = Math.cos(turn), S = Math.sin(turn), px = swing ? sx : OX + 5, py = swing ? sy : OY + 22, hang = n === 'cloak' || n === 'back';
    const reach = turn ? 34 : 10; const X0 = Math.max(0, Math.floor(Math.min(p.x0, turn ? px : FW) - reach)), X1 = Math.min(FW - 1, Math.max(p.x1, turn ? px : 0) + reach), Y0 = Math.max(0, Math.floor(p.y0 - reach)), Y1 = Math.min(FH - 1, p.y1 + reach);
    for (let y = Y0; y <= Y1; y++) for (let x = Math.floor(X0); x <= X1; x++) {
      let u, v;
      if (leg >= 0) { v = y - legs[leg + 1] - lift; const k = (v - OY - 23) / 6; u = x - Math.round(legs[leg] * Math.max(0, Math.min(1, k))) - (k < 0.4 ? Math.round(lean * 0.15) : 0); if (bob > 0.5 && v < OY + 25) v -= Math.min(1, Math.round(bob)); }
      else {
        v = y - up; u = x - Math.round(lean * Math.max(0, foot - v) / 24);
        if (n === 'head' || n === 'halo') { u -= head[0]; v -= head[1]; }
        if (hang) u += Math.round(cape * Math.max(0, v - OY - 12) / 15);
        if (swing) u -= n === 'arm' ? Math.round(push * 0.5) : push;
        if (turn) { const a = u + 0.5 - px, b = v + 0.5 - py; u = Math.floor(px + a * C - b * S); v = Math.floor(py + a * S + b * C); }
      }
      if (u < p.x0 || u > p.x1 || v < p.y0 || v > p.y1) continue;
      const c = p.d[v * FW + u]; if (c) out[y * FW + x] = c;
    }
  }
  outline(out, FW, FH);
  const cx = sx + lean * 0.5 + push, cy = sy + bob + lift, [gr, gg, gb] = r.glow, put = (x, y, a, white) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= FW || y >= FH) return; const at = y * FW + x; if (a < 1 && out[at] && (out[at] >>> 24) === 255 && !white) return; out[at] = (Math.round(a * 255) << 24 | (white ? 255 : gb) << 16 | (white ? 255 : gg) << 8 | (white ? 255 : gr)) >>> 0; };
  if (o.smear) { const [a0, a1] = o.smear, n = 60; for (let k = 0; k <= n; k++) { const f = k / n, a = r.ang + (a0 + (a1 - a0) * f) * RAD, w = f * r.reach * 0.62; for (let j = 0; j < w; j += 0.7) put(cx + Math.cos(a) * (r.reach - j), cy + Math.sin(a) * (r.reach - j), 0.3 + f * 0.7, j < 2.4 && f > 0.25); } }
  if (o.line) for (let k = 4; k < r.reach + 6; k++) { const a = r.ang + arm * RAD; for (const s of [-3, 3]) if ((k * 7 + s) % 5) put(cx - 8 + Math.cos(a) * k - Math.sin(a) * s, cy + Math.sin(a) * k + Math.cos(a) * s, 0.7, k % 3 === 0); }
  if (o.glow) { const a = r.ang + arm * RAD, x = cx + Math.cos(a) * (r.reach - 2), y = cy + Math.sin(a) * (r.reach - 2), g = o.glow; for (let j = -g; j <= g; j++) for (let k = -g; k <= g; k++) if (Math.hypot(j, k) <= g) put(x + k, y + j, 0.55, Math.hypot(j, k) < g * 0.45); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let k = g; k < g + 3; k++) put(x + dx * k, y + dy * k, 0.9, true); }
  return out;
}
function outline(d, W, H) {
  const s = d.slice(), at = (x, y) => (x >= 0 && y >= 0 && x < W && y < H ? s[y * W + x] : 0);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!s[y * W + x] && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) d[y * W + x] = INK;
}

/* ================= One-picture creatures =================
   Each kind moves its own way. Returned numbers: sx, sy stretch; lean; lift; flap (how folded the outer
   parts are); wave [size, frequency, phase]; legs (scissor step at the feet). */
const KIND = { slime: 'jelly', mushroom: 'jelly', toad: 'jelly', bat: 'flap', moth: 'flap', dragon: 'flap', owl: 'flap', book: 'flap', wisp: 'flame', skull: 'drift', eye: 'drift', moon: 'drift', serpent: 'wave', kraken: 'wave', hydra: 'wave', fox: 'pet', crab: 'crab', beetle: 'crab' };
export const kindOf = (art) => KIND[art] || (art === 'pet' ? 'pet' : 'stomp');
const TAU = Math.PI * 2, sin = Math.sin;
const REST = {
  jelly: (t) => { const s = sin(t * TAU); return { sy: 1 + s * 0.1, sx: 1 - s * 0.09, lift: Math.max(0, s) * 1.2 }; },
  flap: (t) => ({ flap: 0.8 + 0.2 * Math.cos(t * TAU * 2), lift: 3 + sin(t * TAU * 2 + 0.6) * 1.6, sy: 1 + sin(t * TAU) * 0.02 }),
  flame: (t) => ({ wave: [1.5, 0.32, t * TAU], sy: 1 + sin(t * TAU * 2) * 0.05, lift: 1 + sin(t * TAU) }),
  drift: (t) => ({ lift: 3 + sin(t * TAU) * 2, lean: sin(t * TAU + 1) * 1.2 }),
  wave: (t) => ({ wave: [1.3, 0.26, t * TAU], sy: 1 + sin(t * TAU) * 0.04 }),
  crab: (t) => ({ lean: sin(t * TAU) * 1.4, sy: 1 + Math.abs(sin(t * TAU)) * 0.05, legs: sin(t * TAU * 2) * 1.2 }),
  pet: (t) => ({ sy: 1 + sin(t * TAU) * 0.035, lean: sin(t * TAU + 0.8) * 0.5 }),
  stomp: (t) => ({ sy: 1 + sin(t * TAU) * 0.045, sx: 1 - sin(t * TAU) * 0.025, lean: sin(t * TAU + 0.7) * 1.1 }),
};
export const RESTS = 8;
const ONCE = {
  attack: [[70, { sy: 0.9, sx: 1.05, lean: 2 }], [110, { sy: 0.78, sx: 1.14, lean: 4 }], [50, { sy: 1.16, sx: 0.92, lean: -4, lift: 5 }], [80, { hit: 1, sy: 0.92, sx: 1.16, lean: -8, lift: 1 }], [80, { sy: 0.94, sx: 1.08, lean: -5 }], [70, { sy: 1.03, lean: -2 }]],
  hurt: [[55, { sy: 0.9, sx: 1.06, lean: 6, white: 0.35 }], [60, { sy: 0.95, sx: 1.02, lean: 4 }], [60, { sy: 1.04, sx: 0.98, lean: -1.5 }]],
  land: [[60, { sy: 1.2, sx: 0.86, lift: 14 }], [50, { sy: 1.16, sx: 0.9, lift: 6 }], [70, { sy: 0.68, sx: 1.24 }], [60, { sy: 0.86, sx: 1.1 }], [60, { sy: 1.1, sx: 0.95 }], [50, { sy: 0.98 }]],
  stagger: [[60, { lean: 7, sy: 0.9, white: 0.8 }], [55, { lean: 4, sy: 0.96 }], [60, { lean: 9, sy: 0.86, sx: 1.05, white: 0.8 }], [55, { lean: 6, sy: 0.92 }], [70, { lean: 10, sy: 0.8, sx: 1.08, white: 1 }], [400, { lean: 9, sy: 0.78, sx: 1.1, white: 0.5 }]],
  leap: [[70, { sy: 0.84, sx: 1.08 }], [80, { sy: 1.1, sx: 0.96, lift: 6, lean: -3 }], [80, { sy: 1.02, lift: 7, lean: -4 }], [70, { hit: 1, sy: 0.88, sx: 1.1, lift: 0, lean: -2 }], [70, { sy: 1.04 }]],
};
const WALKS = 6;
for (let i = 0; i < WALKS; i++) (ONCE.walk ??= []).push([75, { legs: sin(i / WALKS * TAU) * 4, lift: Math.abs(sin(i / WALKS * TAU)) * 1.6, lean: -1 }]);
export const BEATS = ONCE;
export const sizeOf = (w, h) => [Math.ceil(w * 1.7), Math.ceil(h * 1.5)];
/** One frame of a creature. src: { w, h, d } packed pixels. */
export function bent(src, kind, name, i) {
  const { w, h, d } = src, [W, H] = sizeOf(w, h), k = h / 32, o = name === 'idle' ? REST[kind](i / RESTS) : ONCE[name][i][1];
  const { sx = 1, sy = 1, lean = 0, lift = name === 'idle' ? 0 : kind === 'flap' || kind === 'drift' ? 3 : 0, flap = 1, wave, legs = 0, white = 0 } = o, out = new Uint32Array(W * H), core = w * 0.17;
  for (let Y = 0; Y < H; Y++) {
    const v = (H - Y - 0.5 - lift * k) / sy; if (v < 0 || v >= h) continue; const row = (h - 1 - Math.floor(v)) * w, off = lean * k * (v / h) + (wave ? sin(v * wave[1] / k + wave[2]) * wave[0] * k * (0.35 + 0.65 * v / h) : 0), low = legs && v < h * 0.27 ? (1 - v / (h * 0.27)) * legs * (h / 48) : 0;
    for (let X = 0; X < W; X++) {
      let u = (X + 0.5 - W / 2 - off) / sx;
      if (low) u -= (Math.floor((u + w / 2) / (w * 0.115)) % 2 ? 1 : -1) * low;
      if (flap < 1) { const a = Math.abs(u); if (a > core) u = Math.sign(u) * (core + (a - core) / flap); }
      const c = Math.floor(u + w / 2); if (c < 0 || c >= w) continue; let p = d[row + c]; if (!p) continue;
      if (white && (p & 0xffffff) !== (INK & 0xffffff)) { const m = (s) => { const q = p >>> s & 255; return Math.round(q + (255 - q) * white); }; p = (p & 0xff000000 | m(16) << 16 | m(8) << 8 | m(0)) >>> 0; }
      out[Y * W + X] = p;
    }
  }
  return out;
}
