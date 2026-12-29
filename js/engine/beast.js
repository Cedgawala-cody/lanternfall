/* beast.js - pets and mounts, facing right on a 56x48 sheet. Body, colours, horns and markings come
   from the pet's seed; every stage adds something. */
import { Px, dark, lite, mix, hueShift, css } from './art.js';

const INK = '#140f24';
/* legs: x positions. back: saddle height. head: [x, y, r]. */
const FORM = {
  wolf:   { body: [25, 29, 13, 8], legs: [15, 20, 30, 35], leg: 11, head: [41, 20, 6.6], snout: 7, ear: 'point', tail: 'bush' }, fox: { body: [25, 30, 12, 7], legs: [16, 20, 30, 34], leg: 10, head: [40, 21, 6.4], snout: 7, ear: 'big', tail: 'huge' },
  cat:    { body: [25, 30, 13, 7.6], legs: [15, 20, 31, 35], leg: 10, head: [40, 20, 7.4], snout: 2.4, ear: 'point', tail: 'long' }, boar: { body: [25, 28, 15, 10], legs: [15, 20, 31, 36], leg: 9, head: [41, 28, 7.4], snout: 6, ear: 'point', tail: 'curl', tusk: true },
  deer:   { body: [24, 27, 12.5, 7.4], legs: [15, 19, 30, 34], leg: 15, head: [41, 13, 5.4], snout: 5, ear: 'leaf', tail: 'stub', neck: true, antler: true }, horse: { body: [24, 27, 13.5, 8], legs: [14, 19, 31, 35], leg: 14, head: [42, 14, 5.8], snout: 7, ear: 'point', tail: 'mane', neck: true, mane: true },
  turtle: { body: [25, 31, 14, 7], legs: [15, 34], leg: 8, wide: 5.4, head: [43, 27, 5.8], snout: 2, ear: 'none', tail: 'stub', shell: true }, drake: { body: [24, 28, 13, 8.6], legs: [16, 32], leg: 11, wide: 5, head: [42, 16, 6.6], snout: 7.4, ear: 'none', tail: 'spike', neck: true, scaly: true },
  raptor: { body: [23, 27, 12, 8], legs: [22, 28], leg: 13, wide: 4.4, head: [40, 13, 6.4], snout: 8, ear: 'none', tail: 'spike', neck: true, scaly: true }, bird: { body: [24, 26, 12.5, 10], legs: [21, 28], leg: 13, wide: 2.6, head: [38, 11, 6.6], snout: 0, beak: true, ear: 'plume', tail: 'fan', neck: true, thin: true },
};
export function beast({ body, c, c2, horn, mark, stage = 0, turn = 0, saddle = false }) {
  const p = new Px(56, 48), F = FORM[body] || FORM.wolf, col = turn ? hueShift(c, turn) : c, lo = dark(col, 0.28), belly = lite(col, 0.55), [bx, by, rx, ry] = F.body, [hx, hy, hr] = F.head, k = stage ? 1 : 0.62;
  const f = p.fill.bind(p), cx = 27, cy = 42;
  if (k !== 1) p.fill = (t, colour, x0, y0, x1, y1) => { const U = (x) => (x - cx) / k + cx, V = (y) => (y - cy) / k + cy; return f((x, y) => t(U(x), V(y)), typeof colour === 'function' ? (x, y) => colour(U(x), V(y)) : colour, (x0 - cx) * k + cx, (y0 - cy) * k + cy, (x1 - cx) * k + cx, (y1 - cy) * k + cy); };
  const far = (x) => p.rect(x, by + 3, F.wide || 4, F.leg - 1, lo), near = (x) => { p.rect(x, by + 3, F.wide || 4, F.leg, F.thin ? '#e0a040' : col).rect(x - 0.5, by + F.leg + 0.6, (F.wide || 4) + 1.6, 2.2, F.thin ? '#b87a28' : mark === 'socks' ? '#fff4e0' : dark(col, 0.5), true); };
  if (stage >= 3) p.poly([[22, by - 2], [2, by - 26], [4, by - 12], [8, by - 8], [10, by - 2]], lite(c2, 0.2)).poly([[22, by - 3], [10, by - 27], [13, by - 12]], c2);
  // tail
  const t = { bush: () => p.ell(8, by - 1, 7, 4, col).ell(4, by - 3, 3, 3, belly), huge: () => p.ell(7, by - 5, 6, 9, col).ell(5, by - 12, 3.6, 4, belly), long: () => p.line(12, by, 5, by - 8, 3, col).line(5, by - 8, 8, by - 15, 3, col), curl: () => p.line(11, by - 3, 7, by - 7, 1.6, lo), stub: () => p.ell(11, by - 2, 3, 2.4, belly), mane: () => p.poly([[12, by - 5], [4, by - 2], [2, by + 12], [8, by + 8]], c2), spike: () => p.poly([[15, by - 6], [15, by + 5], [0, by - 6]], col).poly([[2, by - 6], [-1, by - 13], [7, by - 6]], c2), fan: () => { for (const d of [-9, -3, 3]) p.line(14, by, 3, by + d - 4, 4, d === -3 ? c2 : col); } }; t[F.tail]();
  if (F.legs.length > 2) { far(F.legs[1] + 2.4); far(F.legs[2] - 1); } else far(F.legs[0] - 2);
  p.ell(bx, by, rx, ry, col); if (F.neck) p.poly([[bx + 5, by - 4], [bx + 12, by + 3], [hx + 3, hy + 3], [hx - 4, hy - 2]], col);
  p.ell(bx + 1, by + ry * 0.55, rx * 0.72, ry * 0.42, belly, true);
  if (mark === 'spots') for (const [x, y] of [[-6, -3], [0, -4.6], [5, -2], [-2, 0]]) p.ell(bx + x, by + y, 1.9, 1.6, c2, true); if (mark === 'stripes') for (const x of [-7, -2.4, 2.2, 6.6]) p.line(bx + x, by - ry + 1.4, bx + x - 1, by - 1, 1.6, lo);
  if (F.shell) { p.ell(bx - 1, by - 4, 14.6, 11, c2).ell(bx - 1, by - 4, 6, 5, dark(c2, 0.22)).line(bx - 13, by - 2, bx - 7, by - 4, 1.2, dark(c2, 0.35)).line(bx + 5, by - 5, bx + 11, by - 2, 1.2, dark(c2, 0.35)).rect(bx - 15, by + 2.4, 29, 2.4, lo, true); }
  if (F.scaly) for (let i = 0; i < 6; i++) p.poly([[10 + i * 4.4, by - ry + Math.abs(i - 2.5) * 0.9 + 1], [12 + i * 4.4, by - ry - 4 + Math.abs(i - 2.5)], [14.6 + i * 4.4, by - ry + Math.abs(i - 2.5) * 0.9 + 1]], c2);
  near(F.legs[0]); near(F.legs[F.legs.length - 1]);
  if (body === 'bird') p.poly([[14, by - 4], [30, by - 5], [26, by + 5], [12, by + 4]], lo).line(14, by + 2, 26, by + 2, 1.2, c2);
  if (F.mane) p.poly([[hx - 5, hy - 8], [hx, hy - 5], [bx + 8, by - 3], [bx + 3, by - 7]], c2);
  // head
  const ears = { point: () => { p.poly([[hx - 5, hy - 3], [hx - 4.6, hy - hr - 5.4], [hx, hy - 4.6]], lo).poly([[hx, hy - 4], [hx + 2, hy - hr - 5.4], [hx + 5, hy - 3]], col); }, big: () => { p.poly([[hx - 6, hy - 2], [hx - 7, hy - hr - 8], [hx, hy - 4]], lo).poly([[hx - 1, hy - 4], [hx + 2, hy - hr - 8.6], [hx + 5.6, hy - 2]], col).poly([[hx + 0.6, hy - 5], [hx + 2, hy - hr - 5], [hx + 4, hy - 4]], belly, false); }, leaf: () => p.poly([[hx - 3, hy - 2], [hx - 10, hy - 4], [hx - 3, hy - 5]], col), plume: () => { for (const d of [-3, 0, 3]) p.line(hx - 2, hy - 5, hx - 6 + d, hy - 13 + Math.abs(d) * 0.6, 2.2, d ? col : c2); }, none: () => 0 }; ears[F.ear]();
  p.ell(hx, hy, hr, hr * 0.94, col);
  if (F.snout) p.ell(hx + hr * 0.72 + F.snout * 0.16, hy + 1.8, F.snout * 0.66 + 1, 3, F.snout > 3 ? lite(col, 0.18) : belly).rect(hx + hr * 0.72 + F.snout * 0.7, hy + 0.2, 2, 1.8, INK, true);
  if (F.beak) p.poly([[hx + 4, hy - 1.6], [hx + 14, hy + 2], [hx + 4, hy + 4]], '#f0a83c');
  if (F.tusk) p.line(hx + 6, hy + 4, hx + 9, hy - 1.6, 1.6, '#fff4e0');
  p.rect(hx + 0.8, hy - 2.6, 2.4, 3.4, INK, true).rect(hx + 0.8, hy - 2.6, 1.1, 1.2, '#ffffff', true); if (!stage) p.ell(hx - 1, hy + 2.6, 1.6, 1, '#ff9aa0', true);
  if (F.antler && stage) for (const d of [0, 4]) p.line(hx - 2 + d, hy - 4, hx - 5 + d * 1.4, hy - 13, 1.4, '#b98a5a').line(hx - 4 + d, hy - 9, hx + 1 + d * 1.3, hy - 13, 1.2, '#b98a5a');
  if (horn === 'one' || (stage >= 2 && !F.antler)) p.poly([[hx - 0.6, hy - hr + 1], [hx + 7, hy - hr - 9], [hx + 3.6, hy - hr + 2]], stage >= 4 ? '#ffd257' : '#fff0cc'); if (horn === 'two') p.poly([[hx - 4, hy - 4], [hx - 11, hy - 9], [hx - 8, hy - 13], [hx - 2, hy - 6]], '#e8dcc4'); if (horn === 'crest') p.poly([[hx - 5, hy - 3], [hx - 8, hy - 11], [hx - 1, hy - 7], [hx + 2, hy - 13], [hx + 4, hy - 5]], c2);
  if (stage >= 4) p.rect(bx + 6, by - 3, 3, 8, '#ffd257').ell(bx + 7.4, by + 5, 2, 2, '#ffffff', true); if (stage >= 5) for (const x of F.legs.slice(-2)) p.poly([[x - 1, by + F.leg], [x - 6, by + F.leg - 5], [x + 3, by + F.leg - 3]], '#ff9a4d');
  if (saddle && stage) p.poly([[bx - 7, by - ry - (F.shell ? 6.6 : 0)], [bx + 5, by - ry - (F.shell ? 6.6 : 0)], [bx + 4, by - 1], [bx - 6, by - 1]], '#a8324f').rect(bx - 7, by - ry - 1 - (F.shell ? 6.6 : 0), 12, 2, '#ffd257', true);
  p.outline(); if (stage >= 6) p.outline(css(lite(c2, 0.3)));
  return p.url();
}
/** How high the rider sits, in design pixels above the ground. */
export const seatOf = (body) => { const F = FORM[body] || FORM.wolf; return 45 - (F.body[1] - F.body[3]) + (F.shell ? 6 : 0) - 5; };
export function egg({ c, c2, crack = 0 }) { const p = new Px(24); p.ell(12, 13.4, 7.6, 9.4, c); for (const [x, y] of [[8, 9], [14, 7], [16, 14], [10, 16], [13, 20]]) p.ell(x, y, 1.9, 1.7, c2, true); if (crack) p.line(5, 13, 9, 11, 1, INK).line(9, 11, 12, 14, 1, INK).line(12, 14, 15, 11, 1, INK).line(15, 11, 19, 13, 1, INK); return p.outline().url(); }
