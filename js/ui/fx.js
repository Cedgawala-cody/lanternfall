/* fx.js - skill animations. Drawn on a small canvas that is scaled up, so effects
   have the same chunky pixels as everything else. It only runs while something is playing. */
import { Q } from './quality.js';
import { rgb } from '../engine/art.js';
import { ELEMENTS } from '../config/balance.js';

const TAU = Math.PI * 2;
const clamp = (v) => Math.max(0, Math.min(1, v));
const out = (t) => 1 - (1 - t) ** 3;
const css = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const mix = (a, b, t) => a.map((x, i) => Math.round(x + (b[i] - x) * t));
const WHITE = [255, 255, 255];

/* Each effect: seconds long, and draw(t 0..1, p) where p has the tools and positions.
   Coordinates are in design pixels. hx,hy = hero; fx,fy = foe; g = ground line. */
const EFFECTS = {
  slash: [0.55, (t, p) => {
    for (let n = 0; n < 3; n++) {
      const k = clamp((t - n * 0.18) / 0.5); if (k <= 0 || k >= 1) continue;
      const dir = n % 2 ? -1 : 1, r = 20 * p.z;
      for (let i = 0; i < 46; i++) { const f = i / 45; if (f > out(k)) break; const a = (-1.3 + f * 2.6) * dir + n * 0.4, w = Math.sin(f * Math.PI) * 8 * p.z * (1 - k * 0.6); for (let j = 0; j < w; j++) p.dot(p.fx - 5 + Math.cos(a) * (r - j), p.fy + Math.sin(a) * (r - j), 1.4, j < 1.5 ? p.hot : p.c, 1 - k * 0.5); }
    }
  }],
  bolt: [0.55, (t, p) => {
    const k = clamp(t / 0.55), x = p.hx + (p.fx - p.hx) * k * k, y = p.hy - 4 + Math.sin(k * Math.PI) * -7;
    if (t < 0.55) { for (let i = 9; i >= 0; i--) p.ball(x - i * 3.4, y + Math.sin(t * 40 + i) * 1.2, (4.4 - i * 0.4) * p.z, i ? p.c : p.hot, 1 - i * 0.09); } else p.burst(p.fx, p.fy, (t - 0.55) / 0.45, 18, 20 * p.z);
  }],
  beam: [0.75, (t, p) => {
    const w = Math.sin(t * Math.PI) ** 0.6 * 6 * p.z, len = clamp(t * 5), x1 = p.hx + 8, x2 = x1 + (p.W - x1) * len, y = p.hy - 2;
    p.rect(x1, y - w, x2 - x1, w * 2, p.deep, 0.55); p.rect(x1, y - w * 0.65, x2 - x1, w * 1.3, p.c, 0.9); p.rect(x1, y - w * 0.28, x2 - x1, w * 0.56, WHITE, 1); p.ball(x1, y, w * 1.25, p.hot);
    for (let i = 0; i < 16; i++) p.dot(p.fx + Math.cos(i * 2.4) * t * 30, p.fy + Math.sin(i * 2.4 + t * 6) * 13 * p.z, 1.6, i % 2 ? p.hot : p.c, 1 - t);
  }],
  meteor: [1, (t, p) => {
    const k = clamp(t / 0.5), x = p.fx - 62 * (1 - k * k), y = p.fy + 4 - 78 * (1 - k * k);
    if (t < 0.5) { for (let i = 12; i > 0; i--) p.ball(x - i * 3.4, y - i * 4.3, (8.5 - i * 0.55) * p.z, i % 3 ? p.c : p.deep, 0.85 - i * 0.05); p.ball(x, y, 8 * p.z, p.deep); p.ball(x + 1, y + 1, 5.6 * p.z, p.c); p.ball(x + 2, y + 2, 3 * p.z, p.hot); } else {
      const b = (t - 0.5) * 2; p.shake = (1 - b) * 3.4; p.burst(p.fx, p.g - 4, b, 34, 40 * p.z); p.ring(p.fx, p.g - 2, out(b) * 38 * p.z, 3.4 * (1 - b), p.hot, 1 - b, 0.34); if (b < 0.25) p.rect(0, 0, p.W, p.H, WHITE, 0.5 - b * 2);
    }
  }],
  nova: [0.8, (t, p) => {
    for (let n = 0; n < 3; n++) { const k = clamp(t * 1.35 - n * 0.16); if (k > 0 && k < 1) p.ring(p.hx, p.hy + 6, out(k) * (p.fx - p.hx + 24) * p.z ** 0.3, 4.4 * (1 - k) * p.z, n ? p.c : p.hot, 1 - k, 0.5); }
    if (t > 0.35) p.burst(p.fx, p.fy, clamp((t - 0.35) / 0.65), 12, 16 * p.z);
  }],
  rain: [1.1, (t, p) => {
    for (let i = 0; i < 18 * p.z; i++) {
      const s = (i * 0.041) % 0.62, k = (t - s) / 0.3, x = p.fx - 24 + ((i * 37) % 50); if (k <= 0) continue;
      if (k < 1) { const y = -8 + (p.g + 6) * k, xx = x - 16 * (1 - k); for (let j = 0; j < 7; j++) p.dot(xx - j * 0.55, y - j * 1.9, 2.2 - j * 0.16, j < 2 ? p.hot : p.c, 1 - j * 0.12); } else if (k < 1.7) for (let j = -2; j < 3; j++) p.dot(x + j * 3 * (k - 1) * 3, p.g - 2 - Math.abs(2 - Math.abs(j)) * (k - 1) * 9, 1.3, p.c, 1.7 - k);
    }
  }],
  spikes: [0.9, (t, p) => {
    const n = 7;
    for (let i = 0; i < n; i++) { const x = p.hx + 16 + (p.fx + 14 - p.hx - 16) * (i / (n - 1)), k = clamp((t - i * 0.06) / 0.18) * clamp((1.05 - t) / 0.25), h = (11 + i * 3.6) * p.z * k; for (let y = 0; y < h; y++) { const w = (1 - y / h) * (4.4 + i * 0.5); p.rect(x - w, p.g - y, w, 1.2, p.hot); p.rect(x, p.g - y, w, 1.2, y > h * 0.7 ? p.hot : p.c); } if (k > 0 && k < 1) p.dot(x + 4, p.g - h - 2, 1.4, p.deep); }
  }],
  jaws: [0.85, (t, p) => {
    const close = t < 0.45 ? out(t / 0.45) : 1, a = t < 0.6 ? 0.95 : (1 - t) / 0.4, gap = 30 * (1 - close), r = 21 * p.z;
    for (const d of [-1, 1]) { for (let i = -r; i <= r; i++) { const e = Math.sqrt(1 - (i / r) ** 2), y0 = p.fy + d * (gap + 1), y1 = p.fy + d * (gap + 1 + e * 14 * p.z); p.rect(p.fx + i, Math.min(y0, y1), 1.2, Math.abs(y1 - y0), Math.abs(i) > r - 3 ? p.hot : p.c, a * 0.8); } for (let i = -3; i <= 3; i++) for (let j = 0; j < 7; j++) { const w = (1 - j / 7) * 2.7; p.rect(p.fx + i * 5.6 * p.z - w, p.fy + d * (gap - j), w * 2, 1.2, WHITE, a); } p.ball(p.fx - 9, p.fy + d * (gap + 9), d < 0 ? 2.4 : 0, WHITE, a); p.ball(p.fx + 7, p.fy + d * (gap + 9), d < 0 ? 2.4 : 0, WHITE, a); }
    if (t > 0.42 && t < 0.6) p.shake = 2;
  }],
  vortex: [1.1, (t, p) => {
    const fade = Math.sin(t * Math.PI) ** 0.5;
    for (let i = 0; i < 90; i++) { const f = i / 90, h = f * 42 * p.z, a = f * 13 + t * 17 + (i % 3) * (TAU / 3), r = (3 + f * 19) * p.z * fade; p.dot(p.fx + Math.cos(a) * r, p.g - h + Math.sin(a) * r * 0.25, 2, i % 5 ? (Math.sin(a) > 0 ? p.c : p.deep) : p.hot, fade); }
  }],
  chain: [0.6, (t, p) => {
    const frame = Math.floor(t * 9), a = 1 - t * 0.6;
    for (let n = 0; n < 3; n++) { let x = p.fx - 16 + n * 15 + ((frame * 7 + n * 5) % 7), y = -4; const s = (k) => Math.abs(Math.sin((frame + 1) * 12.9 + n * 78.2 + k * 37.7) * 43758.5) % 1; for (let k = 0; y < p.g; k++) { const nx = x + (s(k) - 0.5) * 17, ny = y + 8; p.seg(x, y, nx, ny, 3.2 * p.z, p.c, a * 0.8); p.seg(x, y, nx, ny, 1.3, WHITE, a); x = nx + (p.fx - nx) * 0.18; y = ny; } }
    if (frame % 3 === 0) p.rect(0, 0, p.W, p.H, p.hot, 0.16);
  }],
  drain: [1, (t, p) => {
    for (let i = 0; i < 22; i++) { const k = clamp((t - i * 0.022) / 0.5); if (k <= 0 || k >= 1) continue; const x = p.fx + (p.hx - p.fx) * k, y = p.fy + (p.hy - p.fy) * k + Math.sin(k * Math.PI) * (((i * 13) % 34) - 22); p.ball(x, y, (2.8 - k) * p.z, i % 3 ? p.c : p.hot); }
    if (t > 0.5) p.ring(p.hx, p.hy + 2, 7 + (1 - t) * 20, 1.6, p.hot, (1 - t) * 2, 1);
  }],
  bloom: [1.1, (t, p) => {
    const a = Math.sin(t * Math.PI); p.rect(p.hx - 13, 0, 26, p.g, p.hot, a * 0.22); p.rect(p.hx - 8, 0, 16, p.g, WHITE, a * 0.2);
    for (let i = 0; i < 11; i++) { const k = (t * 1.3 + i * 0.09) % 1, x = p.hx - 15 + ((i * 23) % 31), y = p.g - k * 40; p.rect(x - 2, y - 0.6, 5, 1.7, p.c, a * (1 - k)); p.rect(x - 0.3, y - 2.3, 1.7, 5, p.hot, a * (1 - k)); }
    p.ring(p.hx, p.g - 1, out(t) * 25, 2, p.c, 1 - t, 0.28);
  }],
  /* not a skill: plays when a buff is gained */
  buff: [1, (t, p) => {
    for (let n = 0; n < 3; n++) p.ring(p.hx, p.g - ((t + n / 3) % 1) * 36, 14, 1.9, n ? p.c : p.hot, Math.sin(t * Math.PI), 0.3);
    for (let i = 0; i < 9; i++) p.dot(p.hx - 13 + i * 3.3, p.g - ((t * 1.6 + i * 0.31) % 1) * 42, 1.8, p.hot, 1 - t);
  }],
};

export function createFx(root, u) {
  const cv = document.createElement('canvas'); cv.className = 'skillfx'; root.append(cv);
  const g = cv.getContext('2d');
  let live = [], raf = 0;

  function frame(now) {
    raf = 0;
    const W = cv.width, H = cv.height;
    g.clearRect(0, 0, W, H);
    let shake = 0;
    live = live.filter((e) => {
      const t = (now - e.start) / 1000 / e.len;
      if (t >= 1) return false;
      if (t < 0) return true;
      const cols = e.tier >= 3 ? rainbow(now, e.tier) : e.cols;
      const p = { ...e.at, W, H, z: e.z, shake: 0, c: cols[0], hot: cols[1], deep: cols[2], ...tools(g, cols) };
      if (e.mirror) { g.save(); g.translate(W, 0); g.scale(-1, 1); }
      e.draw(t, p);
      if (e.mirror) g.restore(); shake = Math.max(shake, p.shake);
      return true;
    });
    root.style.setProperty('--shake', shake ? `${((Math.floor(now / 40) % 2) * 2 - 1) * shake}px` : '0px');
    if (live.length) raf = view().requestAnimationFrame(frame); else g.clearRect(0, 0, W, H);
  }
  const view = () => cv.ownerDocument.defaultView || window;        // the pop-out window has its own clock

  return {
    /** at: { hx, hy, fx, fy, g } in design pixels. tier 0-4 makes it bigger and brighter. */
    play(shape, el, at, tier = 0, color = null, mirror = false) { if (!Q.fx) return;
      const [len, draw] = EFFECTS[shape] || EFFECTS.bolt, scale = u();
      const wide = cv.clientWidth || root.clientWidth, side = (wide - root.clientWidth) / 2 / scale, W = Math.ceil(wide / scale), H = Math.ceil(root.clientHeight / scale);
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      if (side) at = { ...at, hx: at.hx + side, fx: at.fx + side };      // the canvas is wider than the stage
      if (mirror) at = { ...at, hx: W - at.fx, hy: at.fy, fx: W - at.hx, fy: at.hy };       // cast from the right: draw it in a mirror
      const c = rgb(color || ELEMENTS[el].color);
      if (live.length > 5) live.shift();
      live.push({ start: view().performance.now(), len, draw, at, mirror, tier, z: 1 + tier * 0.17, cols: [c, mix(c, WHITE, 0.62), mix(c, [28, 20, 64], 0.5)] });
      if (!raf) raf = view().requestAnimationFrame(frame);
    },
    stop() { live = []; if (raf) view().cancelAnimationFrame(raf); raf = 0; g.clearRect(0, 0, cv.width, cv.height); },
  };
}
/** Top-grade classes cast in shifting colours. */
function rainbow(now, tier) {
  const c = rgb(`hsl(${Math.floor(now / 6) % 360} ${tier > 3 ? 100 : 90}% ${tier > 3 ? 76 : 66}%)`);
  return [c, mix(c, WHITE, 0.7), mix(c, [40, 20, 90], 0.45)];
}
function tools(g, cols) {
  const rect = (x, y, w, h, c, a = 1) => { if (a <= 0 || w <= 0 || h <= 0) return; g.fillStyle = css(c, Math.min(1, a)); g.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); };
  const dot = (x, y, s, c, a = 1) => rect(x - s / 2, y - s / 2, s, s, c, a);
  const ball = (x, y, r, c, a = 1) => { if (r <= 0) return; for (let j = -Math.floor(r); j <= r; j++) { const w = Math.sqrt(r * r - j * j); rect(x - w, y + j, w * 2, 1, c, a); } };
  const ring = (x, y, r, w, c, a = 1, flat = 1) => { if (r <= 0) return; const n = Math.max(16, Math.floor(r * 4.6)); for (let i = 0; i < n; i++) { const q = (i / n) * TAU; dot(x + Math.cos(q) * r, y + Math.sin(q) * r * flat, Math.max(1, w), c, a); } };
  const seg = (x0, y0, x1, y1, w, c, a = 1) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)); for (let i = 0; i <= n; i++) dot(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, w, c, a); };
  const burst = (x, y, t, n, r) => { if (t <= 0 || t >= 1) return; for (let i = 0; i < n; i++) { const q = i * 2.399, d = out(t) * r * (0.5 + ((i * 7) % 10) / 16); dot(x + Math.cos(q) * d, y + Math.sin(q) * d * 0.8 + t * t * 7, 3.4 * (1 - t) + 0.8, i % 3 ? cols[0] : cols[1], 1 - t * 0.5); } };
  return { rect, dot, ball, ring, seg, burst };
}
