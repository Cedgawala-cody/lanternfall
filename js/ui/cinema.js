/* cinema.js - the summoning film. A lantern is let go, comes back as a falling star in the colour of
   the best thing inside, and then everyone steps out one at a time. Click or press Space to go on;
   it also goes on by itself. Skip jumps to the last page. */
import { Q } from './quality.js';
import { h, icon, text } from './dom.js';
import { rgb } from '../engine/art.js';

const COL = { 3: '#6fb4ff', 4: '#c08bff', 5: '#ffd257', 6: '#ff6f8f' }, W = 240;
const css = (c, a) => `rgba(${rgb(c).join(',')},${a})`;
/* cards: [{ stars, color?, name, sub, note, big(img), line, el }] */
export function cinema(g, cards, { again = null, calm = false, scene = 'star', shape = null } = {}) {
  calm = calm || Q.still;
  const box = h('div.cinema', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Summoning', tabindex: '-1' }), cv = h('canvas'), stage = h('div.cine-stage'), skip = h('button.btn.slim.cine-skip', { type: 'button', onclick: (e) => { e.stopPropagation(); finale(); } }, 'Skip');
  const best = Math.max(...cards.map((c) => c.stars)), c = cv.getContext('2d'), from = document.activeElement;
  let raf = 0, timer = 0, i = -1, mode = 'film', t0 = performance.now(), stars = Array.from({ length: 90 }, () => [Math.random(), Math.random() ** 1.4, Math.random()]);
  box.append(cv, stage, skip); document.body.append(box); box.focus();
  const close = () => { cancelAnimationFrame(raf); clearTimeout(timer); box.remove(); removeEventListener('keydown', key, true); from?.focus?.(); };
  const next = () => { if (mode === 'film') return reveal(); if (mode === 'one') return ++i < cards.length ? show() : finale(); };
  const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); mode === 'end' ? close() : finale(); } else if ((e.key === ' ' || e.key === 'Enter') && mode !== 'end' && e.target !== skip) { e.preventDefault(); next(); } if (mode !== 'end' || e.key === 'Escape') e.stopPropagation(); };
  addEventListener('keydown', key, true); box.addEventListener('click', () => { if (mode !== 'end') next(); });

  function sky(now) {
    const H = Math.ceil(W * innerHeight / innerWidth); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const t = (now - t0) / 1000, px = (x, y, w, hh, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(hh))); };
    for (let y = 0; y < H; y += 4) px(0, y, W, 4, `rgb(${10 + y / H * 34},${12 + y / H * 22},${40 + y / H * 58})`);
    if (scene !== 'vault' && scene !== 'sky') for (const [x, y, s] of stars) px(x * W, y * H * 0.8, 1, 1, `rgba(255,255,255,${0.25 + 0.6 * Math.abs(Math.sin(now / 900 + s * 9))})`);
    FILMS[scene](t, px, H);
    if (t >= 2.85) return reveal();
    raf = requestAnimationFrame(sky);
  }
  const tellAt = (k, at) => (best >= 5 ? (k > at ? COL[best] : COL[4]) : COL[best]);          // the best colours keep their secret a little longer
  const disc = (px, x, y, r, col) => { for (let j = -r; j <= r; j++) { const w = Math.sqrt(r * r - j * j); px(x - w, y + j, w * 2, 1, col); } };
  const flash = (k, H, cx, cy, col, px) => { const R = k * W * 0.7; for (let n = 0; n < 40; n++) { const q = n / 40 * 6.283 + (n % 2) * 0.1; for (let d = R * 0.2; d < R; d += 6) px(cx + Math.cos(q) * d, cy + Math.sin(q) * d, 3 * (1 - d / (W * 0.8)), 3 * (1 - d / (W * 0.8)), css(n % 3 ? col : '#ffffff', 0.9 - k * 0.5)); } c.fillStyle = `rgba(255,255,255,${k ** 3})`; c.fillRect(0, 0, W, H); };
  /* the best one's outline, for the shadow that crosses the moon */
  const dark = shape ? shape.map((u) => { const im = new Image(), o = document.createElement('canvas'); o.width = 120; o.height = 80; im.onload = () => { const x = o.getContext('2d'); x.drawImage(im, 0, 0, 120, 80); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#0d0f2a'; x.fillRect(0, 0, 120, 80); }; im.src = u; return o; }) : [];
  const FILMS = {
    /** A horseshoe is thrown up and rings the moon; something with four legs crosses it, comes back, and dives at you. */
    sky(t, px, H) {
      const cx = W / 2, cy = Math.round(H * 0.4), R = Math.round(Math.min(H * 0.27, 40)), col = tellAt(t, 1.7), f = dark[Math.floor(t * 9) % Math.max(1, dark.length)];
      for (let y = 0; y < H; y += 3) px(0, y, W, 3, `rgb(${18 + y / H * 90},${20 + y / H * 52},${62 + y / H * 70})`); for (const [x, y] of stars) px(x * W, y * H * 0.55, 1, 1, 'rgba(255,255,255,.55)');
      const lit = t > 0.75; disc(px, cx, cy, R + 8, lit ? css(col, 0.16) : 'rgba(255,240,200,.08)'); disc(px, cx, cy, R + 3, lit ? css(col, 0.4) : 'rgba(255,240,200,.18)'); disc(px, cx, cy, R, '#fff0cc'); for (const [x, y, r] of [[-12, -8, 6], [9, 6, 8], [14, -14, 4], [-6, 16, 5]]) disc(px, cx + x, cy + y, r, '#eed9a8');
      if (t < 0.85) { const k = Math.min(1, t / 0.75), x = W * 0.14 + (cx - W * 0.14) * k, y = H - (H - cy) * Math.sin(k * 1.571), w = Math.abs(Math.cos(t * 22)) * 7 + 1; for (let n = 1; n < 7; n++) px(x - n * 4, y + n * 5, 2, 2, css('#ffe28a', 0.7 - n * 0.1)); px(x - w, y - 7, w * 2, 3, '#ffd257'); px(x - w, y - 7, 3, 13, '#ffd257'); px(x + w - 3, y - 7, 3, 13, '#e0a030'); }
      else for (let n = 0; n < 60; n++) { const q = n / 60 * 6.283, r = R + (t - 0.85) * 90; px(cx + Math.cos(q) * r, cy + Math.sin(q) * r, 2, 2, css('#ffe28a', Math.max(0, 0.9 - (t - 0.85) * 1.6))); }
      c.imageSmoothingEnabled = false; const show_ = (k, flip) => { if (!f) return; const w = 62, h_ = 41, x = -w + (W + w * 2) * k, y = cy - 22 + Math.sin(k * 6) * 6; c.save(); if (flip) { c.translate(W, 0); c.scale(-1, 1); } c.drawImage(f, x, y, w, h_); c.restore(); };
      if (t > 0.8 && t < 1.65) show_((t - 0.8) / 0.85, false); if (t > 1.6 && t < 2.2) show_((t - 1.6) / 0.6, true);
      for (let i = 0; i < 11; i++) { const s_ = 10 + (i * 17 % 13), x = (i * 53 + t * (12 + i % 4 * 9)) % (W + 70) - 35, y = H - 4 - (i * 11 % 20), tone = i % 2 ? '#8f86c4' : '#6f68a8'; disc(px, x, y, s_, tone); disc(px, x + s_, y + 4, s_ * 0.8, tone); disc(px, x - 2, y - 2, s_ * 0.6, i % 2 ? '#aba3d9' : '#8780bf'); }
      if (t > 2.15 && f) { const k = Math.min(1, (t - 2.15) / 0.5), w = 40 + k * k * 260, h_ = w * 0.667; c.drawImage(f, cx - w / 2, cy - h_ * 0.55, w, h_); }
      if (t > 0.9) for (let n = 0; n < 9; n++) { const k = ((t - 0.9) * 0.5 + n * 0.11) % 1, x = (n * 61) % W + Math.sin(t * 3 + n) * 8; px(x, k * H, 5, 1.6, css(col, 0.9)); px(x + 1, k * H - 1, 3, 1, css('#ffffff', 0.7)); }
      if (t > 2.4) flash(Math.min(1, (t - 2.4) / 0.45), H, cx, cy, COL[best], px);
    },
    star(t, px, H) {
      const col = COL[best], cx = W / 2, cy = H * 0.42;
    // the long stair, climbing out of the picture
      for (let n = 0; n < 11; n++) { px(n * 23 - 6, H - 8 - n * 5, 30, 60, n % 2 ? '#1a1c40' : '#20234c'); px(n * 23 - 6, H - 8 - n * 5, 30, 1, '#3c4180'); }
        if (t < 1) { const k = t, x = W * 0.2, y = H * 0.72 - k * k * H * 0.75; lamp(px, x, y, '#ffd98a'); }
      else if (t < 2.1) {                              // back it comes; the colour gives itself away late
        const k = (t - 1) / 1.1, x = W * 1.08 - (W * 1.08 - cx) * k * k, y = -8 + (cy + 8) * k * k, tell = best >= 5 ? (k > 0.55 ? col : COL[4]) : col;
        for (let n = 26; n > 0; n--) { c.globalAlpha = (1 - n / 27) * 0.8; const r = (1 - n / 27) * 5 + (best >= 5 ? 2 : 0); px(x + n * 4 * (1.1 - k * 0.3), y - n * 2.4, r, r, n % 4 ? tell : '#ffffff'); } c.globalAlpha = 1; px(x - 2, y - 2, 5, 5, '#ffffff');
      } else {
        const k = Math.min(1, (t - 2.1) / 0.75), R = k * W * 0.7;
        for (let n = 0; n < 40; n++) { const q = n / 40 * 6.283 + (n % 2) * 0.1; for (let d = R * 0.2; d < R; d += 6) px(cx + Math.cos(q) * d, cy + Math.sin(q) * d, 3 * (1 - d / (W * 0.8)), 3 * (1 - d / (W * 0.8)), css(n % 3 ? col : '#ffffff', 0.9 - k * 0.5)); }
        c.fillStyle = `rgba(255,255,255,${k ** 3})`; c.fillRect(0, 0, W, H);
      }
    },
    /** A key flies in, turns, the wheel spins, and light pours out between the doors. */
    vault(t, px, H) {
      const cx = W / 2, cy = Math.round(H * 0.5), R = Math.round(Math.min(H * 0.36, 52)), turn = Math.max(0, Math.min(1, (t - 0.75) / 0.45)), spin = Math.max(0, t - 1.15) * 5, gap = t < 1.75 ? 0 : Math.min(1, (t - 1.75) / 0.6) ** 2 * R * 1.5, col = tellAt(t, 1.5);
      for (let y = 0; y < H; y += 9) for (let x = (y / 9 % 2) * 11 - 11; x < W; x += 22) { px(x, y, 21, 8, (x * 7 + y * 3) % 5 ? '#23264a' : '#2a2e58'); px(x, y, 21, 1, '#343a6c'); }
      for (const m of [-1, 1]) { const x = cx + m * (R + 34), fl = Math.sin(now_() / 90 + m) * 1.5; px(x - 2, cy - 6, 4, 14, '#6b5238'); disc(px, x, cy - 11, 9, 'rgba(255,190,90,.14)'); disc(px, x, cy - 11 + fl * 0.4, 3, '#ff9a4d'); px(x - 1, cy - 13 + fl, 2, 3, '#fff0b0'); }
      disc(px, cx, cy, R + 6, '#14162e'); disc(px, cx, cy, R + 4, '#5a6184');
      if (gap) { disc(px, cx, cy, R, col); disc(px, cx, cy, Math.max(1, Math.round(R * 0.6)), '#ffffff'); for (let n = 0; n < 24; n++) { const q = n / 24 * 6.283 + t * 0.6; for (let d = R; d < R + gap * 1.4; d += 5) px(cx + Math.cos(q) * d, cy + Math.sin(q) * d, 2.4, 2.4, css(col, 0.7)); } }
      for (const m of [-1, 1]) {                    // the two halves of the door
        c.save(); c.beginPath(); c.rect(m < 0 ? 0 : cx + gap, 0, m < 0 ? cx - gap : W, H); c.clip();
        const x = cx + m * gap; disc(px, x, cy, R, '#8a93b8'); disc(px, x, cy, R - 3, '#6d769c'); disc(px, x, cy, R - 9, '#7d86ac'); for (let n = 0; n < 12; n++) { const q = n / 12 * 6.283; px(x + Math.cos(q) * (R - 6) - 1, cy + Math.sin(q) * (R - 6) - 1, 3, 3, '#c9d1ec'); }
        for (let n = 0; n < 4; n++) { const q = n * 1.5708 + spin; for (let d = 6; d < R - 14; d += 2) px(x + Math.cos(q) * d - 1, cy + Math.sin(q) * d - 1, 4, 4, '#d9a83c'); disc(px, x + Math.cos(q) * (R - 14), cy + Math.sin(q) * (R - 14), 4, '#ffd257'); } disc(px, x, cy, 9, '#d9a83c'); disc(px, x, cy, 6, '#ffe28a'); px(x - 1, cy - 3, 3, 6, '#2a1c3a'); c.restore();
      }
      if (t < 1.25) { const k = Math.min(1, t / 0.7), e = 1 - (1 - k) ** 3, x = cx + (1 - e) * W * 0.55, y = cy + (1 - e) * H * 0.4, a = turn * 1.5708, dx = Math.cos(a), dy = Math.sin(a); for (let n = 8; n > 0 && k < 1; n--) px(x + n * 5, y + n * 3, 2, 2, css('#ffe28a', 0.6 - n * 0.06)); for (let d = 0; d < 18; d++) px(x + d - 1, y - 1, 2, 3, '#ffd257'); disc(px, x + 20, y, 6, '#ffd257'); disc(px, x + 20, y, 3, '#5a4320'); px(x + 2 + dx, y + 2, 2, 3 + dy * 2, '#ffd257'); px(x + 6, y + 2, 2, 4, '#ffd257'); }
      if (turn > 0 && turn < 1) for (let n = 0; n < 8; n++) px(cx + Math.cos(n) * 14 * turn, cy + Math.sin(n) * 14 * turn, 2, 2, '#fff3c4');
      if (t > 2.35) flash(Math.min(1, (t - 2.35) / 0.5), H, cx, cy, COL[best], px);
    },
    /** The great bell swings three times. Each ring spreads wider, and paw prints come running. */
    bell(t, px, H) {
      const cx = W / 2, top = Math.round(H * 0.08), beat = 0.72, n = Math.min(2, Math.floor(t / beat)), k = Math.min(1, (t - n * beat) / beat), swing = Math.sin(t / beat * Math.PI) * 0.42 * Math.min(1, t * 2), col = tellAt(t, 1.5), len = H * 0.17;
      for (let i = 0; i < 9; i++) { const hgt = 16 + (i * 37 % 23); px(i * 29 - 8, H - hgt, 26, hgt, i % 2 ? '#15183a' : '#1a1e44'); if (i % 3 !== 1) px(i * 29 + 2, H - hgt + 7, 3, 4, '#ffd98a'); for (let y = 0; y < 8; y++) px(i * 29 - 8 + y, H - hgt - 8 + (8 - y), 26 - y * 2, 1, '#0f1230'); }
      px(cx - 62, top - 4, 124, 6, '#6b4a30'); px(cx - 62, top - 4, 124, 1, '#a5794f'); for (const m of [-1, 1]) px(cx + m * 58 - 3, top, 6, H, '#5a3d28');
      const bx = cx + Math.sin(swing) * len, by = top + Math.cos(swing) * len;
      for (let r = 0; r <= n; r++) { const a = t - r * beat - 0.36; if (a <= 0) continue; const R = a * (74 + r * 26), al = Math.max(0, 0.85 - a * 0.42); for (let q = 0; q < 72; q++) px(bx + Math.cos(q * 0.0873) * R, by + 10 + Math.sin(q * 0.0873) * R * 0.75, 2 + r, 2 + r, css(r === n ? col : COL[4], al)); }
      for (let d = 0; d < len; d += 3) px(cx + Math.sin(swing) * d - 1, top + Math.cos(swing) * d, 3, 3, '#8c6239');
      // the bell, turned pixel by pixel so it stays crisp: u runs across it, v from crown to lip
      const S = Math.sin(swing), C = Math.cos(swing), L = 46, half = (v) => (v < 0 ? 3 : v < 7 ? 3 + Math.sqrt(1 - ((7 - v) / 7) ** 2) * 10 : v < 34 ? 13 + (v - 7) * 0.2 : 18.4 + ((v - 34) / 12) ** 2 * 9);
      const clap = swing * 2.1, tx = bx + S * 30 + Math.sin(clap) * 20, ty = by + C * 30 + Math.cos(clap) * 20; for (let d = 0; d < 20; d += 2) px(bx + S * 30 + Math.sin(clap) * d, by + C * 30 + Math.cos(clap) * d, 2, 2, '#7a4d22'); disc(px, Math.round(tx), Math.round(ty), 5, '#8f5a26');
      for (let y = -34; y <= 56; y++) for (let x = -44; x <= 44; x++) {
        const u = x * C - y * S, v = x * S + y * C; if (v < -4 || v > L) continue; const w = half(v), q = Math.abs(u) / w; if (q > 1) continue;
        const e = u / w, edge = q > 1 - 1.3 / w || v > L - 1.3; px(bx + x, by + y, 1, 1, edge ? '#5f3a14' : v > 37 && v < 40 ? '#a86c28' : v > 13 && v < 17 ? col : v > 17 && v < 18.4 ? '#a86c28' : e < -0.45 && e > -0.72 ? '#ffe9b0' : e < -0.2 ? '#f2c063' : e > 0.62 ? '#a86c28' : e > 0.3 ? '#c98a3a' : '#e0a848');
      }
      for (let i = 0; i < 9; i++) { const a = t * 1.5 - i * 0.22; if (a <= 0) continue; const left = i % 2, x = left ? a * 60 - 10 : W + 10 - a * 60, y = H - 12 - (i * 13 % 26); if (left ? x > cx - 8 : x < cx + 8) continue; for (let s_ = 0; s_ < 3; s_++) { const X = x - (left ? 1 : -1) * s_ * 11, Y = y + (s_ % 2) * 4; px(X, Y, 4, 3, css(col, 0.9 - s_ * 0.28)); px(X - 1, Y - 3, 1.6, 2, css(col, 0.9 - s_ * 0.28)); px(X + 1.4, Y - 4, 1.6, 2, css(col, 0.9 - s_ * 0.28)); px(X + 4, Y - 3, 1.6, 2, css(col, 0.9 - s_ * 0.28)); } }
      if (t > 2.35) flash(Math.min(1, (t - 2.35) / 0.5), H, bx, by + 14, COL[best], px);
    },
  };
  const now_ = () => performance.now(), lamp = (px, x, y, col) => { c.globalAlpha = 0.25; px(x - 7, y - 7, 15, 15, col); c.globalAlpha = 1; px(x - 3, y - 4, 7, 9, '#8c6239'); px(x - 2, y - 3, 5, 6, col); px(x - 1, y - 2, 3, 4, '#ffffff'); };

  function reveal() { if (mode !== 'film') return; cancelAnimationFrame(raf); mode = 'one'; box.classList.add('lit'); i = 0; show(); }
  function starsRow(n, color) { return h('div.cine-stars', { style: { '--c': color } }, Array.from({ length: Math.min(6, n) }, (_, k) => h('i', { style: { '--i': k } }))); }
  function show() {
    clearTimeout(timer);
    const d = cards[i], color = d.color || COL[d.stars], im = h('img', { alt: '' }); d.big(im);
    stage.replaceChildren(h(`div.cine-one.s${Math.min(5, d.stars)}`, { style: { '--c': color, '--e': d.el || color } }, h('div.cine-rays'), h('div.cine-pic', {}, im), h('div.cine-words', {}, starsRow(d.stars, color), h('h2', {}, d.name), d.sub && h('p', {}, d.sub), d.detail && h('p.cine-detail', {}, d.detail), d.line && h('p.cine-line', {}, `\u201c${d.line}\u201d`), d.note && h('b.cine-note', {}, d.note))));
    g.chimes.play(d.stars >= 5 ? 'legendary' : d.stars === 4 ? 'rare' : 'hit');
    timer = setTimeout(next, d.stars >= 5 ? 4200 : d.stars === 4 ? 2000 : 1000);
  }
  function finale() {
    if (mode === 'end') return; cancelAnimationFrame(raf); clearTimeout(timer); mode = 'end'; box.classList.add('lit', 'end'); skip.remove();
    const list = [...cards].sort((a, b) => b.stars - a.stars), done = h('button.btn', { type: 'button', onclick: close }, 'Done');
    stage.replaceChildren(h('div.cine-all', { class: `cine-all n${cards.length}` }, list.map((d, n) => { const im = h('img', { alt: '' }); d.big(im); return h('div.cine-card', { style: { '--c': d.color || COL[d.stars], '--i': n } }, im, h('b', {}, d.name), h('span', {}, d.short || d.sub || ''), h('em', {}, d.note || '')); })),
      h('div.cine-foot', {}, done, again && h('button.btn.go', { type: 'button', onclick: () => { close(); again.run(); } }, ...[].concat(again.label))));
    done.focus({ preventScroll: true });
  }
  if (calm) finale(); else raf = requestAnimationFrame(sky);
  return { close, skip: finale };
}
