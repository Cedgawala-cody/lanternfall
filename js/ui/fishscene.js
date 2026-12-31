/* fishscene.js - what fishing mode looks like, and what a tap does there. */
import { h, icon } from './dom.js';
import * as F from '../features/fishing.js';
import { fishPic, paintWater, paintDock, mood } from '../engine/fishart.js';
import { css } from '../engine/art.js';
import { stillWater, frontWater, liveWater } from './scenery.js';
import { D, fmt } from '../core/bignum.js';

const pics = new Map(), pictureOf = (f) => { let im = pics.get(f.key); if (!im) { im = new Image(); im.src = fishPic(f, F.TIERS[f.tier].color); pics.set(f.key, im); } return im; };
const now = (g) => F.water(g.s.fishing.water), ease = (t) => t * t * (3 - 2 * t);
function lay(S) { const { W, H } = S, y0 = Math.round(H * 0.42), end = Math.round(Math.max(44, W * 0.3)), top = Math.round(y0 + (H - y0) * 0.16); return { y0, end, top, hx: end - 34, hy: top - 45, tipX: end + 14, tipY: top - 40, bx: Math.round(Math.min(W - 16, W * (S.phone() ? 0.74 : 0.6))), by: Math.round(y0 + (H - y0) * 0.36) }; }
const splash = (S, x, y, n, c = '#e8fbff') => { for (let i = 0; i < n; i++) S.parts.push({ x, y, vx: (Math.random() - 0.5) * 34, vy: -14 - Math.random() * 34, l: 0.5 + Math.random() * 0.5, c }); };
function line(c, x0, y0, x1, y1, sag, col) { const n = Math.max(12, Math.abs(x1 - x0)); c.fillStyle = col; for (let i = 0; i <= n; i++) { const t = i / n; c.fillRect(Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag), 1, 1); } }
function rod(c, x, y, tx, ty) { line(c, x, y, tx, ty, -2, '#17112b'); line(c, x, y - 1, tx, ty - 1, -2, '#c98d52'); c.fillStyle = '#5d3f2a'; c.fillRect(x - 4, y, 6, 2); }

export const fishing = {
  key: 'fishing', name: 'Fishing mode', rules: F, coin: 'pearls', coinName: 'Pearls', weather: true, canvas: 'Your hero fishing from the dock', pic: fishPic, awayWords: 'The line stayed in the water.',
  words: { tackle: 'Tackle', tackleText: 'Your hero fishes by itself, also while you are away. Better tackle makes every hour count for more.', places: 'Waters', album: 'Album', shop: 'Pearl shop', verb: 'caught', count: 'Fish caught' },
  title: (g) => now(g).name, under: (g) => `${F.found(g.s, now(g).i)} of ${F.KINDS} kinds found here`, nowPlace: (g) => g.s.fishing.water, lastPlace: (g) => g.s.fishing.open, placeInfo: F.water, canMove: (g) => F.canOpen(g.s, g.s.fishing.open + 1), stillKey: (g) => g.s.fishing.water, room: (S) => Math.max(0, Math.min(4, Math.floor((lay(S).hx + 14) / 27))),
  placeStamp: (g) => JSON.stringify([g.s.fishing.water, g.s.fishing.open, F.levelOf(g.s.fishing.xp)]),
  places(g, { can }, { price, btn, redo, reset }) {
    const fs = g.s.fishing, next = F.water(fs.open + 1), lv = F.levelOf(fs.xp), move = (i) => { fs.water = i; g.sim.rod = F.bobber(); reset(); g.changed(true); redo(); };
    const row = (w, act) => h(`div.fmrow.fmplace${w.i === fs.water ? '.on' : ''}`, { style: { '--a': css(mood(w).sky[1]), '--b': css(mood(w).water[0]) } }, h('span.fmwater'), h('div', {}, h('b', {}, w.name), h('span.small.dim', {}, w.i <= fs.open ? `${F.found(g.s, w.i)} of ${F.KINDS} kinds found. Fish are worth \u00d7${fmt(D(w.worth))}` : `Fish are worth \u00d7${fmt(D(w.worth))}. ${w.text}`), w.i > fs.open && lv < w.level && h('span.small.bad', {}, `Needs fishing level ${w.level}`)), act);
    return [h('p.dim', {}, 'Each water has twelve fish of its own, bigger and worth more than the last. There is always another one.'), row(next, can(btn(price(next.price), () => { if (F.openWater(g.s, next.i)) { g.chimes.play('prestige'); g.toast(`New water: ${next.name}`, { color: 'var(--gold)' }); move(next.i); } }, '.go'), () => F.canOpen(g.s, next.i))),
      ...Array.from({ length: Math.min(40, fs.open + 1) }, (_, k) => fs.open - k).map((i) => row(F.water(i), i === fs.water ? h('span.dim', {}, 'You are here') : btn('Go', () => move(i))))];
  },
  hint(g) { const c = g.sim.rod; return !c ? '' : c.at === 'bite' ? (c.perfect ? 'Perfect!' : 'A bite! Tap now!') : c.at === 'reel' ? 'Tap to pull harder' : c.at === 'wait' ? 'Waiting for a bite\u2026' : ''; },
  still(ctx, S) { const w = now(S.g), L = lay(S); const m = mood(w); paintWater(ctx, S.W, S.H, w, L.y0); stillWater(ctx, S, L, m, w.night, w.i); paintDock(ctx, 0, L.end, L.top, S.H); frontWater(ctx, S, L, m); S.fish = Array.from({ length: Math.round(S.W / 26) }, (_, i) => ({ x: Math.random() * S.W, y: L.y0 + 18 + Math.random() * (S.H - L.y0 - 60), v: (Math.random() < 0.5 ? -1 : 1) * (3 + Math.random() * 6), n: 5 + (i % 4) * 2 })); },
  listen: (g, S, present) => [g.bus.on('fishing', (e) => { const L = lay(S); if (e.at === 'wait') splash(S, L.bx, L.by, 9); if (e.at === 'bite') { splash(S, L.bx, L.by, 7); g.chimes.play('skill'); } if (e.at === 'show') splash(S, L.end + 12, L.top + 22, 16); }), g.bus.on('caught', (r) => { S.got = r; present(r); if (r.tier >= 4 && !r.lost) for (let i = 0; i < 40; i++) S.parts.push({ x: S.W * 0.5, y: S.H * 0.35, vx: (Math.random() - 0.5) * 120, vy: -Math.random() * 80, l: 1 + Math.random(), c: ['#ffd257', '#ff7ad0', '#8ff0e0', '#ffffff'][i % 4] }); })],
  press(g, S, x, y, say) { const r = F.tap(g.sim); if (r === 'perfect') { say('Perfect!', '.perfect'); g.chimes.play('rare'); } else if (r === 'pull') { say('Pull!'); const L = lay(S); splash(S, S.lx || L.bx, S.ly || L.by, 4); } else if (r === 'nudge') say('Twitch'); },
  key_(g, S, say) { this.press(g, S, 0, 0, say); },
  paint(c, S, dt, g) {
    const { W, H, t } = S, L = lay(S), w = now(g), m = mood(w), k = g.sim.rod || F.bobber(), done = 1 - Math.max(0, k.t) / (k.of || 1);
    liveWater(c, S, L, m, w.night);
    c.fillStyle = css(m.shine);                                             // light on the water
    for (let i = 0; i < W / 5; i++) { const y = L.y0 + 2 + ((i * 37) % 97) / 97 * (H - L.y0) * 0.8, d = (y - L.y0) / (H - L.y0), a = Math.sin(t * 1.3 + i * 2.4); if (a < 0) continue; c.globalAlpha = a * 0.34 * (1 - d); c.fillRect(Math.round((i * 61 + Math.sin(t * 0.4 + i) * 6 + W) % W), Math.round(y), 4 + Math.round(8 * d) + (i % 5), 1); }
    c.fillStyle = css(m.water[1]); for (const f of S.fish) { f.x += f.v * dt; if (f.x < -14) f.x = W + 12; if (f.x > W + 14) f.x = -12; const y = f.y + Math.sin(t + f.n) * 2, n = f.n, s = f.v > 0 ? -1 : 1; c.globalAlpha = 0.42; c.fillRect(Math.round(f.x - n / 2), Math.round(y), n, 2); c.fillRect(Math.round(f.x - n / 2 + 1), Math.round(y - 1), n - 2, 4); c.fillRect(Math.round(f.x + s * (n / 2 + 1)), Math.round(y - 1 + (Math.sin(t * 9 + n) > 0 ? 0 : 1)), 2, 3); } c.globalAlpha = 1;
    /* the others on the dock */
    (S.mates || []).forEach((o, i) => { const x = L.hx - 27 * (i + 1), y = L.hy; if (o.im.complete && o.im.naturalWidth) c.drawImage(o.im, x, y); const bx = L.bx + 14 - i * 22, by = L.by + 26 + (i % 2) * 14 + Math.sin(t * 2 + i) * 1.2; rod(c, x + 30, y + 26, x + 46, y + 6); line(c, x + 46, y + 6, bx, by, 8, 'rgba(255,255,255,.4)'); c.fillStyle = '#6fd3ff'; c.fillRect(Math.round(bx) - 1, Math.round(by) - 2, 3, 3); const u = S.u, tx = `translate(${Math.round((x + 24) * u)}px, ${Math.round((y + 4 - (i % 2) * 7) * u)}px) translate(-50%, -100%)`; if (o.at !== tx) { o.at = tx; o.tag.style.transform = tx; } });
    /* the hero */
    const pull = k.at === 'reel' ? Math.sin(t * 16) * 1.4 : 0, swing = k.at === 'cast' ? Math.sin(Math.min(1, done * 1.5) * Math.PI) : 0, tipX = L.tipX - swing * 22 - (k.at === 'reel' ? 6 : 0), tipY = L.tipY - swing * 6 + (k.at === 'bite' ? 9 + Math.sin(t * 30) * 2 : k.at === 'reel' ? 8 + pull : Math.sin(t * 1.6));
    if (S.hero.complete && S.hero.naturalWidth) c.drawImage(S.hero, L.hx, Math.round(L.hy + (k.at === 'reel' ? Math.abs(pull) * 0.5 : Math.sin(t * 2) * 0.5))); rod(c, L.hx + 31, L.hy + 27, Math.round(tipX), Math.round(tipY));
    /* the line and the float */
    let bx = L.bx, by = L.by + Math.sin(t * 2.2) * 1.2, sag = 12;
    if (k.at === 'cast') { const q = Math.max(0, (done - 0.45) / 0.55); bx = tipX + (L.bx - tipX) * q; by = tipY + (L.by - tipY) * q - Math.sin(q * Math.PI) * 34; sag = 2; } if (k.at === 'bite') { by += 3 + Math.abs(Math.sin(t * 22)) * 3; sag = 2; } if (k.at === 'reel') { const q = ease(done); bx = L.bx + (L.end + 14 - L.bx) * q + Math.sin(t * 5) * 5 * (1 - q); by = L.by + (L.top + 22 - L.by) * q; sag = 0; }
    S.lx = bx; S.ly = by;
    if (k.at !== 'show') {
      line(c, tipX, tipY, bx, by - 3, sag, 'rgba(255,255,255,.75)'); const x = Math.round(bx), y = Math.round(by);
      if (k.at !== 'cast') { c.strokeStyle = css(m.shine); c.globalAlpha = 0.5; const r = 3 + (t * 5 % 7); c.fillStyle = css(m.shine); c.fillRect(x - r, y + 1, 2, 1); c.fillRect(x + r - 1, y + 1, 2, 1); c.globalAlpha = 1; }
      if (k.at === 'reel') { const n = k.f ? 9 + k.f.tier * 3 : 7; c.globalAlpha = 0.6; c.fillStyle = css(m.water[1]); c.fillRect(x - n / 2, y + 2, n, 4); c.fillRect(x - n / 2 + 2, y + 1, n - 4, 6); c.globalAlpha = 1; if (Math.random() < 0.35) splash(S, x, y, 1); }
      c.fillStyle = '#17112b'; c.fillRect(x - 2, y - 5, 5, 6); c.fillStyle = '#ffffff'; c.fillRect(x - 1, y - 2, 3, 2); c.fillStyle = '#ff4d5e'; c.fillRect(x - 1, y - 4, 3, 2);
      if (k.at === 'wait' && k.t < 1.6) { const q = k.t / 1.6; c.globalAlpha = 0.55; c.fillStyle = css(m.water[1]); c.fillRect(Math.round(x + 6 + q * 40), y + 7, 10, 3); c.fillRect(Math.round(x + 8 + q * 40), y + 6, 6, 5); c.fillRect(Math.round(x + 17 + q * 40), y + 6, 2, 5); c.globalAlpha = 1; }
      if (k.at === 'bite') { const j = Math.round(Math.abs(Math.sin(t * 9)) * 3); c.fillStyle = '#17112b'; c.fillRect(x - 3, y - 27 - j, 7, 18); c.fillStyle = k.perfect ? '#8ee08a' : '#ffd257'; c.fillRect(x - 2, y - 26 - j, 5, 10); c.fillRect(x - 2, y - 14 - j, 5, 4); }
    } else if (S.got && !S.got.junk && !S.got.lost) { const q = Math.min(1, done * 2.2), im = pictureOf(S.got), x = L.end + 14 + (L.hx + 6 - L.end - 14) * q, y = L.top + 14 + (L.hy - 18 - L.top - 14) * q - Math.sin(q * Math.PI) * 22; if (im.complete) c.drawImage(im, Math.round(x), Math.round(y)); line(c, tipX, tipY, x + 4, y + 12, 0, 'rgba(255,255,255,.6)'); }
    S.parts = S.parts.filter((p) => { p.l -= dt; p.vy += 110 * dt; p.x += p.vx * dt; p.y += p.vy * dt; c.fillStyle = p.c; c.fillRect(Math.round(p.x), Math.round(p.y), 2, 2); return p.l > 0; });
  },
};
