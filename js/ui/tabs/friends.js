/* friends.js - your rival, party stories and gifts for friends. */
import { h, icon } from '../dom.js';
import { art } from '../../engine/art.js';
import { page, btn } from '../page.js';
import { person, bondLevel, ROLES } from '../../config/people.js';
import { gradeOf } from '../../engine/items.js';
import * as B from '../../features/bonds.js';

export default {
  id: 'friends', label: 'Friends', icon: 'hearts',
  mount(root, g) {
    let shown = 12;
    const gift = (ref) => { const r = B.giveGift(g.s, ref.seed); g.toast(r || 'You have no gifts. The workshop can make some.'); if (r) g.chimes.play('rare'); g.sim.recompute(); g.changed(true); view.update(); };
    const view = page(root, g, { stamp: () => JSON.stringify([shown, g.s.gifts, g.s.party.map((p) => [p.seed, bondLevel(p.bond), B.tale(g.s, p).ch, B.tale(g.s, p).ready]), g.s.friends.length, g.s.rival.beaten, g.s.rival.floor > g.s.bestFloor]), draw: ({ t, fill, can }) => {
      const { s } = g, r = person(B.rivalRef(s)), pic = (p) => art.hero(h('img', { alt: '' }), p.look);
      const who = (m, extra) => { const p = person(m), gr = gradeOf(m.score); return h('article.person', { style: { '--c': gr.color } }, pic(p), h('div', {}, h('h3', {}, p.name, ' ', h('b', { style: { color: gr.color } }, gr.text)), h('p.dim.small', {}, `${ROLES[p.role].name}, bond ${bondLevel(m.bond)}`), extra, h('div.acts', {}, can(btn(['Give a gift', icon('gift', 16)], () => gift(m), '.slim'), () => s.gifts > 0)))); };
      return [h('section.rival', {}, pic(r), h('div', {}, h('p.small.dim', {}, 'Your rival'), h('h2', {}, r.name), h('p.says', {}, `\u201c${B.rivalLine(s)}\u201d`), h('p', {}, t(() => `On floor ${Math.floor(s.rival.floor)}. Your deepest is ${s.bestFloor}.`)), fill(() => s.bestFloor / s.rival.floor, '#ff8a6b'), h('p.dim.small', {}, `You have passed them ${s.rival.beaten} times. Each time pays gems, and each time they come back.`))),
        h('section.sect', {}, h('h2', {}, 'Party stories'), h('p.dim', {}, `Travel together and people start to talk. You have ${s.gifts} gift${s.gifts === 1 ? '' : 's'}.`), s.party.length ? h('div.people', {}, s.party.map((m) => { const x = B.tale(s, m); return who(m, [h('h3', {}, x.title), h('p', {}, x.text), fill(() => { const y = B.tale(s, m); return y.have / y.need; }, '#ff9ab0', () => { const y = B.tale(s, m); return `${y.have} of ${y.need} fights together`; }), x.ready && btn(['Next chapter, ', icon('gems', 16), x.gems], () => { B.claimTale(s, m); g.chimes.play('legendary'); g.changed(true); view.update(); }, '.go.slim')]); })) : h('p', {}, 'Nobody is travelling with you yet. ', btn('Go to town', () => g.renderer.open('town'), '.slim'))),
        h('section.sect', {}, h('h2', {}, `Friends: ${s.friends.length}`), s.friends.length ? h('div.people', {}, s.friends.slice(0, shown).map((m) => who(m))) : h('p.dim', {}, 'People who leave your party stay your friends and are listed here.'), s.friends.length > shown && h('div.row.mid', {}, btn('Show more', () => { shown += 24; view.update(); })))];
    } });
    return view;
  },
};
