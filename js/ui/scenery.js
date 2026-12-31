/* scenery.js - what stands around in fishing, mining and garden mode: trees, reeds, lamps, a cottage, light and shadow.
   still...() paints once into the backdrop, live...() paints a few moving things every frame. Sizes are in scene pixels. */
import { css, mix, dark, lite } from '../engine/art.js';
import { seeded } from '../config/bosses.js';

const INK = '#17112b';
const tool = (c) => ({
  box(x, y, w, h, col) { c.fillStyle = typeof col === 'string' ? col : css(col); c.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); },
  /** A blob made of rows, lit from the upper left. */
  blob(x, y, rx, ry, col, light = 0.22, shade = 0.28) { for (let j = -ry; j <= ry; j++) { const w = rx * Math.sqrt(Math.max(0, 1 - (j / ry) ** 2)); if (w < 0.6) continue; this.box(x - w, y + j, w * 2, 1, j > ry * 0.35 ? dark(col, shade) : col); if (j < 0) this.box(x - w * 0.8, y + j, w * 0.8, 1, lite(col, light)); } },
  glow(x, y, r, rgb, a) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.fillRect(Math.round(x - r), Math.round(y - r), Math.round(r * 2), Math.round(r * 2)); },
  shade(x, y, w, h, stops) { const g = c.createLinearGradient(0, y, 0, y + h); stops.forEach(([p, col]) => g.addColorStop(p, col)); c.fillStyle = g; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); },
});
function vignette(c, W, H, a) { const g = c.createRadialGradient(W / 2, H * 0.46, Math.min(W, H) * 0.42, W / 2, H * 0.5, Math.hypot(W, H) * 0.58); g.addColorStop(0, 'rgba(10,6,40,0)'); g.addColorStop(1, `rgba(10,6,40,${a})`); c.fillStyle = g; c.fillRect(0, 0, W, H); }
const pine = (T, x, y, h, col) => { T.box(x - 1, y - 3, 2, 4, '#4a3324'); for (let i = 0; i < h; i++) { const w = 1 + (i % 5) * 0.9 + i * 0.22; T.box(x - w, y - 3 - h + i, w * 2, 1, i % 5 > 2 ? dark(col, 0.2) : col); T.box(x - w, y - 3 - h + i, w * 0.7, 1, lite(col, 0.16)); } };
const tree = (T, x, y, s, col) => { T.box(x - 1.5, y - s * 0.8, 3, s * 0.8, '#6b4830'); T.box(x + 0.5, y - s * 0.8, 1, s * 0.8, '#4a3020'); T.blob(x + s * 0.32, y - s * 0.95, s * 0.44, s * 0.36, dark(col, 0.1)); T.blob(x - s * 0.34, y - s, s * 0.42, s * 0.36, col); T.blob(x, y - s * 1.34, s * 0.5, s * 0.42, lite(col, 0.06)); };
const rock = (T, x, y, w, col) => { T.blob(x, y, w + 1, w * 0.62 + 1, INK, 0, 0); T.blob(x, y, w, w * 0.62, col, 0.3, 0.35); };
const reed = (T, x, y, h, col, head) => { for (let i = 0; i < h; i++) T.box(x + Math.round((i / h) ** 2 * 3), y - i, 1, 1, i > h * 0.6 ? lite(col, 0.18) : col); if (head) { T.box(x + 2, y - h - 4, 2, 6, '#7a4a2a'); T.box(x + 2, y - h - 4, 1, 6, '#a8703f'); } };
const lamp = (T, x, y) => { T.box(x - 3, y, 7, 8, INK); T.box(x - 2, y + 1, 5, 6, '#ffcf5a'); T.box(x - 1, y + 2, 3, 4, '#fff6d0'); T.box(x - 2, y - 2, 5, 2, '#5d3f2a'); T.box(x - 3, y + 7, 7, 1, '#5d3f2a'); };

/* ---------- At the water ---------- */
/** Behind the hills: a second row of mountains. Drawn before the hills are, so it takes their height. */
export function stillWater(c, S, L, m, night, seed) {
  const { W, H } = S, T = tool(c), r = seeded(seed * 71 + 5), y0 = L.y0, sx = Math.round(W * 0.74), sy = Math.round(y0 * 0.34), hill = (x, k) => y0 - (k ? 5 : 11) - (Math.sin(x * (k ? 0.05 : 0.021) + seed * 13.7) + Math.sin(x * (k ? 0.11 : 0.047) + seed * 27.4) * 0.5) * (k ? 5 : 11) - (k ? 3 : 9);
  T.glow(sx, sy, Math.min(80, W * 0.4), '255,244,200', night ? 0.25 : 0.42);
  for (let i = 0; i < 5; i++) { const x = (i * 97 + seed * 41) % (W + 40) - 20, y = 12 + ((i * 31 + seed * 7) % Math.max(10, y0 * 0.36)), w = 16 + r() * 22; for (const [dx, dy, ww, hh] of [[0, 0, w, 3], [w * 0.16, -3, w * 0.62, 3], [w * 0.36, -5, w * 0.28, 2]]) T.box(x + dx, y + dy, ww, hh, mix(m.sky[1], '#ffffff', night ? 0.2 : 0.62)); T.box(x + 2, y + 3, w - 4, 1, mix(m.sky[1], m.sky[0], 0.3)); }
  for (let x = 0; x < W; x++) { let px = 0; for (const [a, b, h] of [[0.013, 1, 26], [0.031, 2, 13], [0.083, 3, 5]]) px += Math.abs(((x * a + seed * b * 0.37) % 1) - 0.5) * 2 * h; const top = y0 - 14 - px, end = hill(x, 0); if (top < end) { T.box(x, top, 1, end - top, mix(m.sky[1], m.hill[0], 0.45)); T.box(x, top, 1, 2, mix(m.sky[1], '#ffffff', 0.4)); } }
  for (let x = 0; x < W; x++) { T.box(x, hill(x, 0), 1, 2, lite(m.hill[0], 0.3)); T.box(x, hill(x, 1), 1, 1, lite(m.hill[1], 0.2)); }
  for (let x = 4; x < W; x += 5 + r() * 11) pine(T, x, hill(x, 0) + 2, 6 + r() * 5, dark(m.hill[0], 0.18)); for (let x = 2; x < W; x += 6 + r() * 9) pine(T, x, y0 - 1, 9 + r() * 9, dark(m.hill[1], 0.12 + r() * 0.14));
  const hx = Math.round(W * 0.9); T.box(hx - 7, y0 - 12, 15, 11, INK); T.box(hx - 6, y0 - 11, 13, 10, '#8a5a3a'); for (let i = 0; i < 6; i++) T.box(hx - 9 + i, y0 - 13 - i, 19 - i * 2, 1, i ? '#b0483a' : INK); T.box(hx - 3, y0 - 8, 3, 4, '#ffdf80'); T.box(hx + 2, y0 - 8, 3, 4, '#ffdf80');
  /* what stands on the shore, upside down in the water */
  c.globalAlpha = 0.28; for (let y = 1; y < 24; y++) c.drawImage(c.canvas, 0, y0 - y, W, 1, Math.round(Math.sin(y * 0.9) * 1.4), y0 + y, W, 1); c.globalAlpha = 1;
  T.box(0, y0, W, 1, lite(m.water[0], 0.5));
  for (let y = y0 + 4, n = 0; y < H; y += 3 + n * 0.7, n++) { const q = (y - y0) / (H - y0); for (let i = 0; i < W / 18; i++) { c.globalAlpha = 0.16 + r() * 0.16; const w = 4 + q * 16 * r(); T.box(r() * W, y + r() * 3, w, 1, lite(m.water[0], 0.35)); T.box(r() * W, y + r() * 3, w * 1.2, 1, dark(m.water[1], 0.2)); } } c.globalAlpha = 1;
  T.shade(0, y0, W, H - y0, [[0, 'rgba(255,255,255,.10)'], [0.3, 'rgba(255,255,255,0)'], [1, 'rgba(8,8,50,.42)']]);
}
export function frontWater(c, S, L, m) {
  const W = S.W, H = S.H, B = H - Math.round((S.phone() ? 62 : 68) / S.u), T = tool(c), r = seeded(19), leaf = mix(m.hill[1], '#3f9a4a', 0.55);
  c.globalAlpha = 0.34; T.box(0, L.top + 8, L.end + 2, 16, '#0a0830'); c.globalAlpha = 0.18; T.box(0, L.top + 24, L.end - 4, 12, '#0a0830'); c.globalAlpha = 1;
  for (let x = 7; x < L.end - 4; x += 22) { c.globalAlpha = 0.5; T.box(x - 3, L.top + 24, 10, 1, lite(m.water[0], 0.6)); c.globalAlpha = 1; }
  T.box(L.end - 5, L.top - 27, 3, 28, INK); T.box(L.end - 4, L.top - 27, 1, 28, '#a8774a'); T.box(L.end - 5, L.top - 28, 9, 2, '#7c5638'); lamp(T, L.end + 3, L.top - 25);
  const bx = Math.max(4, L.hx - 38); if (L.hx > 40) { T.box(bx, L.top - 13, 12, 13, INK); T.box(bx + 1, L.top - 12, 10, 12, '#a8703f'); T.box(bx + 1, L.top - 12, 3, 12, '#c98d52'); T.box(bx, L.top - 9, 12, 1, '#5b5f7a'); T.box(bx, L.top - 4, 12, 1, '#5b5f7a'); }
  const pads = S.phone() ? [[W * 0.86, 0.72], [W * 0.62, 0.9], [W * 0.5, 0.66]] : [[W * 0.86, 0.5], [W * 0.92, 0.6], [W * 0.78, 0.74], [W * 0.46, 0.78], [W * 0.52, 0.86], [W * 0.95, 0.82], [W * 0.36, 0.62]];
  pads.forEach(([x, q], i) => { const y = L.y0 + (H - L.y0) * q, w = 6 + q * 6; T.blob(x + 1, y + 1.5, w, w * 0.34, dark(m.water[1], 0.4), 0, 0); T.blob(x, y, w, w * 0.34, leaf, 0.3, 0.2); T.box(x + w * 0.2, y - 1, w * 0.8, 1, m.water[0]); if (i % 2 === 0) { T.box(x - 3, y - 5, 6, 3, '#ff9ac4'); T.box(x - 2, y - 7, 4, 3, '#ffd0e6'); T.box(x - 1, y - 5, 2, 2, '#ffe28a'); } });
  const n = S.phone() ? 9 : 16; rock(T, W - 14, B - 9, 15, '#7a80a0'); rock(T, W - 38, B - 3, 10, '#6a7092'); for (let i = 0; i < n; i++) reed(T, W - 3 - i * 3.4 - r() * 3, B + 2, 16 + r() * 24 - i * 0.7, i % 3 ? leaf : dark(leaf, 0.2), i % 4 === 1); rock(T, 8, B - 2, 12, '#6a7092'); for (let i = 0; i < n * 0.6; i++) reed(T, 2 + i * 3.6 + r() * 3, B + 2, 26 - i * 1.4 + r() * 10, i % 3 ? leaf : dark(leaf, 0.2), i % 4 === 2);
  vignette(c, W, H, 0.42);
}
export function liveWater(c, S, L, m, night) {
  const { W, H, t } = S, sx = W * 0.74; c.fillStyle = css(m.shine);
  for (let i = 0; i < 26; i++) { const q = i / 26, y = L.y0 + 2 + q * q * (H - L.y0) * 0.85, w = 3 + q * 15 + Math.sin(t * 2.1 + i * 1.7) * (3 + q * 6); c.globalAlpha = 0.5 * (1 - q); c.fillRect(Math.round(sx - w / 2 + Math.sin(t * 1.4 + i) * 2.4), Math.round(y), Math.max(1, Math.round(w)), 1); } c.globalAlpha = 1;
  const T = tool(c); T.glow(L.end + 3, L.top - 21, 30 + Math.sin(t * 6) * 1.2, '255,206,96', night ? 0.5 : 0.3); c.globalAlpha = 0.3; for (let i = 0; i < 6; i++) T.box(L.end + 1 + Math.sin(t * 2 + i) * 2, L.top + 12 + i * 4, 5 - i * 0.5, 1, '#ffd98a'); c.globalAlpha = 1;
  if (!night) for (let i = 0; i < 3; i++) { const x = (t * (5 + i) + i * 90) % (W + 30) - 15, y = 26 + i * 11 + Math.sin(t * 0.8 + i) * 3, f = Math.sin(t * 7 + i * 2) > 0 ? 1 : 0; T.box(x - 3, y - f, 3, 1, INK); T.box(x, y, 1, 1, INK); T.box(x + 1, y - f, 3, 1, INK); }
  else for (let i = 0; i < 9; i++) { c.globalAlpha = 0.4 + 0.6 * Math.max(0, Math.sin(t * 2 + i * 1.9)); T.box(W * ((i * 0.37 + Math.sin(t * 0.13 + i) * 0.06 + 1) % 1), L.y0 - 4 + (i * 23) % 46 + Math.sin(t + i) * 4, 1, 1, '#f2ff9a'); } c.globalAlpha = 1;
}

/* ---------- Underground ---------- */
const crystal = (T, x, y, s, col) => { for (const [dx, h, w] of [[-s * 0.5, s * 0.8, s * 0.24], [s * 0.5, s * 0.65, s * 0.22], [0, s * 1.3, s * 0.3]]) for (let i = 0; i < h; i++) { const q = i / h, ww = w * (q < 0.25 ? q * 4 : 1); T.box(x + dx - ww, y - h + i, ww, 1, lite(col, 0.45)); T.box(x + dx, y - h + i, ww, 1, dark(col, 0.12)); } };
export function stillMine(c, S, L, m, seed) {
  const { W, H } = S, T = tool(c), r = seeded(seed * 53 + 9), F = L.floor, ph = S.phone(), glint = m.glint || '#8ff0e0';
  /* a way that goes on into the dark */
  const hx = ph ? W * 0.18 : W * 0.24, hy = F * 0.62; for (let y = -40; y <= F - hy; y++) { const w = y < 0 ? 26 * Math.sqrt(Math.max(0, 1 - (y / 40) ** 2)) : 26; T.box(hx - w, hy + y, w * 2, 1, mix(m.deep, '#0a0820', 0.5)); if (w > 3) { T.box(hx - w, hy + y, 2, 1, mix(m.back, m.light, 0.4)); T.box(hx + w - 2, hy + y, 2, 1, dark(m.deep, 0.2)); } } T.glow(hx + 4, F - 22, 26, '120,150,255', 0.22);
  T.shade(0, 0, W, F, [[0, 'rgba(6,4,30,.62)'], [0.45, 'rgba(6,4,30,.08)'], [1, 'rgba(6,4,30,.2)']]); T.shade(0, F + 2, W, H - F, [[0, 'rgba(6,4,30,0)'], [1, 'rgba(6,4,30,.72)']]);
  for (let i = 0; i < (ph ? 5 : 11); i++) { const x = r() * W * (ph ? 1 : 0.62), y = 34 + r() * (F - 70); c.globalAlpha = 0.75; T.box(x, y, 2, 2, glint); T.box(x + 3, y + 2, 1, 1, lite(glint, 0.4)); T.box(x - 2, y + 3, 1, 1, glint); c.globalAlpha = 1; }
  for (const [x, s] of ph ? [[10, 15], [W * 0.34, 9]] : [[14, 20], [W * 0.16, 12], [W * 0.385, 10]]) { T.glow(x, F - s * 0.6, s * 2.4, '150,235,255', 0.28); crystal(T, x, F + 1, s, glint); }
  /* the ground: sleepers, stones, buried things */
  for (let x = 2; x < W; x += 9) { T.box(x, F + 4, 6, 3, '#6b4830'); T.box(x, F + 4, 6, 1, '#8f6442'); } T.box(0, F + 3, W, 1, '#c9d1de'); T.box(0, F + 8, W, 1, '#5b6480');
  for (let i = 0; i < W / 13; i++) { const x = r() * W, y = F + 16 + r() * (H - F - 22), w = 2 + r() * 6; T.blob(x, y, w, w * 0.6, mix(m.wall, m.deep, 0.25 + r() * 0.4), 0.18, 0.3); } for (let i = 0; i < W / 44; i++) crystal(T, 10 + r() * (W - 20), F + 26 + r() * Math.max(4, H - F - 60), 4 + r() * 3, glint);
  if (!ph) { const x = Math.round(W * 0.09); T.box(x - 1, F - 15, 28, 13, INK); T.box(x, F - 14, 26, 11, '#6a7092'); T.box(x, F - 14, 26, 2, '#a9b2cf'); T.box(x, F - 6, 26, 2, '#474c6b'); for (let i = 0; i < 7; i++) T.blob(x + 3 + i * 3.4, F - 16 - (i % 3), 3, 2.4, i % 3 ? m.wall : glint); for (const d of [5, 20]) { T.blob(x + d, F - 1, 4, 4, INK, 0, 0); T.blob(x + d, F - 1, 2.6, 2.6, '#8f98b3'); } }
  if (!ph) for (let i = 0; i < 7; i++) { const x = W * 0.84 + r() * W * 0.15, y = 40 + r() * (F - 80), s = 4 + r() * 6; T.glow(x, y - s / 2, s * 3, '150,235,255', 0.2); crystal(T, x, y, s, glint); }
  for (let x = 47; x < W * 0.66; x += 74) { T.box(x, 18, 1, 16, '#c9a06a'); lamp(T, x, 34); }
  /* near the eye: dark rock along the edges */
  for (let x = 0; x < W; x++) { const top = 7 + Math.sin(x * 0.09 + seed) * 4 + Math.abs(Math.sin(x * 0.23)) * 5 + (x < 26 || x > W - 26 ? 9 : 0); T.box(x, 0, 1, top, dark(m.deep, 0.55)); const b = H - Math.round((S.phone() ? 60 : 66) / S.u) - 3 - Math.abs(Math.sin(x * 0.045 + seed)) * 9 - (x < 40 ? (40 - x) * 0.4 : 0) - (x > W - 40 ? (x - W + 40) * 0.4 : 0); T.box(x, b, 1, H - b, dark(m.deep, 0.6)); T.box(x, b, 1, 1, mix(m.deep, m.light, 0.3)); }
  vignette(c, W, H, 0.5);
}
export function liveMine(c, S, L) {
  const { W, t } = S, T = tool(c); for (let x = 47, i = 0; x < W * 0.66; x += 74, i++) { T.glow(x, 38, 46 + Math.sin(t * 7 + i * 2) * 2, '255,196,92', 0.34); }
  for (let i = 0; i < 22; i++) { const x = (i * 47 + Math.sin(t * 0.3 + i) * 9 + t * 2) % W, y = (i * 29 + t * (2 + i % 3)) % L.floor; c.globalAlpha = 0.18 + 0.25 * Math.max(0, Math.sin(t + i)); T.box(x, y, 1, 1, '#ffe9b0'); }
  c.globalAlpha = 1; const q = (t * 0.6) % 1; T.box(W * 0.3, 20 + q * q * (L.floor - 22), 1, 3, '#8fd0ff');
}

/* ---------- The garden ---------- */
export function stillField(c, S, L) {
  const { W, H } = S, T = tool(c), r = seeded(41), y0 = L.y0, ph = S.phone(), sun = W * 0.8;
  T.shade(0, 0, W, y0, [[0, '#3f8fdc'], [0.5, '#7fc4f2'], [1, '#e4f5e6']]); T.glow(sun, y0 * 0.3, 74, '255,246,190', 0.85); T.blob(sun, y0 * 0.3, 9, 9, '#fff6c4', 0, 0);
  for (let i = 0; i < 6; i++) { const x = (i * 79 + 12) % W, y = 14 + (i * 23) % (y0 * 0.42), w = 11 + (i % 3) * 5; T.blob(x, y, w, 4, '#ffffff', 0, 0.07); T.blob(x + w * 0.4, y - 3, w * 0.6, 4, '#ffffff', 0, 0); T.blob(x - w * 0.4, y - 2, w * 0.45, 3, '#ffffff', 0, 0); }
  const top = (x, k) => y0 - [30, 18, 9][k] - Math.sin(x * [0.018, 0.027, 0.04][k] + k * 2) * [9, 7, 4][k] - Math.sin(x * 0.07 + k) * 2, col = ['#8fcfae', '#74bf78', '#5cae5a'];
  for (let k = 0; k < 3; k++) { for (let x = 0; x < W; x++) { T.box(x, top(x, k), 1, y0 - top(x, k) + 4, col[k]); T.box(x, top(x, k), 1, 2, lite(col[k], 0.35)); } if (k === 1) for (let x = W * 0.36; x < W * 0.7; x += 7) for (let j = 0; j < 4; j++) T.box(x + j, top(x, 1) + 4 + j * 3, 5, 1, j % 2 ? '#e8d27a' : '#8fd07a'); for (let x = 5; x < W; x += 13 + r() * 26) if (k < 2 && r() < 0.8) tree(T, x, top(x, k) + 3, 5 + k * 3 + r() * 3, dark(col[k], 0.16)); }
  /* cottage and mill */
  const hx = ph ? W * 0.2 : W * 0.3, hy = y0 - 4; T.box(hx - 15, hy - 19, 31, 20, INK); T.box(hx - 14, hy - 18, 29, 19, '#fff0d0'); T.box(hx + 6, hy - 18, 9, 19, '#e2cda4'); for (let i = 0; i < 12; i++) { T.box(hx - 19 + i * 0.9, hy - 19 - i, 39 - i * 1.8, 1, i ? (i % 3 ? '#d8604a' : '#b8483a') : INK); } T.box(hx + 7, hy - 35, 6, 10, '#a8705a'); T.box(hx - 4, hy - 10, 7, 11, '#7a4a2a'); T.box(hx + 1, hy - 5, 1, 2, '#ffd257'); for (const d of [-11, 6]) { T.box(hx + d, hy - 12, 6, 6, INK); T.box(hx + d + 1, hy - 11, 4, 4, '#ffe28a'); T.box(hx + d - 1, hy - 6, 8, 2, '#ff8ab0'); }
  const mx = S.mill = { x: Math.round(ph ? W * 0.72 : W * 0.63), y: Math.round(y0 - 36) }; for (let i = 0; i < 34; i++) { const w = 6 + i * 0.13; T.box(mx.x - w - 1, mx.y + i, w * 2 + 2, 1, INK); T.box(mx.x - w, mx.y + i, w * 2, 1, '#f2e6cf'); T.box(mx.x + w * 0.3, mx.y + i, w * 0.7, 1, '#cfbf9f'); } for (let i = 0; i < 7; i++) T.box(mx.x - 8 + i, mx.y - i, 16 - i * 2, 1, '#8a5a4a'); T.box(mx.x - 2, mx.y + 24, 5, 10, '#7a4a2a');
  /* grass, lighter far away */
  T.shade(0, y0, W, H - y0, [[0, '#86d068'], [0.25, '#62b84e'], [1, '#358046']]); for (let y = y0, i = 0; y < H; y += 7 + i, i++) { c.globalAlpha = 0.09; if (i % 2) T.box(0, y, W, 7 + i, '#ffffff'); } c.globalAlpha = 1;
  for (let i = 0; i < W * (H - y0) / 52; i++) { const x = r() * W, y = y0 + 4 + r() * (H - y0), q = (y - y0) / (H - y0), dk = r() < 0.5; T.box(x, y, 1, 2 + q * 2, dk ? '#3f9040' : '#a4e27c'); if (r() < 0.4) T.box(x + 2, y + 1, 1, 1 + q * 2, dk ? '#3f9040' : '#a4e27c'); }
  /* a path from the door past the beds */
  for (let y = y0; y < H; y++) { const q = (y - y0) / (H - y0), x = hx - 1 + (L.x0 * 0.35 - hx) * Math.min(1, q * 2.6) ** 0.8, w = 5 + q * (ph ? 6 : 15); T.box(x - w - 1, y, w * 2 + 2, 1, '#8a7a4a'); T.box(x - w, y, w * 2, 1, (y + Math.floor(y / 5)) % 6 < 1 ? '#c9a878' : '#e2c594'); if (y % 4 === 0) T.box(x - w + r() * w * 1.8, y, 3, 1, '#b8976a'); }
  /* fence */
  for (let x = 4; x < W; x += 15) { if (Math.abs(x - hx) < 13) continue; T.box(x - 1, y0 - 13, 6, 17, INK); T.box(x, y0 - 12, 4, 15, '#fff6e4'); T.box(x + 3, y0 - 12, 1, 15, '#d8c4a0'); T.box(x + 1, y0 - 13, 2, 1, '#fff6e4'); } for (const d of [-9, -3]) { T.box(0, y0 + d, hx - 14, 3, '#f6e6c8'); T.box(0, y0 + d + 2, hx - 14, 1, '#c9b48c'); T.box(hx + 14, y0 + d, W, 3, '#f6e6c8'); T.box(hx + 14, y0 + d + 2, W, 1, '#c9b48c'); }
  /* tilled ground under every row, with a wooden edge */
  for (let k = 0; k < L.rows; k++) { const p = L.at(k * L.cols), x = L.x0 - 1, w = W - L.x0 - 1; if (p.y > H - 12) continue; T.box(x - 1, p.y - 8, w + 2, 19, 'rgba(20,10,40,.26)'); T.box(x, p.y - 9, w, 18, '#8a5c3a'); T.box(x, p.y - 9, w, 2, '#b98352'); T.box(x, p.y + 8, w, 2, '#5b3a26'); for (let i = 0; i < w / 3; i++) T.box(x + r() * w, p.y - 6 + r() * 13, 2, 1, r() < 0.5 ? '#714829' : '#a4704a'); }
  for (let i = 0; i < W / 7; i++) { const x = r() * W, k = Math.floor(r() * L.rows), y = L.at(k * L.cols).y + 14 + r() * 5; if (y > H - 8) continue; const f = ['#ff8ab0', '#fff6c4', '#c9a0ff', '#ffb84a'][i % 4]; T.box(x, y, 1, 3, '#2f7a3a'); T.box(x - 1, y - 2, 3, 2, f); T.box(x, y - 2, 1, 1, '#ffffff'); }
}
/** In front of everything: bushes in the corners. */
export function frontField(c, S) {
  if (!S.front) { const F = S.front = document.createElement('canvas'); F.width = S.W; F.height = S.H; const x = F.getContext('2d'), T = tool(x), { W, H } = S, r = seeded(8); for (const [bx, n, d] of [[0, S.phone() ? 4 : 7, 1], [W, S.phone() ? 5 : 9, -1]]) for (let i = 0; i < n; i++) { const s = 15 - i * 1.3, px = bx + d * i * 9, py = H - Math.round((S.phone() ? 60 : 66) / S.u) + 3 - r() * 4; T.blob(px, py, s + 1, s * 0.8 + 1, INK, 0, 0); T.blob(px, py, s, s * 0.8, i % 2 ? '#2f7a42' : '#3a8a48', 0.2, 0.3); for (let k = 0; k < 3; k++) { const fx = px - s * 0.6 + r() * s * 1.2, fy = py - s * 0.5 + r() * s * 0.3; T.box(fx - 1, fy, 3, 1, '#ffb0d0'); T.box(fx, fy - 1, 1, 3, '#ffb0d0'); T.box(fx, fy, 1, 1, '#fff6c4'); } } vignette(x, W, H, 0.3); }
  c.drawImage(S.front, 0, 0);
}
export function liveField(c, S, L) {
  const { W, t, mill } = S, T = tool(c); if (mill) for (let b = 0; b < 4; b++) { const a = t * 0.5 + b * 1.5708; for (let i = 3; i < 22; i++) { const x = mill.x + Math.cos(a) * i, y = mill.y + 4 + Math.sin(a) * i; T.box(x, y, 1, 1, '#6b4830'); if (i > 6) for (let k = 1; k < 5; k++) T.box(x - Math.sin(a) * k, y + Math.cos(a) * k, 1, 1, k === 4 ? '#d8c8a8' : '#fffaf0'); } } if (mill) T.box(mill.x - 1, mill.y + 3, 3, 3, INK);
  const hx = (S.phone() ? W * 0.2 : W * 0.3) + 10; for (let i = 0; i < 5; i++) { const q = (t * 0.16 + i / 5) % 1; c.globalAlpha = 0.6 * (1 - q); T.blob(hx + Math.sin(q * 5 + i) * 4 + q * 9, L.y0 - 41 - q * 26, 2 + q * 4, 2 + q * 3, '#ffffff', 0, 0.05); } c.globalAlpha = 1;
}
export function butterflies(c, S, L) { const { W, H, t } = S, T = tool(c); for (let i = 0; i < 5; i++) { const x = W * (0.5 + 0.45 * Math.sin(t * 0.13 * (1 + i * 0.2) + i * 2.1)), y = L.y0 + (H - L.y0) * (0.4 + 0.32 * Math.sin(t * 0.21 + i * 1.3)) + Math.sin(t * 3 + i) * 3, f = Math.sin(t * 13 + i * 2) > 0 ? 3 : 1, col = ['#ff9ac4', '#ffe28a', '#9fd8ff', '#ffffff', '#ffb04d'][i]; T.box(x - f, y - 1, f, 3, col); T.box(x + 1, y - 1, f, 3, col); T.box(x, y - 1, 1, 4, INK); } }
