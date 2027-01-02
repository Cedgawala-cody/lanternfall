/* art.js - ArtEngine. Resolves every picture from the custom asset map first and
   otherwise paints layered pixel art onto small canvases (cached as data URLs). */
import { ASSETS, AUTO_DISCOVER, AUTO_FOLDERS } from '../config/assets.js';
import { BIOMES, ELEMENTS, rarity } from '../config/balance.js';
import { partOf, lookOf, gearLook } from '../config/cosmetics.js';
import { seeded } from '../config/bosses.js';
import { GROWN } from './grown.js';
import { info } from '../config/collect.js';
import { portrait, smallHead } from './portrait.js';
import { beast, egg } from './beast.js';
import { steed } from './steeds.js';
import { mountInfo, mountArt } from '../features/mounts.js';
import { piece, room, ledge } from './furnish.js';
import { crestArt } from './crestart.js';

/* ================= Colour helpers ================= */
const rgbCache = new Map();
export function rgb(c) {
  if (Array.isArray(c)) return c;
  let v = rgbCache.get(c);
  if (!v) {
    if (c[0] === '#') v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
    else {                                             // hsl(h s% l%) used by endless rarity tiers
      const [h, s, l] = c.match(/[\d.]+/g).map(Number);
      const f = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l / 100 - (s / 100) * Math.min(l / 100, 1 - l / 100) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
      v = [f(0), f(8), f(4)];
    }
    rgbCache.set(c, v);
  }
  return v;
}
export const mix = (a, b, t) => { a = rgb(a); b = rgb(b); return a.map((x, i) => Math.round(x + (b[i] - x) * t)); };
/** Darker leans blue-violet, lighter leans warm: keeps ramps from going grey. */
export const dark = (c, t = 0.35) => mix(c, '#1c1440', t);
export const lite = (c, t = 0.35) => mix(c, '#fff2cc', t);
export function hueShift(c, deg) {
  if (!deg) return rgb(c);
  const [r, g, b] = rgb(c).map((v) => v / 255), max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
  if (!d) return rgb(c);
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + deg + 360) % 360;
  return rgb(`hsl(${h.toFixed(1)} ${(s * 100).toFixed(1)}% ${(l * 100).toFixed(1)}%)`);
}
/** The last step of every picture: richer colours. Dull ones gain most, strong ones little, greys and outlines nothing, so
    nothing turns neon and light and dark stay where they were. One number (RICH) sets how much. */
const RICH = 0.62, vivids = new Map();
export function vivid(c) {
  const [r, g, b] = c, key = (r << 16) | (g << 8) | b; let v = vivids.get(key); if (v) return v;
  const hi = Math.max(r, g, b), lo = Math.min(r, g, b), sat = hi ? (hi - lo) / hi : 0, y = r * 0.3 + g * 0.59 + b * 0.11, k = 1 + RICH * (1 - sat) * Math.min(1, sat * 6), up = 1 + 0.07 * Math.min(1, sat * 3) * (hi > 70 ? 1 : 0);
  v = [r, g, b].map((x) => Math.max(0, Math.min(255, Math.round((y + (x - y) * k) * up)))); if (vivids.size > 50000) vivids.clear(); vivids.set(key, v); return v;
}
export const css = (c) => `rgb(${vivid(rgb(c)).join(' ')})`;

/* ================= Pixel canvas ================= */
/** Tiny rasteriser: primitives shade themselves from a top-left light, then
    outline() wraps the finished silhouette. k scales the 32px design grid. */
export class Px {
  constructor(w, h = w, k = 1) { this.w = w; this.h = h; this.k = k; this.d = new Array(w * h).fill(null); }
  set(x, y, c) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c && rgb(c); }
  fill(test, colour, x0, y0, x1, y1) {
    const k = this.k;
    for (let y = Math.max(0, Math.floor(y0 * k)); y < Math.min(this.h, Math.ceil(y1 * k)); y++) {
      for (let x = Math.max(0, Math.floor(x0 * k)); x < Math.min(this.w, Math.ceil(x1 * k)); x++) {
        const u = (x + 0.5) / k, v = (y + 0.5) / k;
        if (test(u, v)) this.set(x, y, typeof colour === 'function' ? colour(u, v) : colour);
      }
    }
    return this;
  }
  ell(cx, cy, rx, ry, c, flat) {
    const hi = lite(c, 0.4), lo = dark(c, 0.32);
    return this.fill((x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1,
      flat ? c : (x, y) => { const l = -((x - cx) / rx) * 0.45 - ((y - cy) / ry) * 0.8; return l > 0.48 ? hi : l < -0.38 ? lo : c; },
      cx - rx, cy - ry, cx + rx, cy + ry);
  }
  rect(x, y, w, h, c, flat) {
    const hi = lite(c, 0.32), lo = dark(c, 0.3);
    return this.fill(() => true, flat || w < 3 || h < 3 ? c : (u, v) => (v < y + 1 || u < x + 1 ? hi : v > y + h - 1.2 || u > x + w - 1.2 ? lo : c), x, y, x + w, y + h);
  }
  poly(pts, c, shade = true) {
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const hi = lite(c, 0.3), lo = dark(c, 0.3);
    return this.fill((x, y) => {
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
      }
      return inside;
    }, shade ? (x, y) => { const t = ((x - x0) / (x1 - x0 || 1)) * 0.4 + ((y - y0) / (y1 - y0 || 1)) * 0.6; return t < 0.28 ? hi : t > 0.72 ? lo : c; } : c, x0, y0, x1, y1);
  }
  line(x0, y0, x1, y1, w, c) {
    const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1;
    return this.fill((x, y) => {
      const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / l2));
      return (x - x0 - t * dx) ** 2 + (y - y0 - t * dy) ** 2 <= (w / 2) ** 2;
    }, c, Math.min(x0, x1) - w, Math.min(y0, y1) - w, Math.max(x0, x1) + w, Math.max(y0, y1) + w);
  }
  outline(c = '#140f24') {
    const src = this.d.slice(), at = (x, y) => (x >= 0 && y >= 0 && x < this.w && y < this.h ? src[y * this.w + x] : null);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (!at(x, y) && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) this.set(x, y, c);
    }
    return this;
  }
  url() {
    const cv = document.createElement('canvas'); cv.width = this.w; cv.height = this.h;
    const g = cv.getContext('2d'), im = g.createImageData(this.w, this.h);
    this.d.forEach((c, i) => { if (c) { const v = vivid(c); im.data.set([v[0], v[1], v[2], c[3] ?? 255], i * 4); } });
    g.putImageData(im, 0, 0);
    return cv.toDataURL();
  }
}
const INK = '#17112b';
const eye = (p, x, y, w = 2, h = 3, c = INK) => { p.rect(x, y, w, h, c, true); p.rect(x, y, 1, 1, '#ffffff', true); };

/* ================= Creatures (32x32 grid, facing left) ================= */
const CREATURE = {
  slime(p, c) {
    p.ell(16, 21, 12, 9, c).rect(4, 22, 24, 7, c, true).ell(16, 27, 12.5, 3.4, dark(c, 0.3), true).ell(16, 20.5, 11, 8, c);
    p.ell(11, 15.5, 3, 1.6, lite(c, 0.75), true); eye(p, 8, 19); eye(p, 14, 19); p.rect(10, 24, 4, 1, INK, true);
    p.ell(23, 22, 1.6, 1.6, lite(c, 0.45), true).ell(20, 26, 1.1, 1.1, lite(c, 0.45), true);
  },
  bat(p, c) {
    const w = dark(c, 0.2);
    p.poly([[14, 13], [4, 4], [1, 14], [5, 13], [6, 18], [10, 16], [13, 19]], w).poly([[18, 13], [27, 3], [31, 14], [27, 13], [26, 18], [22, 16], [19, 19]], w);
    p.poly([[11, 11], [11, 5], [15, 9]], c).poly([[21, 11], [21, 5], [17, 9]], c).ell(16, 15, 6, 6, c);
    eye(p, 12, 13, 2, 3, '#ffd257'); eye(p, 17, 13, 2, 3, '#ffd257'); p.rect(13, 18, 1, 2, '#ffffff', true).rect(17, 18, 1, 2, '#ffffff', true);
    p.line(14, 21, 13, 24, 1.4, w).line(18, 21, 19, 24, 1.4, w);
  },
  mushroom(p, c) {
    p.rect(10, 16, 12, 12, '#efe0c4').ell(16, 28, 7, 2.5, '#d9c4a0');
    p.fill((x, y) => ((x - 16) / 14) ** 2 + ((y - 15) / 11) ** 2 <= 1 && y < 17, (x, y) => (y > 15.4 ? dark(c, 0.45) : (x - 16) * 0.4 + (y - 10) < -5 ? lite(c, 0.35) : y > 13 || x > 25 ? dark(c, 0.22) : c), 2, 4, 30, 17);
    p.ell(9, 11, 2.6, 2, '#fff1d6', true).ell(18, 7.5, 2.4, 1.7, '#fff1d6', true).ell(24, 12.5, 1.8, 1.4, '#fff1d6', true);
    eye(p, 11, 19); eye(p, 16, 19); p.line(12, 25, 16, 25, 1, INK).ell(10, 23.5, 1.3, 0.8, '#eea38f', true);
  },
  beetle(p, c) {
    for (const x of [11, 17, 23]) p.line(x, 23, x - 2, 29, 1.6, dark(c, 0.5));
    p.ell(18, 19, 12, 9, c).line(19, 10.5, 21, 27, 1.1, dark(c, 0.5)).ell(13, 14, 2.4, 1.3, lite(c, 0.7), true);
    p.ell(7, 21, 5, 5, dark(c, 0.22)); p.poly([[5, 17], [0, 9], [3, 9], [9, 16]], lite(c, 0.35)); eye(p, 4, 20, 2, 2, '#ffe9a8');
    p.ell(16, 21, 1.6, 1.6, dark(c, 0.3), true).ell(25, 17, 1.8, 1.8, dark(c, 0.3), true);
  },
  skull(p, c) {
    const robe = '#4a3a6b';
    p.poly([[9, 20], [23, 20], [28, 31], [5, 31]], robe).line(9, 23, 3, 26, 2.4, robe).ell(2.6, 26, 1.8, 1.8, c);
    p.ell(16, 12, 10, 9.5, c).rect(10, 17, 11, 6, c); p.ell(11.5, 13, 2.7, 3, INK, true).ell(19, 13, 2.7, 3, INK, true);
    p.rect(11, 13, 1.2, 1.2, '#ff7a5c', true).rect(18.5, 13, 1.2, 1.2, '#ff7a5c', true).poly([[14, 18], [16, 18], [15, 15.5]], INK, false);
    for (const x of [12, 14.5, 17]) p.rect(x, 20, 1, 3, INK, true);
  },
  wisp(p, c) {
    p.poly([[16, 1], [22, 11], [26, 8], [26, 20], [6, 20], [5, 12], [10, 13], [11, 7]], c).ell(16, 20, 10.5, 9, c);
    p.ell(15.5, 21, 7, 6.6, lite(c, 0.45), true).ell(15, 22.5, 4.6, 4.2, lite(c, 0.85), true).poly([[13, 16], [16, 8], [18, 16]], lite(c, 0.45), false);
    eye(p, 11, 20); eye(p, 16, 20); p.rect(13, 25, 3, 1, INK, true); p.rect(27, 3, 2, 2, lite(c, 0.4), true).rect(4, 6, 1.6, 1.6, lite(c, 0.4), true);
  },
  golem(p, c) {
    const s = dark(c, 0.18);
    p.rect(9, 23, 6, 8, s).rect(18, 23, 6, 8, s).rect(1, 13, 6, 12, s).rect(25, 12, 6, 13, s).rect(0, 23, 8, 6, c).rect(25, 23, 7, 6, c);
    p.rect(6, 10, 20, 15, c).rect(9, 2, 13, 10, lite(c, 0.12)); p.rect(10, 6, 10, 3, INK, true).rect(11, 6.5, 2.2, 2, '#ffcf5a', true).rect(16, 6.5, 2.2, 2, '#ffcf5a', true);
    p.line(12, 12, 15, 17, 1, dark(c, 0.5)).line(15, 17, 13, 21, 1, dark(c, 0.5)).line(22, 13, 20, 17, 1, dark(c, 0.5)); p.rect(8, 10, 5, 2, '#7fae52', true).rect(22, 2, 0, 0, c);
  },
  crab(p, c) {
    for (const [x, d] of [[9, -5], [13, -3], [20, 3], [24, 5]]) p.line(x, 24, x + d, 30, 1.7, dark(c, 0.3));
    p.line(8, 20, 4, 14, 2.6, c).line(25, 20, 29, 14, 2.6, c); p.ell(4.5, 11, 4.4, 4.6, c).ell(28, 11, 3.8, 4.4, c);
    p.poly([[4, 11], [1, 4], [7, 4]], [0, 0, 0, 0], false).poly([[28, 11], [26, 4], [31, 4]], [0, 0, 0, 0], false);
    p.ell(16.5, 21.5, 11, 7, c); p.line(13, 16, 12, 11, 1.5, c).line(19, 16, 20, 11, 1.5, c).ell(12, 10, 2.3, 2.3, '#ffffff', true).ell(20, 10, 2.3, 2.3, '#ffffff', true);
    p.rect(11, 9.6, 1.6, 1.6, INK, true).rect(19, 9.6, 1.6, 1.6, INK, true).line(12, 23, 18, 23, 1, INK).ell(12, 18, 2.4, 1, lite(c, 0.6), true);
  },
  serpent(p, c) {
    p.ell(19, 26, 11, 4.6, c).ell(20, 21, 8, 4, dark(c, 0.12)).line(20, 19, 21, 12, 6, c).line(21, 12, 15, 8, 6.5, c).ell(10, 9, 7.5, 5.4, c);
    p.line(18, 20, 18.6, 12, 2, lite(c, 0.65)).ell(8, 12, 5, 1.6, lite(c, 0.65), true); eye(p, 7, 6, 2, 3, '#ffe066'); p.rect(8, 7, 1, 2, INK, true);
    p.line(3, 11, 0, 12.5, 1, '#ff5c7a'); for (const [x, y] of [[25, 9], [26, 14], [28, 22]]) p.poly([[x - 2, y], [x + 3, y - 3], [x, y + 3]], dark(c, 0.35));
  },
  eye(p, c) {
    for (const [x, y] of [[8, 30], [14, 31], [20, 31], [25, 29]]) p.line(x * 0.6 + 6.4, 22, x, y, 2, '#b3557d');
    p.ell(16, 15, 13, 12.5, c); p.ell(11, 15.5, 6.6, 7.4, '#c9486a').ell(10, 15.5, 4.6, 5.6, '#ffb84d', true).ell(9, 15.5, 2, 4.4, INK, true).rect(7, 11.5, 2, 2, '#ffffff', true);
    p.line(28, 10, 22, 12, 1, '#d9738f').line(28, 20, 21, 19, 1, '#d9738f').line(20, 4, 19, 8, 1, '#d9738f');
  },
  book(p, c) {
    p.poly([[1, 8], [15, 12], [15, 29], [1, 24]], c).poly([[31, 8], [17, 12], [17, 29], [31, 24]], c);
    p.poly([[3, 7], [15.5, 11], [15.5, 26], [3, 21]], '#f4e8cb', false).poly([[29, 7], [16.5, 11], [16.5, 26], [29, 21]], '#dccba6', false).rect(15.4, 11, 1.4, 17, dark(c, 0.5), true);
    for (const y of [19, 21.5]) p.line(5, y - 2.4, 13, y, 0.9, '#a8906c').line(27, y - 2.4, 19, y, 0.9, '#a8906c');
    p.ell(9, 13.4, 2.8, 3, INK, true).ell(23, 13.4, 2.8, 3, INK, true).rect(8, 12, 1.6, 1.8, '#ff6b8b', true).rect(22, 12, 1.6, 1.8, '#ff6b8b', true);
    for (const x of [4, 8, 12, 18, 22, 26]) p.poly([[x, 25 + Math.abs(16 - x) * -0.2 + 2], [x + 3, 25 + Math.abs(16 - x) * -0.2 + 2], [x + 1.5, 30 - Math.abs(16 - x) * 0.2]], '#ffffff', false);
  },
  fox(p, c) {
    p.ell(26, 15, 4.5, 8, c).ell(27, 9, 3, 3.6, '#fff4df', true); p.ell(18, 21, 9, 6, c);
    for (const x of [12, 16, 21, 24]) p.rect(x, 24, 2.4, 6, dark(c, 0.45), true);
    p.poly([[4, 11], [4, 2], [9, 7]], c).poly([[12, 8], [15, 2], [16, 11]], c).ell(10, 13.5, 7, 6, c).poly([[7, 14], [0, 17.5], [8, 19]], '#fff4df', false).ell(11, 20, 3.6, 3, '#fff4df', true);
    p.rect(0, 16.4, 2, 2, INK, true); eye(p, 6, 12, 2, 2.6);
  },
  owl(p, c) {
    p.ell(16, 18, 10, 12, c).poly([[7, 9], [6, 1], [13, 6]], c).poly([[25, 9], [26, 1], [19, 6]], c).ell(16, 22, 6, 7.5, lite(c, 0.5), true);
    for (const [x, y] of [[13, 20], [17, 20], [15, 23], [19, 23], [13, 26], [17, 26]]) p.rect(x, y, 1.6, 1, dark(c, 0.15), true);
    p.ell(25, 19, 3, 8, dark(c, 0.28)).ell(7.5, 19, 2.6, 8, dark(c, 0.28)); p.ell(11.5, 11.5, 4.2, 4.2, '#fff6dc', true).ell(20.5, 11.5, 4.2, 4.2, '#fff6dc', true);
    p.ell(11.5, 11.5, 2.2, 2.4, INK, true).ell(20.5, 11.5, 2.2, 2.4, INK, true).rect(10.6, 10, 1, 1, '#ffffff', true).rect(19.6, 10, 1, 1, '#ffffff', true).poly([[14, 13], [18, 13], [16, 17]], '#f0a040');
    p.rect(12, 29.4, 3, 1.4, '#f0a040', true).rect(17, 29.4, 3, 1.4, '#f0a040', true);
  },
  moth(p, c) {
    p.poly([[16, 14], [3, 3], [1, 15], [8, 19]], c).poly([[16, 14], [29, 3], [31, 15], [24, 19]], c).poly([[15, 17], [5, 20], [9, 28], [15, 23]], dark(c, 0.15)).poly([[17, 17], [27, 20], [23, 28], [17, 23]], dark(c, 0.15));
    p.ell(7, 11, 2.6, 2.6, '#c96f4f', true).ell(25, 11, 2.6, 2.6, '#c96f4f', true).ell(7, 11, 1.1, 1.1, INK, true).ell(25, 11, 1.1, 1.1, INK, true);
    p.ell(16, 18, 3.2, 8, lite(c, 0.4)).ell(16, 10.5, 3.8, 3.4, lite(c, 0.4)); eye(p, 13, 10, 2, 2); eye(p, 17, 10, 2, 2); p.line(14.5, 8, 10, 2, 1, dark(c, 0.4)).line(17.5, 8, 22, 2, 1, dark(c, 0.4));
  },
  toad(p, c) {
    p.ell(25, 25, 5, 5, dark(c, 0.15)).ell(17, 22, 12, 8.5, c).ell(12, 26, 8, 4, lite(c, 0.55), true).ell(9, 13, 4, 4, c).ell(18, 12, 4, 4, c);
    p.ell(8.6, 12.6, 2.4, 2.6, '#ffe28a', true).ell(17.6, 11.6, 2.4, 2.6, '#ffe28a', true).rect(7, 12.4, 3, 1.2, INK, true).rect(16, 11.4, 3, 1.2, INK, true);
    p.line(5, 21, 18, 21.4, 1, INK).ell(24, 17, 1.8, 1.5, dark(c, 0.3), true).ell(21, 21.5, 1.4, 1.2, dark(c, 0.3), true).ell(27, 21, 1.3, 1.1, dark(c, 0.3), true); p.rect(5, 28.6, 5, 2, dark(c, 0.2), true).rect(20, 28.6, 7, 2, dark(c, 0.2), true);
  },
};
/* Calamity shapes. Ordinary endless bosses borrow them too. */
Object.assign(CREATURE, {
  dragon(p, c) {
    const w = dark(c, 0.25), belly = lite(c, 0.5);
    p.poly([[17, 14], [20, 1], [25, 5], [31, 2], [30, 12], [26, 18]], w).line(18, 14, 21, 2, 1.2, c).line(20, 15, 30, 3, 1.2, c);
    p.line(25, 25, 31, 19, 3, c).poly([[29, 20], [32, 14], [32, 21]], lite(c, 0.3)); p.ell(20, 22, 8.5, 7, c).ell(17, 24, 5, 5, belly, true);
    p.line(15, 20, 11, 11, 5.4, c).ell(8.5, 8.5, 6, 4.4, c).poly([[4, 9], [0, 11], [1, 13.4], [9, 13]], c).poly([[10, 5], [15, 0], [13.4, 7]], lite(c, 0.6)).poly([[7, 5], [9, 0], [10.4, 5.6]], lite(c, 0.6));
    p.rect(6, 7, 2.2, 2, '#ffe066', true).rect(6, 7, 1, 2, INK, true).rect(2, 13, 1.2, 1.6, '#ffffff', true).rect(5, 13, 1.2, 1.6, '#ffffff', true).poly([[0, 14], [4, 16], [1, 19]], '#ffb04d', false);
    p.rect(13, 27, 4.4, 4.4, w).rect(22, 27, 4.6, 4.4, w); for (const x of [13, 15, 22, 24.4]) p.rect(x, 30.4, 1.2, 1.2, '#fff4df', true);
  },
  kraken(p, c) {
    for (const [x, y, x2, y2] of [[8, 20, 1, 30], [11, 22, 7, 31], [16, 23, 16, 31], [21, 22, 25, 31], [24, 20, 31, 29]]) p.line(x, y, x2, y2, 3.6, dark(c, 0.15)).rect((x + x2) / 2 - 1, (y + y2) / 2, 1.4, 1.4, lite(c, 0.6), true);
    p.line(7, 18, 1, 9, 2.8, c).line(1.6, 9, 4, 5, 2.4, c).line(25, 18, 31, 10, 2.8, c).line(31, 10, 28, 6, 2.4, c); p.ell(16, 11, 9, 10.5, c).ell(16, 19, 9.6, 5.6, c);
    p.ell(11.6, 17, 2.8, 3, '#ffe28a', true).ell(20, 17, 2.8, 3, '#ffe28a', true).rect(10.6, 15.4, 1.6, 3.4, INK, true).rect(19, 15.4, 1.6, 3.4, INK, true); p.ell(13, 6, 2.6, 1.8, lite(c, 0.6), true).ell(20, 9, 1.4, 1.2, dark(c, 0.3), true).ell(18, 5, 1, 1, dark(c, 0.3), true);
  },
  treant(p, c) {
    const g = '#5f9a4a'; p.line(9, 17, 1, 11, 2.8, c).line(23, 17, 31, 10, 2.8, c).line(1, 11, 0.5, 7, 1.6, c).line(31, 10, 31, 6, 1.6, c);
    p.poly([[9, 10], [23, 10], [22, 22], [27, 31], [19, 28.6], [15, 31.4], [12, 28.6], [5, 31], [10, 22]], c); p.ell(9, 7, 6, 5, g).ell(23, 7, 6, 5, g).ell(16, 5, 7, 5, lite(g, 0.12)).ell(2, 7, 2.4, 2.4, g).ell(30, 6, 2.2, 2.2, g);
    p.ell(12.4, 15, 2.2, 2.6, INK, true).ell(19.4, 15, 2.2, 2.6, INK, true).rect(12, 14.4, 1.4, 1.6, '#ffb84d', true).rect(19, 14.4, 1.4, 1.6, '#ffb84d', true).poly([[11, 20], [21, 20], [18, 24], [14, 24]], INK, false).rect(13, 20, 1.6, 1.6, lite(c, 0.5), true).rect(17.4, 20, 1.6, 1.6, lite(c, 0.5), true); p.rect(8, 4, 1.6, 1.6, '#ff8b8b', true).rect(22, 7, 1.6, 1.6, '#ff8b8b', true);
  },
  knight(p, c) {
    const cl = '#6a2f55'; p.poly([[12, 11], [24, 11], [30, 31], [10, 30]], cl); p.rect(11, 24, 4.4, 7, dark(c, 0.2)).rect(18, 24, 4.4, 7, dark(c, 0.2)); p.rect(9.6, 11, 14, 14, c).ell(9.6, 13, 4, 3.6, lite(c, 0.15)).ell(23.6, 13, 4, 3.6, lite(c, 0.15)).line(16.6, 12, 16.6, 24, 1, dark(c, 0.4));
    p.rect(11, 1.6, 11, 10, c).rect(11, 5.6, 10, 2.4, INK, true).rect(12.4, 6, 2, 1.6, '#8fd8ff', true).rect(17, 6, 2, 1.6, '#8fd8ff', true).poly([[16, 2], [18, -1], [26, 1], [22, 4]], '#d9566f'); p.line(8, 17, 5, 21, 3, c);
    p.line(5, 26, 5, 3, 2.6, '#dfe7f2').line(4.2, 24, 4.2, 4, 0.9, '#ffffff').line(1.6, 22, 8.4, 22, 1.8, '#e0b25a').line(5, 23, 5, 27, 1.8, '#6b4630');
  },
  moon(p, c) {
    p.ell(16, 15.6, 15, 15, c); for (const [x, y, r] of [[24, 8, 2.6], [26, 18, 3], [19, 26, 2.4], [8, 5.6, 1.8], [18, 4.4, 1.3]]) p.ell(x, y, r, r, dark(c, 0.22), true).ell(x + 0.6, y + 0.6, r * 0.6, r * 0.6, dark(c, 0.34), true);
    p.ell(9, 13, 3.2, 3.8, INK, true).ell(18, 13, 3.2, 3.8, INK, true).ell(8.4, 13.6, 1.5, 2, '#ff7ad0', true).ell(17.4, 13.6, 1.5, 2, '#ff7ad0', true); p.poly([[5, 19], [21, 19], [17, 25], [9, 25]], INK, false); for (const x of [7, 10.4, 13.8, 17.2]) p.poly([[x, 19], [x + 2.4, 19], [x + 1.2, 22]], '#ffffff', false);
  },
  hydra(p, c) {
    p.ell(20, 25, 10, 6.6, c).line(28, 25, 31.4, 18, 2.6, c).ell(16, 27, 6, 3.6, lite(c, 0.5), true);
    for (const [x, y, k] of [[24, 6, dark(c, 0.2)], [6, 15, c], [13, 6, lite(c, 0.12)]]) { p.line(18, 22, x + 4, y + 1, 4.4, k).ell(x + 1.4, y, 4.8, 3.6, k).poly([[x + 3, y - 3], [x + 7, y - 6], [x + 5.6, y - 0.6]], lite(k, 0.5)); p.rect(x - 1.4, y - 1.6, 1.8, 1.8, '#ffe066', true).rect(x - 1.4, y - 1.6, 0.9, 1.8, INK, true).line(x - 3, y + 2, x + 1, y + 2.2, 0.9, INK); }
    p.rect(13, 28.6, 4.4, 3, dark(c, 0.2), true).rect(23, 28.6, 4.4, 3, dark(c, 0.2), true);
  },
});
export const MONSTERS = Object.keys(CREATURE);
const HEAD_TOP = { slime: [16, 13], bat: [16, 9], mushroom: [16, 5], beetle: [18, 11], skull: [16, 3], wisp: [16, 6], golem: [15.5, 2], crab: [16, 9], serpent: [11, 4], eye: [16, 3], book: [16, 11], dragon: [9, 5], kraken: [16, 1.6], treant: [16, 1.6], knight: [16.5, 2], moon: [16, 1.6], hydra: [15.6, 3] };

/** d: { k scale, crown, horns, wings, eyes, hue }. Returns the painted canvas. */
function creature(art, colour, d = null) {
  const k = d?.k || 1, top = d ? (k > 1.6 ? 6 : 8) : 0, side = d?.wings ? 9 : 0, c = d?.hue ? hueShift(colour, d.hue) : colour;
  const p = new Px(Math.round((32 + side * 2) * k), Math.round((32 + top) * k), k);
  if (d) { const f = p.fill.bind(p); p.fill = (t, col, x0, y0, x1, y1) => f((x, y) => t(x - side, y - top), typeof col === 'function' ? (x, y) => col(x - side, y - top) : col, x0 + side, y0 + top, x1 + side, y1 + top); }
  const [x, y] = HEAD_TOP[art] || [16, 6];
  if (d?.wings) for (const m of [-1, 1]) { const X = (v) => 16 + m * v; p.poly([[X(6), 16], [X(13), 1], [X(24.6), -2], [X(21), 7], [X(23.6), 14], [X(17), 14.6], [X(15), 21], [X(10), 18]], dark(c, 0.3)).line(X(7), 16, X(24), -1, 1.3, lite(c, 0.3)); }
  if (d?.horns) for (const m of [-1, 1]) p.poly([[x + m * 3, y + 4], [x + m * 8, y + 3], [x + m * 12, y - 6], [x + m * 7, y - 1]], '#e8dcc4');
  if (d?.crown === 'halo') p.fill((u, v) => { const r = ((u - x) / 8) ** 2 + ((v - (y - 4)) / 2.6) ** 2; return r < 1 && r > 0.42; }, '#fff0a0', x - 9, y - 8, x + 9, y);
  (CREATURE[art] || CREATURE.slime)(p, c);
  p.d = p.d.map((v) => (v && v[3] === 0 ? null : v));
  if (d?.eyes) for (const [u, v] of [[x - 3.4, y + 3], [x + 2.4, y + 3], [x - 0.6, y + 1.4]]) p.rect(u, v, 1.6, 1.6, '#ff3d6e', true).rect(u, v, 0.8, 0.8, '#ffffff', true);
  if (d?.crown === 'gold' || d?.crown === 'silver') {
    const gold = d.crown === 'gold' ? '#ffd257' : '#c9d3e8';
    p.poly([[x - 6, y + 1.5], [x - 7.5, y - 6], [x - 3.4, y - 2.5], [x, y - 7.5], [x + 3.4, y - 2.5], [x + 7.5, y - 6], [x + 6, y + 1.5]], gold);
    p.rect(x - 6, y, 12, 2, dark(gold, 0.3), true).rect(x - 1, y - 0.2, 2, 2, d.crown === 'gold' ? '#ff5c7a' : '#6fd3ff', true);
  } else if (d?.crown === 'spikes') for (const i of [-6, -3, 0, 3, 6]) p.poly([[x + i - 1.6, y + 1.6], [x + i + i * 0.2, y - 5.6 + Math.abs(i) * 0.4], [x + i + 1.6, y + 1.6]], '#b9a7ff');
  return p.outline();
}

/* ================= Hero (facing right, layered from what is worn) ================= */
/** L comes from config/cosmetics.js: { hat, outfit, weapon, back, hands, boots, lantern }, each { shape, c, c2, shine }.
    tier adds the peak-gear finery (gold trim, wings, halo). Always 48x48 so hats and wings have room. */
/** With `cut`, nothing is flattened: every body part is painted on its own sheet and handed over by name,
    so js/engine/pose.js can move arms, legs, head, cape and weapon separately. */
function hero({ look: L = {}, tier = 0, step = 0 } = {}, cut = null) {
  const X = cut ? 28 : 8, Y = cut ? 32 : 16, p = cut ? new Px(88, 64) : new Px(48, 48), mark = (name) => { if (cut) { cut[name] = p.d; p.d = new Array(p.w * p.h).fill(null); } };
  const skin = L.skin || '#f3c79a', o = L.outfit || { shape: 'plain', c: '#8a4b5c', c2: '#f0c46a' }, cloak = o.c;
  const trim = tier ? '#ffd257' : o.c2, boot = L.boots?.c || '#4a3524', glove = L.hands?.c, light = L.lantern?.c || '#ffe28a', back = L.back && L.back.shape !== 'none' ? L.back : null;
  const f = p.fill.bind(p);
  p.fill = (t, col, x0, y0, x1, y1) => f((x, y) => t(x - X, y - Y), typeof col === 'function' ? (x, y) => col(x - X, y - Y) : col, x0 + X, y0 + Y, x1 + X, y1 + Y);
  if (back) put('back', p, back); mark('back');
  if (tier >= 3) HATS.halo(p);
  if (tier >= 4) for (const [x, y] of [[8, -7], [16, -10], [24, -7]]) p.poly([[x, y - 2.6], [x + 1.8, y], [x, y + 2.6], [x - 1.8, y]], '#ffffff');
  mark('halo'); p.poly([[9, 13], [19, 13], [21, 27], [3, 29]], dark(o.shape === 'sash' ? o.c2 : cloak, 0.3)); mark('cloak');
  p.line(7, 25, 3, 5, 1.6, '#8c6239').line(3, 5, 0.5, 6.5, 1.4, '#8c6239');
  p.rect(0, 8, 5, 6, '#5c4a35').rect(1, 9, 3, 4, light, true).rect(1.6, 10, 1.6, 2, '#ffffff', true).rect(1.4, 7, 2.2, 1, '#8c6239', true);
  mark('lamp'); for (const [name, x] of [['legB', 11], ['legF', 16.5]]) { FEET[L.boots?.shape in FEET ? L.boots.shape : 'treads'](p, boot, L.boots?.c2 || '#8c6239', [x]); mark(name); }
  p.poly(GOWNS.has(o.shape) ? [[10, 15], [20, 15], [22, 29], [8, 29]] : [[10, 15], [20, 15], [21, 26], [9, 26]], cloak);
  put('outfit', p, o);
  p.rect(9.6, 21.4, 11, 1.6, trim, true).rect(14.6, 21, 2.2, 2.4, lite(trim, 0.5), true);
  mark('body'); if (L.hair) smallHead(p, L); else {
  p.ell(15.6, 10, 7.6, 7.4, cloak).poly([[9, 6], [5, 9.5], [10, 13]], cloak).ell(18, 11.2, 5, 4.8, dark(cloak, 0.55), true).ell(18.4, 11.6, 4.2, 4, skin, true);
  p.rect(17.4, 10.2, 1.5, 2.8, INK, true).rect(20.6, 10.2, 1.5, 2.8, INK, true).rect(18, 14, 2.6, 0.9, '#b5674f', true).ell(16.6, 13.4, 1, 0.7, '#ea9a80', true);
  }
  if (L.hat) put('hat', p, L.hat); mark('head');
  if (L.weapon) put('weapon', p, L.weapon); else ARMS.sword(p, '#dfe7f2', trim); mark('weapon');
  if (L.aura) p.line(14, 14.6, 17.6, 16, 1, '#ffd257').ell(18, 16.6, 2.8, 2.4, tier ? '#ffd257' : '#c9d1de').ell(18, 16.6, 1.7, 1.5, L.aura.c, true).rect(17.4, 15.8, 1, 1, '#ffffff', true);
  else if (tier) p.ell(18, 16.4, 3.2, 2.4, '#ffd257').rect(17.2, 15.6, 1.4, 1.4, '#ffffff', true);
  mark('charm'); p.line(18, 18, 21.6, 20.6, 3, cloak);
  FISTS[glove ? L.hands.shape : 'bare']?.(p, glove || skin, L.hands?.c2); if (cut) { mark('arm'); return cut; }
  p.outline();
  const glint = (x, y) => { const s = (u, v, c) => p.set(x + 8 + u, y + 16 + v, c); s(0, 0, '#ffffff'); for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) s(u, v, '#fff3b0'); };
  if (L.weapon?.shine >= 5) glint(29, 6); if (L.hat?.shine >= 5) glint(11, 0); if (L.hat?.shine >= 7) glint(21, 3); if (o.shine >= 6) glint(13, 18);
  return p.url();
}
const GOWNS = new Set(['robe', 'stars', 'vestment']);
/** Paint one part: grown from its seed if it has one, otherwise a hand-drawn shape. */
function put(part, p, l) {
  if (l.g !== undefined && Object.hasOwn(GROWN[part] || {}, l.shape)) GROWN[part][l.shape](p, l.c, l.c2, seeded(l.g), { dark, lite, mix });
  else ({ hat: HATS, weapon: ARMS, back: BACKS, outfit: CLOTH })[part][l.shape]?.(p, l.c, l.c2);
}
const FEET = {
  treads: (p, c, d, at) => { for (const x of at) p.rect(x, 24, 3.4, 6, c).rect(x, 28.4, 5, 1.8, dark(c, 0.3), true).rect(x - 0.4, 24.6, 4.2, 1.2, lite(c, 0.35), true); },
  sabatons: (p, c, d, at) => { for (const x of at) p.rect(x - 0.2, 23.4, 4, 6.8, mix(c, '#c9d1de', 0.5)).poly([[x, 27.6], [x + 4.6, 27.6], [x + 7, 30.2], [x, 30.2]], mix(c, '#c9d1de', 0.5)).rect(x - 0.2, 25.4, 4, 1.1, d, true); },
  slippers: (p, c, d, at) => { for (const x of at) p.rect(x + 0.4, 24, 2.6, 4.4, '#d9c7a8', true).rect(x - 0.2, 27.6, 5.4, 2.6, c).ell(x + 5.2, 27.2, 1.3, 1.3, d, true); },
};
const FISTS = {
  bare: (p, c) => p.ell(21.6, 20.8, 1.8, 1.8, c, true),
  grips: (p, c) => p.ell(21.6, 20.8, 2.1, 2.1, c),
  gauntlets: (p, c, d) => p.line(18.4, 19.8, 20.6, 17.4, 2, d || lite(c)).ell(21.8, 20.8, 2.7, 2.6, mix(c, '#c9d1de', 0.4)),
  wraps: (p, c, d) => p.line(18.6, 19.6, 20, 17.8, 1, d || lite(c)).line(20, 20.8, 21.4, 18.8, 1, d || lite(c)).ell(21.8, 21, 1.9, 1.9, c),
};
const CLOTH = {
  stripes: (p, c, d) => { for (const y of [16.6, 19, 24]) p.rect(10.4, y, 9.6, 1.1, d, true); },
  dots: (p, c, d) => { for (const [x, y] of [[11.4, 17], [14.4, 18.8], [17.4, 17], [11.4, 24], [15, 24.6], [18.2, 24]]) p.rect(x, y, 1.4, 1.4, d, true); },
  hem: (p, c, d) => { p.rect(9.4, 24.4, 11.4, 1.6, d, true).line(15, 15, 15, 26, 1, d); },
  sash: (p, c, d) => { p.line(10.6, 16, 19.6, 24, 2.2, d); },
  plate: (p, c, d) => { p.rect(11, 15.4, 8.4, 6, '#aeb9cc').rect(12, 23, 3, 3, '#9aa6bd', true).rect(16, 23, 3, 3, '#9aa6bd', true).rect(14.6, 16.6, 1.4, 4, d, true); },
  scales: (p, c, d) => { for (let y = 16; y < 26; y += 2) for (let x = 10 + (y % 4 ? 0 : 1); x < 20; x += 2) p.rect(x, y, 1, 1, d, true); },
  checks: (p, c, d) => { for (let y = 15; y < 26; y += 2) for (let x = 10 + (y % 4 === 1 ? 2 : 0); x < 19.6; x += 4) p.rect(x, y, 2, 2, d, true); },
  robe: (p, c, d) => { p.line(15, 15, 15, 29, 1.6, d).rect(8.4, 27.6, 13.4, 1.4, d, true); },
  stars: (p, c, d) => { for (const [x, y] of [[12, 18], [17.6, 17.4], [11, 25], [16, 26], [19.4, 24.4]]) p.rect(x, y - 0.8, 0.9, 2.6, d, true).rect(x - 0.8, y, 2.6, 0.9, d, true); },
};
const BACKS = {
  streamers: (p, c, d) => { for (let i = 0; i < 5; i++) { const y = 2 + i * 6, k = i % 2 ? c : d; p.line(10, 16, 2, y, 1.8, k).line(2, y, -4, y - 5, 1.8, k).line(-4, y - 5, -8, y + 1, 1.8, k); } },
  cupid: (p, c) => { for (const m of [-1, 1]) for (let i = 0; i < 4; i++) p.line(12, 15, 12 + m * (13 - i * 2) * (m > 0 ? 0.7 : 1), 4 + i * 5, 3.4, i % 2 ? '#ffffff' : lite(c, 0.7)); p.ell(8, 20, 2.4, 2.4, c).ell(11.4, 20, 2.4, 2.4, c); },
  floatie: (p, c, d) => { p.fill((x, y) => { const r = Math.hypot(x - 7, y - 14); return r < 11 && r > 6; }, (x, y) => (Math.floor((Math.atan2(y - 14, x - 7) + 3.15) * 1.27) % 2 ? rgb(c) : rgb('#ffffff')), -4, 3, 18, 25); },
  giftsack: (p, c, d) => p.ell(4, 16, 9, 10, c).poly([[4, 8], [12, 4], [12, 11]], c).rect(-1, 3, 6, 6, d).line(2, 3, 2, 9, 1.2, '#ffffff'),
  pack: (p, c, d) => p.ell(7, 19, 5, 6, c).rect(3.4, 17.4, 5, 3.4, d).line(4, 12.4, 11, 12.4, 2.4, d),
  tail: (p, c) => p.line(9, 25, 3, 24, 4, c).line(3, 24, -2, 17, 5, c).ell(-2.6, 14, 2.6, 3.4, '#fff4df'),
  kite: (p, c, d) => p.line(10, 14, 0, -4, 0.7, '#c9d1de').poly([[0, -14], [6, -6], [0, 1], [-5, -6]], c).line(0, -14, 0, 1, 0.9, d).line(-5, -6, 6, -6, 0.9, d),
  quiver: (p, c, d) => p.line(6, 24, 11, 9, 4.4, c).line(10, 9, 8.4, 2, 1, '#e6d3b0').line(12, 9, 12, 1, 1, '#e6d3b0').rect(7.4, 0, 2.2, 2.6, d, true).rect(11, -1, 2.2, 2.6, d, true),
  shell: (p, c, d) => p.ell(8, 19, 7.4, 7.6, c).ell(7.6, 19, 3, 3.2, d).line(3, 14, 5.6, 17, 1, dark(c, 0.4)).line(3, 24, 5.6, 21, 1, dark(c, 0.4)),
  banner: (p, c, d) => p.line(8, 26, 8, -12, 1.4, '#8c6239').poly([[8, -12], [-6, -9], [-3, -4], [-6, 1], [8, 0]], c).rect(1, -7.4, 3.4, 3.4, d, true),
  shield: (p, c, d) => p.poly([[1, 11], [14, 11], [14, 20], [7.4, 27], [1, 20]], c).line(7.4, 12, 7.4, 25, 1.6, d).line(2, 16, 13.4, 16, 1.6, d),
  gears: (p, c, d) => { for (const [x, y, r] of [[4, 12, 6], [1, 22, 4.4]]) { for (let i = 0; i < 8; i++) p.line(x, y, x + Math.cos(i * 0.785) * (r + 1.6), y + Math.sin(i * 0.785) * (r + 1.6), 1.8, c); p.ell(x, y, r, r, c).ell(x, y, r * 0.4, r * 0.4, d, true); } },
  angel: (p, c) => { for (const m of [1, -1]) for (let i = 0; i < 6; i++) { const q = 1.3 - i * 0.27, len = (22 - i * 1.7) * (m < 0 ? 1 : 0.9); p.line(13, 16, 13 + m * Math.cos(q) * len, 16 - Math.sin(q) * len, 3.2, i % 2 ? '#ffffff' : lite(c, 0.6)); } },
  batwing: (p, c) => { for (const m of [-1, 1]) { const X = (v) => 13 + m * v * (m > 0 ? 0.8 : 1); p.poly([[X(1), 14], [X(10), -4], [X(20), -1], [X(17), 6], [X(20), 13], [X(12), 13], [X(10), 20], [X(5), 16]], c).line(X(2), 14, X(19), 0, 1.1, dark(c, 0.4)); } },
  butterfly: (p, c, d) => { for (const m of [-1, 1]) { const X = (v) => 13 + m * v * (m > 0 ? 0.8 : 1); p.ell(X(10), 6, 8, 8.6, c).ell(X(8), 20, 6, 5.6, dark(c, 0.15)).ell(X(11), 5, 3.4, 3.8, d, true).ell(X(8), 20, 2.4, 2.4, d, true); } },
  fairy: (p, c) => { for (const m of [-1, 1]) { const X = (v) => 13 + m * v * (m > 0 ? 0.8 : 1); p.poly([[X(0), 16], [X(9), -4], [X(18), -3], [X(12), 11]], lite(c, 0.5)).poly([[X(0), 17], [X(15), 15], [X(16), 21], [X(8), 23]], lite(c, 0.3)); } },
  leafwing: (p, c, d) => { for (const m of [-1, 1]) for (const [u, v] of [[16, 0], [18, 9], [13, 19]]) { const X = (q) => 13 + m * q * (m > 0 ? 0.8 : 1); p.poly([[X(1), 15], [X(u * 0.5 - 1), v * 0.5 + 4], [X(u), v], [X(u * 0.6 + 2), v * 0.6 + 9]], v === 9 ? d : c); } },
};
/* Headwear. c = main colour, d = second colour. */
const HATS = {
  partyhat: (p, c, d) => { p.poly([[9, 6], [22, 6], [16, -11]], c); for (const [x, y] of [[13, 2], [17, -2], [18, 3], [15, -6]]) p.rect(x, y, 1.6, 1.6, d, true); p.ell(16, -11.6, 2.4, 2.4, '#ffffff'); },
  winterhat: (p, c) => p.poly([[8, 5], [23, 5], [17, -6], [7, -4]], c).ell(7, -3, 3, 3, '#ffffff').line(7.6, 5.4, 23.4, 5.4, 3.6, '#ffffff'),
  bow: (p, c, d) => p.poly([[14, 0], [5, -6], [5, 5]], c).poly([[14, 0], [23, -6], [23, 5]], c).ell(14, 0, 2.6, 2.6, d),
  snorkel: (p, c, d) => p.line(8, 8, 23, 8, 1.4, c).ell(18.6, 9.6, 5, 3.4, '#aee8ff').line(8, 9, 6, -6, 2, d).line(6, -6, 9, -8, 2, d),
  rabbit: (p, c, d) => { for (const m of [-1, 1]) p.ell(15 + m * 4, -4, 2.6, 8, c).ell(15 + m * 4, -4, 1.2, 5.6, d, true); p.line(8, 4.6, 22, 4.6, 1.6, d); },
  hood: (p, c, d) => p.fill((x, y) => ((x - 16) / 8.3) ** 2 + ((y - 9.4) / 8) ** 2 <= 1 && y < 7.4, (x, y) => (y > 6 ? rgb(d) : x < 13 ? lite(c, 0.35) : rgb(c)), 7, 0, 25, 8).poly([[9, 4], [3, 6], [8, 9]], c),
  wizard: (p, c, d) => p.poly([[7, 7], [25, 7], [18, 3], [13, -10]], c).line(6, 7, 26, 7, 2.6, dark(c, 0.25)).line(10, 4.6, 21, 4.6, 1.5, d).rect(14, -1, 1.6, 1.6, d, true),
  horned: (p, c) => p.poly([[10, 5], [3, 1], [4, -5], [8, 0], [12, 3]], '#efe3c8').poly([[21, 4], [28, 0], [27, -6], [23, -1], [19, 3]], '#efe3c8').line(9, 5, 22, 5, 2.4, c),
  straw: (p, c) => p.ell(16, 5.4, 11.6, 2.6, '#e0b860').ell(16, 3, 6, 3.6, '#ecca7c').line(10.4, 4.6, 21.6, 4.6, 1.3, c),
  crown: (p, c) => p.poly([[9, 5], [8, -3], [12, 1], [16, -5], [20, 1], [24, -3], [23, 5]], '#ffd257').rect(15, 1, 2, 2, c, true).rect(10.6, 2.4, 1.4, 1.4, c, true).rect(20, 2.4, 1.4, 1.4, c, true),
  antlers: (p, c) => { for (const m of [-1, 1]) p.line(16 + m * 4, 3, 16 + m * 8, -4, 1.7, '#a8814f').line(16 + m * 7, -2, 16 + m * 11, -3, 1.4, '#a8814f').line(16 + m * 8, -4, 16 + m * 6.4, -8, 1.4, '#a8814f'); p.line(10, 4, 22, 4, 1.6, c); },
  bandana: (p, c, d) => p.line(9, 5, 23, 6, 3, c).line(9, 6, 4, 9, 1.8, c).line(9, 6, 5, 12, 1.6, dark(c, 0.2)).rect(14, 4.4, 1.4, 1.4, d, true).rect(19, 5, 1.4, 1.4, d, true),
  plume: (p, c, d) => p.fill((x, y) => ((x - 16) / 8.2) ** 2 + ((y - 8.6) / 7.8) ** 2 <= 1 && y < 8, (x, y) => (x < 13 ? '#e6ecf5' : y > 6.6 ? '#7a869c' : '#aeb9cc'), 7, 0, 25, 8).line(15, 1, 8, -5, 3, c).line(8, -5, 4, 1, 2.4, d),
  mask: (p, c) => p.ell(19, 11.4, 5, 4.8, '#f4ecd6').poly([[21, 10], [29, 14.4], [21, 14.6]], '#e2d4b0').ell(19.6, 10.2, 1.8, 1.9, INK, true).rect(19, 9.6, 1, 1, '#ff7a5c', true).ell(15.6, 3.6, 9.4, 1.8, dark(c, 0.4)).rect(11, -2, 9.4, 5.6, c),
  betacap: (p, c, d) => p.fill((x, y) => ((x - 16) / 8.4) ** 2 + ((y - 6) / 8) ** 2 <= 1 && y < 5.6, (x, y) => (x < 13 ? lite(c, 0.35) : x > 21 ? dark(c, 0.25) : rgb(c)), 7, -3, 25, 6).line(20, 5.4, 28.6, 6, 2.4, dark(c, 0.3)).line(8, 5.6, 22, 5.6, 1.8, '#6fe6ff').line(12, -1, 9, -8, 1.5, '#c9d1de').ell(9, -9, 2.4, 2.4, '#6fe6ff').rect(8, -10.4, 1.4, 1.4, '#ffffff', true).rect(15.4, -1.4, 1.4, 5.6, '#ffffff', true).rect(16, -1.4, 3, 1.3, '#ffffff', true).rect(16, 0.8, 3, 1.3, '#ffffff', true).rect(16, 3, 3.4, 1.3, '#ffffff', true).rect(18.8, -0.6, 1.3, 1.6, '#ffffff', true).rect(19, 1.8, 1.3, 1.5, '#ffffff', true),
  halo: (p) => p.fill((x, y) => { const r = ((x - 16) / 7.4) ** 2 + ((y + 1) / 2.4) ** 2; return r < 1 && r > 0.4; }, '#fff0a0', 7, -5, 25, 3),
  jester: (p, c, d) => p.poly([[9, 6], [2, 0], [5, -6], [15, 3]], c).poly([[13, 4], [15, -9], [20, 3]], d).poly([[19, 4], [27, -6], [30, 0], [23, 6]], c).ell(3.4, -6, 1.6, 1.6, '#ffd257').ell(15, -10, 1.6, 1.6, '#ffd257').ell(29, -5, 1.6, 1.6, '#ffd257').line(9, 6, 23, 6, 2, d),
  beret: (p, c, d) => p.ell(14, 2.6, 9.4, 4.2, c).line(9, 5.6, 22, 5.6, 1.6, dark(c, 0.3)).line(14, -1, 15, -3, 1.4, d),
  mushroom: (p, c) => p.fill((x, y) => ((x - 16) / 12) ** 2 + ((y - 6) / 10) ** 2 <= 1 && y < 6.6, (x, y) => (y > 5 ? dark(c, 0.4) : x < 13 ? lite(c, 0.3) : rgb(c)), 4, -4, 28, 7).ell(11, 1, 2, 1.7, '#fff1d6', true).ell(19, -1.4, 2, 1.6, '#fff1d6', true).ell(23.4, 3, 1.4, 1.2, '#fff1d6', true),
  turban: (p, c, d) => p.ell(16, 2.6, 9, 5.4, c).line(8, 4, 21, -1, 1.2, dark(c, 0.3)).line(9, 6, 24, 2, 1.2, dark(c, 0.3)).ell(18, 1.6, 1.8, 2, d),
  nightcap: (p, c, d) => p.poly([[9, 6], [23, 6], [17, -4], [5, -2], [2, 5]], c).ell(2, 6.4, 2.4, 2.4, d).line(8.6, 6, 23.4, 6, 2.4, d),
  chef: (p, c) => p.rect(10, 0, 12.6, 6, '#ffffff').ell(11, -2, 4.4, 4, '#ffffff').ell(16, -4, 5, 4.4, '#ffffff').ell(21.4, -2, 4.4, 4, '#f2f4fa').line(10, 5.6, 22.4, 5.6, 1.4, c),
  propeller: (p, c, d) => p.ell(16, 4, 8, 5, c).poly([[16, -1], [20, 4], [12, 4]], d).line(16, -1, 16, -4, 1.2, '#c9d1de').line(8, -5, 24, -4, 2, d),
  viking: (p, c) => p.ell(16, 4, 8.4, 5.6, '#aeb9cc').line(8, 6, 24, 6, 2, c).poly([[9, 4], [-1, 2], [-3, -9], [2, -4], [10, -1]], '#efe3c8').poly([[23, 4], [32, 2], [34, -9], [29, -4], [22, -1]], '#efe3c8'),
  pot: (p, c) => p.rect(8, -3, 16.6, 9, '#8a93a8').rect(6.6, 4.6, 19.4, 1.8, '#a9b3c9', true).line(24, -1, 32, -2, 2, c),
  tophat: (p, c, d) => p.rect(10, -9, 12.6, 14, c).rect(10, 1.4, 12.6, 2.4, d, true).rect(6, 4.4, 20.6, 2, dark(c, 0.2)),
  pumpkin: (p) => p.ell(16, 8.4, 9.4, 8.6, '#e8842a').line(11, 1.6, 10.4, 16, 0.9, '#b55f18').line(21, 1.6, 21.6, 16, 0.9, '#b55f18').line(16, 1, 17, -3, 2, '#5f9a4a').poly([[15, 10], [19, 10], [17, 6.6]], '#ffe28a', false).poly([[20, 10], [24, 10], [22, 6.6]], '#ffe28a', false).poly([[14, 12], [24, 12], [20, 15]], '#ffe28a', false),
  fishbowl: (p, c) => { p.fill((x, y) => { const r = ((x - 16) / 10) ** 2 + ((y - 9) / 9.6) ** 2; return r < 1 && r > 0.78; }, '#cfeaf7', 6, -1, 26, 19); p.rect(9, 1, 2, 4, '#ffffff', true).ell(11.4, 13, 2.4, 1.6, c).poly([[9.4, 13], [7, 11.4], [7, 14.8]], c); },
  bucket: (p, c) => p.poly([[8, 6], [24.6, 6], [22, -6], [11, -6]], '#9aa6bd').line(8.4, 1, 24, 1, 1.4, c).line(8, 5.6, 24.6, 5.6, 1.4, '#c9d1de'),
  crest: (p, c) => { p.fill((x, y) => ((x - 16) / 8.2) ** 2 + ((y - 8.6) / 7.8) ** 2 <= 1 && y < 8, (x, y) => (x < 13 ? '#ffe9a0' : '#d9a83c'), 7, 0, 25, 8); for (let i = 0; i < 7; i++) p.line(8 + i * 2.4, 1 - Math.sin(i / 6 * 3.1) * 2, 7 + i * 2.5, -4 - Math.sin(i / 6 * 3.1) * 5, 2.2, i % 2 ? c : dark(c, 0.2)); },
  flowers: (p, c, d) => { p.line(9, 5, 23, 5, 1.8, '#5f9a4a'); [[9, 4.6], [13, 3], [17, 2.4], [21, 3.4], [24, 5.4]].forEach(([x, y], i) => p.ell(x, y, 2.2, 2.2, i % 2 ? c : d).rect(x - 0.5, y - 0.5, 1.2, 1.2, '#fff3b0', true)); },
  catears: (p, c, d) => { for (const [a1, b1, e] of [[8, 14, 9], [18, 24, 23]]) p.poly([[a1, 5], [b1, 3], [e, -5]], c).poly([[a1 + 1.6, 4], [b1 - 1.6, 3], [e, -2]], d, false); },
  bunny: (p, c, d) => { for (const [x, l] of [[12, -2], [19, 2]]) p.line(x, 3, x + l, -11, 4.4, c).line(x + l * 0.2, 1, x + l * 0.9, -9, 1.6, d); },
  candles: (p, c) => { p.line(8.6, 5, 23.6, 5, 2, '#c49a4c'); for (const [x, y] of [[10, 1], [16, -2], [22, 1]]) p.rect(x - 1, y - 2, 2.6, 7, '#f3e3bd').ell(x + 0.3, y - 4, 1.4, 2.4, c); },
  crystal: (p, c, d) => p.poly([[10, 6], [7, -4], [12, 1], [16, -11], [20, 1], [26, -5], [23, 6]], c).line(16, -8, 15, 3, 1.4, lite(c, 0.7)).line(9, 6, 23.6, 6, 1.4, d),
  nest: (p, c) => p.ell(16, 3, 9.4, 3.8, '#8c6239').line(7, 3, 24, 1, 0.9, '#c49a5a').line(9, 5, 25, 4, 0.9, '#c49a5a').ell(16, -2.4, 3.4, 3.4, c).poly([[19, -2.6], [22, -1.6], [19, -0.6]], '#ffb04d').rect(17, -3.6, 1.2, 1.2, INK, true),
};
/* Held items. b = main colour, t = second colour. */
const wood = '#8c6239';
const ARMS = {
  sword: (p, b, t) => p.line(22.5, 19.5, 29.5, 7.5, 2.8, b).line(23.2, 19.8, 30, 8.2, 1, lite(b, 0.8)).line(20.4, 16.8, 25.2, 19.8, 1.7, t).line(22, 20, 21, 22.4, 1.6, '#6b4630'),
  katana: (p, b, t) => p.line(22.4, 19.6, 28, 10, 1.9, b).line(28, 10, 30, 1, 1.8, b).line(23, 19, 30.6, 2, 0.8, '#ffffff').ell(22, 19.6, 1.9, 1.6, t).line(21.6, 21, 20, 25, 1.8, '#3b2f4a'),
  greatsword: (p, b, t) => p.line(22, 19, 30, 1, 5, b).line(23, 18, 31, 1, 1.4, lite(b, 0.8)).line(18.6, 16.4, 26, 20.4, 2.2, t).line(21.6, 20, 20, 24.6, 2, '#6b4630'),
  dagger: (p, b, t) => p.line(22.6, 19, 26.6, 12.4, 2.4, b).line(23, 18.6, 27, 12.4, 0.8, '#ffffff').line(20.8, 17.2, 25, 19.6, 1.5, t).line(22, 20, 21.2, 22, 1.6, '#6b4630'),
  saber: (p, b, t) => p.line(22, 20, 28.6, 14, 2.3, b).line(28.6, 14, 30.4, 5, 2.1, b).line(24, 18, 30, 7, 0.8, lite(b, 0.8)).ell(21.6, 20, 2.6, 2.4, t),
  fish: (p, b, t) => p.ell(26.4, 11.4, 3.2, 6.4, b).poly([[22, 21], [26, 21.4], [25.4, 16]], t).ell(26, 12, 1.4, 4.4, lite(b, 0.6), true).rect(26.6, 7, 1.5, 1.5, INK, true),
  axe: (p, b, t) => p.line(20.6, 24, 27, 7, 1.9, wood).poly([[25, 4], [31, 5], [31, 14], [26, 12]], b).line(30.6, 5, 30.6, 13, 1, lite(b, 0.8)).line(24.6, 12, 27, 13, 1.4, t),
  hammer: (p, b, t) => p.line(20.8, 24, 26, 9, 2, wood).rect(21.4, 3, 10, 7.4, b).rect(25.4, 3, 2, 7.4, t, true),
  scythe: (p, b, t) => p.line(20, 28, 26.6, 4, 1.8, '#6b4630').line(26.6, 4, 31, 6, 2.6, b).line(31, 6, 31.4, 12, 1.8, b).line(27, 3.4, 31, 5, 1, lite(b, 0.8)).rect(25, 5, 2.4, 1.6, t, true),
  trident: (p, b, t) => p.line(19.6, 27, 27, 7, 1.7, wood).line(24, 5, 31, 8, 1.8, b).line(24.4, 5, 26, -1, 1.7, b).line(27.6, 6, 29.6, -1.6, 1.7, b).line(31, 8, 33, 1, 1.7, b).ell(26.6, 8.6, 1.5, 1.5, t),
  pan: (p, b, t) => p.line(21, 22, 25, 14, 2, t).ell(27.4, 8.6, 5.4, 5.4, '#4a5066').ell(27.4, 8.6, 3.6, 3.6, '#646c86', true).ell(26.8, 8.2, 1.9, 1.6, '#ffffff', true).ell(26.8, 8.2, 0.9, 0.8, b, true),
  pickaxe: (p, b, t) => p.line(20.6, 24, 27, 6, 1.9, wood).line(20, 5, 27, 3, 2.6, b).line(27, 3, 32.4, 10, 2.6, b).rect(25.4, 3.4, 2.8, 2.8, t, true),
  staff: (p, b, t) => p.line(21, 27, 26.4, 7, 1.8, wood).ell(27, 5, 3.4, 3.4, b).ell(26, 4, 1.1, 1.1, '#ffffff', true).line(24, 8, 24, 4, 1.2, t).line(28, 9, 30.4, 6, 1.2, t),
  spear: (p, b, t) => p.line(18.6, 26, 28, 7, 1.7, wood).poly([[26, 8], [31.6, 0.6], [30, 9.6]], b).line(26, 10, 29, 11.4, 1.5, t),
  wand: (p, b, t) => p.line(21.6, 21, 26.4, 13, 1.7, t).poly([[27.6, 5], [29, 9], [33, 9.4], [30, 12], [31, 16], [27.6, 13.8], [24.4, 16], [25.4, 12], [22.4, 9.4], [26.4, 9]], b).rect(27, 9.6, 1.4, 1.4, '#ffffff', true),
  broom: (p, b, t) => p.line(18, 28, 26, 9, 1.8, wood).poly([[24, 10], [28, 11.6], [33, 1], [25, -2]], b).line(24.4, 8.6, 29, 10.4, 1.5, t).line(28, 1, 27, 8, 0.8, dark(b, 0.3)),
  umbrella: (p, b, t) => p.line(20.6, 25, 26, 7, 1.5, wood).fill((x, y) => ((x - 26.4) / 9) ** 2 + ((y - 7) / 9) ** 2 <= 1 && y < 7 + (Math.abs(x - 26.4) % 4) * 0.3, (x) => (Math.floor((x - 17) / 3.4) % 2 ? rgb(b) : rgb(t)), 17, -3, 36, 9),
  guitar: (p, b, t) => p.line(23, 17, 30, 2, 1.8, wood).ell(21.6, 21.4, 4, 3.6, b).ell(23.6, 17.4, 3, 2.8, b).ell(22.4, 20, 1.3, 1.3, INK, true).rect(29, 0, 3.4, 3.4, t, true),
};
/** Little shapes that drift around the hero. */
const MOTE = {
  confetti: (p, c) => p.rect(1, 1, 2.4, 2.4, c, true).rect(5, 3, 2.4, 2.4, '#ffd257', true).rect(2, 5.4, 2.4, 2.4, '#ff7a9c', true),
  ghost: (p, c) => p.ell(4, 3.4, 3, 3.2, '#f4f0ff', true).rect(1, 3.4, 6, 3.4, '#f4f0ff', true).rect(2.6, 2.8, 1, 1.4, '#2a2140', true).rect(4.6, 2.8, 1, 1.4, '#2a2140', true),
  spark: (p, c) => p.rect(3, 0, 2, 8, c, true).rect(0, 3, 8, 2, c, true).rect(3, 3, 2, 2, '#ffffff', true), leaf: (p, c) => p.poly([[0, 7], [2, 1], [8, 0], [6, 6]], c).line(1, 7, 6, 2, 0.8, dark(c, 0.4)),
  bubble: (p, c) => p.fill((x, y) => { const r = Math.hypot(x - 4, y - 4); return r < 3.8 && r > 2.6; }, c, 0, 0, 8, 8).rect(2.4, 2, 1.4, 1.4, '#ffffff', true), ember: (p, c) => p.ell(4, 4.6, 2.8, 3, c).rect(3, 4, 2, 2, '#fff3b0', true),
  flake: (p, c) => p.line(4, 0, 4, 8, 1, lite(c, 0.7)).line(0.6, 2, 7.4, 6, 1, lite(c, 0.7)).line(0.6, 6, 7.4, 2, 1, lite(c, 0.7)), petal: (p, c) => p.ell(4, 4, 3.4, 2, lite(c, 0.45)).rect(3, 3.4, 1.4, 1.2, c, true),
  coin: (p) => p.ell(4, 4, 3.4, 3.8, '#ffc94d').rect(3.4, 2, 1.2, 4, '#a86f1c', true), star: (p, c) => p.poly([[4, 0], [5.2, 2.8], [8, 3], [5.8, 5], [6.6, 8], [4, 6.2], [1.4, 8], [2.2, 5], [0, 3], [2.8, 2.8]], lite(c, 0.3)),
  note: (p, c) => p.line(3, 1, 3, 6.4, 1.2, c).line(3, 1, 7, 2, 1.4, c).ell(2.2, 6.4, 1.8, 1.5, c), heart: (p, c) => p.ell(2.4, 2.8, 2, 2, c).ell(5.6, 2.8, 2, 2, c).poly([[0.6, 3.6], [7.4, 3.6], [4, 8]], c, false), moon: (p, c) => p.fill((x, y) => Math.hypot(x - 4, y - 4) < 3.8 && Math.hypot(x - 5.8, y - 3) > 3, lite(c, 0.4), 0, 0, 8, 8),
};

/* ---------- Skill, potion and boost pictures (16x16 and 24x24) ---------- */
const GLYPH = {
  slash: (p, c, h) => p.line(3, 13, 7, 5, 2.4, c).line(7, 5, 13, 2, 2.2, c).line(6, 14, 10, 8, 1.8, h).line(10, 8, 14, 6, 1.6, h),
  bolt: (p, c, h) => p.line(1, 12, 9, 7, 2.2, c).ell(11, 6, 3.8, 3.8, c).ell(11.4, 5.4, 1.8, 1.8, h, true),
  beam: (p, c, h) => p.line(1, 13, 15, 3, 5, c).line(1, 13, 15, 3, 2, h),
  meteor: (p, c, h) => p.line(2, 1, 9, 9, 4, c).line(6, 0, 11, 8, 2, h).ell(10.6, 10.6, 4.4, 4.4, c).ell(10, 10, 2, 2, h, true),
  nova: (p, c, h) => p.fill((x, y) => { const r = Math.hypot(x - 8, y - 8); return r < 7 && r > 4.8; }, c, 0, 0, 16, 16).ell(8, 8, 2.4, 2.4, h, true),
  rain: (p, c, h) => p.line(5, 1, 3, 6, 1.8, c).line(11, 1, 9, 6, 1.8, h).line(8, 6, 6, 11, 1.8, h).line(14, 6, 12, 11, 1.8, c).line(4, 10, 2.6, 14, 1.8, c).line(11, 11, 9.6, 15, 1.8, h),
  spikes: (p, c, h) => p.poly([[1, 14], [3.6, 6], [6, 14]], c).poly([[5, 14], [8.4, 1], [11.6, 14]], h).poly([[10.4, 14], [13, 7], [15, 14]], c),
  jaws: (p, c, h) => { p.poly([[1, 1], [15, 1], [15, 5], [1, 5]], c).poly([[1, 15], [15, 15], [15, 11], [1, 11]], c); for (const x of [2, 6, 10]) p.poly([[x, 5], [x + 3.6, 5], [x + 1.8, 8.4]], h, false).poly([[x + 1, 11], [x + 4.4, 11], [x + 2.6, 8]], h, false); return p; },
  vortex: (p, c, h) => { for (let i = 0; i < 40; i++) { const a = i * 0.34, r = i * 0.17; p.rect(8 + Math.cos(a) * r, 8 + Math.sin(a) * r, 1.8, 1.8, i % 5 ? c : h, true); } return p; },
  chain: (p, c, h) => p.poly([[9, 0], [3, 8.6], [7.4, 8.6], [5, 16], [13, 6.4], [8.6, 6.4], [12, 0]], c).line(9.6, 1.6, 6, 7.4, 1, h),
  drain: (p, c, h) => p.poly([[8, 1], [13, 9], [11, 14], [5, 14], [3, 9]], c).ell(6.6, 10, 1.4, 2, h, true),
  bloom: (p, c, h) => p.rect(6, 2, 4, 12, c).rect(2, 6, 12, 4, c).rect(7, 3, 1.4, 10, h, true),
};
function skillIcon(shape, color) { const p = new Px(16); GLYPH[shape](p, rgb(color), lite(color, 0.7)); return p.outline().url(); }
function potion(color) {
  const p = new Px(24);
  p.rect(9, 1, 6, 3.4, '#b98a5a').rect(9.6, 4, 5, 5, '#dff2fa').ell(12, 15, 7.6, 7.2, '#dff2fa').fill((x, y) => ((x - 12) / 6.4) ** 2 + ((y - 15) / 6) ** 2 <= 1 && y > 12.4, (x, y) => (y < 13.6 ? lite(color, 0.55) : y > 18.6 ? dark(color, 0.3) : rgb(color)), 5, 12, 19, 22);
  p.rect(7.4, 11.4, 1.6, 4, '#ffffff', true).rect(13, 15.6, 1.4, 1.4, lite(color, 0.7), true).rect(10.4, 17.4, 1.2, 1.2, lite(color, 0.7), true);
  return p.outline().url();
}
function boost(id, color) {
  const p = new Px(24);
  if (id === 'warp') RELIC.hourglass(p);
  else if (id === 'levels') { p.poly([[2, 5], [12, 8], [12, 21], [2, 18]], color).poly([[22, 5], [12, 8], [12, 21], [22, 18]], dark(color, 0.2)).line(12, 1, 12, 5, 1.6, '#ffe9a0').line(7, 2, 8, 4, 1.4, '#ffe9a0').line(17, 2, 16, 4, 1.4, '#ffe9a0'); }
  else p.poly([[2, 10], [20, 10], [22, 13], [15, 15], [15, 19], [18, 22], [6, 22], [9, 19], [9, 15], [4, 13]], '#8a93a8').line(12, 9, 19, 2, 2.2, '#8c6239').rect(8, 3, 8, 5, color);
  return p.outline().url();
}

/* ================= Items: the very thing the hero wears, cut out and framed ================= */
const PIECE = {
  hat: (p, l) => put('hat', p, l), weapon: (p, l) => put('weapon', p, l), back: (p, l) => put('back', p, l),
  outfit(p, l) {
    const gown = GOWNS.has(l.shape);
    p.poly([[9, 13], [19, 13], [21, 27], [6, 28]], dark(l.c, 0.3)).line(10, 16, 6.4, 22, 3.4, l.c).line(20, 16, 23.6, 22, 3.4, l.c).poly(gown ? [[10, 14], [20, 14], [22, 29], [8, 29]] : [[10, 14], [20, 14], [21, 26], [9, 26]], l.c);
    put('outfit', p, l);
    p.rect(9.6, 21.4, 11, 1.6, l.c2, true).ell(15, 14, 3, 1.4, dark(l.c, 0.6), true);
  },
};
const JEWEL = {
  boots(p, l) {
    const m = l.shape === 'sabatons' ? mix(l.c, '#c9d1de', 0.5) : rgb(l.c), a = l.c2;
    if (l.shape === 'slippers') { p.poly([[3, 11], [11, 11], [18, 14], [21, 9], [22, 18], [3, 18]], m).ell(20.6, 8.6, 2.2, 2.2, a).rect(3, 10, 8, 2, a).rect(3, 18, 18, 1.6, dark(m, 0.5), true); return; }
    p.rect(7, 2, 8, 13, m).poly([[7, 13], [15, 13], [22, 17], [22, 21], [7, 21]], m).rect(6.4, 20, 16, 2, dark(m, 0.5), true);
    if (l.shape === 'sabatons') p.rect(6.4, 6, 9.4, 2, a).rect(6.4, 11, 9.4, 2, a).poly([[16, 14], [23.4, 18], [16, 18]], lite(m, 0.4)); else p.rect(6.4, 2, 9.4, 3, lite(m, 0.35));
  },
  hands(p, l) { const m = l.shape === 'gauntlets' ? mix(l.c, '#c9d1de', 0.4) : rgb(l.c), a = l.c2; p.rect(7, 2, 9, 7, l.shape === 'grips' ? l.c : a).poly([[6, 9], [17, 9], [18, 18], [15, 22], [8, 22], [6, 18]], m).line(6, 13, 3.4, 17, 3, m).line(10, 17, 10, 21, 1, dark(m, 0.4)).line(13.4, 17, 13.4, 21, 1, dark(m, 0.4)); if (l.shape === 'wraps') p.line(6, 12, 17, 10, 1.2, a).line(6, 15.4, 18, 13.4, 1.2, a); if (l.shape === 'gauntlets') p.rect(7, 11, 3, 3, a, true).rect(12, 11, 3, 3, a, true); },
  lantern(p, l, m) { p.fill((x, y) => { const r = Math.hypot(x - 12, y - 14.5); return r < 7.6 && r > 4.6; }, (x, y) => (x + y < 23 ? lite(m, 0.45) : x + y > 31 ? dark(m, 0.35) : rgb(m)), 4, 6, 20, 23).rect(8.4, 1, 7.4, 8.4, '#5c4a35').rect(9.6, 2.4, 5, 5.8, l.c, true).rect(11, 4, 2, 2.6, '#ffffff', true); },
  aura(p, l, m) { p.line(4, 1, 10, 8, 1.4, m).line(20, 1, 14, 8, 1.4, m).ell(12, 15, 8, 7.6, m).ell(12, 15, 6.2, 5.8, '#241a3a', true); const g = new Px(9, 9, 9 / 8); MOTE[l.shape](g, l.c); g.d.forEach((c, i) => { if (c) p.set(8 + (i % 9), 11 + Math.floor(i / 9), c); }); },
};
function item(part, l, rar) {
  let p;
  if (JEWEL[part]) { p = new Px(24); JEWEL[part](p, l, mix('#c9d1de', rarity(rar).color, rar ? 0.72 : 0.12)); }
  else {
    const big = new Px(56), f = big.fill.bind(big);
    big.fill = (t, col, x0, y0, x1, y1) => f((x, y) => t(x - 14, y - 20), typeof col === 'function' ? (x, y) => col(x - 14, y - 20) : col, x0 + 14, y0 + 20, x1 + 14, y1 + 20);
    PIECE[part](big, l);
    let x0 = 56, y0 = 56, x1 = 0, y1 = 0;
    big.d.forEach((c, i) => { if (!c || c[3] === 0) return; const x = i % 56, y = Math.floor(i / 56); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
    const w = x1 - x0 + 1, hh = y1 - y0 + 1, n = Math.max(20, w + 4, hh + 4), ox = Math.floor((n - w) / 2), oy = Math.floor((n - hh) / 2);
    p = new Px(n);
    for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) { const c = big.d[(y + y0) * 56 + x + x0]; if (c && c[3] !== 0) p.set(x + ox, y + oy, c); }
  }
  p.outline();
  // Mythic gear glints; anything past it also wears a coloured outer glow and more sparks.
  const spark = (x, y, c, big) => { p.set(x, y, '#ffffff'); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { p.set(x + i, y + j, c); if (big) p.set(x + i * 2, y + j * 2, c); } };
  if (rar >= 6) p.outline(rarity(rar).color);
  if (rar >= 5) spark(19, 5, lite(rarity(rar).color, 0.5), rar >= 7);
  if (rar >= 7) spark(4, 18, lite(rarity(rar).color, 0.5), rar >= 9);
  if (rar >= 8) spark(4, 4, '#fff0a0', false);
  return p.url();
}

const RELIC = {
  candle(p) { p.rect(8, 10, 8, 11, '#f3e3bd').rect(6, 20, 12, 2.4, '#b98a4a').poly([[12, 1], [15, 7], [12, 10], [9, 7]], '#ffb04d').rect(11.3, 5.6, 1.6, 3, '#fff3c4', true).rect(8, 10, 2, 5, '#ffffff', true); },
  bell(p) { p.poly([[9, 5], [15, 5], [18, 16], [21, 19], [3, 19], [6, 16]], '#c97b45').rect(10.6, 2, 3, 3.4, '#8c5530').ell(12, 20.6, 2.2, 2, '#6b4028').line(8, 9, 7, 16, 1.2, '#f0b98a'); },
  seed(p) { p.ell(12, 15, 6.6, 7, '#7a5a3a').line(12, 9, 13, 4, 1.6, '#6fae4a').ell(16.6, 4, 3.6, 2, '#8fd14f').ell(9, 3.6, 3, 1.7, '#8fd14f').line(9, 13, 11, 19, 1, '#54392a'); },
  coin(p) { p.ell(12, 12, 9, 9, '#e0b040').ell(12, 12, 6, 6, '#c08f2c', true).rect(11, 8, 2.4, 8, '#ffe08a', true).poly([[19, 4], [23, 9], [17, 8]], [0, 0, 0, 0], false); },
  feather(p) { p.line(3, 21, 13, 11, 1.4, '#d8c8a8').poly([[8, 17], [7, 10], [14, 3], [21, 2], [20, 10], [14, 15]], '#f0f3fa').line(8, 16, 19, 4, 1, '#a9b3c9'); },
  mask(p) { p.poly([[3, 5], [12, 3], [21, 5], [20, 14], [12, 22], [4, 14]], '#b7c0d1').ell(8.4, 10, 2.4, 1.7, INK, true).ell(15.8, 10, 2.4, 1.7, INK, true).line(9, 16.6, 15, 16.6, 1, INK).rect(11.4, 4, 1.4, 5, '#e2574f', true); },
  compass(p) { p.ell(12, 13, 9, 9, '#c49a4c').ell(12, 13, 6.8, 6.8, '#f4ecd6', true).poly([[12, 7], [14, 13], [10, 13]], '#e2574f', false).poly([[12, 19], [14, 13], [10, 13]], '#4d5f8f', false).rect(10.6, 1.4, 3, 3, '#c49a4c'); },
  cup(p) { p.poly([[4, 3], [20, 3], [17, 12], [13.4, 14], [10.6, 14], [7, 12]], '#d9b24a').rect(10.8, 13, 2.6, 6, '#b58a30').rect(7, 19, 10, 2.6, '#d9b24a').rect(5.4, 3, 13.4, 1.8, '#a8324f', true); },
  book(p) { p.poly([[4, 3], [18, 3], [18, 21], [4, 21]], '#4d7a6b').rect(18, 4, 2.6, 16, '#f4e8cb', true).rect(6.8, 3, 1.4, 18, '#335548', true).rect(10, 7, 6, 4, '#e6cf8f').line(14, 21, 14, 23.4, 1.6, '#e2574f'); },
  hourglass(p) { p.poly([[6, 4], [18, 4], [13, 12], [18, 20], [6, 20], [11, 12]], '#bfe6f2').poly([[8.4, 7], [15.6, 7], [12, 12]], '#f0c46a', false).poly([[8, 19.4], [16, 19.4], [12, 15.4]], '#f0c46a', false).rect(4, 2, 16, 2.6, '#8c6239').rect(4, 19.6, 16, 2.6, '#8c6239'); },
  eye(p) { p.poly([[1, 12], [7, 5], [17, 5], [23, 12], [17, 19], [7, 19]], '#8fd14f').ell(12, 12, 6, 6, '#e8f58a', true).ell(12, 12, 1.8, 5.6, INK, true).rect(8.6, 8, 2, 2, '#ffffff', true); },
  key(p) { p.fill((x, y) => { const r = Math.hypot(x - 8, y - 8); return r < 6 && r > 2.6; }, (x, y) => (x + y < 14 ? '#ffe9a0' : '#d9a83c'), 1, 1, 15, 15).line(12, 12, 21, 21, 2.6, '#d9a83c').line(17, 17, 20, 14.4, 2, '#d9a83c').line(20, 20, 22.4, 17.4, 2, '#d9a83c'); },
  lantern(p) { p.rect(6, 7, 12, 12, '#6b5238').rect(8, 9, 8, 8, '#ffd257', true).ell(12, 13, 2.8, 3.4, '#ffffff', true).poly([[5, 7], [19, 7], [14, 3], [10, 3]], '#8c6239').rect(5, 19, 14, 2.6, '#8c6239').rect(10.8, 0.6, 2.6, 2.4, '#c49a4c', true); },
  crown(p) { p.poly([[2, 19], [1, 6], [7, 11], [12, 3], [17, 11], [23, 6], [22, 19]], '#5fb7b0').rect(2, 17, 20, 4, '#3f8f8f').ell(12, 15, 2, 2, '#ff5c7a', true).ell(6, 15.4, 1.4, 1.4, '#ffe066', true).ell(18, 15.4, 1.4, 1.4, '#ffe066', true).line(3, 21, 2, 23.6, 1.2, '#4fae6a'); },
};

/* ================= Interface icons (12x12) ================= */
const ICON = {
  bridles(p) { p.fill((x, y) => { const q = Math.hypot(x - 6, y - 5.4); return (q < 5 && q > 2.4 && y < 7) || (y >= 7 && y < 11 && ((x > 1 && x < 3.8) || (x > 8.2 && x < 11))); }, (x) => (x < 5 ? '#ffe28a' : '#e0a030'), 0, 0, 12, 12).rect(1.6, 6, 1, 1, '#6b4630', true).rect(9.4, 6, 1, 1, '#6b4630', true).rect(5.5, 1.2, 1, 1, '#6b4630', true).rect(2, 9, 1, 1, '#6b4630', true).rect(9, 9, 1, 1, '#6b4630', true); },
  moon(p) { p.fill((x, y) => (x - 6) ** 2 + (y - 6) ** 2 < 25 && (x - 8.4) ** 2 + (y - 4.4) ** 2 > 17, '#ffe28a', 0, 0, 12, 12); },
  note(p) { p.rect(4, 1.4, 1.4, 8, '#9fdcff', true).rect(9, 1.4, 1.4, 6.6, '#9fdcff', true).rect(4, 1.4, 6.4, 2, '#9fdcff', true).ell(3.4, 9.4, 2, 1.6, '#9fdcff').ell(8.4, 8, 2, 1.6, '#9fdcff'); },
  window(p) { p.rect(1, 1.6, 10, 8.8, '#6a78d1').rect(2, 4, 8, 5.4, '#1c2146', true).rect(6, 6, 4.4, 3.6, '#ffd257', true); },
  unlock(p) { p.fill((x, y) => { const q = Math.hypot(x - 8, y - 4); return q < 3 && q > 1.5 && (y < 4 || x < 8); }, '#c9d1de', 4, 0, 12, 6).rect(1.6, 5.4, 8, 5.6, '#ffc94d').rect(5, 7.2, 1.4, 2.2, '#6b4630', true); },
  goback(p) { p.line(3, 6, 10.6, 6, 2, '#ffd257').line(3, 6, 6.4, 2.6, 2, '#ffd257').line(3, 6, 6.4, 9.4, 2, '#ffd257'); },
  shrink(p) { p.rect(1, 1.4, 10, 9.4, '#4a5488', true).rect(5, 6, 5, 4, '#ffd257', true).line(3, 3.2, 5.4, 5, 1.2, '#ffffff'); },
  grow(p) { p.rect(1, 1.4, 10, 9.4, '#ffd257', true).rect(2.2, 6.6, 3.4, 3, '#4a5488', true).line(6, 5.6, 9, 3, 1.2, '#4a3524'); },
  strip(p) { p.rect(1, 1.6, 10, 8.8, '#4a5488', true).rect(1, 7.4, 10, 3, '#5fc0a0', true); },
  bolt(p) { p.poly([[7, 0.4], [2, 6.8], [5.4, 6.8], [4, 11.6], [10, 4.8], [6.4, 4.8], [9, 0.4]], '#ffb04d'); },
  comets(p) { p.poly([[0, 11.4], [5, 4], [8, 7]], '#8f7bff').poly([[1, 9], [6, 3.4], [8, 5]], '#c9b8ff', false).poly([[8, 0.6], [9.2, 3], [11.8, 3.2], [9.8, 5], [10.4, 7.6], [8, 6.2], [5.6, 7.6], [6.2, 5], [4.2, 3.2], [6.8, 3]], '#ffe28a'); },
  lumens(p) { p.poly([[6, 0], [7.8, 3.4], [10.6, 6.2], [9.6, 9.8], [6, 11.9], [2.4, 9.8], [1.4, 6.2], [4.2, 3.4]], '#ff5fae').poly([[6, 2.6], [8.4, 6.4], [7.8, 9.4], [6, 10.6], [4.2, 9.4], [3.6, 6.4]], '#ffb0e0', false).poly([[6, 5], [7.3, 7.4], [6, 9.6], [4.7, 7.4]], '#ffffff', false); },
  curios(p) { p.poly([[6, 0.8], [11, 4.4], [9.4, 10.6], [2.6, 10.6], [1, 4.4]], '#2fb59a').poly([[6, 2.6], [9.2, 5], [8.2, 9], [3.8, 9], [2.8, 5]], '#8ff0d4', false).rect(5.2, 5, 1.6, 2.4, '#ffffff', true); },
  vigils(p) { p.ell(6, 10.4, 4.6, 1.5, '#3b6fd1').rect(4, 6.4, 4, 4, '#f4f1ff').rect(4, 6.4, 1.3, 4, '#c3d4ff', true).poly([[6, 0], [8.2, 3.2], [7.6, 5.4], [6, 6.6], [4.4, 5.4], [3.8, 3.2]], '#38bdf8').poly([[6, 2.4], [7, 4.2], [6, 5.8], [5, 4.2]], '#e8fbff', false); },
  glimmer(p) { p.poly([[6, 0.4], [7.2, 4.8], [11.6, 6], [7.2, 7.2], [6, 11.6], [4.8, 7.2], [0.4, 6], [4.8, 4.8]], '#8ff0e0').rect(5.4, 5.4, 1.2, 1.2, '#ffffff', true); },
  treat(p) { p.line(3, 9, 9, 3, 3, '#f2dcae').ell(2.4, 8, 1.7, 1.7, '#f2dcae').ell(4, 9.6, 1.7, 1.7, '#f2dcae').ell(8, 2.4, 1.7, 1.7, '#f2dcae').ell(9.6, 4, 1.7, 1.7, '#f2dcae'); },
  gift(p) { p.rect(1.4, 4.4, 9.2, 6.8, '#e2574f').rect(5, 4.4, 2, 6.8, '#ffe28a', true).rect(0.8, 3.4, 10.4, 2, '#c93f48', true).ell(4, 2.2, 2, 1.4, '#ffe28a').ell(8, 2.2, 2, 1.4, '#ffe28a'); },
  ore(p) { p.poly([[1, 8], [3, 3], [7, 1.4], [11, 5], [10, 10], [4, 11]], '#7a86a8').poly([[4, 5], [6, 3.4], [7, 6]], '#8ff0e0').poly([[7, 8], [9, 6], [9.4, 9]], '#8ff0e0'); },
  wood(p) { p.line(2.4, 8.6, 9.4, 4, 4.4, '#a8703f').ell(9.6, 3.8, 2, 2.4, '#e6c08a').ell(9.6, 3.8, 0.9, 1.1, '#a8703f', true); },
  herb(p) { p.line(6, 11.4, 6, 4, 1.2, '#4f8a3c').poly([[6, 8], [1, 6], [3, 3]], '#8fd14f').poly([[6, 7], [11, 5], [9, 2]], '#6fae4a').ell(6, 2.4, 2, 2, '#e8f0ff'); },
  fish(p) { p.ell(5.4, 6, 4.6, 3, '#9fc4e8').poly([[9, 6], [11.8, 3], [11.8, 9]], '#6f9fd0').rect(2.6, 4.8, 1.2, 1.2, INK, true); },
  paw(p) { p.ell(6, 8, 3.4, 2.8, '#e8a06a').ell(2.2, 5, 1.4, 1.8, '#e8a06a').ell(4.6, 2.8, 1.4, 1.8, '#e8a06a').ell(7.6, 2.8, 1.4, 1.8, '#e8a06a').ell(10, 5, 1.4, 1.8, '#e8a06a'); },
  egg(p) { p.ell(6, 6.4, 4, 5, '#bfe8c8').ell(4.6, 5, 1, 1, '#5fb07a', true).ell(7.4, 8, 1.2, 1, '#5fb07a', true); },
  card(p) { p.rect(2, 0.8, 8, 10.6, '#fff1d6').rect(3.2, 2, 5.6, 5.4, '#8a6be0', true).rect(3.6, 8.6, 4.8, 1, '#b98a4a', true); },
  tree(p) { p.line(6, 11.4, 6, 5, 1.8, '#a8814f').line(6, 7, 2.6, 4, 1.4, '#a8814f').line(6, 7, 9.4, 4, 1.4, '#a8814f').ell(2.4, 3, 1.9, 1.9, '#ffd257').ell(9.6, 3, 1.9, 1.9, '#6fd3ff').ell(6, 2.2, 2, 2, '#ff7a9c'); },
  tower(p) { p.rect(3.4, 3.4, 5.2, 8, '#a9b3c9').rect(2.4, 1, 1.8, 3, '#c9d1de').rect(5.1, 1, 1.8, 3, '#c9d1de').rect(7.8, 1, 1.8, 3, '#c9d1de').rect(5, 8, 2, 3.4, '#4a3a5a', true).rect(5.4, 5, 1.2, 1.6, '#ffd257', true); },
  auto(p) { p.ell(6, 6, 5, 5, '#5fb7b0').poly([[4.4, 3], [9.4, 6], [4.4, 9]], '#ffffff', false); },
  home(p) { p.poly([[0.6, 6], [6, 0.8], [11.4, 6]], '#c94f4f').rect(2, 5.6, 8, 5.6, '#f0dfb8').rect(5, 7.6, 2.2, 3.6, '#8c6239', true); },
  hook(p) { p.line(8, 0.6, 8, 7, 1.3, '#c9d1de').fill((x, y) => { const q = Math.hypot(x - 5.4, y - 7.4); return q < 3.4 && q > 1.9 && y > 7; }, '#c9d1de', 0, 0, 12, 12).poly([[1.4, 8], [3.6, 5.2], [4, 8.4]], '#eef3fb').ell(8, 1.4, 1.3, 1.3, '#ff7a5c'); },
  chest(p) { p.rect(1, 4.6, 10, 6, '#a8703f').ell(6, 4.4, 5, 3, '#c98d52').rect(1, 5, 10, 1.4, '#5d3f2a', true).rect(5, 4.6, 2, 2.8, '#ffd257'); },
  pick(p) { p.line(2, 11, 8, 4.4, 1.6, '#a8703f').poly([[2.6, 2], [7, 1.2], [10.6, 4.4], [11.4, 9.4], [9, 5.8], [6.4, 3.4]], '#c9d1de'); },
  clover(p) { p.line(6, 6, 7, 11.4, 1.3, '#3f8a3c').ell(3.8, 4, 2.6, 2.4, '#6fd35a').ell(8.2, 4, 2.6, 2.4, '#6fd35a').ell(4, 7.6, 2.4, 2.2, '#5fbf4c').ell(8, 7.6, 2.4, 2.2, '#5fbf4c').rect(5.4, 5.2, 1.4, 1.4, '#d8ffb0', true); },
  pearls(p) { p.ell(6, 6, 5, 5, '#f4ecff').ell(4.4, 4.4, 1.6, 1.4, '#ffffff', true).ell(7.6, 8.4, 2, 1.4, '#cdb8ee', true); },
  quartz(p) { p.poly([[6, 0.6], [9, 4], [8, 11], [4, 11], [3, 4]], '#ffc2e6').poly([[6, 1.4], [6, 10.4], [4.4, 10.4], [3.6, 4.4]], '#fff0fa', false).poly([[9.4, 7], [11.4, 8.4], [10.6, 11], [8.6, 11]], '#e58bc6'); },
  hammer(p) { p.line(6, 5, 6, 11.4, 1.6, '#8c6239').rect(1.6, 1, 8.8, 4, '#a9b3c9'); },
  hearts(p) { p.ell(3, 5, 2, 2, '#ff7a9c').ell(6.6, 5, 2, 2, '#ff7a9c').poly([[1, 5.8], [8.6, 5.8], [4.8, 10.6]], '#ff7a9c', false).ell(8.4, 2, 1.2, 1.2, '#ffb8d0').ell(10.6, 2, 1.2, 1.2, '#ffb8d0').poly([[7.4, 2.4], [11.6, 2.4], [9.5, 5]], '#ffb8d0', false); },
  party(p) { p.poly([[1, 11.4], [4, 4], [8.4, 8.4]], '#ffd257').rect(6, 1, 1.4, 1.4, '#ff7a9c', true).rect(9.4, 3, 1.4, 1.4, '#6fd3ff', true).rect(10, 7, 1.4, 1.4, '#8fd14f', true).rect(3, 1.6, 1.4, 1.4, '#c98bff', true); },
  camera(p) { p.rect(1, 3.4, 10, 7, '#4a4f66').rect(4, 1.8, 4, 2, '#4a4f66').ell(6, 7, 2.6, 2.6, '#9fdcff').rect(8.8, 4.4, 1.2, 1.2, '#ffe28a', true); },
  crown(p) { p.poly([[1, 10], [1, 3], [4, 6], [6, 1.6], [8, 6], [11, 3], [11, 10]], '#ffc94d').rect(1, 9, 10, 1.8, '#e0a030', true).rect(5.2, 6.6, 1.6, 1.6, '#e2574f', true); },
  banner(p) { p.line(2, 0.6, 2, 11.6, 1.3, '#b98a4a').poly([[2.6, 1], [11, 1], [9, 4], [11, 7.4], [2.6, 7.4]], '#b5483f').rect(5, 3, 2.4, 2.4, '#ffd257', true); },
  shirt(p) { p.poly([[3, 1], [5, 2.4], [7, 2.4], [9, 1], [12, 4], [10, 6.4], [9, 5.6], [9, 11.4], [3, 11.4], [3, 5.6], [2, 6.4], [0, 4]], '#5fb7b0').rect(3, 8, 6, 1.2, '#ffd257', true); },
  mug(p) { p.rect(2, 3.4, 6.4, 7.8, '#d9a860').fill((x, y) => { const r = Math.hypot(x - 8.6, y - 7); return r < 2.9 && r > 1.4 && x > 8; }, '#b5814a', 7, 3, 12, 11).rect(1.6, 1.8, 7.2, 2.6, '#fff6e0', true).rect(3.4, 5.4, 1, 4.4, '#b5814a', true).rect(6, 5.4, 1, 4.4, '#b5814a', true); },
  hat(p) { p.poly([[1, 9], [11, 9], [8, 6], [6, 0.6], [4, 6]], '#8a6be0').line(0.8, 9.6, 11.2, 9.6, 1.8, '#5f46ab').line(4, 7.4, 8.4, 7.4, 1.1, '#ffd257'); },
  keys(p) { p.fill((x, y) => { const r = Math.hypot(x - 3.8, y - 3.8); return r < 3.2 && r > 1.2; }, '#ffd257', 0, 0, 8, 8).line(6, 6, 11, 11, 1.7, '#ffd257').line(9, 9, 10.8, 7.4, 1.4, '#ffd257'); },
  chimes(p) { p.line(6, 0.4, 6, 3, 1.2, '#c9d1de').poly([[3.6, 3], [8.4, 3], [10, 9], [2, 9]], '#7fe0c0').ell(6, 10, 1.5, 1.5, '#3f8f7a').line(4.4, 4, 3.8, 7.6, 0.9, '#e2fff6'); },
  marks(p) { p.poly([[1.4, 1], [10.6, 1], [10.6, 6.4], [6, 11.4], [1.4, 6.4]], '#5a86e0').poly([[6, 2.4], [7, 4.8], [9, 5], [7.4, 6.4], [8, 8.6], [6, 7.4], [4, 8.6], [4.6, 6.4], [3, 5], [5, 4.8]], '#ffe9a0', false); },
  scales(p) { p.poly([[6, 0.6], [10.6, 4], [9.4, 9], [6, 11.4], [2.6, 9], [1.4, 4]], '#d9482f').line(6, 2, 6, 10, 0.9, '#ffb08a').line(3.6, 4.6, 6, 6.4, 0.9, '#8f2a20').line(8.4, 4.6, 6, 6.4, 0.9, '#8f2a20'); },
  shop(p) { p.rect(1.6, 5, 9, 6, '#b5764a').rect(4.6, 7, 3, 4, '#5c3a24', true); for (let i = 0; i < 5; i++) p.rect(0.8 + i * 2.1, 1, 2.1, 4, i % 2 ? '#fff1d6' : '#e2574f', true); },
  scroll(p) { p.rect(2.4, 1.6, 7.4, 9, '#f0dfb8').rect(1.4, 0.8, 9.4, 1.8, '#c79a5a', true).rect(1.4, 9.6, 9.4, 1.8, '#c79a5a', true).rect(4, 4, 4.4, 0.9, '#8c6239', true).rect(4, 6.2, 3.4, 0.9, '#8c6239', true); },
  gold(p) { p.ell(6, 6, 5, 5, '#ffc94d').rect(5.2, 3.4, 1.8, 5.2, '#a86f1c', true); },
  gems(p) { p.poly([[3, 1], [9, 1], [11, 4.4], [6, 11], [1, 4.4]], '#6fd3ff').line(4, 4.4, 8, 4.4, 0.9, '#d9f4ff'); },
  dust(p) { p.ell(6, 8, 5, 3, '#b7a6cf').rect(3, 2, 1.6, 1.6, '#e6d9ff', true).rect(7.6, 1, 1.6, 1.6, '#e6d9ff', true).rect(6, 3.6, 1.2, 1.2, '#e6d9ff', true); },
  shards(p) { p.poly([[6, 0.6], [9, 5], [6, 11.4], [3, 5]], '#c98bff').line(5.6, 2.6, 5, 6, 1, '#f1dcff'); },
  embers(p) { p.poly([[6, 0.6], [10, 6], [8.4, 11], [3.6, 11], [2, 6], [4, 6]], '#ff7a4d').ell(6, 8.6, 1.7, 2.2, '#ffe28a', true); },
  sword(p) { p.line(4, 8, 10, 2, 1.8, '#dfe7f2').line(2.6, 6.4, 5.6, 9.4, 1.4, '#e0b25a').line(3.6, 8.4, 1.8, 10.2, 1.6, '#8c6239'); },
  heart(p) { p.ell(3.8, 4.2, 2.6, 2.6, '#ff5c7a').ell(8.2, 4.2, 2.6, 2.6, '#ff5c7a').poly([[1.4, 5.2], [10.6, 5.2], [6, 11]], '#ff5c7a', false); },
  lock(p) { p.fill((x, y) => { const r = Math.hypot(x - 6, y - 4.4); return r < 3.4 && r > 1.8 && y < 5.6; }, '#c9d1de', 2, 0, 10, 6).rect(2, 5, 8, 6, '#ffc94d').rect(5.3, 7, 1.4, 2.2, INK, true); },
  bag(p) { p.ell(6, 7.4, 4.8, 4, '#b5764a').rect(4, 1.4, 4, 2.6, '#8c5530').rect(3.2, 3.6, 5.6, 1.2, '#ffd257', true); },
  bell(p) { p.poly([[4, 2], [8, 2], [9.4, 8], [11, 9.4], [1, 9.4], [2.6, 8]], '#ffc94d').rect(5, 9.6, 2, 1.6, '#a86f1c', true); },
  star(p) { p.poly([[6, 0.4], [7.6, 4.2], [11.6, 4.6], [8.6, 7.2], [9.6, 11.4], [6, 9], [2.4, 11.4], [3.4, 7.2], [0.4, 4.6], [4.4, 4.2]], '#c98bff'); },
  flag(p) { p.line(2.6, 0.8, 2.6, 11.2, 1.3, '#b98a4a').poly([[3.4, 1], [11, 3.4], [3.4, 6.4]], '#ff6b6b'); },
  gear(p) { p.ell(6, 6, 4.2, 4.2, '#a9b3c9').rect(5, 0.6, 2, 10.8, '#a9b3c9', true).rect(0.6, 5, 10.8, 2, '#a9b3c9', true).ell(6, 6, 1.6, 1.6, INK, true); },
};

/* ================= Backgrounds (320x80, tile horizontally) ================= */
const BW = 320, BH = 80;
const noise = (seed) => { let s = seed * 7919 + 13; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };
const wave = (x, a, b, c) => Math.sin((x / BW) * Math.PI * 2 * a) * 0.5 + Math.sin((x / BW) * Math.PI * 2 * b + 1.7) * 0.3 + Math.sin((x / BW) * Math.PI * 2 * c + 4.1) * 0.2;
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];

function background(index, cycle, layer, look) {
  const b = look || BIOMES[index], hue = look ? 0 : (cycle * 47) % 360, H = (c) => hueShift(c, hue), p = new Px(BW, BH), rnd = noise((look ? look.map * 17 + 90 : index * 10) + layer.length);
  if (layer === 'sky') {
    const cols = b.sky.map(H);
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
      const t = (y / (BH - 8)) * (cols.length - 1), i = Math.min(cols.length - 2, Math.floor(t)), f = t - i;
      p.set(x, y, mix(cols[i], cols[i + 1], Math.min(1, Math.floor(f * 5 + (BAYER[y % 4][x % 4] + 0.5) / 16) / 5)));
    }
    if (!look || look.stars) for (let i = 0; i < (look ? 80 : 46); i++) p.set(rnd() * BW, rnd() * 34, lite(cols[0], 0.35 + rnd() * 0.5));
    if (look) {
      const ox = 60 + rnd() * 200, oy = 13 + rnd() * 12, o = look.orb, pale = lite(cols[2], 0.72);
      if (o === 'sun') p.ell(ox, oy, 12, 12, mix(cols[1], '#fff0a8', 0.45), true).ell(ox, oy, 9, 9, '#fff0a8', true).ell(ox - 1.4, oy - 1.4, 5.6, 5.6, '#fffbe6', true);
      else if (o === 'crescent') p.fill((x, y) => (x - ox) ** 2 + (y - oy) ** 2 < 90 && (x - ox - 4) ** 2 + (y - oy + 3) ** 2 > 74, pale, ox - 10, oy - 10, ox + 10, oy + 10);
      else if (o === 'twins') p.ell(ox, oy, 8, 8, pale).ell(ox + 19, oy + 7, 4, 4, H(look.accent));
      else { p.ell(ox, oy, 10, 10, pale).ell(ox + 3, oy + 2, 2.4, 2, dark(pale, 0.14), true).ell(ox - 4, oy - 3, 1.8, 1.5, dark(pale, 0.14), true); if (o === 'ringed') p.fill((x, y) => { const q = ((x - ox) / 18) ** 2 + ((y - oy - (x - ox) * 0.2) / 3.6) ** 2; return q < 1 && q > 0.62 && !(y < oy + (x - ox) * 0.2 && Math.abs(x - ox) < 10); }, H(look.accent), ox - 20, oy - 9, ox + 20, oy + 9); }
      for (let i = 0; i < 9; i++) { const cx = 14 + rnd() * (BW - 60), cy = 8 + rnd() * 30, w = 9 + rnd() * 18, c = lite(cols[Math.min(2, Math.floor(cy / 15))], look.stars ? 0.14 : 0.42); p.rect(cx, cy, w, 2, c, true).rect(cx + w * 0.2, cy - 2, w * 0.5, 2, c, true).rect(cx + w * 0.3, cy + 2, w * 0.6, 1, c, true); }
      return p.url();
    }
    p.ell(100, 18, 9, 9, lite(cols[2], 0.62), true).ell(103, 16, 7.6, 7.6, lite(cols[2], 0.8), true);
    return p.url();
  }
  if (layer === 'far') {
    const c = H(b.far), hi = lite(c, 0.12), K = look?.skyline;
    if (K && K !== 'hills') {
      const cells = 16, hs = Array.from({ length: cells }, () => rnd()), at = (x) => { const q = x / BW * cells, i = Math.floor(q), f = q - i, a = hs[i % cells], z = hs[(i + 1) % cells]; return K === 'peaks' ? 60 - (a + (z - a) * f) * 42 - Math.abs(f - 0.5) * -14 : K === 'mesas' ? 58 - (f < 0.12 ? 0 : a > 0.35 ? a * 34 : 0) : K === 'towers' ? (f > 0.2 && f < 0.78 ? 60 - a * 44 : 61) : 60; };
      for (let x = 0; x < BW; x++) { const t = Math.round(at(x) + (K === 'peaks' ? wave(x, 9, 17, 23) * 3 : 0)); for (let y = Math.max(8, t); y < BH; y++) p.set(x, y, y < t + 2 ? hi : K === 'peaks' && y < t + 7 && t < 34 ? lite(c, 0.5) : K === 'mesas' && y % 6 === 0 ? dark(c, 0.12) : c); }
      if (K === 'towers') for (let i = 0; i < cells; i++) { const x0 = (i + 0.2) * BW / cells, t = 60 - hs[i] * 44; p.poly([[x0 - 1, t + 1], [x0 + 6, t - 9], [x0 + 12.6, t + 1]], c, false); for (let y = t + 5; y < 60; y += 7) if (rnd() < 0.6) p.rect(x0 + 2 + Math.floor(rnd() * 3) * 3, y, 1.4, 2.4, H(b.accent), true); }
      if (K === 'isles') for (let i = 0; i < 7; i++) { const x = 24 + i * 42 + rnd() * 12, y = 20 + rnd() * 22, w = 11 + rnd() * 10; p.poly([[x - w, y], [x + w, y], [x + w * 0.4, y + 7 + rnd() * 5], [x, y + 13 + rnd() * 7], [x - w * 0.5, y + 7]], c, false).rect(x - w, y - 1.4, w * 2, 2.6, lite(c, 0.24), true).ell(x - w * 0.3, y - 4, 3.4, 4, lite(c, 0.16), true).rect(x + w * 0.4, y - 7, 1.6, 6, hi, true); }
      return p.url();
    }
    for (let x = 0; x < BW; x++) {
      const top = Math.round(40 + wave(x, 3, 7, 13) * 14);
      for (let y = top; y < BH; y++) p.set(x, y, y < top + 2 ? hi : c);
    }
    return p.url();
  }
  if (layer === 'mid') {
    const c = H(b.mid), hi = lite(c, 0.14), lo = dark(c, 0.2), glow = H(b.accent);
    for (let x = 0; x < BW; x++) for (let y = Math.round(63 + wave(x, 2, 5, 11) * 4); y < BH; y++) p.set(x, y, c);
    for (let i = 0; i < 11; i++) {                      // props stay clear of the seam so the tile repeats cleanly
      const x = 16 + i * 28 + Math.floor(rnd() * 9), h = 20 + rnd() * 24, w = 5 + rnd() * 4, g = 66;
      PROPS[b.prop](p, x, g, h, w, { c, hi, lo, glow }, rnd);
    }
    return p.url();
  }
  const top = H(b.ground[0]), soil = H(b.ground[1]);
  for (let x = 0; x < BW; x++) for (let y = 66; y < BH; y++) p.set(x, y, y === 66 ? lite(top, 0.3) : y < 69 + (x * 7 % 3 === 0 ? 1 : 0) ? top : soil);
  for (let i = 0; i < 70; i++) { const x = Math.floor(rnd() * (BW - 4)) + 2, y = 71 + Math.floor(rnd() * 8); p.set(x, y, dark(soil, 0.28)); p.set(x + 1, y, dark(soil, 0.28)); }
  for (let i = 0; i < 40; i++) { const x = Math.floor(rnd() * (BW - 6)) + 3; p.set(x, 65, top); if (i % 2) p.set(x, 64, lite(top, 0.2)); if (i % 9 === 0) { p.set(x + 1, 64, H(b.accent)); } }
  return p.url();
}
const PROPS = {
  pines(p, x, g, h, w, o, r) { p.rect(x - 1.2, g - 6, 2.6, 9, o.lo, true); for (let i = 0; i < 4; i++) { const y = g - 4 - i * h * 0.23, a = w * (1.5 - i * 0.32); p.poly([[x - a, y], [x + a, y], [x, y - h * 0.4]], o.c, false).poly([[x - a, y], [x - a * 0.2, y], [x, y - h * 0.4]], o.hi, false).rect(x - a * 0.8, y - 1, a * 0.7, 1, lite(o.hi, 0.6), true); } },
  caps(p, x, g, h, w, o, r) { const n = r() < 0.5 ? 1 : 2; for (let i = 0; i < n; i++) { const X = x + i * w * 1.6, H = h * (i ? 0.55 : 0.95), W = w * (i ? 0.9 : 1.6); p.rect(X - W * 0.22, g - H, W * 0.44, H + 3, lite(o.c, 0.3)).fill((a, b) => ((a - X) / W) ** 2 + ((b - g + H) / (W * 0.8)) ** 2 < 1 && b < g - H + 1.5, (a, b) => (b > g - H ? o.glow : a < X - W * 0.3 ? o.hi : o.c), X - W, g - H - W, X + W, g - H + 3).rect(X - W * 0.5, g - H - W * 0.4, 2, 2, o.glow, true).rect(X + W * 0.3, g - H - W * 0.5, 2, 1.6, o.glow, true); } },
  palms(p, x, g, h, w, o) { for (let i = 0; i < h; i++) p.rect(x + Math.sin(i / h * 1.5) * 5 - 1, g + 2 - i, 2.4, 1.2, i % 4 ? o.lo : o.hi, true); const X = x + 5, Y = g + 2 - h; for (const [a, b] of [[-12, 4], [-10, -3], [-3, -7], [6, -6], [11, 0], [9, 6]]) p.line(X, Y, X + a * 0.55, Y + b * 0.8 - 2, 2.4, o.c).line(X + a * 0.55, Y + b * 0.8 - 2, X + a, Y + b + 2, 1.6, o.hi); p.ell(X, Y + 2, 1.6, 1.6, o.glow, true); },
  pagodas(p, x, g, h, w, o) { for (let i = 0; i < 3; i++) { const y = g - i * h * 0.36, a = w * (1.5 - i * 0.34); p.rect(x - a * 0.7, y - h * 0.28, a * 1.4, h * 0.3 + (i ? 0 : 3), o.lo, true).rect(x - 1.4, y - h * 0.18, 2.8, h * 0.14, o.glow, true).poly([[x - a * 1.25, y - h * 0.26], [x - a * 0.6, y - h * 0.4], [x + a * 0.6, y - h * 0.4], [x + a * 1.25, y - h * 0.26], [x + a * 1.4, y - h * 0.32], [x + a, y - h * 0.24], [x - a, y - h * 0.24], [x - a * 1.4, y - h * 0.32]], o.hi, false); } p.rect(x - 0.6, g - h * 1.28, 1.4, h * 0.2, o.glow, true); },
  mills(p, x, g, h, w, o, r) { p.poly([[x - w, g + 3], [x - w * 0.6, g - h * 0.75], [x + w * 0.6, g - h * 0.75], [x + w, g + 3]], o.c, false).poly([[x - w, g + 3], [x - w * 0.6, g - h * 0.75], [x - w * 0.2, g - h * 0.75], [x - w * 0.4, g + 3]], o.hi, false).poly([[x - w * 0.8, g - h * 0.74], [x, g - h], [x + w * 0.8, g - h * 0.74]], o.lo, false).rect(x - 1, g - h * 0.4, 2.4, 3, o.glow, true); const t = r() * 1.5; for (let i = 0; i < 4; i++) { const a = t + i * 1.571, X = x + Math.cos(a) * h * 0.5, Y = g - h * 0.72 + Math.sin(a) * h * 0.5; p.line(x, g - h * 0.72, X, Y, 1, o.lo).line(x + Math.cos(a) * 4 - Math.sin(a) * 1.6, g - h * 0.72 + Math.sin(a) * 4 + Math.cos(a) * 1.6, X - Math.sin(a) * 1.6, Y + Math.cos(a) * 1.6, 2.6, lite(o.hi, 0.3)); } },
  ruins(p, x, g, h, w, o, r) { for (const d of [-w * 0.9, w * 0.9]) { const H = h * (0.45 + r() * 0.6); p.rect(x + d - 2.6, g - H, 5.4, H + 3, o.c, true).rect(x + d - 2.6, g - H, 1.4, H + 3, o.hi, true).rect(x + d + 0.6, g - H, 0.8, H + 3, o.lo, true).rect(x + d - 3.8, g - H - 2, 7.8, 2.6, o.hi, true); } if (r() < 0.5) p.rect(x - w * 1.5, g - h * 1.1, w * 3, 3, o.hi, true); else p.rect(x - w * 0.3, g - 2, 7, 4, o.hi, true); p.rect(x + w * 0.9, g - 5, 2, 2, o.glow, true); },
  coral(p, x, g, h, w, o, r) { const grow = (X, Y, a, L, d) => { const u = X + Math.cos(a) * L, v = Y + Math.sin(a) * L; p.line(X, Y, u, v, d * 1.1 + 0.6, d % 2 ? o.hi : o.c); if (d > 0) { grow(u, v, a - 0.45 - r() * 0.3, L * 0.72, d - 1); grow(u, v, a + 0.45 + r() * 0.3, L * 0.72, d - 1); } else p.ell(u, v, 1.3, 1.3, o.glow, true); }; grow(x, g + 3, -1.57, h * 0.36, 3); },
  posts(p, x, g, h, w, o) { p.rect(x - 1, g - h, 2, h + 3, o.lo, true).rect(x - 3, g, 6, 3, o.lo, true).line(x, g - h, x + 7, g - h, 1.4, o.lo).rect(x + 5, g - h + 1, 5, 6, o.hi, true).rect(x + 6, g - h + 2, 3, 4, o.glow, true).ell(x + 7.5, g - h + 4, 7, 7, [...rgb(o.glow).slice(0, 3), 40], true).rect(x + 6, g - h + 2, 3, 4, '#ffffff', true); for (let i = 0; i < 26; i++) p.set(x + 9 + i, g - h + 1 + Math.sin(i / 25 * Math.PI) * 5, i % 6 === 3 ? o.glow : o.hi); },
  tents(p, x, g, h, w, o, r) { const H = h * 0.75, W = w * 2; p.poly([[x - W, g + 3], [x, g - H], [x + W, g + 3]], o.c, false); for (const d of [-0.6, 0.1]) p.poly([[x + W * d, g + 3], [x, g - H], [x + W * (d + 0.32), g + 3]], o.hi, false); p.poly([[x - W * 0.16, g + 3], [x, g - H * 0.5], [x + W * 0.16, g + 3]], o.lo, false).rect(x - 0.6, g - H - 6, 1.2, 7, o.lo, true).poly([[x, g - H - 6], [x + 7, g - H - 4], [x, g - H - 2]], o.glow, false); if (r() < 0.4) p.ell(x + W + 4, g - 1, 2, 3, '#ffb04d', true).ell(x + W + 4, g, 1, 1.6, '#fff3c4', true); },
  gears(p, x, g, h, w, o, r) { const R = h * 0.42, Y = g - h * 0.45, t = r() * 6; for (let i = 0; i < 10; i++) { const a = t + i / 10 * 6.283; p.rect(x + Math.cos(a) * R - 1.8, Y + Math.sin(a) * R - 1.8, 3.8, 3.8, o.hi, true); } p.ell(x, Y, R, R, o.c, true).ell(x, Y, R * 0.66, R * 0.66, o.lo, true).ell(x, Y, R * 0.3, R * 0.3, o.hi, true).ell(x, Y, 1.6, 1.6, o.glow, true).rect(x - 1.6, Y + R * 0.3, 3.4, h * 0.6, o.lo, true); },
  cactus(p, x, g, h, w, o, r) { p.rect(x - 2.6, g - h * 0.85, 5.4, h * 0.85 + 3, o.c, true).ell(x, g - h * 0.85, 2.8, 2.8, o.c, true).rect(x - 1.8, g - h * 0.8, 1, h * 0.8, o.hi, true); for (const d of [-1, 1]) { const y = g - h * (0.35 + r() * 0.2), L = 6 + r() * 3; p.rect(d < 0 ? x - L : x, y, L, 3, o.c, true).rect(x + d * L - 1.6, y - 8, 3.4, 11, o.c, true).rect(x + d * L - 1, y - 7, 1, 8, o.hi, true); } p.ell(x, g - h * 0.85 - 3, 1.8, 1.4, o.glow, true); },
  graves(p, x, g, h, w, o, r) { const H = h * 0.45; if (r() < 0.4) p.rect(x - 1.6, g - H * 1.5, 3.4, H * 1.5 + 3, o.hi, true).rect(x - 6, g - H * 1.15, 12.4, 3, o.hi, true); else p.rect(x - w * 0.8, g - H, w * 1.6, H + 3, o.c, true).ell(x, g - H, w * 0.8, w * 0.8, o.c, true).rect(x - w * 0.8, g - H, 1.4, H + 3, o.hi, true).rect(x - w * 0.35, g - H + 1, w * 0.7, 1, o.lo, true).rect(x - w * 0.35, g - H + 4, w * 0.7, 1, o.lo, true); const X = x + w * 2.1; p.line(X, g + 3, X, g - h * 0.7, 2, o.lo).line(X, g - h * 0.4, X - 7, g - h * 0.75, 1.3, o.lo).line(X, g - h * 0.5, X + 6, g - h * 0.95, 1.3, o.lo).line(X, g - h * 0.7, X - 2, g - h, 1, o.lo); if (r() < 0.5) p.ell(x - w * 1.4, g - 5, 2, 2.6, o.glow, true); },
  blossoms(p, x, g, h, w, o, r) { p.line(x, g + 3, x - 1.6, g - h * 0.45, 3, o.lo).line(x - 1.6, g - h * 0.45, x + 7, g - h * 0.75, 2, o.lo).line(x - 1.6, g - h * 0.4, x - 8, g - h * 0.68, 2, o.lo); for (const [a, b, q] of [[-8, 0.76, 6], [8, 0.82, 6.4], [0, 0.95, 7.4]]) p.ell(x + a, g - h * b, q * 1.25, q * 0.85, o.glow).ell(x + a - 2, g - h * b - 2, q * 0.6, q * 0.34, lite(o.glow, 0.5), true); for (let i = 0; i < 6; i++) p.rect(x - 13 + r() * 27, g - r() * h * 0.6, 1.4, 1.2, o.glow, true); },
  houses(p, x, g, h, w, o, r) { const H = h * 0.6, W = w * 1.5; p.rect(x - W, g - H, W * 2, H + 3, o.c, true).poly([[x - W * 1.25, g - H + 1], [x - W * 0.2, g - H * 1.62], [x + W * 0.3, g - H * 1.62], [x + W * 1.25, g - H + 1]], o.lo, false).rect(x - W * 1.1, g - H, W * 2.2, 1.2, o.hi, true).rect(x + W * 0.45, g - H * 1.7, 2.6, 6, o.lo, true); for (let y = g - H + 4; y < g - 3; y += 7) for (const d of [-0.62, 0.22]) p.rect(x + W * d, y, 3, 3.4, r() < 0.7 ? o.glow : o.lo, true); for (let i = 0; i < 4; i++) p.ell(x + W * 0.45 + 1 + i * 1.6, g - H * 1.7 - 3 - i * 3.4, 1.5 + i * 0.5, 1.2 + i * 0.3, [...rgb(lite(o.hi, 0.5)).slice(0, 3), 110 - i * 22], true); },
  trees(p, x, g, h, w, o, r) { p.rect(x - 1.5, g - h * 0.6, 3, h * 0.6 + 4, o.lo, true); for (let i = 0; i < 3; i++) p.poly([[x - w * (1.5 - i * 0.3), g - h * (0.28 + i * 0.24)], [x + w * (1.5 - i * 0.3), g - h * (0.28 + i * 0.24)], [x, g - h * (0.72 + i * 0.2)]], i % 2 ? o.hi : o.c, false); if (r() < 0.35) p.rect(x + w, g - 6, 2, 2, o.glow, true); },
  crystals(p, x, g, h, w, o) { for (const [d, s] of [[-w, 0.55], [w * 0.9, 0.7], [0, 1]]) { p.poly([[x + d - w * 0.45, g + 2], [x + d - w * 0.3, g - h * s * 0.8], [x + d, g - h * s], [x + d, g + 2]], o.hi, false).poly([[x + d, g + 2], [x + d, g - h * s], [x + d + w * 0.4, g - h * s * 0.75], [x + d + w * 0.5, g + 2]], o.c, false); } p.rect(x - 1, g - h + 3, 1, 5, o.glow, true); },
  rocks(p, x, g, h, w, o) { p.poly([[x - w * 1.7, g + 3], [x - w, g - h * 0.55], [x - w * 0.2, g - h * 0.8], [x + w * 0.8, g - h * 0.5], [x + w * 1.6, g + 3]], o.c, false).poly([[x - w, g - h * 0.55], [x - w * 0.2, g - h * 0.8], [x - w * 0.4, g + 3], [x - w * 1.2, g + 3]], o.hi, false); p.line(x, g - h * 0.5, x + w * 0.4, g - h * 0.25, 1, o.glow).line(x + w * 0.4, g - h * 0.25, x, g, 1, o.glow); },
  spires(p, x, g, h, w, o) { p.poly([[x - w * 0.7, g + 3], [x - w * 0.35, g - h * 0.9], [x + w * 0.35, g - h * 0.9], [x + w * 0.8, g + 3]], o.c, false).rect(x - w * 0.35, g - h * 0.9, 2, h * 0.9, o.hi, true).rect(x - w * 0.9, g - h * 0.95, w * 1.8, 3, o.hi, true).line(x, g - h * 0.95, x, g - h * 1.25, 1, o.hi).rect(x - 1, g - h * 1.25 - 1, 2, 2, o.glow, true); },
  shelves(p, x, g, h, w, o, r) { p.rect(x - w * 1.3, g - h, w * 2.6, h + 3, o.lo, true).rect(x - w * 1.3, g - h, w * 2.6, 2, o.hi, true); for (let y = g - h + 3; y < g - 3; y += 7) { for (let i = -w * 1.1; i < w; i += 2) p.rect(x + i, y + (r() * 2 | 0), 1.6, 5, r() < 0.05 ? o.glow : r() < 0.5 ? o.hi : o.c, true); p.rect(x - w * 1.3, y + 5, w * 2.6, 1, o.hi, true); } },
  arches(p, x, g, h, w, o) { p.rect(x - w * 1.5, g - h * 0.8, w * 3, h * 0.8 + 3, o.c, true).ell(x, g - h * 0.8, w * 1.5, w * 1.2, o.c, true).rect(x - w * 0.6, g - h * 0.7, w * 1.2, h * 0.5, o.glow, true).ell(x, g - h * 0.7, w * 0.6, w * 0.6, o.glow, true).rect(x - 0.5, g - h * 0.85, 1, h * 0.7, o.lo, true).rect(x - w * 0.6, g - h * 0.45, w * 1.2, 1, o.lo, true).rect(x - w * 1.5, g - h * 0.8, 2, h * 0.8 + 3, o.hi, true); },
};

/* ================= Town places (320x80, one picture each) ================= */
function lamp(p, x, y, c = '#ffb04d') { p.ell(x, y, 3.4, 4, c).ell(x, y, 1.6, 2, '#fff3c4', true).rect(x - 1.4, y - 4.6, 3, 1.2, '#5c3a24', true); }
function sky(p, cols, to = 66) { for (let y = 0; y < to; y++) for (let x = 0; x < BW; x++) { const t = (y / to) * (cols.length - 1), i = Math.min(cols.length - 2, Math.floor(t)), f = t - i; p.set(x, y, mix(cols[i], cols[i + 1], Math.min(1, Math.floor(f * 5 + (BAYER[y % 4][x % 4] + 0.5) / 16) / 5))); } }
function floor(p, top, body, y0 = 66) { for (let y = y0; y < BH; y++) for (let x = 0; x < BW; x++) p.set(x, y, y === y0 ? lite(top, 0.3) : y < y0 + 3 ? top : (x * 7 + y * 13) % 29 === 0 ? dark(body, 0.25) : body); }
const PLACE = {
  tavern(p, r) {
    p.rect(0, 0, BW, 66, '#5a3a2c', true); for (let x = 0; x < BW; x += 11) p.rect(x, 0, 1, 66, '#4a2e24', true); p.rect(0, 9, BW, 4, '#7a4e34', true); p.rect(0, 46, BW, 2, '#6b4430', true);
    for (let x = 20; x < BW; x += 80) { p.rect(x - 2, 13, 5, 53, '#7a4e34').rect(x - 3, 13, 7, 3, '#8c5c3c', true); lamp(p, x + 40, 21); }
    p.rect(110, 26, 44, 40, '#7d7a88').rect(118, 38, 28, 28, '#1c1226', true).poly([[121, 66], [125, 48], [129, 56], [133, 42], [138, 55], [141, 50], [144, 66]], '#ff7a3d', false).poly([[126, 66], [131, 52], [136, 60], [139, 66]], '#ffd257', false).rect(106, 23, 52, 4, '#94909e');
    for (const x of [36, 196, 262]) { p.rect(x, 18, 34, 2, '#8c5c3c', true).rect(x, 30, 34, 2, '#8c5c3c', true); for (let i = 0; i < 7; i++) for (const y of [18, 30]) p.rect(x + 2 + i * 4.6, y - 6 + (r() * 2 | 0), 2.6, 6, ['#6fd38a', '#c9364f', '#ffc94d', '#7fdcf5', '#b57aff'][Math.floor(r() * 5)], true); }
    for (const x of [44, 214, 280]) { p.rect(x, 53, 28, 3.4, '#a06a42').rect(x + 3, 56, 3, 10, '#7a4e34').rect(x + 22, 56, 3, 10, '#7a4e34').rect(x + 6, 48, 4, 5, '#d9a860').rect(x + 6, 47, 4, 1.4, '#fff4df', true).rect(x + 17, 49, 4, 4, '#d9a860').rect(x + 17, 48, 4, 1.4, '#fff4df', true); }
    floor(p, '#8c5c3c', '#6b4430');
  },
  square(p, r) {
    sky(p, ['#3b5fa8', '#8fb8dc', '#ffe0b0']); for (let i = 0; i < 5; i++) p.ell(30 + i * 66, 10 + (i % 3) * 6, 14, 3.6, '#f4f8ff', true).ell(22 + i * 66, 12 + (i % 3) * 6, 8, 2.6, '#ffffff', true);
    for (let i = 0; i < 9; i++) { const x = 4 + i * 35, h2 = 26 + r() * 14, c = ['#e8d2a8', '#d9a88a', '#c9d3c0', '#e0c0b0'][i % 4], roof = ['#b5483f', '#4d7a8c', '#8c5a7a'][i % 3]; p.rect(x, 66 - h2, 28, h2, c).poly([[x - 3, 67 - h2], [x + 14, 52 - h2], [x + 31, 67 - h2]], roof); for (const [u, v] of [[5, 6], [17, 6], [5, 17]]) p.rect(x + u, 66 - h2 + v, 6, 7, '#6b4430', true).rect(x + u + 1, 67 - h2 + v, 4, 5, '#ffe28a', true); p.rect(x + 16, 54, 7, 12, '#7a4e34'); }
    p.ell(160, 64, 25, 5, '#a9b3c9').ell(160, 62, 21, 3.4, '#6fc3ff', true).rect(157, 46, 6, 16, '#c9d1de').ell(160, 46, 9, 2.6, '#c9d1de').line(160, 44, 151, 56, 1.4, '#d9f4ff').line(160, 44, 169, 56, 1.4, '#d9f4ff');
    floor(p, '#c9b99a', '#a8977c');
  },
  market(p, r) {
    sky(p, ['#1a1740', '#4a2f6b', '#b5566b']); for (let i = 0; i < 50; i++) p.set(r() * BW, r() * 24, '#fff3c4');
    for (let k = 0; k < 2; k++) for (let x = 0; x < BW; x += 1) p.set(x, 13 + k * 9 + Math.sin((x / 40) * Math.PI) ** 2 * 5, '#2a1c3d');
    for (let i = 0; i < 16; i++) lamp(p, 10 + i * 20, 21 + (i % 2) * 8, ['#ff7a5c', '#ffb04d', '#ff9ac0'][i % 3]);
    for (let i = 0; i < 6; i++) { const x = 6 + i * 53, c = ['#e2574f', '#5fb7b0', '#e0b040'][i % 3]; for (let j = 0; j < 8; j++) p.rect(x + j * 5, 34, 5, 7, j % 2 ? '#fff1d6' : c, true).ell(x + 2.5 + j * 5, 41, 2.5, 2, j % 2 ? '#fff1d6' : c, true); p.rect(x + 1, 41, 2, 25, '#7a4e34', true).rect(x + 37, 41, 2, 25, '#7a4e34', true).rect(x, 53, 40, 13, '#8c5c3c').rect(x + 2, 43, 36, 10, '#3a2540', true); for (let j = 0; j < 6; j++) p.ell(x + 6 + j * 5.6, 51.6, 2.2, 2.2, ['#ffb04d', '#8fd14f', '#ff8b8b', '#fff1d6'][Math.floor(r() * 4)]); }
    floor(p, '#7a5a6b', '#5c4256');
  },
  spring(p, r) {
    sky(p, ['#24305c', '#5c6a9c', '#e8a88c']); p.ell(250, 17, 8, 8, '#fff3d0', true);
    p.poly([[0, 66], [44, 24], [70, 40], [112, 12], [160, 48], [206, 26], [262, 52], [320, 34], [320, 66]], '#4a5486', false).poly([[104, 18], [112, 12], [120, 18], [115, 21], [109, 19]], '#ffffff', false);
    for (let i = 0; i < 26; i++) { const x = i * 12.6 + r() * 5, h2 = 28 + r() * 16; p.rect(x, 66 - h2, 2.4, h2, i % 3 ? '#5f9a5a' : '#7fb86a', true); for (let j = 1; j < 4; j++) p.rect(x - 0.4, 66 - h2 * (j / 4), 3.2, 1, '#3f6b45', true); p.line(x + 1, 66 - h2 * 0.8, x + 7, 62 - h2 * 0.8, 1.2, '#8fd17a'); }
    for (let x = 0; x < BW; x += 40) p.rect(x, 48, 40, 18, '#8c6239', true).rect(x, 48, 40, 2, '#b5845a', true).rect(x + 19, 48, 2, 18, '#6b4a2c', true);
    floor(p, '#7fc8d9', '#4f9ab8', 62); for (let i = 0; i < 34; i++) p.line(r() * BW, 65 + r() * 13, r() * 6 + 4 + i * 9, 65 + r() * 13, 0.2, '#a9e4ee'); for (let i = 0; i < 15; i++) p.ell(8 + i * 22, 64, 9, 4.4, i % 2 ? '#8a8fa3' : '#a3a8ba');
    for (let i = 0; i < 26; i++) { const x = r() * BW, y = 34 + r() * 26; for (let k = 0; k < 14; k++) p.set(x + k, y + Math.sin(k * 0.6) * 2, '#e6eef8'); }
  },
  shrine(p, r) {
    sky(p, ['#2c2350', '#8a4f7a', '#ffb08a']); p.ell(66, 26, 13, 13, '#fff0c4', true); p.poly([[0, 66], [60, 44], [130, 54], [220, 38], [320, 56], [320, 66]], '#4f3a63', false);
    for (let i = 0; i < 14; i++) { const x = 6 + i * 24; if (i > 4 && i < 9) continue; p.rect(x + 6, 40, 3, 26, '#4a2f3a', true).ell(x + 7, 36, 11, 8, i % 2 ? '#f2a0b8' : '#e88aa8').ell(x + 1, 41, 7, 5, '#f7bccc').ell(x + 14, 40, 7, 5, '#f7bccc'); }
    for (const [x, k] of [[160, 1], [160, 0.66]]) { const h2 = 50 * k, w = 34 * k; p.rect(x - w, 66 - h2, 5 * k, h2, '#d9483f').rect(x + w - 5 * k, 66 - h2, 5 * k, h2, '#d9483f').rect(x - w - 7 * k, 63 - h2, w * 2 + 14 * k, 5 * k, '#d9483f').rect(x - w - 9 * k, 60 - h2, w * 2 + 18 * k, 3.4 * k, '#33233d').rect(x - w, 72 - h2, w * 2, 3.4 * k, '#d9483f'); }
    for (const x of [104, 216]) { p.rect(x - 2, 48, 5, 18, '#a3a8ba').rect(x - 6, 42, 13, 7, '#a3a8ba').rect(x - 3, 44, 7, 4, '#ffe28a', true).poly([[x - 9, 42], [x + 0.5, 36], [x + 10, 42]], '#7d8296'); }
    for (let i = 0; i < 46; i++) p.set(r() * BW, 14 + r() * 50, '#ffd0de'); floor(p, '#b5a08c', '#8c7a70');
  },
  farm(p, r) {
    sky(p, ['#5aa6e0', '#94caee', '#d8ecf2']); p.ell(262, 16, 10, 10, '#fff3b8', true); p.fill((x, y) => y > 42 - Math.sin(x * 0.03) * 6, '#7cc46a', 0, 30, BW, 66); for (let x = 6; x < BW; x += 18) p.rect(x, 44, 4, 14, '#e8d2a8'); p.rect(0, 47, BW, 3, '#e8d2a8', true).rect(0, 53, BW, 3, '#cdb387', true); floor(p, '#5fae4a', '#4a913c');
    for (let i = 0; i < 8; i++) { const x = 22 + i * 39; p.rect(x - 14, 66, 28, 7, '#7a5238'); p.line(x, 66, x, 50, 2, '#3f8a3c').ell(x - 6, 57, 4, 2.6, '#5fae4a').ell(x + 6, 54, 4, 2.6, '#5fae4a').ell(x, 47, 5, 5, ['#ff7a5c', '#ffd257', '#ff8ad0', '#b08bff'][i % 4]); }
  },
  mine(p, r) {
    p.fill(() => true, (x, y) => (y < 14 ? '#2b2440' : y < 40 ? '#3a3052' : '#463a5e'), 0, 0, BW, BH); for (let i = 0; i < 70; i++) { const x = r() * BW, y = r() * 66; p.rect(x, y, 6 + r() * 12, 2 + r() * 3, r() < 0.5 ? '#342a4a' : '#524569', true); }
    p.fill((x, y) => ((x - 160) / 52) ** 2 + ((y - 70) / 56) ** 2 < 1, (x, y) => (Math.hypot((x - 160) / 52, (y - 70) / 56) > 0.86 ? '#6b4a30' : '#120e20'), 100, 10, 220, 72); for (const x of [112, 204]) p.rect(x, 24, 5, 48, '#8a5f3c'); p.rect(106, 22, 108, 6, '#a8774a').rect(0, 70, BW, 10, '#2a2238', true).rect(0, 72, BW, 1.4, '#8f98b3', true);
    p.rect(158, 28, 5, 6, '#ffd257', true).rect(236, 58, 26, 11, '#7c5638').ell(241, 71, 3, 3, '#a9b3c9').ell(257, 71, 3, 3, '#a9b3c9'); for (const [x, y, c] of [[242, 56, '#6fd3ff'], [250, 54, '#ff7ad0'], [257, 57, '#ffd257'], [40, 40, '#6fd3ff'], [70, 22, '#b08bff'], [286, 30, '#8ff0e0'], [22, 60, '#ff7ad0']]) p.poly([[x, y - 5], [x + 4, y], [x, y + 5], [x - 4, y]], c);
  },
  harbor(p, r) {
    sky(p, ['#3a6ab0', '#8ac0dc', '#ffe6b8'], 50); p.ell(240, 40, 11, 11, '#fff6d0', true);
    for (let y = 46; y < 66; y++) for (let x = 0; x < BW; x++) p.set(x, y, (x + y * 5 + Math.floor(Math.sin(x / 9 + y) * 3)) % 17 < 2 ? '#a9e4f0' : y < 52 ? '#5fa8cc' : '#3f86b4');
    for (const [x, c] of [[50, '#b5483f'], [150, '#4d7a6b'], [272, '#8c5a9c']]) p.poly([[x - 22, 52], [x + 24, 52], [x + 17, 61], [x - 16, 61]], c).rect(x, 20, 2, 32, '#6b4430', true).poly([[x + 3, 22], [x + 21, 48], [x + 3, 48]], '#fff4df').poly([[x - 1, 25], [x - 15, 48], [x - 1, 48]], '#f0dfc0').rect(x - 21, 52, 44, 1.6, '#fff1d6', true);
    for (let i = 0; i < 7; i++) { const x = 20 + r() * 280, y = 8 + r() * 18; p.line(x, y, x + 3, y + 2, 1, '#ffffff').line(x + 3, y + 2, x + 6, y, 1, '#ffffff'); }
    floor(p, '#a8774a', '#7d5636'); for (let x = 0; x < BW; x += 14) p.rect(x, 66, 1, 14, '#5c3e28', true); for (let x = 10; x < BW; x += 62) p.rect(x, 58, 5, 12, '#6b4a30').ell(x + 2.5, 58, 3.4, 1.4, '#a8774a', true); p.rect(196, 57, 11, 9, '#a06a42').rect(208, 59, 9, 7, '#8c5c3c');
  },
};
Object.assign(PLACE, {
  house(p, r, o) {
    const c = o.color || '#b5483f';
    p.rect(0, 0, BW, 66, '#4a3a4a', true); for (let y = 4; y < 46; y += 7) for (let x = (y % 14 < 7 ? 0 : 7); x < BW; x += 14) p.rect(x, y, 13, 6, r() < 0.2 ? '#574658' : '#514052', true);
    p.rect(0, 44, BW, 22, '#6b4430', true); for (let x = 0; x < BW; x += 16) p.rect(x, 46, 14, 18, '#7a4e34', true).rect(x + 2, 48, 10, 14, '#6b4430', true); p.rect(0, 43, BW, 2, '#a06a42', true);
    for (const x of [22, 122, 222, 302]) { p.rect(x - 3, 2, 6, 64, '#7a4e34').rect(x - 5, 2, 10, 3, '#a06a42', true); lamp(p, x + 14, 22); }
    for (const x of [62, 262]) { const im = crestArt(o.emblem || 'lantern', o.color); im.d.forEach((v, i) => { if (v) p.set(x - 18 + (i % 36), 3 + Math.floor(i / 36), v); }); }
    p.rect(156, 20, 44, 46, '#8a8796').rect(163, 34, 30, 32, '#1c1226', true).poly([[165, 66], [170, 46], [175, 56], [179, 40], [184, 54], [188, 48], [191, 66]], '#ff7a3d', false).poly([[171, 66], [177, 51], [182, 58], [185, 66]], '#ffd257', false).rect(152, 17, 52, 4, '#a39fae').ell(178, 11, 5, 4, '#f4ecd6').poly([[173, 10], [166, 5], [171, 13]], '#e2d4b0').poly([[183, 10], [190, 5], [185, 13]], '#e2d4b0');
    for (const x of [84, 238]) { p.rect(x, 52, 62, 4, '#a06a42').rect(x + 4, 56, 4, 10, '#7a4e34').rect(x + 54, 56, 4, 10, '#7a4e34'); for (let i = 0; i < 5; i++) p.rect(x + 6 + i * 11, 47 + (i % 2), 4, 5, ['#d9a860', '#c9d1de', '#8fd14f'][i % 3]); p.rect(x + 22, 50, 14, 2, '#f4e8cb', true); }
    floor(p, '#8c5c3c', '#6b4430'); p.rect(96, 69, 128, 7, dark(c, 0.2), true).rect(96, 69, 128, 1, '#ffd257', true).rect(96, 75, 128, 1, '#ffd257', true);
  },
  dungeon(p, r, o) {
    const H = (c) => hueShift(c, o.hue || 0);
    p.rect(0, 0, BW, 66, H('#26304a'), true); for (let y = 0; y < 66; y += 9) for (let x = (y % 18 < 9 ? 0 : 9); x < BW; x += 18) p.rect(x, y, 17, 8, H(r() < 0.25 ? '#35425f' : '#2d3852'), true);
    for (let x = 14; x < BW; x += 61) { p.rect(x, 6, 12, 60, H('#46547a')).rect(x - 3, 4, 18, 5, H('#5a6a94')).rect(x - 3, 61, 18, 5, H('#5a6a94')); const t = x + 36; p.rect(t - 11, 22, 22, 44, H('#10141f'), true).ell(t, 22, 11, 9, H('#10141f'), true); for (let i = -8; i < 10; i += 5) p.rect(t + i, 16, 1.4, 50, H('#46547a'), true); p.rect(x + 5, 22, 2, 9, '#8c6239', true).poly([[x + 2, 22], [x + 6, 12], [x + 10, 22]], '#ff9a3d', false).poly([[x + 4, 22], [x + 6, 16], [x + 8, 22]], '#fff0a0', false); }
    for (let i = 0; i < 9; i++) p.line(r() * BW, 0, r() * 6 + i * 35, 8 + r() * 12, 0.8, H('#5a6a94')); for (let i = 0; i < 12; i++) { const x = r() * BW; p.ell(x, 65, 2.4, 1.8, '#d8d2c0').rect(x + 3, 64, 6, 1, '#d8d2c0', true); }
    floor(p, H('#46547a'), H('#2f3a56'));
  },
  lair(p, r, o) {
    const H = (c) => hueShift(c, o.hue || 0);
    sky(p, ['#1a0f24', '#4a1c3a', '#a33d3d'].map((c) => H(c))); p.ell(160, 56, 60, 34, H('#d9663f'), true).ell(160, 60, 42, 26, H('#ffb35c'), true);
    for (let i = 0; i < 24; i++) { const x = i * 14 + r() * 8, l = 10 + r() * 22; p.poly([[x - 5, 0], [x + 5, 0], [x, l]], H('#2a1530')); } for (let i = 0; i < 18; i++) { const x = i * 19 + r() * 8, l = 8 + r() * 24; if (x > 116 && x < 204) continue; p.poly([[x - 7, 66], [x + 7, 66], [x, 66 - l]], H('#2a1530')); }
    for (let i = 0; i < 20; i++) p.ell(r() * BW, 64, 5 + r() * 5, 2.4, ['#ffc94d', '#e0b040', '#fff0a0'][i % 3]); for (let i = 0; i < 46; i++) p.set(r() * BW, r() * 60, H('#ffb35c'));
    floor(p, H('#5a2f3f'), H('#38202f'));
  },
});
/** Left half of a title frame; the right half is the same picture mirrored. */
function flourish(tier, color, turn = 0) {
  const p = new Px(26, 20), c = hueShift(color, turn), metal = ['#c98a4b', '#c9d1de', '#ffc94d', '#ff8a4d', '#bff4ff'][tier - 1], m = tier === 5 ? hueShift(metal, turn) : rgb(metal);
  if (tier === 1) p.line(25, 4, 19, 4, 1.8, m).line(19, 4, 15, 10, 1.8, m).line(15, 10, 19, 16, 1.8, m).line(19, 16, 25, 16, 1.8, m).poly([[11, 7], [14, 10], [11, 13], [8, 10]], c);
  if (tier === 2) { p.line(25, 17, 14, 14, 1.4, m).line(14, 14, 9, 5, 1.4, m); for (const [x, y, k] of [[22, 13, 0], [18, 12, 1], [14, 9.4, 0], [12, 5, 1], [19, 18, 1], [13, 17, 0], [8.6, 12, 1], [6, 7, 0]]) p.ell(x, y, 2.9, 1.7, k ? c : lite(c, 0.35)); p.ell(8.4, 3.4, 1.7, 1.7, m); }
  if (tier === 3) { for (let i = 0; i < 5; i++) { const a = 2.45 + i * 0.27, l = 19 - i * 2.2; p.line(24, 13, 24 + Math.cos(a) * l, 13 - Math.sin(a) * l * 0.72, 2.8, i % 2 ? c : m); } p.ell(23, 13, 3.2, 3.2, m).ell(23, 13, 1.7, 1.7, c, true).rect(22, 12, 1, 1, '#ffffff', true); }
  if (tier === 4) { p.poly([[25, 7], [18, 4], [10, 0], [12, 5], [2, 3], [7, 8], [0, 12], [8, 12.6], [6, 18], [13, 15], [17, 19], [25, 15]], c).poly([[25, 9], [17, 7], [9, 5.4], [14, 9.4], [8, 11.4], [15, 12.4], [25, 13]], m); p.poly([[22, 6], [25, 11], [22, 16], [19, 11]], lite(c, 0.55)).rect(21, 9, 1.4, 1.4, '#ffffff', true); }
  if (tier === 5) { for (const [a, l, k] of [[2.3, 17, 0], [2.62, 23, 1], [2.95, 25, 0], [3.28, 23, 1], [3.6, 16, 0]]) { const u = Math.cos(a), v = -Math.sin(a) * 0.8; p.poly([[24 + u * 4, 11 + v * 4], [24 + u * l * 0.6 - v * 2.4, 11 + v * l * 0.6 + u * 2.4], [24 + u * l, 11 + v * l], [24 + u * l * 0.6 + v * 2.4, 11 + v * l * 0.6 - u * 2.4]], k ? c : m); } p.poly([[22, 4], [25, 11], [22, 18], [18, 11]], '#ffffff').poly([[22, 7], [24, 11], [22, 15], [20, 11]], c); }
  return p.outline().url();
}
/** A frame of its own for every found title: style, counts, curls and lengths come from the seed. */
function grownFlourish(tier, { color: c, color2: d, seed }) {
  const p = new Px(26, 20), r = seeded(seed ^ 0x51ed27), b = (lo, hi) => lo + r() * (hi - lo), n = 2 + tier, kind = Math.floor(r() * 8), reach = 8 + tier * 3, droop = b(-0.35, 0.35);
  const m = ['#c98a4b', '#c9d1de', '#ffc94d', '#ff9a5c', '#eafcff'][tier - 1], gap = b(0.24, 0.4);
  const at = (a, l) => [Math.max(1, 24 + Math.cos(a) * l), Math.min(18.5, Math.max(1, 10 - Math.sin(a) * l * 0.75))], fan = (i) => 3.14 + droop - (i - (n - 1) / 2) * gap;
  if (kind === 0) for (let i = 0; i < n; i++) p.line(24, 10, ...at(fan(i), reach * b(0.7, 1)), b(1.8, 3), i % 2 ? c : d);                                             // feathers
  if (kind === 1) for (let i = 0; i < n; i++) { const a = fan(i), l = reach * b(0.75, 1.05); p.poly([at(a - 0.25, l * 0.4), at(a, l), at(a + 0.25, l * 0.4), [24, 10]], i % 2 ? c : d); }   // blades
  if (kind === 2) {                                                                                                                                                  // a leafy branch
    const [x, y] = at(3.14 + droop, reach); p.line(24, 10, x, y, 1.3, m);
    for (let i = 1; i <= n + 1; i++) { const t = i / (n + 1), u = 24 + (x - 24) * t, v = 10 + (y - 10) * t; for (const s of [-1, 1]) p.ell(u + 1, v + s * b(2, 3.6), b(1.6, 2.6), b(1, 1.8), s > 0 ? c : d); }
  }
  if (kind === 3) { const w = b(0.32, 0.5), s = r() < 0.5 ? 1 : -1, x = Math.max(8, 20 - reach * 0.4), R = b(5, 7); for (let i = 0; i < 34; i++) { const a = i * w * 0.6, l = R * (1 - i / 40); p.ell(x - Math.cos(a) * l, 10 + s * Math.sin(a) * l, 1.1, 1.1, i % 6 < 3 ? c : m, true); } p.line(x + 3, 10, 25, 10, 2, m); }   // a scroll
  if (kind === 4) { const w = b(3, 4.4); for (let i = 0; i < n; i++) { const x = 22 - i * w, k = Math.max(1.2, b(3.6, 5) - i * 0.5); if (x > 1) p.poly([[x, 10 - k], [x + k * 0.8, 10], [x, 10 + k], [x - k * 0.8, 10]], i % 2 ? d : c); } }   // a string of gems
  if (kind === 5) { const l = b(5, 8.6); for (let i = 0; i < n; i++) { const x = 24 - i * 3, s = i % 2 ? 1 : -1; if (x > 3) p.poly([[x, 10], [x - 3.4, 10], [x - b(3, 6), 10 + s * l * (1 - i / (n + 3))]], i % 2 ? c : d); } p.line(24, 10, Math.max(2, 24 - n * 3.4), 10, 2, m); }   // thorns
  if (kind === 6) { const R = b(4.4, 7.4), x = 17, cut = b(1.4, 2.6); p.fill((u, v) => Math.hypot(u - x, v - 10) < R && Math.hypot(u - x - cut, v - 10) > R * 0.72, c, x - R, 10 - R, x + R, 10 + R); for (let i = 0; i < n; i++) { const a = 1.7 + i * 2.9 / n; p.line(x + Math.cos(a) * R, 10 - Math.sin(a) * R, Math.max(1, x + Math.cos(a) * (R + 3.4)), 10 - Math.sin(a) * (R + 3.4), 1.3, d); } }   // a rayed crescent
  if (kind === 7) { const taper = b(0.3, 1.5); for (let i = 0; i < n; i++) { const y = 3 + i * 14 / (n - 1); p.line(25, y, Math.max(1, 24 - reach * (1 - Math.abs(i / (n - 1) - 0.5) * taper)), y, 14 / n * 0.62, i % 2 ? c : d); } }   // streamers
  const g = b(1.8, 3 + tier * 0.2);
  if (r() < 0.5) p.ell(23, 10, g, g, m).ell(23, 10, g * 0.55, g * 0.55, d, true); else p.poly([[23, 10 - g * 1.4], [23 + g, 10], [23, 10 + g * 1.4], [23 - g, 10]], m).rect(22, 9, 1.4, 1.4, '#ffffff', true);
  return p.outline().url();
}
function crest(id, color) { return crestArt(id, color).url(); }
/** A symbol from the relics (24 wide) or, twice as large, from the interface pictures. */
export function symbolArt(id, p) { if (RELIC[id]) RELIC[id](p); else { p.k = 2; ICON[id](p); p.k = 1; } }
function place(id, o = {}) { const p = new Px(BW, BH); PLACE[id](p, noise(id.length * 31 + id.charCodeAt(0)), o); return p.url(); }

/* ================= Resolver ================= */
const slug = (s) => s.toLowerCase().replace(/^elite /, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

/** A figure in loose parts. See pose.js. */
export const figureParts = (look, tier = 0) => hero({ look, tier }, {});

class ArtEngine {
  constructor() { this.library = null; this.cache = new Map(); this.custom = new Map(); }

  procedural(kind, id, o = {}) {
    const key = `${kind}|${id}|${JSON.stringify(o)}`;
    let url = this.cache.get(key);
    if (url) return url;
    if (kind === 'hero') url = hero(o);
    else if (kind === 'portrait') url = portrait(o);
    else if (kind === 'beast') url = beast(o);
    else if (kind === 'steed') { const { f = 0, ...o_ } = o; url = steed(o_, f).p.url(); }
    else if (kind === 'egg') url = egg(o);
    else if (kind === 'piece') url = piece(o);
    else if (kind === 'ledge') url = ledge(o);
    else if (kind === 'room') url = room(o);
    else if (kind === 'enemy') url = creature(o.art, o.color).url();
    else if (kind === 'boss') url = creature(o.art, o.color, o.deco).url();
    else if (kind === 'companion') url = creature(...info('companions', id).art).url();
    else if (kind === 'skill') url = skillIcon(id, o.color);
    else if (kind === 'flourish') url = o.seed ? grownFlourish(Number(id), o) : flourish(Number(id), o.color, o.turn);
    else if (kind === 'crest') url = crest(id, o.color);
    else if (kind === 'mote') { const p = new Px(8); MOTE[id](p, o.color); url = p.url(); }
    else if (kind === 'place') url = place(id, o);
    else if (kind === 'potion') url = potion(o.color);
    else if (kind === 'boost') url = boost(id, o.color);
    else if (kind === 'relic') { const p = new Px(24); const d = info('relics', id); RELIC[d.art](p); p.d = p.d.map((c) => (c && c[3] === 0 ? null : c && d.hue ? hueShift(c, d.hue) : c)); url = p.outline().url(); }
    else if (kind === 'item') url = item(o.part, o.look, o.rar);
    else if (kind === 'icon') { const p = new Px(14); p.k = 14 / 12; ICON[id](p); url = p.outline().url(); }
    else if (kind === 'background') url = background(o.index, o.cycle, o.layer, o.look);
    if (this.cache.size > 1600) this.cache.delete(this.cache.keys().next().value);
    this.cache.set(key, url);
    return url;
  }

  /** Candidate custom paths, most specific first. */
  paths(kind, ids) {
    const map = ASSETS[kind] || {}, out = ids.map((i) => map[i]).filter(Boolean);
    if (AUTO_DISCOVER) out.push(...ids.map((i) => `${AUTO_FOLDERS[kind]}/${i}.png`));
    return out;
  }
  /** Loads each candidate once; resolves to a working URL or null. */
  probe(path) {
    if (!this.custom.has(path)) {
      this.custom.set(path, new Promise((res) => { const im = new Image(); im.onload = () => res(path); im.onerror = () => res(null); im.src = path; }));
    }
    return this.custom.get(path);
  }
  /** Calls set(url) at once with built-in art, then again if custom art loads. */
  resolve(kind, ids, opts, set, token = {}) {
    ids = [].concat(ids);
    set(this.procedural(kind, ids[ids.length - 1], opts));
    const paths = this.paths(kind, ids);
    if (paths.length) (async () => { for (const p of paths) { const ok = await this.probe(p); if (ok) { if (token.key === undefined || token.key === token.now?.()) set(ok); return; } } })();
  }
  apply(img, kind, ids, opts = {}) {
    const key = `${kind}|${ids}|${JSON.stringify(opts)}`;
    if (img.dataset.art === key) return img;
    img.dataset.art = key;
    this.resolve(kind, ids, opts, (u) => { img.src = u; }, { key, now: () => img.dataset.art });
    return img;
  }

  /** Returns the picture's width in design pixels, so the scene can size it. */
  enemy(img, e) {
    const guest = e.guest && this.library?.monster(e.guest);
    if (guest) { img.dataset.art = `lib|${e.guest}`; img.src = guest; return 34; }
    this.applyEnemy(img, e);
    return e.boss ? Math.round((32 + (e.deco.wings ? 18 : 0)) * e.deco.k) : 32;
  }
  applyEnemy(img, e) { return this.apply(img, e.boss ? 'boss' : 'enemy', [slug(e.name), e.art], e.boss ? { art: e.art, color: e.color, deco: e.deco } : { art: e.art, color: e.color }); }
  item(img, it) {
    const part = partOf(it.slot);
    return this.apply(img, 'item', [`${it.slot}-${it.base}`, it.slot], { part, look: lookOf(part, gearLook(it)), rar: it.rar });
  }
  /** A companion or relic. Wild companions use a library picture once it has arrived. */
  own(img, banner, id) {
    const pic = info(banner, id).pic, url = pic && this.library?.on && this.library.monster(pic);
    if (url) { if (img.dataset.art !== `lib|${pic}`) { img.dataset.art = `lib|${pic}`; img.src = url; } return img; }
    return this.apply(img, banner === 'relics' ? 'relic' : 'companion', id);
  }
  /** The hero is dressed from equipped gear: armor tints the coat, helm and blade follow theirs. */
  hero(img, look, tier = 0, step = 0) { return this.apply(img, 'hero', 'default', { look, tier, step: tier === 4 ? step : 0 }); }
  /** Squad heroes: the small fighting figure and the big bust. */
  fighter(img, d) { return this.hero(img, d.look, d.stars === 5 ? 1 : 0); }
  bust(img, d) { return this.apply(img, 'portrait', d.id, { look: d.look, el: d.el, stars: d.stars, seed: d.seed }); }
  pet(img, look, saddle = false) { return this.apply(img, 'beast', look.body, { ...look, saddle }); }
  /** An exclusive mount. f picks one of the four wing poses. */
  mount(img, id, f = 0) { const d = mountInfo(id); if (!d) return img; if (d.pic) { const url = `assets/mounts/${d.pic}.png`; if (img.dataset.art !== url) { img.dataset.art = url; img.src = url; } return img; } return this.apply(img, 'steed', id, { ...mountArt(d), f }); }
  /** The four pictures of one beat of its wings, or null for a mount that is a single picture. */
  mountReel(id) { const d = mountInfo(id); return d.pic ? null : [0, 1, 2, 3].map((f) => this.procedural('steed', id, { ...mountArt(d), f })); }
  /** Town backdrop on the sky layer; the other layers step aside. */
  placeLayer(el, id, o = {}) { const key = `place|${id}|${JSON.stringify(o)}`; if (el.dataset.bg === key) return; el.dataset.bg = key; this.resolve('place', id, o, (u) => { el.style.backgroundImage = `url("${u}")`; }, { key, now: () => el.dataset.bg }); }
  layer(el, biome, layer) {
    const key = `${biome.id}${biome.cycle}${layer}`;
    if (el.dataset.bg === key) return;
    el.dataset.bg = key;
    this.resolve('background', `${biome.id}-${layer}`, { index: biome.index, cycle: biome.cycle, layer, look: biome.grown ? { map: biome.map, sky: biome.sky, far: biome.far, mid: biome.mid, ground: biome.ground, accent: biome.accent, prop: biome.prop, skyline: biome.skyline, orb: biome.orb, stars: biome.stars } : undefined }, (u) => { el.style.backgroundImage = `url("${u}")`; }, { key, now: () => el.dataset.bg });
  }
}
/* ================= Restyling pictures from the web ================= */
/** Makes a foreign tile match the house style: removes its black outline and drop
    shadow, limits it to nine colours, shifts shadows violet and highlights warm,
    then adds our own ink outline (and a rarity glow for top gear). */
export function restyle(data, w, h, glow = null) {
  const solid = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) solid[i] = data[i * 4 + 3] > 127 ? 1 : 0;
  const before = solid.slice();
  for (let pass = 0; pass < 14; pass++) {
    const gone = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, o = i * 4;
      if (!solid[i] || Math.max(data[o], data[o + 1], data[o + 2]) > 14) continue;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1 || !solid[i - 1] || !solid[i + 1] || !solid[i - w] || !solid[i + w]) gone.push(i);
    }
    if (!gone.length) break;
    for (const i of gone) solid[i] = 0;
  }
  if (solid.reduce((a, b) => a + b, 0) < 40) solid.set(before);          // an all-black picture: keep it whole
  const px = [];
  for (let i = 0; i < w * h; i++) if (solid[i]) px.push([data[i * 4], data[i * 4 + 1], data[i * 4 + 2], i]);
  if (!px.length) return null;
  const lum = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11, sorted = [...px].sort((a, b) => lum(a) - lum(b));
  let pal = Array.from({ length: 9 }, (_, i) => sorted[Math.floor((i + 0.5) / 9 * (sorted.length - 1))].slice(0, 3));
  const nearest = (c) => { let best = 0, d = Infinity; pal.forEach((p, i) => { const e = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2; if (e < d) { d = e; best = i; } }); return best; };
  for (let n = 0; n < 6; n++) {
    const sum = pal.map(() => [0, 0, 0, 0]);
    for (const c of px) { const s = sum[nearest(c)]; s[0] += c[0]; s[1] += c[1]; s[2] += c[2]; s[3]++; }
    pal = pal.map((p, i) => (sum[i][3] ? [0, 1, 2].map((k) => sum[i][k] / sum[i][3]) : p));
  }
  const tone = pal.map((c) => {
    const l = lum(c), up = c.map((v) => Math.min(255, Math.max(0, l + (v - l) * 1.18))).map((v) => Math.round(255 * (v / 255) ** 0.8)), l2 = lum(up);
    return l2 < 90 ? mix(up, '#1c1440', 0.22) : l2 > 185 ? mix(up, '#fff2cc', 0.25) : up;
  });
  const pad = glow ? 2 : 1, p = new Px(w + pad * 2, h + pad * 2);
  for (const c of px) p.set((c[3] % w) + pad, Math.floor(c[3] / w) + pad, tone[nearest(c)]);
  p.outline(); if (glow) p.outline(glow);
  return p.url();
}

export const art = new ArtEngine();
