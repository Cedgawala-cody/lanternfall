/* pets.js - the nest, the stable, and who walks or carries you. */
import { h, icon } from '../dom.js';
import { art } from '../../engine/art.js';
import { page, btn } from '../page.js';
import { duration } from '../../core/bignum.js';
import { ELEMENTS } from '../../config/balance.js';
import { gradeOf } from '../../engine/items.js';
import * as P from '../../features/pets.js';
import { fxLine } from './squad.js';
import { subnav } from '../subnav.js';
import { mountPage } from './mounts.js';

const STAGE = ['Baby', 'Grown'], stageName = (n) => STAGE[n] || `Form ${n}`;
export default {
  id: 'pets', label: 'Pets and mounts', icon: 'paw',
  mount(root, g) {
    const petBox = h('div'), mountBox = h('div'), nav = subnav([['pets', 'Pets', [petBox]], ['mounts', 'Exclusive mounts', [mountBox]]], () => both?.update()); root.append(nav.el, petBox, mountBox);
    let at = 0; const done = () => { g.sim.recompute(); g.gear(true); view.update(); };
    const pair = [0, 0];
    const view = page(petBox, g, { stamp: () => { const x = g.s.pets; return JSON.stringify([at, x.pal, x.ride, x.treats, x.eggs.map((e) => e.id), x.own.map((p) => [p.id, P.levelOf(p)])]); }, draw: ({ t, fill }) => {
      const { s } = g, x = s.pets, p = P.find(s, at) || P.find(s, x.pal), list = [...x.own].sort((a, b) => P.worth(b) - P.worth(a));
      const nest = h('section.sect', {}, h('h2', {}, `Nest: ${x.eggs.length} of ${P.PETS.eggs}`), x.eggs.length ? h('div.nest', {}, x.eggs.map((e, i) => { const d = P.petInfo(e); return h('div.eggbox', {}, art.apply(h('img', { alt: 'Egg' }), 'egg', 'egg', { c: d.art.c, c2: d.art.c2, crack: e.left < e.of * 0.2 ? 1 : 0 }), i < 3 ? h('span.small', {}, t(() => duration(Math.max(0, e.left)))) : h('span.small.dim', {}, 'Waiting'), i < 3 && fill(() => 1 - e.left / e.of, '#8ee08a')); })) : h('p.dim', {}, 'No eggs right now. Bosses and elites guard them, and the workshop can call one.'), h('p.dim.small', {}, 'Three eggs stay warm at a time, also while you are away.'));
      if (!p) return [nest];
      const d = P.petInfo(p), lv = P.levelOf(p), st = P.stageOf(p), gr = gradeOf(p.score), next = st ? (st) * P.PETS.evolve : P.PETS.ride, can = st > 0;
      return [h('div.petpage', {}, h('section.petmain', { style: { '--e': ELEMENTS[d.el].color } }, art.pet(h('img', { alt: '' }), P.petArt(p), can), h('div', {}, h('h2', {}, d.name, ' ', h('span', { style: { color: gr.color } }, gr.text)), h('p.dim', {}, `${d.kind}, level ${lv}, ${stageName(st).toLowerCase()}`), h('p', {}, fxLine(d.fx, P.petPower(p))),
          h('div', { style: { margin: '10px 0' } }, fill(() => (p.xp - P.xpAt(lv)) / (P.xpAt(lv + 1) - P.xpAt(lv)), '#8ee08a', () => `Level ${lv}`)), h('p.small.dim', {}, `${st ? 'Next form' : 'Big enough to ride'} at level ${next}. Forms never stop.`),
          h('div.row', {}, h('span.autonote.if-pets', {}, icon('auto', 18), 'Autopilot feeds them'), btn([`Feed 1`, icon('treat', 18)], () => { const r = P.feed(s, p.id); if (r === 2) { g.chimes.play('prestige'); g.toast(`${d.name} grew into a new form!`, { color: '#8ee08a' }); } done(); }, '.slim.no-pets'), btn(`Feed all (${x.treats})`, () => { const r = P.feed(s, p.id, x.treats); if (r === 2) { g.chimes.play('prestige'); g.toast(`${d.name} grew into a new form!`, { color: '#8ee08a' }); } done(); }, '.slim.no-pets'),
            btn(x.pal === p.id ? 'Walking with you' : 'Walk with me', () => { x.pal = p.id; done(); }, x.pal === p.id ? '.slim' : '.slim.go'), h('button.btn.slim', { class: `btn slim${x.ride === p.id ? '' : ' go'}`, type: 'button', disabled: !can, onclick: () => { x.ride = x.ride === p.id ? 0 : p.id; done(); } }, x.ride === p.id ? 'Get off' : can ? 'Ride' : 'Too small to ride'), x.pal !== p.id && x.ride !== p.id && btn('Send home', () => { P.letGo(s, p.id); at = 0; g.toast('It left some treats, and taught your pet a few things.'); done(); }, '.slim.quiet')))), nest),
        h('section.sect', {}, h('h2', {}, 'Breeding'), h('p.dim', {}, `Two pets of level ${P.BREED.level} or higher make an egg that takes after both, often a little better than its parents. One egg in ten is something rare. The parents stay with you.`), h('div.row.gap.breedrow', {}, ...[0, 1].map((k) => { const ok = x.own.filter((p) => P.levelOf(p) >= P.BREED.level), sel = h('select', { 'aria-label': k ? 'Second parent' : 'First parent', onchange: (e) => { pair[k] = Number(e.target.value); view.redo(); } }, h('option', { value: '0' }, ok.length ? 'Choose a pet' : 'No pet is old enough'), ok.map((p) => h('option', { value: String(p.id), selected: pair[k] === p.id }, `${P.petInfo(p).name}, ${P.petInfo(p).kind}`))), p = P.find(s, pair[k]); return h('div.breedpet', {}, p ? art.pet(h('img', { alt: '' }), P.petArt(p)) : h('span.breedgap', {}, '?'), sel); }), (() => { const a = P.find(s, pair[0]), b = P.find(s, pair[1]), n = P.breedPrice(s), go = btn([`Breed for ${n}`, icon('treat', 18)], () => { const r = P.breed(s, a, b); if (!r) return; g.chimes.play(r.rare ? 'legendary' : 'rare'); g.toast(r.rare ? 'A rare egg! Something special is growing.' : 'An egg lies in the nest.', { color: r.rare ? 'var(--gold)' : '#8ee08a' }); g.changed(true); view.redo(); }, '.go'); go.disabled = !P.canBreed(s, a, b); return go; })())),
        h('section.sect', {}, h('div.headrow', {}, h('div', {}, h('h2', {}, `Stable: ${x.own.length}`), h('p.dim.small', {}, 'Every extra pet gives +1% life and gold. A pet you ride gives 70% of its gifts and +8% attack speed on top.')), btn('Choose for me', () => { P.tend(s); done(); }, '.slim.no-pets')), h('div.stable', {}, list.map((q) => { const i = P.petInfo(q), r = gradeOf(q.score); return h('button.petcard', { type: 'button', 'aria-pressed': String(q === p), onclick: () => { at = q.id; view.update(); } }, art.pet(h('img', { alt: '' }), P.petArt(q)), h('b', {}, i.name), h('span.small', {}, h('b', { style: { color: r.color } }, r.text), ` level ${P.levelOf(q)}`), (q.id === x.pal || q.id === x.ride) && h('em', {}, q.id === x.ride && q.id === x.pal ? 'Walks and carries' : q.id === x.ride ? 'Carries you' : 'Walks')); })))];
    } });
    const steeds = mountPage(mountBox, g), both = { show(k) { nav.pick(k); }, open() { view.open(); steeds.open(); }, update() { (nav.open === 'pets' ? view : steeds).update(); } };
    return both;
  },
};
