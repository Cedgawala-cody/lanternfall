/* cropart.js - every plant in three sizes: a sprout, half grown, and ripe. */
import { Px, dark, lite } from './art.js';
import { seeded } from '../config/bosses.js';
const hsl = (h, s, l) => { h = ((h % 360) + 360) % 360; s /= 100; l /= 100; const f = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return [f(0), f(8), f(4)]; };
const G = '#5fae4a', G2 = '#3f8a3c';
const leaf = (p, x, y, x2, y2, c = G) => p.poly([[x, y], [(x + x2) / 2 - (y2 - y) * 0.25, (y + y2) / 2 + (x2 - x) * 0.25], [x2, y2], [(x + x2) / 2 + (y2 - y) * 0.25, (y + y2) / 2 - (x2 - x) * 0.25]], c);
const FORM = {
  root(p, c, r, full) { for (const [x, y] of [[8, 12], [12, 8], [16, 9], [20, 13]]) leaf(p, 14, 26, x, y, x % 8 ? G : G2); if (full) p.poly([[9, 24], [19, 24], [14, 34]], c).rect(10, 25, 5, 1, lite(c, 0.5), true); },
  bush(p, c, r, full) { p.ell(14, 24, 10, 8, G).ell(8, 27, 6, 5, G2).ell(20, 27, 6, 5, G2); if (full) for (const [x, y] of [[8, 21], [15, 18], [20, 23], [12, 27], [18, 29], [6, 28]]) p.ell(x, y, 2.6, 2.6, c).rect(x - 1, y - 1.6, 1, 1, '#ffffff', true); },
  flower(p, c, r, full) { p.line(14, 32, 14, 14, 2, G2); leaf(p, 14, 28, 5, 21); leaf(p, 14, 26, 23, 19); if (full) { for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; p.ell(14 + Math.cos(a) * 5.4, 10 + Math.sin(a) * 5.4, 3.4, 3.4, c); } p.ell(14, 10, 3.4, 3.4, dark(c, 0.45)); } else p.ell(14, 13, 2.6, 3.4, G); },
  stalk(p, c, r, full) { p.line(14, 33, 14, 5, 2.4, G2); for (const [x, y, y0] of [[4, 14, 22], [24, 11, 19], [5, 22, 29], [23, 20, 27]]) leaf(p, 14, y0, x, y); if (full) p.ell(18, 15, 3, 6, c).ell(9, 20, 3, 6, c).line(17, 11, 17, 19, 1, lite(c, 0.5)).line(8, 16, 8, 24, 1, lite(c, 0.5)); },
  gourd(p, c, r, full) { p.line(4, 31, 24, 31, 2, G2); leaf(p, 6, 31, 2, 22); leaf(p, 22, 31, 26, 21); if (full) p.ell(14, 25, 10, 8, c).ell(14, 25, 4.4, 7.6, lite(c, 0.25), true).ell(9, 22, 1.6, 2.4, lite(c, 0.6), true).line(14, 17, 16, 13, 2, G2); else leaf(p, 14, 31, 13, 20); },
  tree(p, c, r, full) { p.line(14, 34, 14, 18, 4, '#8a5f3c'); p.ell(14, 11, 11, 9.6, full ? dark(G, 0.12) : G).ell(8, 14, 6, 5, G2).ell(20, 14, 6, 5, G2); if (full) for (const [x, y] of [[8, 8], [15, 5], [20, 10], [12, 13], [6, 15], [18, 16]]) p.ell(x, y, 2.8, 2.8, c).rect(x - 1, y - 1.6, 1, 1, '#ffffff', true); },
  shroom(p, c, r, full) { p.rect(11, 20, 6, 13, '#efe0c4').ell(14, full ? 18 : 22, full ? 11 : 6, full ? 8 : 5, c); p.rect(3, full ? 21 : 25, 22, 1, dark(c, 0.4), true); if (full) for (const [x, y] of [[8, 15], [15, 13], [20, 17]]) p.ell(x, y, 2, 1.6, '#fff4df', true); },
  vine(p, c, r, full) { p.line(8, 33, 8, 6, 1.6, '#a8703f').line(20, 33, 20, 6, 1.6, '#a8703f').line(8, 28, 20, 18, 1.8, G2).line(20, 18, 8, 10, 1.8, G2); leaf(p, 12, 25, 4, 18); leaf(p, 16, 14, 25, 9); if (full) for (const [x, y] of [[12, 27], [18, 22], [10, 15], [17, 12]]) p.ell(x, y, 3, 3.4, c).rect(x - 1, y - 2, 1, 1, '#ffffff', true); },
  cactus(p, c, r, full) { p.line(14, 33, 14, 12, 8, G).line(5, 24, 5, 17, 4, G).line(5, 24, 12, 25, 3.4, G).line(23, 21, 23, 14, 4, G).line(23, 21, 16, 22, 3.4, G); for (const [x, y] of [[12, 16], [16, 21], [12, 27]]) p.rect(x, y, 1, 2, '#d8f0b0', true); if (full) for (const [x, y] of [[14, 8], [5, 13], [23, 10]]) p.ell(x, y, 3.4, 3, c).rect(x - 1, y - 1.4, 1, 1, '#ffffff', true); },
};
const cache = new Map();
/** step: 0 sprout, 1 half grown, 2 ripe. */
export function cropPic(c, rarityColor = null, step = 2) { const key = `${c.i}|${step}|${rarityColor}`; if (cache.has(key)) return cache.get(key); const p = new Px(28, 36); if (step === 0) { p.line(14, 34, 14, 28, 1.6, G2); leaf(p, 14, 30, 8, 25); leaf(p, 14, 30, 20, 25); } else FORM[c.form](p, hsl(c.hue, c.sat, 58), seeded(c.seed), step === 2); p.outline(); if (step === 2 && c.tier >= 4 && rarityColor) p.outline(rarityColor); const u = p.url(); cache.set(key, u); return u; }
/** Sky, hills, fence and grass. */
export function paintField(ctx, W, H, y0) {
  const r = seeded(77), box = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }, sky = ['#5aa6e0', '#74b8e8', '#94caee', '#b6dcf2', '#d8ecf2']; sky.forEach((c, i) => box(0, y0 * i / 5, W, y0 / 5 + 1, c));
  box(W * 0.78, y0 * 0.2, 16, 16, '#fff3b8'); box(W * 0.78 - 2, y0 * 0.2 + 2, 20, 12, '#fff3b8'); for (let i = 0; i < 5; i++) { const x = (i * 83 + 20) % W, y = 14 + (i * 29) % (y0 * 0.45); box(x, y, 26, 5, '#ffffff'); box(x + 5, y - 3, 14, 4, '#ffffff'); }
  for (let x = 0; x < W; x++) { const t = y0 - 10 - Math.sin(x * 0.025) * 7 - Math.sin(x * 0.06 + 1) * 3; box(x, t, 1, H, '#7cc46a'); } box(0, y0, W, H, '#5fae4a'); for (let i = 0; i < W * (H - y0) / 60; i++) box(r() * W, y0 + r() * (H - y0), 2, 1, r() < 0.5 ? '#6fc058' : '#519c40');
  for (let x = 4; x < W; x += 15) { box(x, y0 - 10, 4, 14, '#17112b'); box(x + 1, y0 - 9, 2, 12, '#e8d2a8'); } box(0, y0 - 6, W, 2, '#e8d2a8'); box(0, y0 - 1, W, 2, '#cdb387');
}
