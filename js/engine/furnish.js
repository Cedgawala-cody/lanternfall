/* furnish.js - furniture and the house it stands in. */
import { Px, dark, lite, mix } from './art.js';
const WOOD = '#9a6a42', INK = '#1d1430';
const PIECE = {
  bed: (p, c, d) => p.rect(2, 8, 4, 20, WOOD).rect(4, 18, 32, 8, WOOD).rect(5, 13, 30, 8, c).rect(6, 11, 9, 5, '#fff6e6').line(16, 16, 34, 16, 1.4, d),
  table: (p, c, d) => p.rect(4, 14, 30, 4, WOOD).rect(6, 17, 3, 12, WOOD).rect(29, 17, 3, 12, WOOD).rect(9, 13, 20, 3, c).ell(15, 10, 3, 3, d).rect(22, 8, 4, 5, '#fff6e6').rect(23, 5, 2, 3, '#ffb04d', true),
  shelf: (p, c, d, v) => { p.rect(6, 0, 24, 30, WOOD); for (let r = 0; r < 3; r++) { p.rect(8, 2 + r * 9.4, 20, 7.6, dark(WOOD, 0.5), true); for (let i = 0; i < 7; i++) p.rect(8.6 + i * 2.8, 3 + r * 9.4 + ((i * 7 + v + r) % 3), 2.2, 6.6 - ((i * 7 + v + r) % 3), [c, d, '#e8d9b8', '#5a86a0'][(i + r + v) % 4], true); } },
  plant: (p, c, d) => { p.poly([[11, 20], [25, 20], [23, 30], [13, 30]], c); for (const [x, y] of [[8, 9], [14, 3], [22, 3], [28, 9], [18, 7]]) p.line(18, 20, x, y, 2, '#4f8a3c').ell(x, y, 4, 3.4, '#6fae4a'); p.ell(22, 3, 2, 2, d, true); },
  lamp: (p, c, d) => p.rect(17, 12, 2, 16, WOOD).rect(12, 27, 12, 3, WOOD).poly([[11, 13], [25, 13], [22, 2], [14, 2]], c).rect(12, 12, 12, 2, lite(d, 0.5), true).ell(18, 15, 4, 2, '#fff3c4', true),
  chest: (p, c, d) => p.rect(5, 14, 26, 16, c).poly([[5, 15], [31, 15], [29, 8], [7, 8]], c).rect(5, 15, 26, 2, d, true).rect(16, 14, 4, 6, '#ffd257'),
  statue: (p, c, d) => p.rect(8, 24, 20, 6, '#8a93a8').rect(11, 20, 14, 4, '#a9b3c9').poly([[12, 20], [24, 20], [22, 9], [14, 9]], '#c9d1de').ell(18, 6, 5, 5, '#c9d1de').line(24, 19, 28, 2, 2, d),
  tank: (p, c, d) => p.rect(5, 24, 26, 6, WOOD).rect(5, 8, 26, 16, '#5fb8dc').rect(6, 19, 24, 4, '#e0c890', true).ell(14, 14, 3, 2, c, true).poly([[10, 14], [7, 12], [7, 16]], c).ell(23, 17, 2.4, 1.8, d, true).line(26, 22, 27, 13, 1.2, '#4f9a5a'),
  stove: (p, c, d) => p.rect(9, 10, 18, 20, '#4a4f66').rect(12, 18, 12, 8, '#241a2e').poly([[14, 26], [18, 18], [22, 26]], '#ff9a4d').rect(15, 0, 5, 10, '#5a607a').rect(8, 9, 20, 3, c),
  sofa: (p, c, d) => p.rect(3, 10, 32, 12, c).rect(1, 15, 6, 13, dark(c, 0.15)).rect(31, 15, 6, 13, dark(c, 0.15)).rect(7, 19, 24, 7, lite(c, 0.12)).rect(10, 13, 7, 7, d),
  painting: (p, c, d, v) => { p.rect(5, 3, 26, 20, '#d9a83c').rect(8, 6, 20, 14, mix(c, '#aee0ff', 0.4), true).poly([[8, 20], [15, 11], [21, 17], [24, 13], [28, 20]], v % 2 ? '#4f7a5a' : dark(c, 0.3), false).ell(23, 9.4, 2, 2, d, true); },
  window: (p, c) => p.rect(6, 2, 24, 24, WOOD).rect(8, 4, 20, 20, '#22305e', true).ell(22, 9, 3, 3, '#fff3c4', true).rect(12, 8, 1.4, 1.4, '#ffffff', true).rect(15, 15, 1.4, 1.4, '#ffffff', true).rect(17, 4, 2, 20, WOOD, true).rect(8, 13, 20, 2, WOOD, true).poly([[5, 1], [12, 1], [7, 25], [4, 25]], c).poly([[31, 1], [24, 1], [29, 25], [32, 25]], c),
  clock: (p, c, d) => p.rect(11, 2, 14, 24, WOOD).ell(18, 9, 5.4, 5.4, '#fff6e6').line(18, 9, 18, 5.4, 1, INK).line(18, 9, 21, 10, 1, INK).line(18, 16, 18, 21, 1, d).ell(18, 22, 2.4, 2.4, '#ffd257'),
  banner: (p, c, d) => p.rect(7, 1, 22, 2.4, WOOD).poly([[9, 3], [27, 3], [27, 26], [18, 20], [9, 26]], c).ell(18, 11, 4, 4, d),
  trophy: (p, c, d) => p.poly([[9, 6], [27, 6], [25, 22], [18, 27], [11, 22]], WOOD).ell(18, 14, 6, 6, c).poly([[13, 10], [7, 2], [16, 8]], '#efe3c8').poly([[23, 10], [29, 2], [20, 8]], '#efe3c8').rect(15, 13, 1.6, 2, INK, true).rect(20, 13, 1.6, 2, INK, true),
  shelfie: (p, c, d) => p.rect(4, 17, 28, 3, WOOD).ell(10, 12.4, 3.4, 4.6, c).rect(17, 9, 3, 8, d).rect(20.6, 10, 3, 7, lite(c, 0.4)).ell(28, 14, 2.6, 3, '#6fae4a'),
};
const draw = (p, f, x, y, big = 1) => { const g = p.fill.bind(p); p.fill = (t, col, a, b, c, d) => g((u, v) => t((u - x) / big, (v - y) / big), typeof col === 'function' ? (u, v) => col((u - x) / big, (v - y) / big) : col, a * big + x, b * big + y, c * big + x, d * big + y); PIECE[f.kind](p, f.c, f.c2, f.v); p.fill = g; };
export function piece(f) { const p = new Px(40, 34); draw(p, f, 1, 2); return p.outline().url(); }
/** The whole room: 200 x 96 design pixels. items: [{ x, y, f }] with x = centre, y = foot (floor) or top (wall). */
export function room({ wall, floor, items }) {
  const w = 200, h = 96, p = new Px(w, h), wl = lite(wall, 0.12);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (y < 68) p.set(x, y, y > 64 ? dark(floor, 0.4) : y < 3 ? dark(wall, 0.4) : (x % 20 < 1 ? dark(wall, 0.12) : (x + y * 3) % 40 === 7 ? wl : wall)); else { const plank = (y - 68) % 7 === 6 || (x + Math.floor((y - 68) / 7) * 23) % 46 === 0; p.set(x, y, plank ? dark(floor, 0.3) : lite(floor, 0.06)); } }
  p.ell(100, 86, 44, 7, mix(wall, '#c94f6d', 0.5), true).ell(100, 86, 38, 5.4, mix(wall, '#ffd9a0', 0.55), true);
  const layer = new Px(w, h); for (const it of items) draw(layer, it.f, it.x - 18, it.f.where === 'wall' ? it.y - 16 : it.y - 30);
  layer.outline(INK); layer.d.forEach((c, i) => { if (c) p.d[i] = c; });
  return p.url();
}
/** One storey of the galleries beside the battle: a slab to stand on, with pillars and shade below it. */
export function ledge({ wall, top, seed = 0 }) {
  const w = 60, h = 28, p = new Px(w, h), w1 = mix(wall, '#1a1535', 0.35), w2 = mix(wall, '#120e28', 0.62), stone = mix(wall, '#8f8aa8', 0.35);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) p.set(x, y, y < 7 ? stone : (x + (Math.floor(y / 4) % 2) * 5) % 10 === 0 || y % 4 === 3 ? w2 : mix(w2, wall, 0.1));
  for (const x of [5, 27, 49]) { p.rect(x, 7, 6, 21, w1).rect(x - 1, 7, 8, 2.4, stone, true).rect(x - 1, 25.4, 8, 2.6, stone, true); }
  for (let x = 0; x < w; x++) { const n = (x * 7 + seed * 5 + ((x * x) >> 3)) % 5; p.set(x, 0, lite(top, 0.35)); p.set(x, 1, top); if (n > 1) p.set(x, 2, top); if (n > 3) p.set(x, 3, dark(top, 0.25)); p.set(x, 6, dark(stone, 0.45)); if (x % 12 === seed % 12) for (let y = 3; y < 6; y++) p.set(x, y, dark(stone, 0.35)); }
  return p.url();
}
