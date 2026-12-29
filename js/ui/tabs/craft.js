/* craft.js - gathering and the workshop. */
import { h, icon } from '../dom.js';
import { page, btn } from '../page.js';
import { fmt } from '../../core/bignum.js';
import * as C from '../../features/craft.js';
import * as Farm from '../../features/farm.js';
import { BUFFS } from '../../config/buffs.js';

export default {
  id: 'craft', label: 'Workshop', icon: 'hammer',
  mount(root, g) {
    const view = page(root, g, { stamp: () => JSON.stringify([g.s.farm.cooked, g.s.craft.focus, g.s.craft.made, C.hands(g.s), C.JOB_KEYS.map((k) => C.jobLevel(g.s.craft.job[k])), g.s.auto.on, g.s.auto.craft]), draw: ({ t, can, fill }) => {
      const { s } = g, crew = C.crew(s);
      return [g.s.auto.on && g.s.auto.craft && h('p.autonote', {}, icon('auto', 18), 'Autopilot makes things whenever materials pile up.'),
        h('div.headrow', {}, h('div', {}, h('h2', {}, `${C.hands(s)} pairs of hands`), h('p.dim.small', {}, 'You, your party, some friends and some of your guild gather all the time, also while you are away. Pick a job to send most of them there.')), s.craft.focus && btn('Share the work evenly', () => { s.craft.focus = ''; g.changed(); view.update(); }, '.slim')),
        h('div.jobs', {}, C.JOB_KEYS.map((k) => { const lv = C.jobLevel(s.craft.job[k]); return h('button.job', { type: 'button', 'aria-pressed': String(s.craft.focus === k), onclick: () => { s.craft.focus = s.craft.focus === k ? '' : k; g.changed(); view.update(); } }, icon(k, 56), h('b', {}, C.JOBS[k].name), h('span.count', {}, t(() => fmt(Math.floor(s.craft.mat[k])))), h('span.small', {}, C.JOBS[k].mat), h('span.small.dim', {}, `${crew[k]} working, ${C.rate(s, k, crew[k]).toFixed(1)} a minute`), fill(() => (s.craft.job[k] - C.jobXpAt(lv)) / (C.jobXpAt(lv + 1) - C.jobXpAt(lv)), '#8ee08a', () => `Level ${lv}`)); })),
        h('section.sect', {}, h('h2', {}, 'Kitchen'), h('p.dim', {}, 'Long boosts from your fish, herbs and crops. You have ', t(() => fmt(Math.floor(g.s.farm.pantry)), 'b'), ' fresh crops from the garden and ', t(() => fmt(Math.floor(g.s.craft.mat.fish)), 'b'), ' Silver Fish.'), h('div.recipes', {}, Farm.DISHES.map((d, i) => { const cost = Farm.dishCost(s, i), min = Farm.dishMinutes(s, i), p = d[4] ? 2 : 1, what = d[1] === '*' ? 'All four boosts at once, extra strong' : BUFFS[d[1]].text(p); return h('div.recipe', {}, icon(['fish', 'clover', 'mug', 'star', 'mug', 'fish', 'crown'][i], 48), h('div', {}, h('b', {}, d[0]), h('p.small', {}, `${what}, ${min} minutes`), h('div.row.small', {}, Object.entries(cost).map(([k, n]) => h('span.coin', {}, icon({ pantry: 'clover' }[k] || k, 16), n)), h('span.dim', {}, `skill ${Farm.dishLevel(s, i)}`))), can(btn('Cook', () => { const n = Farm.cook(s, i, (k, q, m, w) => g.sim.gainBuff(k, q, m, w)); if (n) { g.chimes.play('rare'); g.toast(`${n} eaten. ${what}`); g.changed(true); view.update(); } }, '.go.slim'), () => Farm.canCook(s, i))); }))),
        h('section.sect', {}, h('h2', {}, 'Make something'), h('p.dim', {}, 'The more often you make a thing, the better it turns out, and the more it takes.'), h('div.recipes', {}, C.RECIPE_KEYS.map((k) => { const R = C.RECIPES[k], cost = C.costOf(s, k); return h('div.recipe', {}, icon(R.icon, 48), h('div', {}, h('b', {}, R.name), h('p.small', {}, R.text), h('div.row.small', {}, Object.entries(cost).map(([m, n]) => h('span.coin', { title: C.JOBS[m].mat }, icon(m, 16), n)), h('span.dim', {}, `skill ${C.madeLevel(s, k)}`))), can(btn('Make', () => { const r = C.craft(g.sim, k); if (r) { g.chimes.play('forge'); g.toast(r); g.gear(true); view.update(); } }, '.go.slim'), () => C.canCraft(s, k))); })))];
    } });
    return view;
  },
};
