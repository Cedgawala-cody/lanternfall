/* portrait.js - big painted busts for squad heroes: hair, eyes, clothes and an element charm,
   all grown from the hero's own look. Used on banners, in the pull film and on cards. */
import { Px, dark, lite, mix } from './art.js';
import { seeded } from '../config/bosses.js';
import { ELEMENTS } from '../config/balance.js';

const W = 80, H = 92, INK = '#1d1430';
export function portrait({ look: L, el, stars, seed }) {
  const p = new Px(W, H), r = seeded(seed ^ 0x5e1f), hair = L.hair.c, hi = lite(hair, 0.4), lo = dark(hair, 0.34), skin = L.skin, shade = mix(skin, '#8a3f55', 0.26), eye = L.eye, glow = ELEMENTS[el].color;
  const suit = L.outfit.c, trim = L.outfit.c2, s = L.hair.shape, X = 40, both = (f) => { f(-1); f(1); };
  // behind everything
  if (stars === 5) p.fill((x, y) => { const d = Math.hypot(x - X, (y - 34)); return d < 31 && d > 28.6; }, mix(glow, '#ffffff', 0.35), 6, 2, 74, 68);
  if (L.back) both((m) => { for (let i = 0; i < 5; i++) { const a = -0.5 + i * 0.32, len = 37 - i * 4; p.line(X + m * 10, 58, X + m * (10 + Math.cos(a) * len), 58 - Math.sin(a + 0.35) * len, 7 - i * 0.6, i % 2 ? lite(L.back.c, 0.35) : L.back.c); } });
  // hair at the back
  const back = { long: () => p.poly([[18, 30], [62, 30], [67, 84], [56, 91], [24, 91], [13, 84]], lo), waves: () => { p.poly([[18, 30], [62, 30], [64, 76], [16, 76]], lo); both((m) => { for (let i = 0; i < 4; i++) p.ell(X + m * (24 + (i % 2) * 4), 42 + i * 11, 7, 8, i % 2 ? hair : lo); }); },
    twin: () => both((m) => { p.ell(X + m * 23, 25, 6, 6, hair).poly([[X + m * 21, 24], [X + m * 33, 30], [X + m * 37, 62], [X + m * 29, 84], [X + m * 25, 58]], hair).ell(X + m * 21, 23, 3, 3, glow); }), tail: () => { p.poly([[50, 14], [66, 18], [72, 46], [64, 76], [60, 48]], hair).ell(54, 15, 4, 4, glow); },
    buns: () => both((m) => p.ell(X + m * 19, 13, 8.5, 8.5, hair).ell(X + m * 19, 13, 3, 3, lo, true)), bob: () => p.ell(X, 38, 24, 23, lo), short: () => p.ell(X, 31, 21, 20, lo), spiky: () => { for (let i = -3; i <= 3; i++) p.poly([[X + i * 6 - 6, 24], [X + i * 11, -1 + Math.abs(i) * 5], [X + i * 6 + 7, 24]], i % 2 ? hair : lo); } };
  back[s]();
  // neck and shoulders
  p.rect(35, 50, 10, 14, shade, true).poly([[34, 60], [46, 60], [64, 68], [70, 92], [10, 92], [16, 68]], suit);
  const collar = Math.floor(r() * 4);
  if (collar === 0) p.poly([[30, 58], [40, 72], [50, 58], [56, 64], [41, 84], [39, 84], [24, 64]], trim);
  if (collar === 1) { p.poly([[28, 56], [52, 56], [56, 66], [24, 66]], dark(suit, 0.35)).rect(28, 64, 24, 2.4, trim, true); }
  if (collar === 2) { p.poly([[31, 60], [49, 60], [40, 78]], skin).line(31, 60, 40, 78, 2, trim).line(49, 60, 40, 78, 2, trim); }
  if (collar === 3) { p.poly([[22, 60], [58, 60], [62, 71], [40, 77], [18, 71]], trim).line(20, 70, 60, 70, 1.4, dark(trim, 0.4)); }
  both((m) => { p.ell(X + m * 25, 72, 7, 5.4, trim).ell(X + m * 25, 72, 4, 2.8, dark(trim, 0.35), true); p.line(X + m * 13, 78, X + m * 11, 92, 1.8, trim); });
  const gem = 74 + (collar === 1 ? -5 : 0); p.poly([[40, gem - 5], [45, gem], [40, gem + 5], [35, gem]], trim).poly([[40, gem - 3], [43, gem], [40, gem + 3], [37, gem]], glow).rect(38.6, gem - 1.6, 1.4, 1.4, '#ffffff', true);
  // face
  p.ell(X, 34, 16.6, 16, skin, true).poly([[24, 36], [56, 36], [51, 48], [42, 54], [38, 54], [29, 48]], skin, false).fill((x, y) => y > 49 && y < 53 && Math.abs(x - X) < 7, shade, 30, 49, 50, 53);
  both((m) => p.ell(X + m * 17, 38, 2.6, 4, shade, true));
  // eyes: large, bright and slightly different on everyone
  const sharp = r() < 0.4, ey = 38;
  both((m) => {
    const x = X + m * 8;
    p.ell(x, ey, 4.6, sharp ? 4.4 : 5.6, '#ffffff', true).ell(x, ey + 0.6, 3.5, sharp ? 4 : 5, dark(eye, 0.35), true).ell(x, ey + 2, 2.8, 3, lite(eye, 0.25), true).ell(x, ey, 1.4, 2, INK, true).rect(x - 2.4, ey - 3.4, 2, 2, '#ffffff', true).rect(x + 1, ey + 2.4, 1, 1, '#ffffff', true);
    p.line(x - 5, ey - (sharp ? 3.4 - m : 4.8), x + 5, ey - (sharp ? 3.4 + m : 4.8), 2, INK).line(x + m * 5, ey - 4.2, x + m * 6.4, ey - 1.6, 1.4, INK);
    p.line(x - 4, ey - 9 + (sharp ? m : 0), x + 4, ey - 9 - (sharp ? m : 0), 1.3, lo).ell(x + m * 3.4, ey + 7.6, 3, 1.3, mix(skin, '#ff6f7f', 0.42), true);
  });
  p.rect(39.6, 43.6, 1, 1.4, shade, true);
  const mouth = Math.floor(r() * 3); if (mouth === 0) p.line(37, 48, 43, 48, 1, '#9c4a50'); if (mouth === 1) p.ell(X, 48, 2.4, 1.8, '#9c3f4c', true).rect(38, 46.6, 4, 1, '#ffffff', true); if (mouth === 2) p.line(37, 47.4, 40, 48.6, 1, '#9c4a50').line(40, 48.6, 43, 47.4, 1, '#9c4a50');
  // fringe
  p.fill((x, y) => ((x - X) / 19.6) ** 2 + ((y - 29) / 20) ** 2 <= 1 && y < 25 + Math.abs(x - X) * 0.12, (x, y) => (y < 13 + Math.abs(x - 34) * 0.3 && y > 10 + Math.abs(x - 34) * 0.3 ? hi : x > 54 ? lo : hair), 20, 8, 60, 34);
  const n = 5 + Math.floor(r() * 3), lean = r() * 6 - 3; for (let i = 0; i < n; i++) { const x = 22 + (i * 36) / (n - 1), len = 7 + r() * 5 + (i === 0 || i === n - 1 ? 9 : 0); p.poly([[x - 4.4, 20], [x + 4.4, 20], [x + lean, 22 + len]], i % 2 ? hair : mix(hair, lo, 0.35), false); }
  if (s !== 'short' && s !== 'spiky') both((m) => p.poly([[X + m * 15, 22], [X + m * 20.4, 24], [X + m * 20, 52], [X + m * 16.4, 58]], hair));
  if (r() < 0.55) p.line(X, 9, X + 3 + r() * 6, 2, 1.6, hair);
  // something to remember them by
  const charm = Math.floor(r() * 6);
  if (charm === 0) p.poly([[54, 16], [62, 10], [62, 24]], glow).poly([[54, 16], [47, 9], [48, 23]], glow).ell(54, 16, 2.4, 2.4, trim);
  if (charm === 1) both((m) => p.poly([[X + m * 9, 14], [X + m * 20, -1], [X + m * 21, 19]], hair).poly([[X + m * 12, 13], [X + m * 18.4, 4], [X + m * 19, 16]], lite(skin, 0.1), false));
  if (charm === 2) p.line(22, 18, 58, 18, 2.6, trim).poly([[40, 13], [44, 18], [40, 23], [36, 18]], glow);
  if (charm === 3) { p.ell(22, 20, 4, 4, glow).ell(22, 20, 1.8, 1.8, '#fff3c4', true); for (let i = 0; i < 5; i++) p.ell(22 + Math.cos(i * 1.257) * 4, 20 + Math.sin(i * 1.257) * 4, 2, 2, lite(glow, 0.5)); }
  if (charm === 4) both((m) => p.poly([[X + m * 10, 14], [X + m * 15, 11], [X + m * 24, -1], [X + m * 20, 15]], mix(trim, '#3a2a4a', 0.3)));
  if (charm === 5) { p.fill((x, y) => { const d = Math.hypot(x - 48, y - 38); return d < 7.4 && d > 6; }, trim, 40, 30, 56, 46); p.line(55, 41, 59, 58, 0.9, trim); }
  p.outline(INK);
  if (stars === 5) for (const [x, y] of [[8, 20], [70, 12], [73, 54], [6, 58]]) { p.set(x, y, '#ffffff'); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.set(x + i, y + j, mix(glow, '#ffffff', 0.5)); }
  return p.url();
}
/** The same hair on the small figure that stands in the battle. Drawn in the hero's 32-pixel grid. */
export function smallHead(p, L) {
  const c = L.hair.c, lo = dark(c, 0.3), hi = lite(c, 0.4), s = L.hair.shape;
  if (s === 'long' || s === 'waves') p.poly([[8, 7], [16, 7], [15, 24], [6, 23]], lo);
  if (s === 'twin') p.poly([[8, 6], [4, 9], [3, 20], [7, 17], [10, 10]], c).ell(7.6, 6.4, 1.6, 1.6, L.hair.c2, true);
  if (s === 'tail') p.poly([[9, 4], [3, 6], [1, 18], [6, 13], [10, 9]], c).ell(8, 5, 1.6, 1.6, L.hair.c2, true);
  if (s === 'buns') p.ell(10, 1.6, 3, 3, c).ell(20.6, 1.6, 3, 3, c);
  p.ell(15.4, 8.8, 7.6, 7.4, c).ell(18, 10.8, 5, 4.9, L.skin, true);
  if (s === 'spiky') for (const [x, y] of [[8, 1], [12, -3], [17, -4], [22, -1]]) p.poly([[x + 1, 6], [x, y], [x + 6, 5]], c);
  p.poly([[10, 5], [22.6, 5], [23, 9.4], [20, 7.6], [18.4, 9.6], [16, 7.8], [14.4, 11.4], [12.4, 12], [9, 9]], c, false).line(12, 3.6, 17, 2.6, 1.2, hi);
  if (s === 'bob') p.poly([[8, 8], [13, 9], [13, 16], [8.6, 16]], c);
  p.rect(17.2, 10, 1.8, 3.2, INK, true).rect(20.8, 10, 1.6, 3.2, INK, true).rect(17.2, 10, 1, 1.1, '#ffffff', true).rect(20.8, 10, 0.9, 1.1, '#ffffff', true).rect(17.6, 12, 1.4, 1.2, L.eye, true).rect(21, 12, 1.3, 1.2, L.eye, true).ell(16.4, 13.8, 1, 0.7, '#ea8f86', true);
}
