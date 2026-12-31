/* squad.js - the five heroes who fight with you, everyone you have met, and saved builds. */
import { h, icon } from '../dom.js';
import { art } from '../../engine/art.js';
import { page, btn } from '../page.js';
import { subnav } from '../subnav.js';
import { dialog } from '../overlay.js';
import { fmt, duration } from '../../core/bignum.js';
import { AFFIXES, ELEMENTS } from '../../config/balance.js';
import * as H from '../../features/heroes.js';
import { giveGift } from '../../features/bonds.js';
import { savePreset, loadPreset, MAX } from '../../features/presets.js';

export const stars = (n, color = H.STAR_COLOR[n]) => h('span.st', { style: { color }, 'aria-label': `${n} stars` }, '\u2605'.repeat(n));
export const fxLine = (fx, m = 1) => Object.entries(fx).map(([k, v]) => `${v * m > 0 ? '+' : ''}${Math.round(v * m * 10) / 10}% ${AFFIXES[k].name.toLowerCase()}`).join(', ');
export function heroDetail(g, id, after = () => {}) {
  const d = H.heroInfo(id), own = g.s.heroes.own[id], E = ELEMENTS[d.el], R = H.ROLES[d.role];
  const done = () => { g.sim.recompute(); g.gear(true); after(); };
  dialog(d.name, h('div.herosheet', { style: { '--c': H.STAR_COLOR[d.stars], '--e': E.color } }, h('div.splash', {}, art.bust(h('img', { alt: '' }), d)), h('div', {},
    h('div', {}, stars(d.stars), ' ', d.title), h('p.quote', {}, `\u201c${d.line}\u201d`),
    h('dl.kv', {}, h('dt', {}, 'Element'), h('dd', { style: { color: E.color } }, E.name), h('dt', {}, 'Role'), h('dd', {}, `${R.name}, ${R.text}`), h('dt', {}, 'While in the team'), h('dd', {}, fxLine(d.fx)), h('dt', {}, `Burst: ${d.burst.name}`), h('dd', {}, `${Math.round(d.burst.power * 100)}% attack every ${d.burst.cd}s${d.heal ? ', restores 30% life' : ''}`), own && h('dt', {}, 'Level this run'), own && h('dd', {}, own.lv), own && h('dt', {}, 'Bond'), own && h('dd', {}, `${H.bondOf(own)} (+${H.bondOf(own) * 2}% power)`)),
    own && h('div.flames', {}, h('b', {}, `Flame ${own.f}`), h('p.dim.small', {}, 'Meeting the same hero again raises the flame: +18% power each time, without limit.'), H.FLAMES.slice(1).map((t, i) => h('div', { class: i < own.f ? 'on' : '' }, h('i', {}, i + 1), t))))),
  [own && { label: ['Give a gift', icon('gift', 18), g.s.gifts], run: () => { const t = giveGift(g.s, id); g.toast(t || 'You have no gifts. The workshop can make some.'); done(); } }, own && { label: g.s.heroes.line.includes(id) ? 'Take out of the team' : 'Put in the team', run: () => { H.toggleHero(g.s, id); done(); } }, { label: 'Close', kind: 'go' }].filter(Boolean));
}
export default {
  id: 'squad', label: 'Squad', icon: 'shirt',
  mount(root, g) {
    const done = () => { g.sim.recompute(); g.gear(true); };
    const a = h('div'), b = h('div'), c = h('div'), top = h('div', {}, a, h('details.fold', {}, h('summary', {}, 'Saved builds'), c)); let shown = 60;
    const nav = subnav([['line', 'Line-up', [top]], ['all', 'Everyone', [b]]], () => view?.update()); root.append(nav.el, top, b);
    const line = page(a, g, { stamp: () => JSON.stringify([g.s.heroes.line, g.s.heroes.line.map((id) => [g.s.heroes.own[id].f, H.bondOf(g.s.heroes.own[id])]), g.s.gifts]), draw: ({ t, can }) => {
      const { s } = g, kin = H.kindred(s.heroes.line);
      return [h('div.headrow', {}, h('div', {}, h('h2', {}, 'Your line-up'), h('p.dim.small', {}, 'Levels cost gold and lift the attack of the whole team, you included. They start over when you ascend; flames and bonds stay for good.')), h('span.autonote.if-heroes', {}, icon('auto', 18), 'Autopilot does the levelling'), h('div.row.no-heroes', {}, btn('Level up all', () => { H.levelSquad(g.s); done(); }, '.slim'), btn('Best five', () => { H.bestLine(g.s); done(); }, '.go.slim'))),
        h('div.lineup', {}, Array.from({ length: H.HERO_RULES.size }, (_, i) => { const id = s.heroes.line[i]; if (!id) return h('button.big none', { class: 'bigcard none', type: 'button', onclick: () => g.renderer.open('summon') }, h('span', {}, '+'), 'Summon a hero');
          const d = H.heroInfo(id), own = s.heroes.own[id];
          return h('div.bigcard', { style: { '--c': H.STAR_COLOR[d.stars], '--e': ELEMENTS[d.el].color } }, h('button.splash', { type: 'button', title: 'Details', onclick: () => heroDetail(g, id) }, art.bust(h('img', { alt: '' }), d)), h('b', {}, d.name), stars(d.stars), h('div.small', {}, h('span', { style: { color: ELEMENTS[d.el].color } }, ELEMENTS[d.el].name), `, ${H.ROLES[d.role].name}`), h('div.small', {}, h('b', {}, t(() => `Level ${s.heroes.own[id].lv}`)), h('br'), `Flame ${own.f}, bond ${H.bondOf(own)}`), can(btn([icon('gold', 16), t(() => fmt(H.levelCost(s.heroes.own[id].lv)))], () => { if (H.levelHero(g.s, id)) { done(); g.chimes.play('forge'); } }, '.slim.go.no-heroes'), () => s.gold.gte(H.levelCost(s.heroes.own[id].lv)))); })),
        h('section.sect', {}, h('h2', {}, 'Team bonuses'), kin.length ? h('ul.plain', {}, kin.map((k) => h('li', { style: k.el ? { color: ELEMENTS[k.el].color } : {} }, k.text))) : h('p.dim', {}, 'Bring two or more heroes of one element, or four different ones.'))];
    } });
    const all = page(b, g, { stamp: () => JSON.stringify([g.s.heroes.line, Object.keys(g.s.heroes.own).length, g.s.wish.pulls, shown]), draw: () => {
      const { s } = g, ids = H.ranked(s);
      return [h('p.dim', {}, `${ids.length} heroes met. There is no last one. Strongest first, without gold levels.`), h('div.heroes', {}, ids.slice(0, shown).map((id) => { const d = H.heroInfo(id), own = s.heroes.own[id]; return h('button.herocard', { type: 'button', 'aria-pressed': String(s.heroes.line.includes(id)), style: { '--c': H.STAR_COLOR[d.stars], '--e': ELEMENTS[d.el].color }, onclick: () => heroDetail(g, id) }, art.bust(h('img', { alt: '' }), d), h('b', {}, d.name), stars(d.stars), own.f > 0 && h('em', {}, `F${own.f}`)); })), ids.length > shown && h('div.row.mid', {}, btn('Show more', () => { shown += 60; view.update(); }))];
    } });
    const name = h('input', { type: 'text', maxlength: '24', placeholder: 'Boss hunting', 'aria-label': 'Name of this build' });
    const builds = page(c, g, { stamp: () => JSON.stringify([g.s.presets.map((p) => p.name), g.s.presets.length]), draw: () => [h('p.dim', {}, 'A build remembers your class, squad, relics, companions, pets, skills, looks and the gear you are wearing.'),
      h('div.row', { style: { margin: '12px 0' } }, name, btn('Save what I have now', () => { if (savePreset(g.s, name.value)) { name.value = ''; g.toast('Build saved'); g.changed(true); view.update(); } else g.toast(`There is room for ${MAX} builds`); }, '.go.slim')),
      h('div.stack', {}, g.s.presets.map((p, i) => h('div.rowcard', {}, h('div.faces', {}, p.line.map((id) => art.bust(h('img', { alt: '' }), H.heroInfo(id)))), h('h3', {}, p.name), h('div.row', {}, btn('Delete', () => { g.s.presets.splice(i, 1); g.changed(true); view.update(); }, '.slim.quiet'), btn('Use', () => { const miss = loadPreset(g.sim, i); if (g.s.auto.on && (g.s.auto.heroes || g.s.auto.slots)) { g.s.auto.heroes = g.s.auto.slots = g.s.auto.learn = g.s.auto.pets = false; g.toast('Autopilot will leave your build alone now. You can change that on its page.'); } else g.toast(miss.length ? `Done, but ${miss.join(' and ')} could not be found` : `${p.name} is on`); g.gear(true); }, '.slim.go')))))] });
    const view = { open() { line.open(); all.open(); builds.open(); }, update() { ({ line, all })[nav.open].update(); if (nav.open === 'line') builds.update(); } };
    return view;
  },
};
