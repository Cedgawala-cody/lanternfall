/* story.js - plays the story: pixel scenes drawn live, one line of text each. Click or press Space for the next picture, Escape to skip.
   Also the Story window with every chapter, and the note when a new one has opened. */
import { h, icon } from './dom.js';
import { dialog } from './overlay.js';
import { art, rgb, mix } from '../engine/art.js';
import { classLook, heroLook } from '../config/cosmetics.js';
import { classFor } from '../config/classes.js';
import { BIOMES } from '../config/balance.js';
import { INTRO, CHAPTERS, CHAPTER_PAY, whenText, isOpen } from '../config/story.js';

const SKIES = { night: ['#0d1040', '#2a2f7c', '#6a5fb8'], dark: ['#07071c', '#14123a', '#2c2358'], gold: ['#141245', '#5a3a7e', '#ffb45e'] };
const col = (c, a = 1) => { const [r, g, b] = Array.isArray(c) ? c : rgb(c); return `rgba(${r},${g},${b},${a})`; }, rnd = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); }, ease = (t) => t * t * (3 - 2 * t), clamp = (v) => Math.min(1, Math.max(0, v));

/** Plays one tale. done() is called when it is over or skipped. */
export function play(g, tale, done) {
  document.querySelectorAll('dialog[open]').forEach((d) => d.closeNow?.());
  const cv = h('canvas', { 'aria-hidden': 'true' }), c = cv.getContext('2d'), line = h('p.taleline', { 'aria-live': 'polite' }), logo = h('div.talelogo', { hidden: true }, h('b', {}, 'Lanternfall'), h('span', {}, 'Somewhere up there, it is morning.')), go = h('button.btn.go', { type: 'button' }, 'Next'), skip = h('button.btn.slim', { type: 'button' }, 'Skip'), box = h('dialog.tale', { 'aria-label': tale.name }, cv, logo, h('div.talefoot', {}, line, h('div.talebtns', {}, skip, go)));
  const pics = new Map(), face = (who) => { if (!pics.has(who)) { const im = new Image(), [k, a, b] = who.split(':'); if (k === 'you') art.hero(im, heroLook(g.s, g.sim.st.cls), 0); else if (k === 'folk') art.hero(im, classLook(classFor({ seed: 5000 + +a * 97, score: 2, kills: 0 })), 0); else art.applyEnemy(im, { name: `${a}${b}`, art: a, color: b }); pics.set(who, im); } return pics.get(who); };
  for (const s of tale.shots) for (const a of s.act || []) face(a[0]);
  let at = -1, t0 = 0, raf = 0, over = false, prev = null, W = 320, H = 180;
  const next = () => { const s = tale.shots[at]; if (s && performance.now() - t0 < s.t.length * 24 + 100 && !line.dataset.full) { line.dataset.full = '1'; line.textContent = s.t; return; } if (at + 1 >= tale.shots.length) return end(); at++; t0 = performance.now(); delete line.dataset.full; line.textContent = ''; const n = tale.shots[at]; logo.hidden = !n.title; if (n.title) g.chimes.play('prestige'); go.textContent = at === tale.shots.length - 1 ? (tale.id === 'intro' ? 'Begin' : 'Done') : 'Next'; };
  const end = () => { if (over) return; over = true; cancelAnimationFrame(raf); box.close(); box.remove(); done?.(); };
  go.addEventListener('click', (e) => { e.stopPropagation(); next(); }); skip.addEventListener('click', (e) => { e.stopPropagation(); end(); }); box.addEventListener('click', next); box.addEventListener('cancel', (e) => { e.preventDefault(); end(); }); box.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); next(); } }); box.closeNow = end;

  /* ----- drawing ----- */
  const R = (x, y, w, hh, f) => { c.fillStyle = f; c.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(hh))); };
  const light = (x, y, r, colour, a) => { const G = c.createRadialGradient(x, y, 0, x, y, r); G.addColorStop(0, col(colour, a)); G.addColorStop(1, col(colour, 0)); c.fillStyle = G; c.fillRect(x - r, y - r, r * 2, r * 2); };
  function sky(p, t, stars) { const n = 14; for (let i = 0; i < n; i++) { const v = i / (n - 1), k = v < 0.5 ? mix(p[0], p[1], v * 2) : mix(p[1], p[2], v * 2 - 1); R(0, H * 0.8 * i / n, W, H * 0.8 / n + 1, col(k)); } if (stars) for (let i = 0; i < 90; i++) R(rnd(i) * W, rnd(i + 200) ** 1.4 * H * 0.6, 1, 1, col('#ffffff', stars * (0.3 + 0.6 * Math.abs(Math.sin(t * 1.1 + i * 2.3))))); }
  const hills = (colour, base, high, step, seed, drift) => { for (let x = 0; x < W; x += 4) { const u = (x + drift) / step, y = (Math.sin(u + seed) + Math.sin(u * 2.3 + seed * 2) * 0.5) * high; R(x, base - high - y, 4, H, colour); } };
  function town(s, t, k, G) {
    const lit = (s.lit?.[0] ?? 0) + ((s.lit?.[1] ?? 0) - (s.lit?.[0] ?? 0)) * clamp((t - 0.6) / 4), n = Math.ceil(W / 40), low = s.sky === 'dark' ? 0.55 : 0.15; hills(col('#1a1850'), G - H * 0.12, H * 0.05, 40, 3, 0);
    for (let i = 0; i < n; i++) { const w = 26 + rnd(i) * 12, hh = 26 + rnd(i + 40) * 30, x = i * 40 + rnd(i + 9) * 8, wall = mix(['#5a4a7c', '#6b4a58', '#48507c'][i % 3], '#0b0a26', low), roof = mix(['#a8453f', '#4f5fa8', '#8a5a9c'][(i * 7) % 3], '#0b0a26', low); R(x, G - hh, w, hh, col(wall)); for (let j = 0; j < 9; j++) R(x - 3 + j * 1.6, G - hh - j * 2, w + 6 - j * 3.2, 2, col(roof)); R(x + w / 2 - 4, G - 13, 8, 13, col(mix('#2a1c2c', '#0b0a26', low)));
      const on = rnd(i + 77) < lit || lit >= 1, f = 0.8 + 0.2 * Math.sin(t * 6 + i); for (const q of [0.22, 0.7]) if (hh > 34) R(x + w * q, G - hh + 10, 5, 6, on ? col('#ffd873', f) : col('#120f2c')); R(x + w + 2, G - 22, 2, 22, col('#2b2333')); R(x + w, G - 26, 6, 6, on ? col('#fff0a8', f) : col('#241d33')); if (on) light(x + w + 3, G - 23, 26, '#ffb84d', 0.42 * f); }
  }
  /** The stair: flights that go left and right in turns, up and out of sight. */
  function stair(x, foot, tall, shift, dim) { const step = 5, per = 13; for (let i = 0; i * step < tall; i++) { const m = i + Math.floor(shift), leg = Math.floor(m / per), a = m % per, y = foot - i * step + (shift % 1) * step; if (y < -8) break; const d = leg % 2 ? per - 1 - a : a, X = x + (d - per / 2) * 8, far = clamp(1 - (foot - y) / (H * 1.25)); R(X - 6, y, 15, 3, col(mix('#d8d3ff', '#0b0a26', 0.35 + dim * 0.3 + (1 - far) * 0.5))); R(X - 6, y + 3, 15, 5, col(mix('#6a62b0', '#0b0a26', 0.4 + dim * 0.3 + (1 - far) * 0.45))); } }
  const onStair = (x, foot, i) => { const per = 13, leg = Math.floor(i / per), a = i % per, d = leg % 2 ? per - 1 - a : a; return [x + (d - per / 2) * 8 + 1, foot - i * 5 - 4]; };
  function area(b, t, G) {
    sky(b.sky, t, b.el === 'fire' || b.el === 'light' ? 0 : 0.3); hills(col(b.far), G - H * 0.13, H * 0.06, 46, 1, t * 2); hills(col(b.mid), G - H * 0.03, H * 0.05, 34, 5, t * 5);
    for (let i = 0; i < W / 34; i++) { const x = i * 34 + rnd(i + 3) * 18, hh = H * (0.16 + rnd(i + 60) * 0.2), dk = col(mix(b.mid, '#0b0a26', 0.25)), md = col(mix(b.far, b.accent, 0.18)); if (b.prop === 'trees') { R(x, G - hh, 4, hh, dk); for (let j = 0; j < 4; j++) R(x - 10 + j * 2, G - hh - 4 + j * -5, 24 - j * 4, 7, md); } else if (b.prop === 'crystals' || b.prop === 'spires') { for (let j = 0; j < hh; j += 3) R(x - (hh - j) * -0.12, G - j, Math.max(1, (hh - j) * 0.26), 3, j % 9 ? md : dk); } else if (b.prop === 'rocks') { R(x - 8, G - hh * 0.45, 22, hh * 0.45, dk); R(x - 4, G - hh * 0.62, 12, hh * 0.2, md); } else if (b.prop === 'shelves') { R(x, G - hh * 1.3, 24, hh * 1.3, dk); for (let y = 5; y < hh * 1.3; y += 9) for (let j = 0; j < 5; j++) R(x + 2 + j * 4, G - hh * 1.3 + y, 3, 6, col(['#8a4a7c', '#4a5a9c', '#a87a4a', '#5a8a6a'][Math.floor(rnd(i * 9 + j + y) * 4)])); } else { R(x, G - hh * 1.3, 6, hh * 1.3, md); R(x + 20, G - hh * 1.3, 6, hh * 1.3, md); R(x - 2, G - hh * 1.3 - 6, 30, 7, dk); } }
  }
  function draw(s, t) {
    const k = clamp(t / (s.sec || 6)), G = Math.round(H * (H > W ? 0.6 : 0.72)), b = BIOMES.find((x) => x.id === s.set); c.globalAlpha = 1; const dark = s.sky === 'dark' ? 1 : 0;
    if (b) { area(b, t, G); if (s.sky === 'gold') { c.globalAlpha = 0.55 * clamp(t - 0.5); sky(SKIES.gold, t, 0); c.globalAlpha = 1; } } else { sky(SKIES[s.sky] || SKIES.night, t, dark ? 0.35 : 1); if (s.sky === 'gold') { for (let i = 0; i < 9; i++) R(0, G - 6 - i * i * 0.9, W, 2 + i, col('#ffe28a', 0.2 - i * 0.02)); light(W / 2, G, W * 0.6, '#ffc46b', 0.35 + 0.1 * Math.sin(t)); } }
    const shift = s.scroll ? t * 4 : s.fall ? 400 - t * 26 : 0; if (s.set === 'stair') stair(W / 2, s.scroll || s.fall ? H : G + 4, H * 2, Math.max(0, shift), dark); if (s.tall) stair(W * 0.62, G, H * 1.5, 0, 1); if (s.rise) stair(W / 2, G + 4, H * 1.5 * ease(clamp((t - 1) / 3.6)), 0, 0.6);
    if (s.set === 'town') town(s, t, k, G);
    const soil = b ? b.ground : ['#3a3570', '#1c1944']; if (!(s.set === 'stair' && (s.scroll || s.fall))) { R(0, G, W, H, col(dark ? mix(soil[1], '#07071c', 0.4) : soil[1])); R(0, G, W, 4, col(dark ? mix(soil[0], '#07071c', 0.45) : soil[0])); for (let i = 0; i < 40; i++) R(rnd(i + 500) * W, G + 7 + rnd(i + 600) * (H - G), 6, 2, col(soil[0], 0.35)); }
    if (s.climbers) for (let i = 0; i < 9; i++) { const u = clamp((t - i * 0.42) / 5.2), n = u * G * 0.9 / 5, [x, y] = onStair(W / 2, G + 4, Math.max(0, n)), a = u > 0.02 ? clamp((1 - u) * 1.6) : 0; if (a > 0) { light(x, y, 12, '#ffb84d', 0.6 * a); R(x - 1, y - 1, 3, 3, col('#fff0a8', a)); } }
    if (s.eyes) for (let i = 0; i < 11; i++) { const a = clamp((t - 0.6 - rnd(i) * 3) * 1.4) * (Math.sin(t * 1.4 + i * 5) > -0.9 ? 1 : 0), x = rnd(i + 30) * W, y = G * (0.18 + rnd(i + 50) * 0.7), v = col(['#ff5c7a', '#ffe066', '#c08bff'][i % 3], a * 0.9); R(x, y, 3, 2, v); R(x + 7, y, 3, 2, v); }
    if (s.lights) for (let i = 0; i < 16; i++) { const x = W * 0.42 + rnd(i) * W * 0.5, y = G - 3 - rnd(i + 9) * 16; R(x, y, 5, 6, col('#7f8fb0')); R(x + 1, y + 1, 3, 3, col('#2a3350')); }
    if (s.bolt && (t % 2.3) < 0.14) { R(0, 0, W, G, col('#fff6c0', 0.35)); let x = W * (0.2 + rnd(Math.floor(t / 2.3)) * 0.6); for (let y = 0; y < G; y += 6) { x += (rnd(y + Math.floor(t)) - 0.5) * 12; R(x, y, 3, 7, col('#fffbe0')); } }
    for (const [who, x0, x1, size, o = {}] of s.act || []) {
      const im = face(who); if (!im.complete || !im.naturalWidth) continue; const px = im.naturalWidth > 100 ? im.naturalWidth / 4 : im.naturalWidth, w = Math.min(size * 24, W * 0.42) * (who === 'you' || who.startsWith('folk') ? 0.9 : 1), hh = w * im.naturalHeight / im.naturalWidth, u = ease(clamp(t / 4.2)), going = Math.abs(x1 - x0) > 0.01 && u < 1 && u > 0; void px;
      const x = W * (x0 + (x1 - x0) * u), y = G + 5 - (o.up || 0) * H + (going || o.walk ? -Math.abs(Math.sin(t * 8)) * 3 : Math.sin(t * 2.2 + x0 * 9) * (o.up ? 4 : 0.8)); c.globalAlpha = o.fade ? clamp(1 - (t - 1.6) / 2.6) : 1; if (who === 'you' && (s.glow || dark)) light(x, y - hh * 0.45, w * 1.3, '#ffb84d', 0.5 + 0.06 * Math.sin(t * 7)); c.save(); c.translate(Math.round(x), Math.round(y)); if (o.flip) c.scale(-1, 1); if (s.fall) c.rotate(t * 0.9); c.imageSmoothingEnabled = false; c.drawImage(im, Math.round(-w / 2), Math.round(-hh), Math.round(w), Math.round(hh)); c.restore(); c.globalAlpha = 1;
    }
    if (s.glow || s.sky === 'gold') for (let i = 0; i < 26; i++) { const u = (t * 0.1 * (0.6 + rnd(i)) + rnd(i + 70)) % 1; R(rnd(i + 90) * W + Math.sin(t + i) * 6, H - u * H, 1.4, 1.4, col('#ffd873', 0.75 * Math.sin(u * 3.14))); }
  }
  function frame(now) {
    if (over) return; if (!box.isConnected) return end(); const wide = innerWidth / innerHeight; W = wide > 1 ? 320 : 190; H = Math.round(W / wide); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } const s = tale.shots[at], t = (now - t0) / 1000; draw(s, t);
    const fade = 1 - clamp(t / 0.7); if (fade > 0) R(0, 0, W, H, col('#07071c', fade)); if (!line.dataset.full) { const n = Math.floor((t - 0.25) * 42); if (n >= s.t.length) line.dataset.full = '1'; line.textContent = s.t.slice(0, Math.max(0, n)); } if (t > (s.sec || 6) + s.t.length * 0.03 && at < tale.shots.length - 1) next(); raf = requestAnimationFrame(frame);
  }
  document.body.append(box); box.showModal(); next(); go.focus({ preventScroll: true }); raf = requestAnimationFrame(frame); return box;
}

/** The Story window. */
export function openStory(g) {
  const s = g.s, S = s.story, again = (tale) => () => play(g, tale, () => { if (tale.id !== 'intro' && !S.seen.includes(tale.id)) { S.seen.push(tale.id); s.gems += CHAPTER_PAY; g.chimes.play('rare'); g.toast(`${tale.name}: +${CHAPTER_PAY} gems`, { color: 'var(--gold)', pic: 'gems' }); g.changed(true); } openStory(g); });
  const row = (tale, n, open) => { const seen = tale.id === 'intro' || S.seen.includes(tale.id); return h('button.talerow', { type: 'button', disabled: !open, class: `talerow${open && !seen ? ' new' : ''}`, onclick: again(tale) }, h('span.talen', {}, open ? n || icon('star', 26) : icon('lock', 22)), h('span', {}, h('b', {}, open ? tale.name : 'Not told yet'), h('small', {}, open ? (seen ? 'Watch again' : `New. Pays ${CHAPTER_PAY} gems`) : whenText(tale.when)))); };
  dialog('Story', h('div.talelist', {}, row(INTRO, 0, true), CHAPTERS.map((x, i) => row(x, i + 1, isOpen(s, x)))), [{ label: 'Close' }]);
}
export const untold = (s) => CHAPTERS.filter((x) => isOpen(s, x) && !s.story.seen.includes(x.id));
/** Says it once when a chapter opens. */
export function setupStory(g) {
  g.renderer.addMenu('scroll', 'Story', () => openStory(g)); setInterval(() => { if (g.stopped || g.dark || document.hidden) return; const S = g.s.story, l = untold(g.s).filter((x) => !S.told.includes(x.id)); if (!l.length) return; S.told.push(...l.map((x) => x.id)); g.toast(l.length > 1 ? `${l.length} story chapters are waiting under Menu, Story` : `New story chapter: \u201c${l[0].name}\u201d. It is under Menu, Story`, { kind: 'story', color: 'var(--gold)', ms: 7000 }); g.changed(true); }, 4000);
}
