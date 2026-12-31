/* loot.js - the card that shows what was just found: pictures of the gear, and what else came in. One card at a time;
   what is found while it rests is gathered for the next one, so it never sits on the screen for long. */
import { h, icon } from './dom.js';
import { art } from '../engine/art.js';
import { fmt } from '../core/bignum.js';
import { rarity } from '../config/balance.js';
import { itemName, grade, gradeScore } from '../engine/items.js';
import { TIMES } from './overlay.js';
import { CURRENCIES } from '../config/shops.js';

const STAY_ = 4500, REST = 15e3, SOON = 6e3, TILES = 5;
const PURSE = { gems: (s) => s.gems, comets: (s) => s.wish.comets, keys: (s) => s.keys, chimes: (s) => s.chimes, scales: (s) => s.scales, bridles: (s) => s.mounts.bridles };
const NAME = (k) => CURRENCIES[k]?.name || 'Golden Horseshoes';
export function setupLoot(g) {
  let STAY = STAY_; let found = [], extra = [], from = null, state = null, card = null, off = 0, rest = 0, foe = null, wait = 0;
  const purse = () => Object.fromEntries(Object.entries(PURSE).map(([k, f]) => [k, f(g.s)])), mode = () => (g.s.settings.notices ? g.s.settings.lootPops : 'off');
  let got = {}, hot = 0;
  const forget = () => { found = []; extra = []; foe = null; got = {}; from = purse(); state = g.s; };
  /* Only what arrives together with a find counts as part of it, not presents or shopping in between. */
  setInterval(() => { const now = purse(); if (hot && state === g.s) for (const k in now) if (now[k] > from[k]) got[k] = (got[k] || 0) + now[k] - from[k]; if (state !== g.s) got = {}; hot = 0; from = now; }, 300);
  const worth = (x) => x.item.rar * 10 + gradeScore(x.item) + (x.fate === 'equipped' ? 100 : 0);
  function show() {
    STAY = STAY_ * (TIMES[g.s.settings.toastTime] || 1);
    clearTimeout(wait); wait = 0; if (g.dark || document.hidden || g.taskbar?.mini || state !== g.s || document.querySelector('.cinema, .gate')) return forget();
    const list = [...found].sort((a, b) => worth(b) - worth(a)), top = list[0], more = Object.entries(got);
    if (!top && !extra.length && !foe) return forget();
    const r = top && rarity(top.item.rar), tiles = [...extra.map((x) => h('span.lt', { style: { '--c': x.color }, title: x.name }, x.pic())), ...list.map(({ item, fate }) => { const im = h('img', { alt: '' }); art.item(im, item); return h(`span.lt${fate === 'equipped' ? '.on' : ''}`, { style: { '--c': rarity(item.rar).color }, title: itemName(item) }, im, h('i', {}, grade(item).text)); })];
    const name = extra[0]?.name || (top ? itemName(top.item) : `${foe} defeated`), under = extra[0] ? extra[0].text : top ? `${r.name}, grade ${grade(top.item).text}${top.fate === 'equipped' ? '. Now worn' : top.fate === 'salvaged' ? '. Turned to dust' : ''}` : 'Boss reward';
    const el = h('div.toast.lootcard', { style: { '--c': extra[0]?.color || r?.color || 'var(--gold)', '--ms': `${STAY}ms` }, role: 'status', onclick: () => { close(); if (top) g.renderer.open('loadout'); } },
      h('div.loothead', {}, h('b', {}, name), h('span', {}, under)), tiles.length > 0 && h('div.lts', {}, tiles.slice(0, TILES), tiles.length > TILES && h('span.ltmore', {}, `+${tiles.length - TILES}`)),
      more.length > 0 && h('div.ltgain', {}, more.map(([k, n]) => h('span', { title: NAME(k) }, icon(k, 20), `+${fmt(n)}`))));
    card?.remove(); card = el; const box = document.getElementById('toasts'); box.append(el); clearTimeout(off); off = setTimeout(close, STAY); rest = Date.now() + STAY; forget();
  }
  const close = () => { card?.remove(); card = null; clearTimeout(off); };
  /** Something came in. A short moment is left for what falls together with it. */
  const soon = (great) => { const at = Math.max(700, rest + (great ? SOON : REST) - STAY - Date.now()); if (!wait) wait = setTimeout(show, at); else if (great && at <= 700) { clearTimeout(wait); wait = setTimeout(show, 700); } };
  const add = (x) => { if (mode() === 'off') return; extra.unshift(x); extra.length = Math.min(3, extra.length); soon(true); };
  g.bus.on('drop', ({ item, fate }) => {
    if (g.bus.quiet || mode() === 'off') return; const good = fate === 'equipped' || item.rar >= 4; if (mode() === 'best' && !good) return;
    if (fate === 'salvaged' && item.rar < 3) return; found.push({ item, fate }); if (found.length > 24) found = found.sort((a, b) => worth(b) - worth(a)).slice(0, 16); if (good || item.rar >= 2) soon(good && item.rar >= 4);
  });
  g.bus.on('kill', (e) => { if (g.bus.quiet || !e.boss || e.trial || mode() !== 'all') return; foe = e.name; hot = 1; soon(false); });
  g.bus.on('card', (c) => { if (!g.bus.quiet && !c.boss) add({ name: `${c.name} Card`, text: 'A monster card for your gear', color: c.color, pic: () => { const im = h('img', { alt: '' }); art.applyEnemy(im, { name: c.name, art: c.art, color: c.color }); return im; } }); });
  g.bus.on('egg', () => { if (!g.bus.quiet) add({ name: 'An egg', text: 'It will hatch by itself', color: '#8ee08a', pic: () => icon('egg') }); });
  forget();
}
