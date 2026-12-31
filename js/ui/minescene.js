/* minescene.js - what mining mode looks like, and what a tap does there. */
import { h } from './dom.js';
import * as M from '../features/mining.js';
import { orePic, oreColor, paintTunnel, rockPic, stone } from '../engine/oreart.js';
import { css } from '../engine/art.js';
import { stillMine, liveMine } from './scenery.js';
import { D, fmt } from '../core/bignum.js';

const now = (g) => M.layer(M.layerAt(g.s.mining.depth)), WALLS = { rock: '', vein: 'A rich vein: three finds', crystal: 'A crystal wall: six finds, and better ones' };
function lay(S) { const { W, H } = S, floor = Math.round(H * (S.phone() ? 0.66 : 0.74)), size = Math.round(Math.min(W * 0.5, H * 0.5, 104)), rx = Math.round(S.phone() ? W - size - 2 : W * 0.5 + 6), ry = floor - size + 3; return { floor, size, rx, ry, hx: rx - 34, hy: floor - 45 }; }
const chips = (S, x, y, n, cols) => { for (let i = 0; i < n; i++) S.parts.push({ x, y, vx: -10 - Math.random() * 60 + (i % 3 ? 0 : 50), vy: -20 - Math.random() * 60, l: 0.5 + Math.random() * 0.6, c: cols[i % cols.length], s: 1 + (i % 3) }); };
let rock = null, rockId = '';
/** The pickaxe, turned by a (0 = straight up). */
function pick(c, x, y, a) { const dx = Math.sin(a), dy = -Math.cos(a), put = (px, py, w, col) => { c.fillStyle = col; c.fillRect(Math.round(px - w / 2), Math.round(py - w / 2), w, w); }; for (const [w, col] of [[4, '#17112b'], [2, '#a8703f']]) for (let i = -4; i < 20; i++) put(x + dx * i, y + dy * i, w, col); for (const [w, col] of [[5, '#17112b'], [3, '#c9d1de']]) for (let i = -10; i <= 10; i++) { const b = 19 - Math.abs(i) ** 1.7 * 0.14; put(x + dx * b - dy * i, y + dy * b + dx * i, w, i > 7 && w === 3 ? '#ffffff' : col); } }

export const mining = {
  key: 'mining', name: 'Mining mode', rules: M, coin: 'quartz', coinName: 'Quartz', weather: false, quiet: true, canvas: 'Your hero digging in the mine', pic: orePic, awayWords: 'The lamp stayed lit.',
  words: { tackle: 'Tools', tackleText: 'Your hero digs by itself, also while you are away. Better tools break harder rock.', places: 'Layers', album: 'Album', shop: 'Quartz shop', verb: 'found', count: 'Finds' },
  title: (g) => `${fmt(g.s.mining.depth)} m`, under: (g) => WALLS[M.wall(g.s.mining.depth)] || now(g).name, nowPlace: (g) => M.layerAt(g.s.mining.depth), lastPlace: (g) => M.layerAt(g.s.mining.best), placeInfo: M.layer, canMove: () => false, stillKey: (g) => M.layerAt(g.s.mining.depth), room: (S) => Math.max(0, Math.min(4, Math.floor((lay(S).hx + 14) / 30))),
  placeStamp: (g) => JSON.stringify([M.layerAt(g.s.mining.depth), M.layerAt(g.s.mining.best)]),
  places(g, kit, { btn, redo, reset }) {
    const m = g.s.mining, at = M.layerAt(m.depth), top = M.layerAt(m.best), move = (i) => { if (M.moveTo(g.sim, i)) { reset(); g.changed(true); redo(); } }, row = (i, act, extra) => { const l = M.layer(i), c = stone(l); return h(`div.fmrow.fmplace${i === at ? '.on' : ''}`, { style: { '--a': css(c.light), '--b': css(c.back) } }, h('span.fmwater'), h('div', {}, h('b', {}, l.name), h('span.small.dim', {}, `From ${fmt(l.from)} m. Finds are worth \u00d7${fmt(D(l.worth))}. `, extra)), act); };
    return [h('p.dim', {}, 'A new layer starts every 40 metres, each with twelve stones and gems of its own. Every tenth metre is a rich vein.'), row(top + 1, h('span.dim', {}, `Dig to ${fmt(M.layer(top + 1).from)} m`), ''), ...Array.from({ length: Math.min(40, top + 1) }, (_, k) => top - k).map((i) => row(i, i === at ? h('span.dim', {}, 'You are here') : btn('Go', () => move(i)), `${M.found(g.s, i)} of ${M.KINDS} found`))];
  },
  hint(g) { return g.sim.rock?.spot ? 'Hit the glowing crack!' : 'Tap the rock to help'; },
  still(ctx, S) { const L = lay(S), d = S.g.s.mining.depth; paintTunnel(ctx, S.W, S.H, now(S.g), d, L.floor); stillMine(ctx, S, L, stone(now(S.g)), now(S.g).i); },
  listen: (g, S, present) => [
    g.bus.on('blow', ({ k }) => { const L = lay(S), m = stone(now(g)); S.hit = 1; S.shake = k > 2 ? 1 : 0.4; chips(S, L.rx + 8, L.ry + L.size * 0.55, k > 2 ? 16 : k < 1 ? 2 : 4, [css(m.wall), css(m.light), css(m.deep)]); if (k >= 1) g.chimes.play('hit'); }),
    g.bus.on('mined', ({ best, kind, deeper }) => { const L = lay(S), m = stone(now(g)); if (kind !== 'chip') { chips(S, L.rx + L.size / 2, L.ry + L.size / 2, 44, [css(m.wall), css(m.light), best ? oreColor(best) : css(m.wall), css(m.deep)]); S.enter = 1; g.chimes.play('forge'); } if (best) { const im = new Image(); im.src = orePic(best, M.TIERS[best.tier].color); S.loot = { im, t: 0 }; present(best); } if (deeper) { g.chimes.play('prestige'); g.toast(`New layer: ${now(g).name}. ${now(g).text}`, { color: 'var(--gold)', ms: 6000 }); g.changed(true); } }),
  ],
  press(g, S, x, y, say) {
    const L = lay(S), p = S.spot, hit = p && Math.hypot(x - p.x, y - p.y) < Math.max(12, 44 / S.u); g.sim.now = performance.now(); const r = M.tap(g.sim, hit); if (r === 'spot') { say('Critical!', '.perfect'); g.chimes.play('rare'); } else if (r === 'tap') say('Clink');
  },
  key_(g, S, say) { this.press(g, S, S.spot?.x ?? 0, S.spot?.y ?? 0, say); },
  paint(c, S, dt, g) {
    const { t } = S, L = lay(S), d = g.s.mining.depth, k = g.sim.rock || M.face(d), l = now(g), id = `${d}|${L.size}`; if (id !== rockId) { rockId = id; rock = new Image(); rock.src = rockPic(l, d, k.kind, L.size); }
    S.hit = Math.max(0, (S.hit || 0) - dt * 5); S.shake = Math.max(0, (S.shake || 0) - dt * 4); S.enter = Math.max(0, (S.enter || 0) - dt * 2.4); const calm = g.s.settings.reducedMotion, sx = calm ? 0 : Math.round(Math.sin(t * 70) * S.shake * 2.4), left = Math.max(0, Math.min(1, k.hp / k.max));
    liveMine(c, S, L);
    /* lamp light */
    const gx = L.hx + 10, gy = L.hy + 20, gr = c.createRadialGradient(gx, gy, 4, gx, gy, 92 + Math.sin(t * 7) * 2); gr.addColorStop(0, 'rgba(255,214,120,.34)'); gr.addColorStop(1, 'rgba(255,190,90,0)'); c.fillStyle = gr; c.fillRect(0, 0, S.W, L.floor + 20);
    /* rock behind the next one, so the wall never ends */
    const m = stone(l); c.fillStyle = css(m.deep); for (let y = 0; y < L.floor + 5; y += 2) c.fillRect(L.rx + Math.round(L.size * 0.42 + Math.sin(y * 0.09 + l.i) * 5 + Math.sin(y * 0.31) * 2), y, S.W, 2); c.fillStyle = css(m.back); for (let i = 0; i < 26; i++) c.fillRect(L.rx + Math.round(L.size * 0.6) + (i * 53) % S.W, (i * 37) % Math.max(1, L.floor - 6), 7 + i % 5, 3);
    if (rock.complete && rock.naturalWidth) c.drawImage(rock, L.rx + sx + Math.round(S.enter * 46), L.ry);
    const cx = L.rx + L.size * 0.42 + sx, cy = L.ry + L.size * 0.5; c.fillStyle = '#17112b'; const cracks = Math.floor((1 - left) * 9); for (let i = 0; i < cracks; i++) { let x = cx, y = cy; const a = i * 2.4 + d; for (let j = 0; j < L.size * 0.4; j++) { x += Math.cos(a + Math.sin(j * 0.5 + i) * 0.7); y += Math.sin(a + Math.sin(j * 0.5 + i) * 0.7); c.fillRect(Math.round(x), Math.round(y), j < 9 ? 2 : 1, j < 9 ? 2 : 1); } }
    if (k.spot && S.enter <= 0) { const x = L.rx + L.size * (0.26 + k.spot.x * 0.42), y = L.ry + L.size * (0.28 + k.spot.y * 0.42), r = 5 + Math.sin(t * 9) * 1.4; S.spot = { x, y }; c.fillStyle = '#ffd257'; for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; c.fillRect(Math.round(x + Math.cos(a) * (r + 3)), Math.round(y + Math.sin(a) * (r + 3)), 1, 1); } for (const [q, col] of [[r, '#ff9a3d'], [r * 0.65, '#ffe28a'], [r * 0.3, '#ffffff']]) { c.fillStyle = col; for (let j = -Math.round(q); j <= q; j++) { const w = Math.round(q - Math.abs(j)); c.fillRect(Math.round(x) - w, Math.round(y) + j, w * 2 + 1, 1); } } } else S.spot = null;
    /* others, then the hero and the pickaxe */
    (S.mates || []).forEach((o, i) => { const x = L.hx - 30 * (i + 1), y = L.hy; if (o.im.complete && o.im.naturalWidth) c.drawImage(o.im, x, y); pick(c, x + 30, y + 26, 0.2 + Math.abs(Math.sin(t * 4 + i * 1.7)) * 1.1); const u = S.u, tx = `translate(${Math.round((x + 24) * u)}px, ${Math.round((y + 4 - (i % 2) * 7) * u)}px) translate(-50%, -100%)`; if (o.at !== tx) { o.at = tx; o.tag.style.transform = tx; } });
    const q = 1 - Math.max(0, k.swing) / (k.of || 1), a = S.enter > 0 ? -0.5 : S.hit > 0.4 ? 1.35 : q < 0.55 ? 1.35 - q / 0.55 * 2.1 : -0.75 + ((q - 0.55) / 0.45) ** 3 * 2.1, bob = a > 0.6 ? 1 : 0; if (S.hero.complete && S.hero.naturalWidth) c.drawImage(S.hero, L.hx + bob * 2, L.hy + bob); pick(c, L.hx + 31 + bob * 2, L.hy + 27, a);
    /* how much is left of this rock */
    const bw = Math.min(L.size, 84), bx = Math.round(L.rx + (L.size - bw) / 2), by = Math.max(24, L.ry - 9); c.fillStyle = '#17112b'; c.fillRect(bx - 1, by - 1, bw + 2, 6); c.fillStyle = '#3a3052'; c.fillRect(bx, by, bw, 4); c.fillStyle = k.kind === 'crystal' ? '#8ff0e0' : k.kind === 'vein' ? '#ffc94d' : '#ff8a5c'; c.fillRect(bx, by, Math.round(bw * left), 4); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(bx, by, Math.round(bw * left), 1);
    if (S.loot) { const o = S.loot; o.t += dt * 1.3; if (o.t > 1) S.loot = null; else if (o.im.complete) c.drawImage(o.im, Math.round(L.rx + L.size / 2 - 15 + (L.hx - 6 - L.rx - L.size / 2 + 15) * o.t), Math.round(L.ry + L.size * 0.4 - Math.sin(o.t * Math.PI) * 34)); }
    S.parts = S.parts.filter((p) => { p.l -= dt; p.vy += 190 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.y > L.floor + 2) { p.y = L.floor + 2; p.vy *= -0.3; p.vx *= 0.6; } c.fillStyle = p.c; c.fillRect(Math.round(p.x), Math.round(p.y), p.s || 2, p.s || 2); return p.l > 0; }); if (S.parts.length > 160) S.parts.splice(0, S.parts.length - 160);
  },
};
