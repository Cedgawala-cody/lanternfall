/* steeds.js - the exclusive mounts, facing right on a 120x80 sheet, feet on row 74, saddle over the middle.
   (Parts are written down in an 88x66 frame and shifted, so big wings have room.)
   A mount is put together from a body, a head, wings, a tail and extras (see MOUNTS in features/mounts.js).
   pose 0-3 is one beat of the wings, so every mount has four pictures. */
import { Px, dark, lite, mix, hueShift } from './art.js';

const INK = '#140f24', G = 66, BEAT = [1, 0.5, -0.25, 0.45];
export const POSES = 4, SW = 120, SH = 80;
const eye = (p, x, y, c = '#ffffff') => p.rect(x, y, 2.6, 3, INK, true).rect(x, y, 1.2, 1.4, c, true);
const flame = (p, x, y, w, h, c, lean = -0.4) => { p.poly([[x - w, y], [x + w * lean - w * 0.5, y - h * 0.5], [x + w * lean * 2.4, y - h], [x + w * 0.5, y - h * 0.45], [x + w, y]], c, false).poly([[x - w * 0.5, y], [x + w * lean, y - h * 0.6], [x + w * 0.5, y]], '#ffd98a', false); };

const LEGS = {
  hoof: (p, x, y, c, o) => p.rect(x, y, 3.8, G - y, c).rect(x - 0.4, G - 3.4, 4.8, 3.4, o.hoof || dark(c, 0.6), true),
  paw: (p, x, y, c, o) => p.rect(x, y, 5, G - y, c).ell(x + 3.6, G - 1.8, 3.8, 2.2, lite(c, 0.12)).rect(x + 5, G - 1.6, 1, 1.6, o.claw || '#fff4df', true).rect(x + 7, G - 1.6, 1, 1.6, o.claw || '#fff4df', true),
  talon: (p, x, y, c) => { p.rect(x + 0.6, y, 3, G - y, '#e8a83c'); for (const d of [-1, 2, 5]) p.line(x + 2, G - 3, x + d + 1, G - 0.6, 1.5, '#e8a83c').rect(x + d + 1, G - 1.4, 1.2, 1.4, INK, true); },
  trunk: (p, x, y, c) => { p.rect(x - 1.4, y, 8, G - y, c); for (const d of [0, 2.6, 5]) p.rect(x - 1 + d, G - 2, 1.7, 2, '#efe6d0', true); },
  gear: (p, x, y, c, o) => p.rect(x + 0.4, y, 3, G - y, c).ell(x + 1.9, y + 6, 2.6, 2.6, o.c2).rect(x - 0.6, G - 2.6, 5, 2.6, dark(c, 0.5), true),
};
const TAILS = {
  tuft: (p, o, b) => p.line(b.l + 3, b.y - 2, b.l - 7, b.y - 7, 2.6, o.c).line(b.l - 7, b.y - 7, b.l - 9, b.y - 15, 2.4, o.c).ell(b.l - 9, b.y - 17, 3.4, 4, o.c2),
  hair: (p, o, b) => p.poly([[b.l + 4, b.y - 6], [b.l - 5, b.y - 7], [b.l - 10, b.y + 3], [b.l - 8, b.y + 17], [b.l - 3, b.y + 9], [b.l + 2, b.y + 3]], o.c2).line(b.l + 1, b.y - 4, b.l - 7, b.y + 9, 1.2, lite(o.c2, 0.4)),
  flame: (p, o, b, f) => { for (const [x, y, w, h] of [[-3, 3, 4, 17], [-8, 6, 3.4, 13], [-4, 8, 3, 9]]) flame(p, b.l + x, b.y + y, w, h + f % 2 * 3, o.c2, -0.9); },
  spike: (p, o, b, f) => { const w = f % 2 ? 1.4 : 0; p.poly([[b.l + 9, b.y - 7], [b.l + 6, b.y + 7], [b.l - 8, b.y + 9 - w], [b.l - 19, b.y - 1 - w], [b.l - 7, b.y + 2 - w]], o.c).poly([[b.l - 16, b.y - w], [b.l - 24, b.y - 7 - w], [b.l - 18, b.y - 10 - w], [b.l - 13, b.y - 4 - w]], o.c2); for (const [x, y] of [[-2, -3], [-7, 0], [-12, 0]]) p.poly([[b.l + x, b.y + y + 2 - w], [b.l + x - 3, b.y + y - 3 - w], [b.l + x + 3, b.y + y + 1 - w]], o.c2, false); },
  scorpion: (p, o, b, f) => { const w = f % 2 ? 1 : 0; for (const [x, y, r] of [[-3, -4, 3.6], [-8, -9, 3.4], [-10, -15, 3.2], [-8, -21, 3]]) p.ell(b.l + x, b.y + y - w, r, r, o.c3 || o.c); p.poly([[b.l - 7, b.y - 25 - w], [b.l + 3, b.y - 24 - w], [b.l - 3, b.y - 20 - w]], o.c2); },
  nine: (p, o, b, f) => { for (let i = 0; i < 9; i++) { const a = 1.75 + i * 0.235 + Math.sin(f * 1.57 + i) * 0.06, L = 23 + (i % 2) * 4, x = b.l + 5, y = b.y - 1, mx = x + Math.cos(a) * L * 0.55, my = y - Math.sin(a) * L * 0.55, tx = x + Math.cos(a + 0.14) * L, ty = y - Math.sin(a + 0.14) * L; p.line(x, y, mx, my, 4, i % 2 ? o.c : dark(o.c, 0.14)).line(mx, my, tx, ty, 5.4, i % 2 ? o.c : dark(o.c, 0.14)).ell(tx, ty, 3, 3, o.c2); } },
  fish: (p, o, b, f) => { const w = f % 2 ? 1.6 : 0; p.poly([[b.l + 14, b.y - 8], [b.l + 12, b.y + 9], [b.l - 4, b.y + 14 - w], [b.l - 13, b.y + 7 - w], [b.l - 5, b.y + 3 - w]], o.c).poly([[b.l - 10, b.y + 9 - w], [b.l - 23, b.y - 1 - w], [b.l - 17, b.y + 8 - w], [b.l - 23, b.y + 18 - w]], o.c2); for (const x of [6, 0, -5]) p.line(b.l + x, b.y - 2, b.l + x - 3, b.y + 8 - w, 1, lite(o.c, 0.35)); },
  plume: (p, o, b, f) => { for (let i = 0; i < 6; i++) { const d = i * 4.6 - 9 + (f % 2), c = i % 2 ? o.c2 : o.c3 || o.c; p.line(b.l + 8, b.y, b.l - 14, b.y + d, 3.6, c).line(b.l - 14, b.y + d, b.l - 22, b.y + d * 1.5 + 2, 2.6, c).ell(b.l - 22, b.y + d * 1.5 + 2, 2.6, 2.6, '#ffe28a').ell(b.l - 22, b.y + d * 1.5 + 2, 1.1, 1.1, o.c, true); } },
  short: (p, o, b) => p.ell(b.l + 1, b.y - 3, 3.6, 3, o.c2), snake: (p, o, b, f) => { const w = f % 2; p.line(b.l + 3, b.y - 2, b.l - 7, b.y - 5, 3, o.c3).line(b.l - 7, b.y - 5, b.l - 5, b.y - 15, 3, o.c3).line(b.l - 5, b.y - 15, b.l - 11, b.y - 21 - w, 3, o.c3).ell(b.l - 13, b.y - 22 - w, 4, 3, o.c3).rect(b.l - 15, b.y - 23.6 - w, 1.4, 1.4, '#ffe066', true).line(b.l - 17, b.y - 21 - w, b.l - 20, b.y - 20 - w, 1, '#ff5c7a'); },
};
const HEADS = {
  horse: (p, o, x, y) => { p.ell(x, y, 6, 5.6, o.c).ell(x + 7, y + 4, 5.6, 3.8, o.c).ell(x + 10, y + 5, 2.6, 2.4, dark(o.c, 0.28), true).poly([[x - 3, y - 4], [x - 2.6, y - 11], [x + 1.6, y - 5]], o.c).poly([[x + 0.6, y - 5], [x + 2.4, y - 11], [x + 4, y - 4]], dark(o.c, 0.2)); eye(p, x + 1.6, y - 1.6, o.eye); },
  eagle: (p, o, x, y) => { const w = o.crest || '#fff4e0'; p.ell(x, y, 7.4, 6.8, w).poly([[x + 4.6, y - 2.6], [x + 13.6, y + 1.4], [x + 12, y + 6], [x + 9.8, y + 3.4], [x + 4.4, y + 4]], '#f0a83c').line(x + 5, y + 1.8, x + 11, y + 2.4, 0.9, '#a8641e'); for (const [d, h] of [[-5, 6], [-1.6, 8], [2, 7]]) p.poly([[x + d - 1.6, y - 4], [x + d - 4, y - 4 - h], [x + d + 2, y - 5]], w); eye(p, x + 1.6, y - 2.2, o.eye || '#ffd257'); p.line(x + 0.6, y - 3.6, x + 5, y - 2.4, 1.1, dark(w, 0.5)); },
  dragon: (p, o, x, y, f) => { p.ell(x, y, 7, 5.8, o.c).poly([[x + 2, y - 3.6], [x + 14, y - 0.4], [x + 14.6, y + 3], [x + 3, y + 4]], o.c).poly([[x + 2, y + 3.4], [x + 12.4, y + 4.4 + (f === 1 ? 1.4 : 0)], [x + 3, y + 7.4]], dark(o.c, 0.22)); for (const d of [5, 8, 11]) p.poly([[x + d, y + 3], [x + d + 1.6, y + 3], [x + d + 0.8, y + 5.4]], '#ffffff', false); p.poly([[x - 1, y - 4], [x - 12, y - 11], [x - 5, y - 2]], o.horn || '#f2e2bd').poly([[x + 2.4, y - 4.6], [x - 5, y - 13], [x - 1.6, y - 3.6]], o.horn || '#f2e2bd').rect(x + 12, y - 0.4, 1.4, 1.4, INK, true); eye(p, x + 3, y - 2.6, o.eye || '#ffe066'); },
  wolf: (p, o, x, y) => { p.ell(x, y, 6.8, 6.2, o.c).ell(x + 7, y + 2.4, 5, 3, o.c).rect(x + 10.4, y + 0.4, 2.6, 2.2, INK, true).poly([[x - 5, y - 3], [x - 5, y - 12], [x + 0.4, y - 5]], o.c).poly([[x, y - 5], [x + 2.4, y - 12], [x + 5, y - 3]], dark(o.c, 0.16)).ell(x + 6, y + 4, 4, 1.4, lite(o.c, 0.4), true); for (const d of [6, 8.6]) p.poly([[x + d, y + 4], [x + d + 1.4, y + 4], [x + d + 0.7, y + 6.2]], '#ffffff', false); eye(p, x + 1.8, y - 2, o.eye || '#ffffff'); },
  lion: (p, o, x, y, f) => { for (let i = 0; i < 13; i++) { const a = i / 13 * 6.283; p.ell(x - 1.6 + Math.cos(a) * 7.6, y + Math.sin(a) * 7.6, 4, 4, i % 2 ? o.c2 : dark(o.c2, 0.16)); } p.ell(x + 0.6, y, 6.6, 6.4, o.c).ell(x + 5.8, y + 2.6, 4.2, 3.4, lite(o.c, 0.35)).rect(x + 7.6, y + 0.4, 2.8, 1.8, INK, true).line(x + 5, y + 4.6, x + 9, y + 4.6, 0.9, INK).ell(x - 3.6, y - 6.4, 2.2, 2.2, o.c); eye(p, x + 1.2, y - 2.4, o.eye || '#ffe066'); },
  fox: (p, o, x, y) => { p.ell(x, y, 6.8, 6, o.c).poly([[x + 3, y - 1.6], [x + 13.6, y + 3], [x + 4, y + 5]], o.c2).rect(x + 12, y + 1.6, 2.2, 2, INK, true).poly([[x - 6, y - 2], [x - 6.6, y - 14], [x + 0.6, y - 5]], o.c).poly([[x - 0.6, y - 5], [x + 2.4, y - 14], [x + 5.4, y - 2.4]], o.c).poly([[x + 0.6, y - 5.4], [x + 2.4, y - 11], [x + 4, y - 4]], o.c2, false).ell(x + 3, y - 4.6, 1.2, 1.2, '#ff5c7a', true); eye(p, x + 1.8, y - 1.8, o.eye || '#ff9ab0'); },
  cat: (p, o, x, y) => { p.ell(x + 1, y, 7.6, 6.8, o.c).poly([[x - 5, y - 3], [x - 5.6, y - 10.6], [x + 0.4, y - 5.6]], o.c).poly([[x + 1.4, y - 5.6], [x + 6.4, y - 10.6], [x + 7.4, y - 3]], o.c).ell(x + 6, y + 2.6, 4, 3, lite(o.c, 0.45)).rect(x + 8, y + 0.6, 2.4, 1.6, '#e0708a', true).line(x + 5.6, y + 4, x + 9, y + 4, 0.9, INK); for (const d of [-3, 0, 3]) p.line(x + d, y - 6, x + d + 0.6, y - 3, 1.2, o.c2); p.line(x - 5, y + 1, x - 2, y + 1.6, 1.2, o.c2).line(x - 5, y + 4, x - 2, y + 3.6, 1.2, o.c2); eye(p, x + 2, y - 2, o.eye || '#ffe066'); },
  bear: (p, o, x, y) => { p.ell(x, y, 8, 7.4, o.c).ell(x + 6.6, y + 2.6, 4.6, 3.8, lite(o.c, 0.3)).rect(x + 9, y + 0.6, 2.8, 2.2, INK, true).ell(x - 4.6, y - 6.4, 2.8, 2.8, o.c).ell(x + 2.4, y - 7, 2.8, 2.8, o.c).ell(x + 2.6, y - 6.8, 1.3, 1.3, lite(o.c, 0.4), true); eye(p, x + 2, y - 2.4, o.eye); },
  ram: (p, o, x, y) => { p.ell(x + 1, y, 6, 6, dark(o.c, 0.4)).ell(x + 7, y + 3, 4.6, 3.6, dark(o.c, 0.4)); eye(p, x + 3, y - 1.6, o.eye || '#ffe066'); const q = o.horn || '#e6cf9a'; for (let i = 0; i < 15; i++) { const a = -2.2 + i * 0.42, r = 9.6 - i * 0.42; p.ell(x - 3 + Math.cos(a) * r, y - 1 + Math.sin(a) * r, 3.4 - i * 0.12, 3.4 - i * 0.12, i % 2 ? q : dark(q, 0.18)); } },
  mammoth: (p, o, x, y, f) => { p.ell(x, y - 1, 9.4, 9.4, o.c).ell(x - 1, y - 9, 6, 4.4, o.c2).ell(x - 6, y + 1, 5, 7, dark(o.c, 0.16)); const s = f % 2 ? 1.6 : 0; for (const [a, b, r] of [[7, 5, 4.4], [9, 11, 3.8], [9.6, 17, 3.2], [11 + s, 22, 2.7], [14 + s, 24.6, 2.3]]) p.ell(x + a, y + b, r, r, o.c); p.line(x + 5, y + 8, x + 11, y + 15, 3, '#fff4df').line(x + 11, y + 15, x + 18, y + 13, 2.6, '#fff4df').line(x + 18, y + 13, x + 20, y + 8, 1.8, '#fff4df'); eye(p, x + 3.4, y - 1.6, o.eye); },
  owl: (p, o, x, y) => { p.ell(x, y, 9, 8.4, o.c).poly([[x - 7, y - 4], [x - 8, y - 13], [x - 1, y - 7]], o.c).poly([[x + 1, y - 7], [x + 8, y - 13], [x + 7, y - 4]], o.c); for (const d of [-1.6, 5]) p.ell(x + d, y, 3.8, 4, '#fff6dc', true).ell(x + d + 0.6, y, 2, 2.4, INK, true).rect(x + d, y - 1.6, 1.2, 1.2, '#ffffff', true); p.poly([[x + 0.6, y + 2], [x + 4.6, y + 2], [x + 3, y + 6]], '#f0a83c'); },
  stag: (p, o, x, y) => { HEADS.horse(p, o, x, y); const q = o.horn || '#c9a06a'; for (const [d, w] of [[-2, 1.7], [2, 1.9]]) { p.line(x + d, y - 5, x + d - 5, y - 15, w, q).line(x + d - 5, y - 15, x + d - 3, y - 24, w, q).line(x + d - 3, y - 10, x + d + 4, y - 16, w, q).line(x + d - 5, y - 15, x + d - 11, y - 19, w, q).line(x + d + 4, y - 16, x + d + 5, y - 21, w * 0.8, q); } },
};
function wing(p, o, x, y, f, far) {
  const k = BEAT[f], kind = o.wings, col = far ? dark(o.c3 || o.c2, 0.3) : o.c3 || o.c2, S = o.span || 1, ex = x - 9 * S, ey = y - 17 * k * S - 2, tx = x - 30 * S, ty = y - 30 * k * S + 2;
  if (kind === 'bat') {
    const mid = [x - 21 * S, y - 25 * k * S + 11], low = [x - 13 * S, y - 9 * k * S + 11];
    p.poly([[x + 4, y + 2], [ex, ey], [tx, ty], [x - 24 * S, ty + 8 * S], mid, [x - 17 * S, mid[1] - 2], low, [x - 7, low[1] - 3], [x - 1, y + 7]], col);
    for (const q of [[tx, ty], mid, low]) p.line(ex, ey, q[0], q[1], 1.3, far ? dark(o.c, 0.3) : lite(o.c, 0.1)); p.line(x + 2, y, ex, ey, 2.6, far ? dark(o.c, 0.3) : o.c).poly([[ex - 1, ey + 1], [ex + 2, ey - 6], [ex + 3, ey + 1]], '#f2e2bd', false); return;
  }
  const n = 8; for (let row = 0; row < 2; row++) for (let i = n; i >= 0; i--) { const t = i / n, bx = t < 0.4 ? x + (ex - x) * (t / 0.4) : ex + (tx - ex) * ((t - 0.4) / 0.6), by = t < 0.4 ? y + (ey - y) * (t / 0.4) : ey + (ty - ey) * ((t - 0.4) / 0.6), L = (row ? 7 : 14 + t * 5) * S, a = 1.9 + t * 0.75 - k * 0.1; const c = kind === 'flame' ? (row ? '#ffd257' : i % 2 ? col : lite(col, 0.18)) : kind === 'crystal' ? (row ? lite(col, 0.55) : i % 2 ? col : lite(col, 0.3)) : row ? lite(col, 0.3) : i % 2 ? col : dark(col, 0.1); p.line(bx, by, bx + Math.cos(a) * L, by + Math.sin(a) * L, kind === 'crystal' ? 2.6 : 3.8, c); }
  p.line(x + 2, y + 1, ex, ey, 3.4, lite(col, 0.4)).line(ex, ey, tx, ty, 2.8, lite(col, 0.4));
}
function saddle(p, o, y) { const c = o.saddle || '#a8324f'; p.poly([[37, y - 0.6], [51, y - 0.6], [52, y + 9], [44, y + 12], [36, y + 9]], c).rect(36.4, y - 1.6, 15.4, 2.2, '#ffd257', true).rect(36.6, y + 7.6, 15, 1.4, '#ffd257', true).ell(44, y + 11, 1.6, 1.6, '#ffe9a8', true); }
/* what lies on the ground or floats round them */
const cloud = (p, x, y, w, c = '#e8eefc') => { p.ell(x, y, w, w * 0.42, c).ell(x - w * 0.4, y - w * 0.26, w * 0.45, w * 0.36, c).ell(x + w * 0.3, y - w * 0.3, w * 0.5, w * 0.4, lite(c, 0.3)); };

/* ---------- Bodies that are nothing like a horse ---------- */
const SPECIAL = {
  serpent(p, o, f) {
    const at = (t) => [8 + t * 62, 45 + Math.sin(t * 7.4 + f * 1.571 * 0.5) * 9 - t * 5]; for (const [x, y, w] of [[16, 63, 11], [44, 65, 14], [70, 62, 10]]) cloud(p, x + (f % 2), y, w);
    for (let i = 0; i <= 60; i++) { const t = i / 60, [x, y] = at(t), r = 2 + Math.sin(Math.min(1, t * 1.5) * 1.57) * 5; p.ell(x, y, r, r, i % 6 < 3 ? o.c : dark(o.c, 0.1)); if (i % 5 === 0) p.poly([[x - 2.4, y - r + 1], [x - 1.6, y - r - 4.6], [x + 2.4, y - r + 1]], o.c2, false); }
    for (let i = 4; i <= 58; i += 2) { const [x, y] = at(i / 60); p.ell(x, y + 3.4, 2, 1.7, lite(o.c, 0.55), true); }
    for (const t of [0.3, 0.72]) { const [x, y] = at(t); p.line(x, y + 4, x + 4, y + 11, 2.6, o.c); for (const d of [-1, 2, 5]) p.line(x + 4, y + 11, x + 3 + d, y + 14, 1.1, '#ffd257'); }
    const [tx, ty] = at(0); flame(p, tx, ty + 3, 5, 12, o.c2, -1); const [x, y] = at(1); HEADS.dragon(p, { ...o, horn: '#ffd257' }, x + 1, y - 5, f); p.line(x + 13, y - 2, x + 18, y + 4 + (f % 2), 1, o.c2).line(x + 11, y, x + 13, y + 8 + (f % 2), 1, o.c2); for (const d of [0, 4, 8]) p.poly([[x - 5, y - 8 + d], [x - 13, y - 9 + d * 1.4], [x - 4, y - 4 + d]], o.c2);
    return at(0.58)[1] - 7;
  },
  spider(p, o, f) {
    const legs = (far) => { for (let i = 0; i < 4; i++) { const s = (i + (far ? 1 : 0)) % 2 === f % 2 ? 1.6 : 0, x0 = 40 + i * 4, kx = [12, 27, 62, 76][i] + (far ? 4 : 0), fx = [0, 18, 72, 91][i] + (far ? 4 : 0), c = far ? dark(o.c, 0.35) : o.c; p.line(x0, 48, kx, 30 - s + (i % 3 ? 4 : 0), 3, c).line(kx, 30 - s + (i % 3 ? 4 : 0), fx, G - 1 - s, 2.2, c).ell(kx, 30 - s + (i % 3 ? 4 : 0), 2, 2, o.c2); } };
    legs(true); p.ell(28, 42, 16, 12.6, o.c).ell(26, 38, 9, 5.6, o.c2, true).ell(26, 38, 4, 2.6, lite(o.c2, 0.5), true).ell(50, 48, 11, 9, o.c).ell(62, 50, 6.4, 5.6, o.c); legs(false);
    for (const [x, y] of [[62, 46], [65, 47], [60, 49], [64.6, 50.6]]) p.rect(x, y, 1.9, 1.9, o.eye || '#ff5c7a', true); p.line(66, 54, 69, 60, 2, '#fff4df').line(62, 55, 64, 60, 2, '#fff4df'); return 38;
  },
  island(p, o, f) {
    for (const x of [24, 52]) LEGS.trunk(p, x + 4, 52, dark(o.c, 0.3)); p.ell(40, 52, 25, 8, lite(o.c, 0.35)); p.fill((x, y) => ((x - 40) / 27) ** 2 + ((y - 52) / 24) ** 2 < 1 && y < 53, (x, y) => ((x * 0.9 + y) % 13 < 1.6 || (x - y * 0.8 + 60) % 13 < 1.4 ? dark(o.c2, 0.34) : y < 34 ? lite(o.c2, 0.2) : o.c2), 12, 26, 68, 54).rect(13, 51, 54, 3, dark(o.c2, 0.35), true);
    p.ell(26, 33, 11, 3.6, '#6fb35a').line(23, 32, 21, 17, 2.2, '#7a5230').ell(20, 13 + f % 2 * 0.6, 7, 5, '#5fae5a').ell(25, 16, 5, 4, '#7cc86a').rect(28, 25, 6, 7, '#d9b48a').poly([[26.6, 26], [31, 20], [35.4, 26]], '#c0504a').rect(30, 28.4, 2, 3.6, '#5a3a28', true);
    for (const x of [20, 50]) LEGS.trunk(p, x, 53, o.c); p.line(62, 50, 72, 40, 8, o.c).ell(75, 38, 7.4, 6, o.c).line(78, 41, 81.4, 41, 1, INK); eye(p, 75.6, 35.4, o.eye); p.poly([[14, 52], [4, 57], [15, 57]], o.c); return 29;
  },
};
/** Draws a mount. o: see MOUNTS. Returns { p, seat }: the picture, and how high the rider sits. */
export function steed(o, f = 0) {
  if (o.turn) { o = { ...o }; for (const k of ['c', 'c2', 'c3']) if (o[k]) o[k] = hueShift(o[k], o.turn); }
  const p = new Px(SW, SH), raw = p.fill.bind(p); let back;
  p.fill = (t, col, x0, y0, x1, y1) => raw((x, y) => t(x - 16, y - 8), typeof col === 'function' ? (x, y) => col(x - 16, y - 8) : col, x0 + 16, y0 + 8, x1 + 16, y1 + 8);
  if (SPECIAL[o.body]) { back = SPECIAL[o.body](p, o, f); if (o.body !== 'serpent') saddle(p, o, back); return done(p, o, back, f); }
  const big = o.body === 'big', bird = o.body === 'bird', b = big ? { x: 42, y: 42, rx: 20, ry: 12.6 } : bird ? { x: 42, y: 41, rx: 15, ry: 11 } : { x: 42, y: 43, rx: 18, ry: 8.4 }; b.l = b.x - b.rx; b.r = b.x + b.rx; back = b.y - b.ry;
  const far = dark(o.c, 0.3), foreleg = o.front || o.legs, y0 = b.y + 2, hx = b.r + (big ? 8 : 7), hy = back - (o.low ? -3 : big ? -2 : 8), step = f % 2 ? 0.8 : 0, L = (kind, x, c) => LEGS[kind](p, x, y0, c, o);
  if (o.cloud) for (const x of [28, 58]) cloud(p, x + step, 65, 11, o.cloud);
  if (o.wings) wing(p, o, b.x + 3, back + 3, f, true);
  TAILS[o.tail](p, o, b, f);
  if (!bird) { L(o.legs, b.l + 8, far); L(foreleg, b.r - 5, dark(foreleg === 'talon' ? '#e8a83c' : o.c, 0.3)); } else L('talon', b.x + 5, far);
  p.ell(b.x, b.y, b.rx, b.ry, o.c); if (!big) p.ell(b.l + 5, b.y - 0.6, 7, b.ry + 0.4, o.c).ell(b.r - 4, b.y - 0.6, 7.4, b.ry + 0.8, o.chest || o.c);
  p.ell(b.x + 1, b.y + b.ry * 0.6, b.rx * 0.72, b.ry * 0.36, lite(o.c, 0.4), true);
  if (o.mark === 'stripes') for (const x of [-13, -8, 9, 14]) p.line(b.x + x, back + 1.4, b.x + x - 2, b.y + 1, 1.8, o.c2); if (o.mark === 'scales') for (let i = 0; i < 16; i++) p.rect(b.l + 3 + (i % 8) * 4 + (i > 7 ? 2 : 0), b.y - 4 + (i > 7 ? 4 : 0), 2, 1.4, o.c2, true); if (o.mark === 'stars') for (const [x, y] of [[-12, 0], [-6, -4], [8, 2], [13, -3], [-2, 4]]) p.rect(b.x + x, b.y + y, 1.6, 1.6, '#ffffff', true); if (o.mark === 'cracks') for (const x of [-12, -4, 10]) p.line(b.x + x, back + 3, b.x + x + 3, b.y, 1.1, o.c2).line(b.x + x + 3, b.y, b.x + x, b.y + 4, 1.1, o.c2);
  if (!bird) { L(o.legs, b.l + 2, o.c); L(foreleg, b.r - 11, o.c); } else L('talon', b.x - 4, o.c);
  if (o.fire) for (const x of [b.l + 2, b.l + 8, b.r - 11, b.r - 5]) flame(p, x + 2, G - 1, 3.4, 7 + step * 4, o.fire, -0.6);
  // neck and head
  const heads = o.heads || 1; for (let i = heads - 1; i >= 0; i--) {
    const x = hx + (heads > 1 ? [5, -2, -9][i] : 0), y = hy + (heads > 1 ? [4, -5, 1][i] : 0) + (i ? step : 0), col = i ? { ...o, c: dark(o.c, 0.08 * i + 0.06) } : o;
    p.poly([[b.r - 13, back + 1], [b.r - 1, b.y + 4], [x + 3, y + 4], [x - 5, y - 2]], o.chest && !i ? o.chest : col.c);
    if (o.mane === 'hair') p.poly([[x + 1, y - 7], [x - 7, y - 4], [b.r - 16, back + 6], [b.r - 13, back - 2], [x - 6, y - 9]], o.c2).line(x - 3, y - 6, b.r - 13, back + 2, 1.2, lite(o.c2, 0.4)); if (o.mane === 'flame') for (const [a, c, h] of [[0, 0, 12], [-5, 4, 12], [-10, 9, 11]]) flame(p, x + a - 1, y + c - 2, 4, h + step * 3, o.c2, -1);
    if (o.mane === 'spikes') for (let k = 0; k < 6; k++) { const t = k / 5, X = x - 5 + (b.l + 10 - x) * t * 0.55, Y = y - 2 + (back - y + 1) * Math.min(1, t * 2.2); if (X < 38 || X > 52) p.poly([[X - 2.6, Y + 1], [X - 3, Y - 5], [X + 2, Y + 1]], o.c2, false); }
    HEADS[o.head](p, col, x, y, f);
    if (o.horned === 'one') p.poly([[x + 2, y - 5], [x + 10, y - 19], [x + 5.4, y - 4]], o.horn || '#fff0c4').line(x + 4.4, y - 8, x + 6.4, y - 7, 0.9, '#d9a83c'); if (o.horned === 'antlers') { const q = o.horn || '#ffd257'; for (const d of [-1, 3]) p.line(x + d, y - 5, x + d - 6, y - 15, 1.7, q).line(x + d - 3, y - 10, x + d + 3, y - 15, 1.5, q).line(x + d - 6, y - 15, x + d - 4, y - 20, 1.5, q); }
    if (o.beard) p.poly([[x + 4, y + 6], [x + 10, y + 6], [x + 5, y + 13]], o.c2);
  }
  if (o.armour) { p.poly([[b.r - 10, back - 1], [b.r + 3, back + 3], [b.r + 3, b.y + 5], [b.r - 7, b.y + 4]], o.armour).line(b.r - 8, back + 3, b.r + 2, b.y, 1.2, '#ffd257'); p.poly([[b.l - 1, b.y - 5], [b.l + 9, back - 0.6], [b.l + 10, b.y + 4], [b.l + 1, b.y + 5]], o.armour); }
  saddle(p, o, back); if (o.wings) wing(p, o, b.x - 5, back + 4, f, false);
  if (o.bolts) for (const [x, y] of [[b.l - 4, back - 6], [b.r + 2, b.y + 8], [b.l + 6, b.y + 12]]) if ((f + x | 0) % 2) p.line(x, y, x + 3, y + 4, 1.2, '#ffe066').line(x + 3, y + 4, x, y + 6, 1.2, '#ffe066').line(x, y + 6, x + 3, y + 10, 1.2, '#ffffff');
  return done(p, o, back, f);
}
function done(p, o, back) { p.outline(); if (o.glow) p.outline(typeof o.glow === 'string' ? o.glow : lite(o.c2, 0.3)); return { p, seat: G - back - 4 }; }
