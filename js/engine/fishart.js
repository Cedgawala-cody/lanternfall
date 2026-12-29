/* fishart.js - every fish is drawn from its description, and so are the waters behind them. */
import { Px, mix, dark, lite, css } from './art.js';

const hsl = (h, s, l) => { h = ((h % 360) + 360) % 360; s /= 100; l /= 100; const f = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return [f(0), f(8), f(4)]; };
const INK = '#17112b';
/* 36x26, facing left. c body, d fins, b belly. */
const BODY = {
  oval(p, c, d, b) { p.poly([[25, 13], [34, 6], [32, 13], [34, 20]], d).poly([[12, 7], [19, 2], [23, 8]], d).poly([[15, 18], [20, 23], [21, 17]], d).ell(15, 13, 12, 7, c).ell(13, 16.5, 8, 3, b, true); },
  koi(p, c, d, b) { p.poly([[25, 13], [35, 3], [31, 12], [35, 23], [27, 17]], d).poly([[11, 7], [20, 2], [24, 9]], d).poly([[10, 17], [9, 23], [16, 18]], d).ell(16, 13, 12, 6.6, c).ell(13, 16, 8, 2.8, b, true).line(5, 16, 2, 20, 1, d).line(7, 17, 5, 21, 1, d); },
  eel(p, c, d, b) { p.line(6, 10, 13, 8, 6, c).line(13, 8, 19, 14, 5.6, c).line(19, 14, 26, 17, 4.6, c).line(26, 17, 33, 11, 3, c).line(9, 5.6, 15, 6, 1.4, d).line(17, 9, 24, 13.6, 1.4, d).ell(6, 10.6, 5, 4, c).ell(6, 12.6, 3.4, 1.6, b, true); },
  puffer(p, c, d, b) { p.poly([[26, 13], [33, 8], [33, 18]], d); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; p.line(16 + Math.cos(a) * 9, 13 + Math.sin(a) * 9, 16 + Math.cos(a) * 12, 13 + Math.sin(a) * 12, 1.2, d); } p.ell(16, 13, 10.4, 10, c).ell(14, 17.6, 7.4, 4.6, b, true); },
  ray(p, c, d, b) { p.line(24, 14, 35, 20, 1.4, d).poly([[2, 13], [14, 3], [27, 13], [14, 23]], c).poly([[4, 13], [13, 9], [20, 13], [13, 17]], b, false).ell(13, 13, 6, 4, c, true); },
  angel(p, c, d, b) { p.poly([[14, 8], [23, 0], [22, 10]], d).poly([[14, 18], [23, 26], [22, 16]], d).poly([[24, 13], [32, 7], [32, 19]], d).poly([[4, 13], [14, 4], [26, 13], [14, 22]], c).poly([[7, 14], [14, 17], [20, 14], [14, 20]], b, false); },
  shark(p, c, d, b) { p.poly([[13, 9], [19, 1], [21, 10]], d).poly([[12, 16], [17, 23], [18, 15]], d).poly([[27, 13], [35, 3], [32, 13], [34, 19]], d).poly([[1, 12], [9, 7], [20, 7], [31, 12], [20, 17], [8, 17]], c).poly([[3, 13.4], [9, 14], [24, 14], [18, 17], [8, 17]], b, false).line(5, 15, 10, 15, 1, INK); },
  squid(p, c, d, b) { for (const [y, y2] of [[9, 5], [11, 10], [14, 15], [16, 20]]) p.line(12, y, 2, y2, 1.8, d); p.poly([[25, 7], [35, 13], [25, 19]], d).ell(20, 13, 10, 6, c).ell(12, 13, 4.6, 5, c).ell(20, 16, 7, 2, b, true); },
  horse(p, c, d, b) { p.line(20, 8, 21, 15, 7, c).line(21, 15, 18, 21, 4.4, c).line(18, 21, 14, 23, 2.6, c).line(14, 23, 13, 20, 2, c).ell(17, 6.4, 4.6, 4.2, c).line(14, 7, 8, 8.4, 2.4, c).poly([[23, 9], [29, 12], [24, 16]], d).poly([[17, 3], [20, 0], [21, 4]], d).line(18.4, 11, 18.8, 16, 2, b); },
  angler(p, c, d, b) { p.poly([[26, 13], [34, 7], [34, 20]], d).line(13, 5, 7, 1, 1.2, d).line(7, 1, 4, 5, 1.2, d).ell(16, 14, 11.6, 8.6, c).poly([[4, 14], [15, 16], [6, 21]], INK, false); for (const [x, y] of [[6, 14.6], [9, 15.2], [12, 15.8], [8, 19], [11, 18]]) p.rect(x, y, 1.2, 2, '#ffffff', true); p.ell(4, 6, 2, 2, '#fff3a8', true).ell(17, 20, 6, 2, b, true); },
  sword(p, c, d, b) { p.line(0.6, 13, 10, 12.4, 1.6, d).poly([[13, 9], [18, 0], [23, 9]], d).poly([[28, 13], [35, 4], [32, 13], [35, 21]], d).poly([[8, 12], [14, 7.6], [22, 8], [31, 13], [21, 17], [12, 16.6]], c).poly([[9, 13.4], [24, 14], [20, 16.6], [12, 16.4]], b, false); },
  jelly(p, c, d, b) { for (const [x, x2] of [[10, 7], [14, 15], [18, 17], [22, 25], [26, 27]]) p.line(x, 12, x2, 24, 1.6, d); p.fill((x, y) => ((x - 18) / 11) ** 2 + ((y - 13) / 11) ** 2 < 1 && y < 14, (x, y) => (y > 11.6 ? d : x < 14 && y < 8 ? b : c), 0, 0, 36, 26); },
};
const EYE = { oval: [6, 11], koi: [7, 11], eel: [4, 9], puffer: [9, 9], ray: [8, 11.6], angel: [8, 12], shark: [8, 10], squid: [11, 11], horse: [16, 5.4], angler: [9, 9], sword: [12, 11], jelly: [15, 9] };
const cache = new Map();
export function fishPic(f, rarityColor = null) {
  const key = `${f.key}|${rarityColor}`; if (cache.has(key)) return cache.get(key);
  const p = new Px(36, 26), c = hsl(f.hue, f.sat, f.tier >= 4 ? 62 : 54), d = hsl(f.hue2, f.sat, 46), b = f.belly === 'light' ? lite(c, 0.7) : f.belly === 'warm' ? '#ffd9a0' : dark(c, 0.4); BODY[f.body](p, c, d, b);
  const base = p.d.map((x) => x && x.slice()), near = (q) => q && Math.abs(q[0] - c[0]) + Math.abs(q[1] - c[1]) + Math.abs(q[2] - c[2]) < 150, m = f.tier >= 3 ? hsl(f.hue2, 80, 74) : mix(c, d, 0.75);
  const on = { stripes: (x) => x % 6 < 2 && x > 9, spots: (x, y) => (x * 7 + y * 13) % 17 < 2, band: (x) => x > 13 && x < 18, scales: (x, y) => (x + (y % 4 < 2 ? 0 : 2)) % 4 === 0 && y % 2 === 0, none: () => false }[f.mark];
  for (let y = 0; y < 26; y++) for (let x = 0; x < 36; x++) if (near(base[y * 36 + x]) && on(x, y)) p.set(x, y, m);
  const [ex, ey] = EYE[f.body]; p.rect(ex, ey, 3, 3, '#ffffff', true).rect(ex, ey + 1, 2, 2, INK, true); if (f.tier === 5) { p.rect(ex, ey + 1, 2, 2, '#ff3d6a', true); }
  p.outline(); if (f.tier >= 3 && rarityColor) p.outline(rarityColor); const url = p.url(); cache.set(key, url); return url;
}

/** The colours of a water: sky from top to horizon, hills, and the water from the surface down. */
export function mood(w) {
  const n = w.night; return { sky: n ? [hsl(w.hue + 20, 45, 13), hsl(w.hue, 40, 30)] : [hsl(212 + Math.sin(w.i * 2.1) * 26, 52, 54), hsl(28 + Math.sin(w.i * 1.7) * 34, 68, 82)], hill: [hsl(w.hue, 28, n ? 20 : 52), hsl(w.hue + 10, 30, n ? 14 : 36)], water: [hsl(w.hue < 60 || w.hue > 300 ? w.hue : w.hue + (185 - w.hue) * 0.35, 50, n ? 28 : 45), hsl(w.hue < 60 || w.hue > 300 ? w.hue - 16 : w.hue + (200 - w.hue) * 0.5 + 10, 55, n ? 11 : 19)], shine: n ? hsl(w.hue - 40, 60, 78) : hsl(48, 80, 90), wood: '#8a5f3c' };
}
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Paints everything that does not move onto ctx. y0 is the waterline. */
export function paintWater(ctx, W, H, w, y0) {
  const m = mood(w), im = ctx.createImageData(W, H), put = (x, y, c) => { const i = (y * W + x) * 4; im.data[i] = c[0]; im.data[i + 1] = c[1]; im.data[i + 2] = c[2]; im.data[i + 3] = 255; }, band = (a, b, t, x, y, n) => mix(a, b, Math.max(0, Math.min(n, Math.floor(t * n + B4[(y & 3) * 4 + (x & 3)] / 16))) / n), s = w.i * 13.7;
  const top = (x, k) => y0 - (k ? 5 : 11) - (Math.sin(x * (k ? 0.05 : 0.021) + s) + Math.sin(x * (k ? 0.11 : 0.047) + s * 2) * 0.5) * (k ? 5 : 11) - (k ? 3 : 9);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (y >= y0) { const t = (y - y0) / (H - y0); put(x, y, y - y0 < 1 ? m.shine : band(m.water[0], m.water[1], t, x, y, 6)); } else if (y > top(x, 1)) put(x, y, m.hill[1]); else if (y > top(x, 0)) put(x, y, m.hill[0]); else put(x, y, band(m.sky[0], m.sky[1], y / y0, x, y, 7));
  }
  ctx.putImageData(im, 0, 0);
  const cx = Math.round(W * 0.74), cy = Math.round(y0 * 0.34), r = 9; ctx.fillStyle = css(m.shine); for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + 2 && !(w.night && (x - 4) ** 2 + (y + 3) ** 2 < r * r * 0.7)) ctx.fillRect(cx + x, cy + y, 1, 1);
  if (w.night) for (let i = 0; i < W * 0.4; i++) { ctx.globalAlpha = 0.3 + (i % 5) * 0.14; ctx.fillRect((i * 97 + w.i * 31) % W, (i * 53) % Math.max(1, y0 - 30), 1, 1); } ctx.globalAlpha = 1;
}
/** The dock: planks, posts and a lantern. top is the height the hero stands on. */
export function paintDock(ctx, x0, x1, top, H) {
  const r = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
  for (let x = x0 + 5; x < x1; x += 22) { r(x, top + 3, 5, H - top, '#17112b'); r(x + 1, top + 3, 3, H - top, '#5d3f2a'); r(x + 1, top + 3, 1, H - top, '#7c5638'); }
  r(x0, top - 1, x1 - x0 + 1, 8, '#17112b'); for (let x = x0; x < x1; x += 9) { r(x, top, 8, 4, (x / 9 | 0) % 2 ? '#a8774a' : '#9a6b42'); r(x, top, 8, 1, '#c99763'); r(x, top + 4, 9, 2, '#6b4830'); }
}
