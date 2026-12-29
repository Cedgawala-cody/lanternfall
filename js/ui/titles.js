/* titles.js - the title plate above the hero, and the page where you choose one. */
import { paintName } from './paint.js';
import { colours } from '../online/talk.js';
import { tierOf, tierPaint } from '../config/nametier.js';
import { h, text, bar, icon, show } from './dom.js';
import { art } from '../engine/art.js';
import { gradeOf } from '../engine/items.js';
import { gradeClass } from './fancy.js';
import { subnav } from './subnav.js';
import { fmt } from '../core/bignum.js';
import { TITLES, TITLE_KEYS, goal, rankOf, titleOf, worn, foundTitle, findTitle, FOUND } from '../config/titles.js';

/** A framed title: ornament, words, mirrored ornament, with a gem on top from rank 3. */
export function plate(t) {
  const side = (cls) => art.apply(h('img.' + cls, { alt: '' }), 'flourish', String(t.tier), t.seed ? { color: t.color, color2: t.color2, seed: t.seed } : { color: t.color, turn: t.turn });
  return h(`span.plate.pt${t.tier}`, { style: { '--c': t.color, '--turn': `${t.turn}deg` } }, side('pl-l'), h('span.pw', {}, h('b', { 'data-t': t.text }, t.text)), side('pl-r'));
}
/** The sign above the hero. Click it to change it. */
export function createSign(g, heroImg) {
  const slot = h('div'), name = h('div.pname'), el = h('button.herosign', { type: 'button', title: 'Change your name or title', onclick: () => g.renderer.open('titles') }, slot, name);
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
    const t = worn(g.s), paint = (g.cloud?.owner && colours(g.s.settings.paint)) || tierPaint(tierOf(g.s)), key = `${t?.id}${t?.n}${t?.text}|${g.s.title.name}|${JSON.stringify(paint)}`;
    if (key === drawn) return;
    drawn = key; slot.replaceChildren(...(t ? [plate(t)] : [])); text(name, g.s.title.name); paintName(name, paint);
  } };
}

export default {
  id: 'titles', label: 'Titles', icon: 'crown',
  mount(root, g) {
    const now = h('div.titlenow'), list = h('div.titlelist');
    const name = h('input', { type: 'text', maxlength: '20', 'aria-label': 'Your name', value: g.s.title.name });
    const save = () => { g.s.title.name = name.value.trim().slice(0, 20) || 'Lamplighter'; name.value = g.s.title.name; g.changed(true); redraw(); };
    name.addEventListener('change', save); name.addEventListener('keydown', (e) => { if (e.key === 'Enter') name.blur(); });
    const choose = (v) => () => { g.s.title.pick = v; g.chimes.play('rare'); g.changed(true); redraw(); };
    const auto = h('button.btn.slim', { type: 'button', onclick: choose('auto') }, 'Always wear my highest'), none = h('button.btn.slim.quiet', { type: 'button', onclick: choose('none') }, 'No title');
    let shown = FOUND.page;
    const grid = h('div.foundgrid'), count = h('p.dim.small'), more = h('button.btn', { type: 'button', onclick: () => { shown += FOUND.page; redraw(); } }, 'Show more');
    const paint = h('button.btn.go', { type: 'button', onclick: () => { if (g.s.gems < FOUND.gems) return; g.s.gems -= FOUND.gems; const t = findTitle(g.s); g.s.title.pick = `f:${t.seed}`; g.chimes.play('summon'); g.toast(`The sign painter gives you: ${t.text}`, { color: t.color }); g.changed(true); redraw(); } }, 'Commission a title', h('span.price', {}, icon('gems', 18), String(FOUND.gems)));
    const foundBox = h('div', {}, h('div.headrow', {}, h('div', {}, h('h2', {}, 'One of a kind'), count), paint), grid, h('div.row', { style: { 'justify-content': 'center', 'margin-top': '12px' } }, more));
    const nav = subnav([['earned', 'Earned', [list]], ['found', 'One of a kind', [foundBox]]]);
    root.append(h('div.headrow', {}, h('div', {}, h('h2', {}, 'Name and title'), h('p.dim.small', {}, 'Shown above your head. Titles are earned by playing, and every family goes on forever.')), h('div.row', {}, none, auto)),
      h('div.well.titletop', {}, now, h('label.row', {}, 'Your name', name)), nav.el, list, foundBox);
    let drawn = '';
    const redraw = () => { drawn = ''; view.update(); };
    const view = {
      open() { drawn = ''; name.value = g.s.title.name; },
      update() {
        paint.disabled = g.s.gems < FOUND.gems;
        const { s } = g, ranks = TITLE_KEYS.map((id) => rankOf(s, id)), key = JSON.stringify([shown, ranks, s.title, s.cls.seed, TITLE_KEYS.map((id) => fmt(TITLES[id].value(s)))]);
        if (key === drawn) return;
        drawn = key;
        const t = worn(s), on = t && `${t.id}:${t.n}`;
        now.replaceChildren(t ? plate(t) : h('span.dim', {}, 'No title'), paintName(h('div.pname', {}, s.title.name), (g.cloud?.owner && colours(s.settings.paint)) || tierPaint(tierOf(s))), h('p.dim.small', { style: { 'margin-top': '6px' } }, 'The colours of your name grow with your deepest floor (left half) and the grade of your gear (right half).'));
        text(count, s.title.found.length ? `${s.title.found.length} found. Bosses leave them behind now and then, and so do raids. No two are alike.` : 'Bosses leave these behind now and then, and so do raids. Or pay the sign painter for one. No two are alike.');
        show(more, s.title.found.length > shown);
        grid.replaceChildren(...s.title.found.slice(0, shown).map((f) => { const x = foundTitle(f), gr = gradeOf(f.r); return h('button.titlepick', { type: 'button', 'aria-pressed': String(s.title.pick === `f:${f.s}`), title: `Wear ${x.text}`, onclick: choose(`f:${f.s}`) }, plate(x), h('b.gr' + gradeClass(f.r), { style: { color: gr.color } }, gr.text)); }));
        auto.classList.toggle('go', s.title.pick === 'auto');
        list.replaceChildren(...TITLE_KEYS.map((id, i) => {
          const n = ranks[i], d = TITLES[id], next = titleOf(s, id, n + 1), v = d.value(s), b = bar(d.color, true);
          b.set(Math.min(1, v / goal(id, n + 1)), `${fmt(Math.floor(v))} / ${fmt(goal(id, n + 1))}`);
          return h('section.titlefam', {}, h('div.row.spread', {}, h('h3', {}, d.feat), h('span.dim.small', {}, `Rank ${n}`)),
            n > 0 && h('div.row', {}, Array.from({ length: Math.min(n, 8) }, (_, k) => { const x = titleOf(s, id, n - k); return h('button.titlepick', { type: 'button', 'aria-pressed': String(on === `${id}:${x.n}`), title: `Wear ${x.text}`, onclick: choose(`${id}:${x.n}`) }, plate(x)); })),
            h('p.dim.small', { style: { 'margin-top': 'auto' } }, 'Next: ', h('b', {}, next.text)), b);
        }));
      },
    };
    return view;
  },
};
