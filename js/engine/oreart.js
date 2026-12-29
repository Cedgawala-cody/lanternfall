/* oreart.js - stones and gems, drawn from their description, and the walls they come out of. */
import { Px, mix, dark, lite, css } from './art.js';
import { seeded } from '../config/bosses.js';
const hsl = (h, s, l) => { h = ((h % 360) + 360) % 360; s /= 100; l /= 100; const f = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return [f(0), f(8), f(4)]; };
const FORM = {
  rock(p, c, r) { p.poly([[4, 19], [6, 9 + r() * 3], [13, 5 + r() * 3], [22, 7], [27, 14], [25, 21], [12, 23]], c); for (let i = 0; i < 6; i++) p.rect(8 + r() * 14, 9 + r() * 10, 2.4, 1.6, i % 2 ? dark(c, 0.3) : lite(c, 0.35), true); },
  nugget(p, c, r) { p.ell(12, 14, 8, 7, c).ell(20, 16, 6, 5.4, c).ell(16, 9, 5, 4, c).ell(10, 11, 2.4, 1.6, lite(c, 0.7), true).ell(19, 14, 1.8, 1.2, lite(c, 0.7), true).ell(15 + r() * 3, 19, 3, 1.4, dark(c, 0.3), true); },
  crystal(p, c, r) { for (const [x, y, w, t] of [[8, 22, 6, 9 + r() * 3], [22, 22, 6, 10 + r() * 3], [15, 23, 8, 2]]) p.poly([[x - w / 2, y], [x - w / 2, t + 5], [x, t], [x + w / 2, t + 5], [x + w / 2, y]], c).poly([[x - w / 2 + 1, y - 1], [x - w / 2 + 1, t + 5], [x, t + 1], [x, y - 1]], lite(c, 0.5), false); },
  gem(p, c) { p.poly([[8, 5], [22, 5], [28, 12], [15, 24], [2, 12]], c).poly([[10, 6.4], [20, 6.4], [21, 11], [9, 11]], lite(c, 0.6), false).poly([[9, 12], [15, 12], [15, 22]], lite(c, 0.3), false).poly([[21, 12], [26, 12], [16, 22]], dark(c, 0.3), false); },
  cluster(p, c, r) { p.ell(15, 21, 12, 4, '#5a5068'); for (const x of [7, 12, 18, 23]) { const t = 4 + r() * 8; p.poly([[x - 3, 21], [x - 2.6 + (x - 15) * 0.2, t + 4], [x + (x - 15) * 0.3, t], [x + 3 + (x - 15) * 0.2, t + 4], [x + 3, 21]], c).line(x - 1, 19, x - 0.6 + (x - 15) * 0.25, t + 4, 1, lite(c, 0.7)); } },
  geode(p, c) { p.ell(15, 14, 13, 11, '#5a5068').ell(15, 14, 10.4, 8.6, c, true).ell(15, 14, 7, 5.6, lite(c, 0.45), true).ell(15, 14, 3, 2.4, '#ffffff', true); for (const [x, y] of [[9, 9], [21, 10], [20, 19], [9, 18]]) p.poly([[x, y - 2.4], [x + 2, y], [x, y + 2.4], [x - 2, y]], lite(c, 0.7), false); },
};
const cache = new Map();
export function orePic(o, rarityColor = null) { const key = `${o.key}|${rarityColor}`; if (cache.has(key)) return cache.get(key); const p = new Px(31, 28), c = hsl(o.hue, o.sat, o.tier ? 58 : 50); FORM[o.form](p, c, seeded(o.seed)); p.outline(); if (o.tier >= 3 && rarityColor) p.outline(rarityColor); const u = p.url(); cache.set(key, u); return u; }
export const oreColor = (o) => css(hsl(o.hue, o.sat, 62));
export function stone(l) { return { wall: hsl(l.hue, 20, 32), deep: hsl(l.hue + 10, 24, 12), back: hsl(l.hue + 14, 22, 18), light: hsl(l.hue, 24, 46), glint: hsl(l.hue + 160, 70, 70) }; }
/** The tunnel behind the miner: back wall, beams, floor and rails. */
export function paintTunnel(ctx, W, H, l, depth, floor) {
  const m = stone(l), r = seeded(l.i * 97 + depth % 7 + 3), box = (x, y, w, h, c) => { ctx.fillStyle = typeof c === 'string' ? c : css(c); ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  box(0, 0, W, H, m.back); for (let i = 0; i < W * H / 260; i++) { const x = r() * W, y = r() * floor, w = 4 + r() * 12; box(x, y, w, 2 + r() * 4, r() < 0.5 ? mix(m.back, m.deep, 0.5) : mix(m.back, m.wall, 0.35)); }
  for (let x = 0; x < W; x += 3) { const t = 8 + Math.sin(x * 0.07 + l.i) * 5 + r() * 5; box(x, 0, 3, t, m.deep); if (r() < 0.12) for (let k = 0; k < 6; k++) box(x + k / 3, t + k * 2, 3 - k / 2.4, 2, m.deep); }
  for (let x = 10; x < W * 0.66; x += 74) { box(x, 14, 7, floor - 14, '#17112b'); box(x + 1, 14, 5, floor - 14, '#7c5638'); box(x + 1, 14, 2, floor - 14, '#a8774a'); } box(0, 12, W, 8, '#17112b'); box(0, 13, W, 6, '#8a5f3c'); box(0, 13, W, 2, '#b98a55');
  box(0, floor, W, H - floor, m.deep); for (let i = 0; i < W * (H - floor) / 90; i++) box(r() * W, floor + r() * (H - floor), 3 + r() * 9, 2, mix(m.deep, m.wall, r() * 0.45)); box(0, floor, W, 2, m.light); for (let x = 0; x < W; x += 9) box(x, floor + 5, 5, 2, '#5d3f2a'); box(0, floor + 3, W, 1, '#8f98b3');
}
/** The rock face to be broken: a lump with facets, coloured by what kind of wall it is. */
export function rockPic(l, depth, kind, size) {
  const S = size, p = new Px(S, S), r = seeded(depth * 131 + 7), m = stone(l), c = kind === 'crystal' ? hsl(l.hue + 160, 55, 52) : m.wall, bumps = Array.from({ length: 9 }, () => 0.86 + r() * 0.16);
  const edge = (a) => { const q = ((a + Math.PI) / 6.2832) * 9, i = Math.floor(q) % 9; return bumps[i] + (bumps[(i + 1) % 9] - bumps[i]) * (q % 1); };
  p.fill((x, y) => Math.hypot((x - S / 2) / (S / 2), (y - S / 2) / (S / 2)) < edge(Math.atan2(y - S / 2, x - S / 2)), (x, y) => { const f = Math.sin(x * 0.22 + Math.floor(y / 9) * 2.1) + Math.sin(y * 0.3 + Math.floor(x / 11) * 1.7), t = (x + y) / (2 * S); return f > 0.8 ? lite(c, 0.22) : f < -0.9 ? dark(c, 0.3) : t < 0.32 ? lite(c, 0.12) : t > 0.66 ? dark(c, 0.22) : c; }, 0, 0, S, S);
  const n = { rock: 5, vein: 16, crystal: 12 }[kind]; for (let i = 0; i < n; i++) { const a = r() * 6.28, d = r() * S * 0.34, x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d, g = kind === 'vein' ? '#ffc94d' : m.glint, k = kind === 'crystal' ? 4 : 2.2; p.poly([[x, y - k * 1.5], [x + k, y], [x, y + k * 1.5], [x - k, y]], g, false).rect(x - 0.6, y - k * 0.6, 1, 1, '#ffffff', true); }
  return p.outline().url();
}
