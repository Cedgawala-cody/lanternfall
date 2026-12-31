/* farmscene.js - what farming mode looks like, and what a tap does there. */
import { h } from './dom.js';
import * as F from '../features/farm.js';
import { cropPic } from '../engine/cropart.js';
import { stillField, frontField, liveField, butterflies } from './scenery.js';
import { fmt, D, duration } from '../core/bignum.js';

export const clockOf = (g) => g.cloud?.live?.time() ?? Date.now();
const pics = new Map(), pic = (c, step) => { const k = `${c.i}|${step}`; let im = pics.get(k); if (!im) { im = new Image(); im.src = cropPic(c, F.TIERS[c.tier].color, step); pics.set(k, im); } return im; };
function lay(S) { const cols = S.phone() ? 4 : 8, rows = F.PLOTS / cols, y0 = Math.round(S.H * (S.phone() ? 0.3 : 0.34)), x0 = S.phone() ? 4 : Math.round(S.W * 0.12), cw = (S.W - x0 - 4) / cols, ch = Math.min(46, (S.H - y0 - (S.phone() ? 46 : 28)) / rows); return { cols, rows, y0, x0, cw, ch, at: (i) => ({ x: x0 + (i % cols + 0.5) * cw, y: y0 + 8 + (Math.floor(i / cols) + 0.62) * ch }) }; }
const kindLine = (m) => h('span.fmmut', { style: { color: F.MUTATIONS[m][1] } }, F.MUTATIONS[m][0]);
let chosen = -1;
export const farming = {
  key: 'farm', name: 'Farming mode', rules: F, coin: 'clover', coinName: 'Clovers', weather: true, quiet: true, noOdds: true, canvas: 'Your hero in the garden', pic: (f, col) => cropPic(f, col), awayWords: 'The garden looked after itself.',
  words: { tackle: 'Garden', tackleText: 'Plants keep bearing fruit, also while the game is closed. World events mutate them: watch the timer at the top.', places: 'Seeds', album: 'Album', shop: 'Clover shop', verb: 'picked', count: 'Crops picked' },
  title: () => 'Your garden', under: (g) => { const n = g.s.farm.plots.filter(Boolean).length; return `${n} of ${g.s.farm.plots.length} beds planted`; }, nowPlace: () => 0, lastPlace: (g) => Math.floor(F.reach(g.s) / F.KINDS), placeInfo: F.layer, stillKey: () => 1, room: () => 3,
  canMove: (g) => g.s.farm.plots.includes(null) && F.stock(g.s, clockOf(g)).list.some((x) => x.n > 0 && x.c.price <= g.s.farm.clover),
  extra(g, { can }, { price, btn, redo }) { const s = g.s, A = s.farm; return [A.plots.length < F.PLOTS && h('div.fmrow', {}, h('span.fmplot', {}, '+'), h('div', {}, h('b', {}, 'One more bed'), h('span.small.dim', {}, `You have ${A.plots.length} of ${F.PLOTS}`)), can(btn(price(F.plotPrice(s)), () => { if (F.buyPlot(s)) { g.chimes.play('forge'); g.changed(true); redo(); } }, '.go'), () => A.clover >= F.plotPrice(s))), h('label.check', {}, h('input', { type: 'checkbox', checked: A.auto, onchange: (e) => { A.auto = e.target.checked; g.changed(true); } }), 'Pick ripe crops by itself')].filter(Boolean); },
  placeStamp: (g) => JSON.stringify([F.stock(g.s, clockOf(g)).list.map((x) => x.n), F.stock(g.s, clockOf(g)).next, chosen, g.s.farm.plots.map((p) => p?.k ?? -1)]),
  places(g, { can, t }, { price, btn, redo }) {
    const s = g.s, A = s.farm, S = F.stock(s, clockOf(g)), free = () => (chosen >= 0 && chosen < A.plots.length ? chosen : A.plots.indexOf(null)), old = chosen >= 0 && A.plots[chosen];
    return [h('p.dim', {}, 'New seeds for every player in ', t(() => `${Math.floor(Math.max(0, S.next - clockOf(g)) / 60e3)}:${String(Math.floor(Math.max(0, S.next - clockOf(g)) / 1e3) % 60).padStart(2, '0')}`, 'b'), '. A plant stays in its bed and bears again and again.'), old && h('p', {}, `This replaces your ${F.crop(old.k).name}. `, btn('Choose another bed', () => { chosen = -1; redo(); }, '.slim')), !old && free() < 0 && h('p', {}, 'Every bed is taken. Tap a plant in the garden to replace it, or buy another bed.'),
      ...S.list.filter((x) => x.of > 0).reverse().map(({ c, n }) => { const T = F.TIERS[c.tier]; return h('div.fmrow', { style: { opacity: n ? 1 : 0.55 } }, h('img.fmcrop', { alt: '', src: cropPic(c, T.color) }), h('div', {}, h('b', {}, `${c.name} `, h('span', { style: { color: T.color, 'font-weight': 400 } }, T.name)), h('span.small.dim', {}, `Worth ${fmt(D(c.sell))} every ${duration(c.sec / F.grow(A.up.soil))}`), h('span.small', {}, n ? `${n} left` : 'Sold out')), can(btn(price(c.price), () => { const i = free(); if (i < 0) { g.toast('Every bed is taken.'); return; } if (F.plant(s, c.i, i, clockOf(g))) { chosen = -1; g.chimes.play('forge'); g.changed(true); redo(); } }, '.go'), () => n > 0 && A.clover >= c.price && free() >= 0)); })].filter(Boolean);
  },
  hint: (g) => (g.s.farm.plots.some(Boolean) ? 'Tap a young plant to water it' : 'Open Seeds and plant something'),
  still(ctx, S) { S.front = null; stillField(ctx, S, lay(S)); },
  listen: (g, S, present) => [g.bus.on('farm', ({ got, changed }) => {
    const L = lay(S); for (const r of got) { if (r.spot === undefined) continue; const p = L.at(r.spot); S.parts.push({ x: p.x - 14, y: p.y - 34, vx: 0, vy: -26, l: 1, im: pic(r, 2) }); if (r.fresh || r.times >= 5 || r.tier >= 3) present({ ...r, name: `${r.mut.map((m) => F.MUTATIONS[m][0]).join(' ')} ${r.name}`.trim() }); else present({ ...r, small: true }); }
    for (const { i, m } of changed) { const p = L.at(i), col = F.MUTATIONS[m][1]; for (let q = 0; q < 26; q++) S.parts.push({ x: p.x, y: p.y - 14, vx: (Math.random() - 0.5) * 70, vy: -Math.random() * 60, l: 0.7 + Math.random() * 0.6, c: q % 3 ? col : '#ffffff' }); S.say?.(F.MUTATIONS[m][0], '.perfect', p); g.chimes.play('rare'); g.changed(); }
  })],
  press(g, S, x, y, say, ui) {
    const L = lay(S), A = g.s.farm, now = clockOf(g); let best = -1, bd = 1e9; for (let i = 0; i < F.PLOTS; i++) { const p = L.at(i), d = Math.abs(x - p.x) / L.cw + Math.abs(y - p.y + 8) / L.ch; if (d < bd) { bd = d; best = i; } } if (bd > 0.95) { if (y > L.y0 - 4) S.go = { x: x + 20, y: Math.min(S.H - 24, y) }; return; }
    if (best >= A.plots.length) { ui.pick('tackle'); return; } const p = A.plots[best]; S.go = { ...L.at(best) }; if (!p) { chosen = best; ui.pick('places'); return; }
    if (F.done(g.s, p, now) >= 1) { const r = F.pick(g.sim, best, now); if (r) { g.bus.emit('farm', { got: [{ ...r, spot: best }], changed: [] }); say('Picked!'); } } else if (F.water(g.s, p, now)) { say('Watered', '.wet'); for (let q = 0; q < 14; q++) S.parts.push({ x: S.go.x + (Math.random() - 0.5) * 20, y: S.go.y - 34, vx: 0, vy: 10, l: 0.5, c: '#7fdcff' }); g.changed(); } else { chosen = best; ui.info(best); }
  },
  /** The card about one plant. */
  info(g, i, { btn, close, seeds }) { const p = g.s.farm.plots[i], c = F.crop(p.k), left = F.span(g.s, p) - (clockOf(g) - p.at); return [h('div.row.gap', {}, h('img.fmcrop', { alt: '', src: cropPic(c, F.TIERS[c.tier].color) }), h('div', {}, h('b', {}, c.name), h('p', {}, p.mut.length ? p.mut.map(kindLine) : h('span.dim', {}, 'No mutations yet'), p.mut.length ? h('span', {}, ` worth \u00d7${F.times(p.mut)}`) : ''), h('p.dim', {}, left > 0 ? `Ripe in ${duration(left / 1000)}${p.wet ? ', watered' : ''}` : 'Ripe'))), h('div.row.gap', { style: { 'margin-top': '14px' } }, btn('Plant something else', () => { close(); seeds(); }), btn('Dig up', () => { g.s.farm.plots[i] = null; chosen = -1; g.changed(true); close(); }))]; },
  key_(g, S, say, ui) { const i = g.s.farm.plots.findIndex((p) => p && !p.wet && F.done(g.s, p, clockOf(g)) < 1); if (i >= 0) { const p = lay(S).at(i); this.press(g, S, p.x, p.y - 8, say, ui); } },
  paint(c, S, dt, g) {
    const L = lay(S), A = g.s.farm, now = clockOf(g), t = S.t, box = (x, y, w, hh, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(hh)); }; S.me ??= { ...L.at(0), x: S.phone() ? 34 : L.x0 - 22 }; S.go ??= S.me; const m = S.me, gx = Math.max(24, S.go.x - (S.go === m ? 0 : 20)), dx = gx - m.x, dy = S.go.y - m.y, dist = Math.hypot(dx, dy), step = Math.min(dist, dt * 70); if (dist > 1) { m.x += dx / dist * step; m.y += dy / dist * step; }
    liveField(c, S, L); const heroes = [{ im: S.hero, x: m.x, y: m.y, walk: dist > 1 }, ...(S.mates || []).map((o, i) => ({ im: o.im, o, x: L.x0 + 30 + (i * 97 + Math.sin(t * 0.25 + i * 2) * 60 + S.W) % (S.W - 60), y: L.y0 + 14 + i * L.ch, walk: true }))];
    for (let i = 0; i < F.PLOTS; i++) {
      const { x, y } = L.at(i), w = Math.min(34, L.cw - 4); if (i > A.plots.length) continue; if (i === A.plots.length) { c.globalAlpha = 0.55; box(x - w / 2, y - 4, w, 9, '#5b3a26'); c.globalAlpha = 1; box(x - 3, y - 1, 7, 2, '#ffffff'); box(x - 1, y - 3, 2, 7, '#ffffff'); continue; }
      const p = A.plots[i]; box(x - w / 2 - 2, y - 6, w + 4, 15, '#17112b'); box(x - w / 2 - 1, y - 5, w + 2, 13, '#c98d52'); box(x - w / 2 - 1, y + 6, w + 2, 2, '#8a5c3a'); box(x - w / 2, y - 4, w, 10, p?.wet ? '#5a3a2c' : '#7a5238'); box(x - w / 2, y - 4, w, 2, p?.wet ? '#6f4a38' : '#96694a'); for (let q = 0; q < 3; q++) box(x - w / 2 + 3, y - 1 + q * 2.4, w - 6, 1, p?.wet ? '#4a2f24' : '#68442e');
      if (!p) continue; const k = F.crop(p.k), d = F.done(g.s, p, now), st = d >= 1 ? 2 : d > 0.45 ? 1 : 0, im = pic(k, st), big = p.mut.includes('giant') ? 1.4 : 1, sway = Math.round(Math.sin(t * 1.6 + i) * 0.8), iw = Math.round(28 * big), ih = Math.round(36 * big); if (im.complete && im.naturalWidth) c.drawImage(im, Math.round(x - iw / 2) + (st ? sway : 0), Math.round(y + 2 - ih), iw, ih);
      p.mut.slice(0, 5).forEach((mu, q) => { const col = mu === 'rainbow' ? `hsl(${(t * 120) % 360} 90% 70%)` : F.MUTATIONS[mu][1]; for (let z = 0; z < 3; z++) { const a = t * 1.8 + q * 1.3 + z * 2.1, px = x + Math.cos(a) * (11 + q), py = y - 16 + Math.sin(a * 1.3) * 11; box(px, py, 2, 2, col); if (z === 0) { box(px - 1, py + 0.5, 4, 1, col); } } });
      if (d < 1) { box(x - 13, y + 9, 26, 4, '#17112b'); box(x - 12, y + 10, 24, 2, '#3a3052'); box(x - 12, y + 10, 24 * d, 2, '#9be36a'); } else if (Math.sin(t * 5 + i) > 0) box(x + 9, y - 34 * big, 3, 3, '#ffd257');
      for (const o of heroes) if (!o.drawn && o.y < y + 4 && i % L.cols === L.cols - 1) draw(o);
    }
    function draw(o) { o.drawn = true; if (o.im.complete && o.im.naturalWidth) c.drawImage(o.im, Math.round(o.x - 24), Math.round(o.y - 42 - (o.walk ? Math.abs(Math.sin(t * 9 + o.x * 0.05)) * 2 : 0))); if (o.o) { const u = S.u, tx = `translate(${Math.round(o.x * u)}px, ${Math.round((o.y - 38) * u)}px) translate(-50%, -100%)`; if (o.o.at !== tx) { o.o.at = tx; o.o.tag.style.transform = tx; } } } heroes.forEach((o) => o.drawn || draw(o)); butterflies(c, S, L); frontField(c, S);
    S.parts = S.parts.filter((p) => { p.l -= dt; if (!p.im) p.vy += 120 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.im) { c.globalAlpha = Math.max(0, Math.min(1, p.l * 2)); c.drawImage(p.im, Math.round(p.x), Math.round(p.y)); c.globalAlpha = 1; } else box(p.x, p.y, 2, 2, p.c); return p.l > 0; });
  },
};
