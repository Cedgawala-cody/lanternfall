/* focusmode.js - fishing mode and mining mode: the whole screen for one thing. This file holds what both share
   (the frame, the sheets, the find card); fishing.js and mining.js next door bring the scene and the words. */
import { pause, called } from '../features/pilot.js';
import { h, text, show, icon, bar, toggle } from './dom.js';
import { page, btn } from './page.js';
import { dialog } from './overlay.js';
import { fmt, D, duration } from '../core/bignum.js';
import { heroLook } from '../config/cosmetics.js';
import { gradeTier } from './fancy.js';
import { gearScore } from '../engine/items.js';
import { art } from '../engine/art.js';
import { createWeather, weatherNow } from './weather.js';
import { biomeOf } from '../engine/sim.js';
import { Q } from './quality.js';
import { nameOf, meet } from './chat.js';
import { fishing } from './fishscene.js';
import { mining } from './minescene.js';
import { farming, clockOf } from './farmscene.js';
import * as Farm from '../features/farm.js';
import { eventAt } from '../config/events.js';

export const big = (n) => fmt(D(n));
const MODES = { harbor: fishing, mine: mining, farm: farming };
export function setupModes(g) {
  let view = null; const chat = () => document.querySelector('.chatbtn');
  const spec = () => { const s = g.s; return s.fishing.on ? MODES.harbor : s.mining.on ? MODES.mine : s.farm.on ? MODES.farm : null; };
  g.mode = {
    get el() { return view?.el || g.house?.in?.el || null; },
    /** Go and do only this. */
    start(place) {
      if (g.sim.trial?.kind === 'everyone') g.sim.endTrial(false);
      if (g.sim.duel || g.sim.raid || g.sim.trial) { g.toast('Finish the fight first.'); return; } if (g.taskbar.popped) g.taskbar.closePop(); if (g.taskbar.mini) g.toast('Make the window bigger to see it.');
      g.travel(place); g.s.fishing.on = place === 'harbor'; g.s.mining.on = place === 'mine'; g.s.farm.on = place === 'farm'; sync(); g.changed(true);
    },
    stop() { if (pause(g.sim)) g.toast(`${called(g.s)} takes the hero back there in 15 minutes. To stop it for good, remove the goal under Autopilot.`, { pic: 'auto', kind: 'pilot', ms: 6000 }); g.travel(null); sync(); },
  };
  for (const e of ['pointerdown', 'keydown']) document.addEventListener(e, () => { g.sim.hands = Date.now(); }, true);
  function sync() {
    const want = spec(); if ((view?.spec || null) === want) return; if (want) g.house?.leave();
    if (view) { const c = chat(); if (c && view.el.contains(c)) (document.querySelector('.topright') || document.body).prepend(c); g.eventView?.(null); view.close(); view = null; }
    document.body.classList.toggle('inmode', !!want); document.getElementById('full').inert = !!want;
    if (want) { view = createMode(g, want); document.body.append(view.el); const c = chat(); if (c) view.chat.append(c); g.eventView?.(view.el); view.open(); }
    g.renderer.layoutChanged();
  }
  function back() { const r = g.sim.worked; if (!r || !view || g.dark || document.hidden) return; g.sim.worked = null; if (r.seconds >= 60) view.welcome(r); }
  let beat = 0, gone = { seconds: 0, n: 0, pearls: 0, fresh: 0, best: null, gold: D(0) };                  // the garden grows whatever you do
  function garden() {
    if (g.stopped || g.s.paused || Date.now() - beat < 1000) return; beat = Date.now(); const now = clockOf(g), c0 = g.s.curios, r = Farm.tick(g.sim, now, eventAt(now, g.eventByHand)?.id); if (!r.got.length && !r.changed.length) return; g.changed();
    if (r.gap) { gone.n += r.got.length; gone.pearls += g.s.curios - c0; for (const x of r.got) { if (x.fresh) gone.fresh++; if (!gone.best || x.pearls > gone.best.pearls) gone.best = x; } r.got = []; }
    g.bus.emit('farm', r);
  }
  setInterval(() => { garden(); sync(); if (view && gone.n) { if (gone.n > 5) g.toast(`Picked while you were away: ${gone.n} crops, +${big(gone.pearls)} Curios`, { kind: 'progress', color: 'var(--gold)', ms: 7000 }); gone = { n: 0, pearls: 0, fresh: 0, best: null }; } back(); if (view && !view.chat.firstChild && chat()) view.chat.append(chat()); }, 400); sync(); back();
}

function createMode(g, spec) {
  const M = spec.rules, st = () => g.s[spec.key], coinOf = () => g.s.curios;
  const cv = h('canvas.fmcv', { 'aria-label': spec.canvas, role: 'img' }), c = cv.getContext('2d'), still = document.createElement('canvas');
  const place = h('b'), under = h('span.small'), xp = bar('#8f9cff', true), purse = h('b'), gems = h('b'), chatSpot = h('span.fmchat'), card = h('div.fmcard', { hidden: true, 'aria-live': 'polite' }), hint = h('p.fmhint'), recent = h('ol.fmrecent', { 'aria-label': 'Latest finds' }), tags = h('div.fmtags'), pop = h('div.fmpop');
  const sheet = h('section.fmsheet', { hidden: true }), nav = h('nav.fmnav', { 'aria-label': spec.name });
  const el = h(`div.fmode.fm-${spec.key}`, { role: 'region', 'aria-label': spec.name }, cv, tags, pop, h('header.fmtop', {}, h('div.fmname', {}, place, under, xp), h('div.fmcoins', {}, h('span', { title: spec.coinName }, icon(spec.coin), purse), h('span', { title: 'Gems' }, icon('gems'), gems)), chatSpot, btn('Leave', () => g.mode.stop(), '.fmout')), recent, card, hint, sheet, nav);
  const sky = createWeather(el, () => scene.u || 4, () => (spec.weather ? weatherNow(biomeOf(g.s.floor)) : 'clear'), () => ({ weather: spec.weather && g.s.settings.weather && Q.weather > 0 && !g.s.settings.reducedMotion, light: spec.weather && g.s.settings.daylight && Q.light })); el.querySelector('.weather')?.after(tags);
  const scene = { u: 4, W: 0, H: 0, t: 0, parts: [], hero: new Image(), still, g, spec, el, phone: () => document.body.classList.contains('phone') };
  let opened = '', view = null, raf = 0, last = 0, offs = [], cardTimer = 0, mates = [], key = '', closed = false;

  /* ---------- Sheets ---------- */
  const pic = (f, seen = true) => h(`img.fmpic${seen ? '' : '.unseen'}`, { alt: '', src: spec.pic(f, M.TIERS[f.tier].color) });
  const price = (n) => [icon(spec.coin, 18), h('span', {}, big(n))];
  const SHEETS = {
    tackle: [spec.words.tackle, M.TACKLE[M.TACKLE_KEYS[0]].icon, { stamp: () => JSON.stringify([st().up, st().plots?.length]), draw: ({ can }) => [h('p.dim', {}, spec.words.tackleText), ...M.TACKLE_KEYS.map((k) => { const T = M.TACKLE[k], n = st().up[k], cost = M.upCost(g.s, k); return h('div.fmrow', {}, icon(T.icon, 34), h('div', {}, h('b', {}, `${T.name} `, h('span.dim', {}, `level ${n + 1}`)), h('span.small.dim', {}, T.text(n)), h('span.small.fmnext', {}, `Next: ${T.text(n + 1)}`)), can(btn(price(cost), () => { if (M.upgrade(g.s, k)) { g.chimes.play('forge'); g.changed(); view.redo(); } }, '.go'), () => coinOf() >= cost)); }), ...(spec.extra?.(g, { can }, { price, btn, redo: () => view.redo() }) || []), !spec.noOdds && oddsList()] }],
    places: [spec.words.places, 'flag', { stamp: () => spec.placeStamp(g), draw: (kit) => spec.places(g, kit, { price, btn, redo: () => view.redo(), reset }) }],
    album: [spec.words.album, 'card', { stamp: () => JSON.stringify([albumAt, Object.keys(st().book).length, M.found(g.s, albumAt)]), draw: album }],
    shop: [spec.words.shop, 'shop', { stamp: () => JSON.stringify(st().bought), draw: ({ can }) => [h('p.dim', {}, `Everything here is paid with ${spec.coinName}, and costs more each time.`), ...M.WARE_KEYS.map((k) => { const W = M.WARES[k], cost = M.wareCost(g.s, k); return h('div.fmrow', {}, icon(W.icon, 34), h('div', {}, h('b', {}, W.name), h('span.small.dim', {}, st().bought[k] ? `Bought ${st().bought[k]} so far` : 'Not bought yet')), can(btn(price(cost), () => { const r = M.buy(g.sim, k); if (r) { g.chimes.play('rare'); g.toast(`Bought: ${r}`, { color: 'var(--gold)' }); g.changed(true); view.redo(); } }, '.go'), () => coinOf() >= cost)); })] }],
  };
  function oddsList() { const p = M.chances(g.s, g.sim.event?.luck || 0); return h('div.fmodds', {}, h('b', {}, 'Your chances now'), ...M.TIERS.map((T, i) => h('span', { style: { color: T.color } }, T.name, h('b', {}, p[i] >= 0.1 ? `${Math.round(p[i] * 100)}%` : p[i] >= 0.001 ? `${(p[i] * 100).toFixed(p[i] > 0.01 ? 1 : 2)}%` : `1 in ${big(Math.round(1 / p[i]))}`)))); }
  let albumAt = 0;
  function album() {
    const max = spec.lastPlace(g), F = st(), go = (d) => btn(d < 0 ? 'Previous' : 'Next', () => { albumAt = Math.max(0, Math.min(max, albumAt + d)); view.redo(); }, '.slim'), W = spec.placeInfo(albumAt), prev = go(-1), next = go(1); prev.disabled = albumAt <= 0; next.disabled = albumAt >= max;
    return [h('div.row.spread', {}, prev, h('div.fmmid', {}, h('b', {}, W.name), h('span.small.dim', {}, `${M.found(g.s, albumAt)} of ${M.KINDS} found`)), next), h('div.fmalbum', {}, M.SLOTS.map((t, j) => { const k = M.kind(albumAt, j), got = F.book[k.key], T = M.TIERS[t]; return h('div.fmkind', { style: { '--c': T.color } }, pic(k, !!got), h('b', {}, got ? k.name : '???'), h('span.small', { style: { color: T.color } }, T.name), h('span.small.dim', {}, got ? `${big(got[0])} caught, best ${got[1]} cm`.replace('caught', spec.words.verb) : 'Not found yet')); }))];
  }
  const tabs = Object.fromEntries(Object.entries(SHEETS).map(([id, [label, ic]]) => { const dot = h('span.dot', { hidden: true }, '!'), b = h(`button.fmtab.t-${id}`, { type: 'button', 'aria-expanded': 'false', onclick: () => pick(opened === id ? '' : id) }, icon(ic, 30), h('span', {}, label), dot); b.dot = dot; nav.append(b); return [id, b]; }));
  function pick(id) {
    opened = id; for (const k in tabs) tabs[k].setAttribute('aria-expanded', String(k === id)); show(sheet, id); toggle(el, 'sheeted', !!id); if (!id) { view = null; return; } if (id === 'album') albumAt = spec.nowPlace(g);
    const body = h('div.fmbody'); sheet.replaceChildren(h('header.row.spread', {}, h('h2', {}, SHEETS[id][0]), btn('Close', () => pick(''), '.slim')), body); view = page(body, g, SHEETS[id][2]); view.update();
  }

  /* ---------- What was found ---------- */
  function present(r) {
    if (!r || (r.small && !el.isConnected)) return; const T = r.junk ? { name: 'Treasure', color: '#ffd257' } : M.TIERS[r.tier];
    recent.prepend(h('li', { style: { '--c': T.color } }, r.junk ? icon(r.cur, 26) : pic(r), h('span', {}, h('b', {}, r.name), h('span.small', {}, r.lost ? 'got away' : r.junk ? `+${r.n}` : `+${big(r.pearls)}`)))); while (recent.children.length > 5) recent.lastChild.remove();
    const loud = !r.small && (r.fresh || r.record || r.junk || r.tier >= 2 || r.perfect || r.lost); if (!loud && spec.quiet) return;
    clearTimeout(cardTimer); card.style.setProperty('--c', T.color); card.className = `fmcard${r.lost ? ' lost' : ''}${r.tier >= 4 ? ' grand' : ''}`; show(card, true);
    card.replaceChildren(...[r.junk ? icon(r.cur, 64) : pic(r), h('div', {}, h('span.fmtier', {}, r.lost ? 'It got away!' : T.name), h('b', {}, r.name), !r.junk && !r.lost && h('span.dim', {}, `${r.cm} cm`), !r.lost && h('span.fmgot', {}, r.junk ? [icon(r.cur, 18), `+${r.n}`] : [icon(spec.coin, 18), `+${big(r.pearls)}`, r.gems > 0 && [icon('gems', 18), `+${r.gems}`]].flat().filter(Boolean)), h('div.fmflags', {}, r.fresh && h('em.new', {}, 'New!'), r.record && h('em', {}, 'Your biggest'), r.perfect && h('em.perfect', {}, 'Perfect')))].filter(Boolean)); card.classList.remove('in'); void card.offsetWidth; card.classList.add('in');
    if (!r.lost) g.chimes.play(r.tier >= 4 || r.junk ? 'legendary' : r.tier >= 2 || r.fresh ? 'rare' : 'forge'); cardTimer = setTimeout(() => show(card, false), r.tier >= 4 ? 4200 : r.fresh || r.tier === 3 ? 3000 : 1700); if (r.tier >= 3 || r.fresh) g.changed(true); else g.changed();
  }
  function float(words, x, y, cls = '') { if (g.s.settings.reducedMotion || pop.children.length > 14) return; const e = h(`b${cls}`, { style: { left: `${x}px`, top: `${y}px` } }, words); pop.append(e); setTimeout(() => e.remove(), 800); }

  /* ---------- Picture ---------- */
  function fit() {
    const w = el.clientWidth, hh = el.clientHeight; if (!w || !hh) return; const u = Math.max(2, Math.round(Math.min(hh / 205, w / 128))), W = Math.ceil(w / u), H = Math.ceil(hh / u), id = `${W}|${H}|${u}|${spec.stillKey(g)}`; if (id === key) return;
    key = id; Object.assign(scene, { u, W, H, w, h: hh }); cv.width = still.width = W; cv.height = still.height = H; spec.still(still.getContext('2d'), scene);
  }
  let wore = ''; function dress() { const look = { ...heroLook(g.s, g.sim.st.cls), weapon: { shape: '-' } }, sc = gearScore(g.s.equipped), id = JSON.stringify([look, sc]); if (id === wore) return; wore = id; art.hero(scene.hero, look, gradeTier(sc), Math.floor(sc)); }
  function people() {
    const list = (g.cloud?.talk?.around() || []).slice(0, spec.room(scene)); if (JSON.stringify(list.map((p) => [p.uid, p.name, p.gear])) === JSON.stringify(mates.map((m) => [m.p.uid, m.p.name, m.p.gear]))) return;
    mates = list.map((p) => { const im = new Image(); try { art.hero(im, { ...(p.look || {}), weapon: { shape: '-' } }, gradeTier(p.gear || 0), Math.floor(p.gear || 0)); } catch { /* without a picture they stay unseen */ } const tag = h('button.fmtag', { type: 'button', onclick: (e) => { e.stopPropagation(); meet(g, p); } }, nameOf(p)); return { p, im, tag }; }); scene.mates = mates; tags.replaceChildren(...mates.map((m) => m.tag));
  }
  function frame(now) {
    if (closed) return; raf = requestAnimationFrame(frame); if (g.dark || document.hidden || now - last < Math.max(33, Math.min(Q.frame, 120)) - 4) return; const dt = Math.min(0.2, (now - last) / 1000); last = now; scene.t += dt; fit(); if (!scene.W) return;
    c.imageSmoothingEnabled = false; c.drawImage(still, 0, 0); spec.paint(c, scene, dt, g); text(hint, spec.hint(g));
  }
  function slow() { if (closed || g.dark || document.hidden) return; dress(); people(); const s = g.s, F = st(), lv = M.levelOf(F.xp), a = M.xpAt(lv), b = M.xpAt(lv + 1); text(place, spec.title(g)); text(under, spec.under(g)); xp.set((F.xp - a) / (b - a), `${spec.name.split(' ')[0]} level ${lv}`); text(purse, big(coinOf())); text(gems, fmt(s.gems)); show(tabs.tackle.dot, M.TACKLE_KEYS.some((k) => coinOf() >= M.upCost(s, k)) && opened !== 'tackle'); show(tabs.places.dot, spec.canMove(g)); view?.update(); }
  function reset() { key = ''; scene.parts = []; fit(); }
  function press(x, y) { spec.press(g, scene, x / scene.u, y / scene.u, (w, cls) => float(w, x, y, cls), ui); }
  const ui = { pick, info(i) { const d = dialog('In this bed', h('div', {}, spec.info(g, i, { btn, close: () => d.closeNow(), seeds: () => pick('places') }))); } }; scene.say = (w, cls, p) => float(w, p.x * scene.u, p.y * scene.u, cls);
  cv.addEventListener('pointerdown', (e) => { const r = cv.getBoundingClientRect(); press(e.clientX - r.left, e.clientY - r.top); });
  const keys = (e) => { if (e.repeat || e.code !== 'Space' || e.target.closest?.('input, textarea, select, button') || document.querySelector('dialog[open]') || g.dark) return; e.preventDefault(); e.stopImmediatePropagation(); spec.key_(g, scene, (w, cls) => float(w, scene.w * 0.6, scene.h * 0.45, cls), ui); };
  return {
    el, spec, chat: chatSpot,
    open() { addEventListener('keydown', keys, true); offs = [...spec.listen(g, scene, present), () => removeEventListener('keydown', keys, true)]; const beat = setInterval(slow, 300); offs.push(() => clearInterval(beat)); slow(); sky.play(); raf = requestAnimationFrame(frame); },
    close() { closed = true; cancelAnimationFrame(raf); sky.stop(); offs.forEach((f) => f?.()); clearTimeout(cardTimer); el.remove(); },
    welcome(r) { dialog('Welcome back', [h('p.dim', { style: { 'margin-bottom': '14px' } }, `You were away for ${duration(r.seconds)}. ${spec.awayWords}`), h('dl.kv', {}, [[spec.words.count, fmt(r.n)], [spec.coinName, `+${big(r.pearls)}`], ['Gold', `+${fmt(r.gold)}`], ['New kinds', fmt(r.fresh)], r.depth !== undefined && ['Metres deeper', fmt(r.depth)], r.best && ['Best find', r.best.name]].filter(Boolean).flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, String(v))]))], [{ label: 'Carry on', kind: 'go' }]); },
  };
}
