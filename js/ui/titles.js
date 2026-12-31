/* titles.js - the title plate above the hero, and the page where you choose one. */
import { guildLine, badgeOf } from './crest.js';
import { paintName } from './paint.js';
import { colours } from '../online/talk.js';
import { tierOf, tierPaint } from '../config/nametier.js';
import { NAMES } from '../config/exclusive.js';
import { h, text, bar, icon, show } from './dom.js';
import { art } from '../engine/art.js';
import { gradeOf } from '../engine/items.js';
import { gradeClass } from './fancy.js';
import { subnav } from './subnav.js';
import { fmt } from '../core/bignum.js';
import { TITLES, TITLE_KEYS, goal, rankOf, titleOf, wornAll, wearTitle, titleId, titlesFx, titlePlaces, placePrice, buyPlace, fxText, foundTitle, findTitle, FOUND } from '../config/titles.js';
import { AFFIXES, AFFIX_KEYS } from '../config/balance.js';

/** A framed title: ornament, words, mirrored ornament, with a gem on top from rank 3. */
export function plate(t) {
  const side = (cls) => art.apply(h('img.' + cls, { alt: '' }), 'flourish', String(t.tier), t.seed ? { color: t.color, color2: t.color2, seed: t.seed } : { color: t.color, turn: t.turn });
  return h(`span.plate.pt${t.tier}`, { style: { '--c': t.color, '--turn': `${t.turn}deg` } }, side('pl-l'), h('span.pw', {}, h('b', { 'data-t': t.text }, t.text)), side('pl-r'));
}
/** Several titles in one stack: the main one at the bottom, up to two more above it. */
export const plates = (l) => h('div.platestack', {}, l.slice(0, 3).map((t, i) => { const p = plate(t); if (i) p.classList.add('sub'); return p; }).reverse());
/** Fields to choose the bonuses of a handwritten title. read() gives { attackKey: number } without the empty ones. */
export function fxEditor() {
  const f = Object.fromEntries(AFFIX_KEYS.map((k) => [k, h('input', { type: 'number', step: 'any', min: '-90', max: '1000000', placeholder: '0', 'aria-label': AFFIXES[k].name })]));
  const el = h('div.fxedit', {}, AFFIX_KEYS.map((k) => h('label', {}, h('span', {}, AFFIXES[k].name), h('span.fxin', {}, f[k], '%')))); return { el, read: () => Object.fromEntries(AFFIX_KEYS.filter((k) => Number(f[k].value)).map((k) => [k, Number(f[k].value)])), clear: () => { for (const k in f) f[k].value = ''; } };
}
/** The sign above the hero. Click it to change it. */
export function createSign(g, heroImg) {
  const slot = h('div'), name = h('div.pname'), guild = h('div'), el = h('button.herosign', { type: 'button', title: 'Change your name or title', onclick: () => g.renderer.open('titles') }, slot, name, guild);
  let drawn = '';
  /* Sit just above whatever is on the hero's head: find the first painted row of the picture. */
  heroImg.addEventListener('load', () => {
    const c = document.createElement('canvas'), n = c.width = c.height = heroImg.naturalWidth || 48, x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(heroImg, 0, 0);
    let row = 0;
    try { const d = x.getImageData(Math.floor(n * 0.3), 0, Math.ceil(n * 0.5), n).data, w = Math.ceil(n * 0.5) * 4; while (row < n && !d.subarray(row * w, (row + 1) * w).some((v, i) => i % 4 === 3 && v > 40)) row++; } catch { row = 0; }
    el.style.setProperty('--head', row / n);
  });
  return { el, update() {
    const all = wornAll(g.s), gu = badgeOf(g), paint = (g.cloud?.owner && colours(g.s.settings.paint)) || tierPaint(tierOf(g.s)), key = `${all.slice(0, 3).map((t) => `${t.id}${t.n}${t.text}`).join()}|${g.s.title.name}|${JSON.stringify(paint)}|${gu ? gu.name + gu.color + gu.emblem : ''}`;
    if (key === drawn) return;
    drawn = key; slot.replaceChildren(...(all.length ? [plates(all)] : [])); text(name, g.s.title.name); paintName(name, paint); guild.replaceChildren(...[guildLine(gu)].filter(Boolean));
  } };
}

export default {
  id: 'titles', label: 'Titles', icon: 'crown',
  mount(root, g) {
    const now = h('div.titlenow'), list = h('div.titlelist');
    const name = h('input', { type: 'text', maxlength: '20', 'aria-label': 'Your name', value: g.s.title.name });
    const save = () => { g.s.title.name = name.value.trim().slice(0, 20) || 'Lamplighter'; name.value = g.s.title.name; g.changed(true); redraw(); };
    name.addEventListener('change', save); name.addEventListener('keydown', (e) => { if (e.key === 'Enter') name.blur(); });
    const after = () => { g.sim.recompute(); g.chimes.play('rare'); g.changed(true); redraw(); }, choose = (v) => () => { g.s.title.pick = v; g.s.title.more = []; after(); }, wear = (id) => () => { const out = wearTitle(g.s, id); if (out) g.toast(`\u201c${out.text}\u201d made room. Buy another place to wear more at once.`); after(); };
    const total = h('p.titlefx'), room = h('button.btn.slim', { type: 'button', onclick: () => { if (buyPlace(g.s)) { g.toast(`You can now wear ${titlePlaces(g.s)} titles at once`, { color: 'var(--gold)' }); after(); } } }), places = h('span.dim');
    const auto = h('button.btn.slim', { type: 'button', onclick: choose('auto') }, 'Wear my strongest'), none = h('button.btn.slim.quiet', { type: 'button', onclick: choose('none') }, 'Take all off');
    let shown = FOUND.page;
    const grid = h('div.foundgrid'), count = h('p.dim.small'), more = h('button.btn', { type: 'button', onclick: () => { shown += FOUND.page; redraw(); } }, 'Show more');
    const paint = h('button.btn.go', { type: 'button', onclick: () => { if (g.s.gems < FOUND.gems) return; g.s.gems -= FOUND.gems; const t = findTitle(g.s); if (g.s.title.pick !== 'auto') wearTitle(g.s, `f:${t.seed}`, true); g.toast(`The sign painter gives you: ${t.text} (${fxText(t.fx)})`, { color: t.color, ms: 7000 }); after(); g.chimes.play('summon'); } }, 'Commission a title', h('span.price', {}, icon('gems', 18), String(FOUND.gems)));
    const foundBox = h('div', {}, h('div.headrow', {}, h('div', {}, h('h2', {}, 'One of a kind'), count), paint), grid, h('div.row', { style: { 'justify-content': 'center', 'margin-top': '12px' } }, more));
    const nav = subnav([['earned', 'Earned', [list]], ['found', 'One of a kind', [foundBox]]]);
    root.append(h('div.headrow', {}, h('div', {}, h('h2', {}, 'Name and title'), h('p.dim.small', {}, 'Wear several at once. Every title you wear makes you stronger. The first three show above your head.')), h('div.row', {}, none, auto)),
      h('div.well.titletop', {}, now, h('div.titleside', {}, h('label.row', {}, 'Your name', name), h('div.row.gap', {}, places, room), total)), nav.el, list, foundBox);
    let drawn = '';
    const redraw = () => { drawn = ''; view.update(); };
    const view = {
      open() { drawn = ''; name.value = g.s.title.name; },
      update() {
        paint.disabled = g.s.gems < FOUND.gems; room.disabled = g.s.gems < placePrice(g.s);
        const { s } = g, ranks = TITLE_KEYS.map((id) => rankOf(s, id)), key = JSON.stringify([s.names, shown, ranks, s.title, s.cls.seed, TITLE_KEYS.map((id) => fmt(TITLES[id].value(s)))]);
        if (key === drawn) return;
        drawn = key;
        const all = wornAll(s), on = new Set(all.map(titleId)), fx = titlesFx(s); text(places, `Wearing ${all.length} of ${titlePlaces(s)}`); room.replaceChildren('One more place', h('span.price', {}, icon('gems', 18), fmt(placePrice(s)))); text(total, all.length ? `Together: ${fxText(fx)}` : 'No bonuses while you wear no title.');
        now.replaceChildren(all.length ? h('div.platestack.all', {}, all.map((t) => h('button.titlepick', { type: 'button', title: `Take off ${t.text}`, onclick: wear(titleId(t)) }, plate(t), h('span.small.good_', {}, fxText(t.fx))))) : h('span.dim', {}, 'No title'), paintName(h('div.pname', {}, s.title.name), (g.cloud?.owner && colours(s.settings.paint)) || tierPaint(tierOf(s))), h('p.dim.small', { style: { 'margin-top': '6px' } }, 'The colours of your name grow with your deepest floor (left half) and the grade of your gear (right half).'), ...(s.names.own.length ? [h('div.row.gap.namepick', {}, h('span.small', {}, 'Name colour'), [['', { name: 'Earned' }], ...s.names.own.map((k) => [k, NAMES[k]])].map(([k, n]) => h('button.btn.slim', { type: 'button', 'aria-pressed': String(s.names.on === k), onclick: () => { s.names.on = k; g.changed(true); view.update(); } }, k ? paintName(h('span', {}, n.name), n) : n.name)))] : []));
        text(count, s.title.found.length ? `${s.title.found.length} found. Bosses leave them behind now and then, and so do raids. No two are alike.` : 'Bosses leave these behind now and then, and so do raids. Or pay the sign painter for one. No two are alike.');
        show(more, s.title.found.length > shown);
        grid.replaceChildren(...s.title.found.slice(0, shown).map((f) => { const x = foundTitle(f), gr = gradeOf(f.r); return h('button.titlepick', { type: 'button', 'aria-pressed': String(on.has(`f:${f.s}`)), title: `${on.has(`f:${f.s}`) ? 'Take off' : 'Wear'} ${x.text}`, onclick: wear(`f:${f.s}`) }, h('span.platefx', {}, plate(x), h('span.small.good_', {}, fxText(x.fx))), h('b.gr' + gradeClass(f.r), { style: { color: gr.color } }, gr.text)); }));
        auto.classList.toggle('go', s.title.pick === 'auto');
        list.replaceChildren(...TITLE_KEYS.map((id, i) => {
          const n = ranks[i], d = TITLES[id], next = titleOf(s, id, n + 1), v = d.value(s), b = bar(d.color, true);
          b.set(Math.min(1, v / goal(id, n + 1)), `${fmt(Math.floor(v))} / ${fmt(goal(id, n + 1))}`);
          return h('section.titlefam', {}, h('div.row.spread', {}, h('h3', {}, d.feat), h('span.dim.small', {}, `Rank ${n}`)),
            n > 0 && h('div.row', {}, Array.from({ length: Math.min(n, 8) }, (_, k) => { const x = titleOf(s, id, n - k); return h('button.titlepick', { type: 'button', 'aria-pressed': String(on.has(`${id}:${x.n}`)), title: `${on.has(`${id}:${x.n}`) ? 'Take off' : 'Wear'} ${x.text}`, onclick: wear(`${id}:${x.n}`) }, h('span.platefx', {}, plate(x), h('span.small.good_', {}, fxText(x.fx)))); })),
            h('p.dim.small', { style: { 'margin-top': 'auto' } }, 'Next: ', h('b', {}, next.text), `, ${fxText(next.fx)}`), b);
        }));
      },
    };
    return view;
  },
};
