/* sparks.js - what flies about in a fight: shots, sparks, coins, dust, and the pieces of a beaten monster.
   Drawn on one small canvas in the same chunky pixels as the art. It only runs while something is in the air. */
import { rgb } from '../engine/art.js';

const rnd = (a, b) => a + Math.random() * (b - a), css = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`, lite = (c, t) => c.map((v) => Math.round(v + (255 - v) * t));
import { Q } from './quality.js';
export function createSparks(root, unit) {
  const cv = document.createElement('canvas'); cv.className = 'sparks'; root.append(cv); const g = cv.getContext('2d');
  let bits = [], shots = [], raf = 0, last = 0;
  const view = () => cv.ownerDocument.defaultView || window, dot = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
  const wake = () => { const u = unit(), W = Math.ceil(root.clientWidth / u), H = Math.ceil(root.clientHeight / u); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } const t = performance.now(); if (!raf || t - last > 400) { if (raf) view().cancelAnimationFrame(raf); last = t; raf = view().requestAnimationFrame(frame); } };
  function frame() {
    const t = performance.now(), dt = Math.min(0.05, (t - last) / 1000); last = t; g.clearRect(0, 0, cv.width, cv.height);
    shots = shots.filter((s) => {
      if (t < s.at) return true; const k = Math.min(1, (t - s.at) / s.ms), x = s.x + (s.tx - s.x) * k, y = s.y + (s.ty - s.y) * k - Math.sin(k * Math.PI) * s.arc, dx = s.tx - s.x, dy = s.ty - s.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
      if (k >= 1) { s.done?.(); return false; }
      if (s.kind === 'orb') { for (let i = 5; i > 0; i--) dot(x - ux * i * 2.4 - 1, y - uy * i * 2.4 - 1, i < 3 ? 3 : 2, i < 3 ? 3 : 2, css(s.c, 0.75 - i * 0.13)); dot(x - 2, y - 2, 5, 5, css(s.c)); dot(x - 1, y - 3, 3, 7, css(s.c)); dot(x - 1, y - 1, 3, 3, '#fff'); }
      else if (s.kind === 'lance') { for (let i = 0; i < 10; i++) dot(x - ux * i, y - uy * i, i < 7 ? 2 : 1, i < 7 ? 2 : 1, i < 3 ? '#fff' : css(s.c, 1 - i * 0.08)); }
      else { const px = -uy, py = ux; const R = Math.round(6 * s.z); for (let i = -R; i <= R; i++) { const b = (1 - (i / R) ** 2) * 4.4 * s.z; dot(x + px * i + ux * b, y + py * i + uy * b, 2, 2, Math.abs(i) < R - 1 ? '#fff' : css(s.c)); dot(x + px * i + ux * (b - 2), y + py * i + uy * (b - 2), 2, 2, css(s.c, 0.85)); if (Math.abs(i) < R - 2) dot(x + px * i + ux * (b - 4), y + py * i + uy * (b - 4), 2, 2, css(s.c, 0.4)); } }
      return true;
    });
    bits = bits.filter((b) => {
      b.t += dt; if (b.t < 0) return true; if (b.t > b.life) { b.end?.(); return false; } const k = b.t / b.life;
      if (b.kind === 'cut') { const n = 26, head = Math.min(1, k * 2.4), tail = Math.max(0, k * 2.2 - 1.2); for (let i = 0; i < n; i++) { const f = i / n; if (f > head || f < tail) continue; const w = Math.max(1, Math.round(Math.sin(f * Math.PI) * 4 * (1 - k * 0.5))), a = b.a + (f - 0.5) * b.bow, x = b.x + Math.cos(a) * (f - 0.5) * b.r, y = b.y + Math.sin(a) * (f - 0.5) * b.r; dot(x - w / 2 - 1, y - w / 2, w + 2, w, css(b.c, 0.7)); dot(x - w / 2, y - w / 2, w, w, '#fff'); } return true; }
      if (b.kind === 'coin') {
        if (b.t < b.fall) { b.vy += 330 * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.y > b.floor) { b.y = b.floor; b.vy *= -0.45; b.vx *= 0.6; } b.sx = b.x; b.sy = b.y; } else { const q = Math.min(1, (b.t - b.fall) / (b.life - b.fall)) ** 2; b.x = b.sx + (b.tx - b.sx) * q; b.y = b.sy + (b.ty - b.sy) * q; }
        const w = [4, 3, 1, 3][Math.floor(b.t * 14 + b.s) % 4]; dot(b.x - w / 2 - 1, b.y - 2, w + 2, 5, '#5f3a14'); dot(b.x - w / 2, b.y - 3, w, 7, '#5f3a14'); dot(b.x - w / 2, b.y - 2, w, 5, '#ffc83d'); if (w > 2) { dot(b.x - w / 2, b.y - 2, 1, 4, '#fff3b0'); dot(b.x + w / 2 - 1, b.y - 1, 1, 4, '#d98a1e'); } return true;
      }
      b.vy += (b.g ?? 260) * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.floor && b.y > b.floor) { b.y = b.floor; b.vy *= -0.35; b.vx *= 0.7; }
      const z = Math.max(1, Math.round(b.z * (b.grow ? 1 + k * b.grow : 1 - k * 0.6))); dot(b.x, b.y, z, z, css(b.c, b.fade ? (1 - k) * b.fade : k > 0.7 ? (1 - k) / 0.3 : 1)); return true;
    });
    if (bits.length > 700) bits.splice(0, bits.length - 700);
    raf = bits.length || shots.length ? view().requestAnimationFrame(frame) : 0; if (!raf) g.clearRect(0, 0, cv.width, cv.height);
  }
  const spark = (x, y, color, n = 7, power = 70) => { n = Math.round(n * Q.bits); if (!n) return; const c = rgb(color); for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), v = rnd(0.3, 1) * power; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 25, t: 0, life: rnd(0.18, 0.42), z: rnd(1.5, 3.6), c: i % 3 ? c : lite(c, 0.75) }); } wake(); };
  return {
    spark,
    /** Something thrown from one place to another. kind: orb, lance or wave. */
    shot(kind, from, to, color, delay = 0, hit = null, z = 1) { if (!Q.bits || shots.length > 26 * Q.bits) return; const d = Math.hypot(to.x - from.x, to.y - from.y); shots.push({ kind, z, x: from.x, y: from.y, tx: to.x, ty: to.y, at: performance.now() + delay, ms: Math.max(90, d * (kind === 'orb' ? 3 : 1.9)), arc: kind === 'orb' ? 7 : 0, c: rgb(color), done: () => { spark(to.x, to.y, color, 5, 60); hit?.(); } }); wake(); },
    /** A bright cut across the target. */
    cut(x, y, color, r = 40, delay = 0, a = rnd(-0.9, 0.9) + (Math.random() < 0.5 ? 0 : Math.PI)) { if (!Q.bits) return; bits.push({ kind: 'cut', x, y, a, bow: rnd(-0.7, 0.7), r, t: -delay / 1000, life: 0.2, c: rgb(color) }); wake(); },
    dust(x, y, w, color = '#d9d2c4') { if (!Q.bits) return; const c = rgb(color); for (let i = 0; i < 14; i++) { const s = i % 2 ? 1 : -1; bits.push({ x: x + s * rnd(0, w * 0.4), y: y - 2, vx: s * rnd(14, 46), vy: -rnd(4, 20), g: 20, t: 0, life: rnd(0.25, 0.5), z: 2, grow: 1.4, fade: 0.7, c }); } wake(); },
    /** Breaks a picture into its own pixels. px: size of one of its pixels in design pixels. */
    shatter(canvas, left, top, px, floor) {
      if (!Q.bits) return;
      const W = canvas.width, H = canvas.height, d = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data, solid = []; for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (d[(y * W + x) * 4 + 3] > 200) solid.push([x, y]);
      const keepOne = Math.max(1, solid.length / (210 * Q.bits)), cx = W / 2, cy = H * 0.62;
      for (let i = 0; i < solid.length; i += keepOne) { const [x, y] = solid[Math.floor(i)], o = (y * W + x) * 4, a = Math.atan2(y - cy, x - cx) + rnd(-0.4, 0.4), v = rnd(30, 125); bits.push({ x: left + x * px, y: top + y * px, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, floor: floor + rnd(-1, 3), t: 0, life: rnd(0.4, 0.95), z: Math.max(2, px * 2 * rnd(0.8, 1.5)), c: [d[o], d[o + 1], d[o + 2]] }); }
      for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28; bits.push({ x: left + cx * px, y: top + cy * px, vx: Math.cos(a) * 95, vy: Math.sin(a) * 80, g: 0, t: 0, life: 0.28, z: 3, c: [255, 255, 255] }); } wake();
    },
    /** Coins jump out, bounce, then fly to the purse. */
    coins(x, y, n, floor, to, landed) { n = Math.round(n * Q.bits); for (let i = 0; i < n; i++) { const fall = rnd(0.5, 0.75); bits.push({ kind: 'coin', x, y, vx: rnd(-62, 62), vy: -rnd(70, 150), floor: floor + rnd(-2, 3), t: -i * 0.012, fall, life: fall + rnd(0.24, 0.36), tx: to.x, ty: to.y, s: i, c: [255, 200, 61], end: i % 2 ? null : landed }); } wake(); },
    stop() { bits = []; shots = []; g.clearRect(0, 0, cv.width, cv.height); },
  };
}
