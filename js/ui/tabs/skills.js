/* skills.js - skill tree, skills in use, and monster cards. */
import { h, icon, vec } from '../dom.js';
import { art } from '../../engine/art.js';
import { page, btn } from '../page.js';
import { subnav } from '../subnav.js';
import { dialog } from '../overlay.js';
import { ELEMENTS, SLOTS, SLOT_KEYS } from '../../config/balance.js';
import { SHAPES } from '../../config/classes.js';
import { gradeOf } from '../../engine/items.js';
import * as K from '../../features/skills.js';
import { fxLine } from './squad.js';

const NODE_PIC = { edge: 'sword', quick: 'bolt', tap: 'hammer', keen: 'star', fourth: 'scroll', squad: 'flag', spark: 'embers', ward: 'shirt', beast: 'paw', cards: 'card', purse: 'gold', hunt: 'crown', might: 'shards' };

export default {
  id: 'skills', label: 'Skills', icon: 'tree',
  mount(root, g) {
    const a = h('div'), b = h('div'), c = h('div'); let at = 'edge', pickFor = null;
    const nav = subnav([['tree', 'Skill tree', [a]], ['use', 'Skills in use', [b]], ['cards', 'Monster cards', [c]]], () => view?.update()); root.append(nav.el, a, b, c);
    const done = () => { g.sim.recompute(); g.gear(true); view.update(); };
    const tree = page(a, g, { stamp: () => JSON.stringify([at, g.s.skills.pts, K.pointsLeft(g.s)]), draw: () => {
      const { s } = g, left = K.pointsLeft(s), n = K.TREE[at], r = K.rankOf(s, at), open = K.nodeOpen(s, at), max = n.cap && r >= n.cap, c1 = K.nodeCost(s, at), req = n.req && K.TREE[n.req];
      const bend = (k) => { const p = K.TREE[K.TREE[k].req], q = K.TREE[k], m = (p.y + q.y) / 2; return `M${p.x} ${p.y} C${p.x} ${m} ${q.x} ${m} ${q.x} ${q.y}`; }, kids = K.NODES.filter((k) => K.TREE[k].req), way = (cls, l) => l.map((k) => vec('path', { d: bend(k), class: cls }));
      const svg = h('div.treelines', {}, vec('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, [vec('path', { d: 'M50 88 L50 101', class: 'bark thick' }), ...way('bark', kids), ...way('sap', kids.filter((k) => K.nodeOpen(s, k)))]));
      return h('div.treewrap', {}, h('div.tree', {}, h('div.leaves'), svg, K.NODES.map((k) => { const t = K.TREE[k], rk = K.rankOf(s, k), op = K.nodeOpen(s, k), full = t.cap && rk >= t.cap, can = op && !full && left >= K.nodeCost(s, k); return h('button', { type: 'button', class: `tnode${rk ? ' lit' : ''}${op ? '' : ' shut'}${full ? ' full' : ''}${can ? ' can' : ''}`, 'aria-pressed': String(k === at), 'aria-label': `${t.name}, rank ${rk}`, style: { left: `${t.x}%`, top: `${t.y}%`, '--p': `${t.cap ? rk / t.cap * 100 : rk % 10 * 10 || (rk ? 100 : 0)}%` }, onclick: () => { at = k; view.update(); } }, h('b', {}, icon(op ? NODE_PIC[k] : 'lock', 30)), h('em', {}, full ? 'Max' : rk), h('span', {}, t.name)); })),
        h('section.sect', {}, h('h2', {}, `${left} point${left === 1 ? '' : 's'} to spend`), h('p.dim.small', {}, 'One point for every two floors of your deepest, two for each ascension, and a few for levels. Kept for good.'), h('div.well.nodecard', { style: { margin: '14px 0' } }, h('div.nodehead', {}, h('span.nodepic', {}, icon(NODE_PIC[at], 40)), h('div', {}, h('h3', {}, n.name), h('p.dim', {}, `Rank ${r}${n.cap ? ` of ${n.cap}` : ''}`))), h('p', {}, `${n.text}${n.cap ? '' : ', per rank, without limit'}`), !open && h('p.bad', {}, `Needs ${req.name}${n.need ? ` rank ${n.need}` : ''}`), h('div.acts.fill', {}, h('button.btn.slim', { type: 'button', disabled: !open || max || left < c1, onclick: () => { K.learn(s, at, 10); done(); } }, 'Learn 10'), h('button.btn.go.slim', { type: 'button', disabled: !open || max || left < c1, onclick: () => { K.learn(s, at); done(); } }, max ? 'Finished' : `Learn, ${c1} point${c1 > 1 ? 's' : ''}`))),
          h('div.row', {}, btn('Spend evenly', () => { K.learnAll(s); done(); }, '.slim'), btn('Take every point back', () => { K.unlearn(s); done(); }, '.slim.quiet'))));
    } });
    const use = page(b, g, { stamp: () => JSON.stringify([g.s.skills.pick, g.s.cls.seed, g.s.cls.score, g.s.roster.length, K.slots(g.s)]), draw: () => {
      const { s } = g, on = K.skillsInUse(s), row = (k, used) => h('button.skillpick', { type: 'button', 'aria-pressed': String(used), title: used ? 'Stop using it' : 'Use it', onclick: () => { K.pickSkill(s, k.key); done(); } }, art.apply(h('img', { alt: '' }), 'skill', k.shape, { color: ELEMENTS[k.el].color }), h('div', {}, h('b', {}, k.name), h('div.dim.small', {}, `${Math.round(k.power * 100)}% attack every ${k.cd}s${k.heal ? `, heals ${Math.round(k.heal * 100)}%` : ''}`), h('div.small', { style: { color: ELEMENTS[k.el].color } }, `${ELEMENTS[k.el].name}, ${SHAPES[k.shape].text.toLowerCase()}`)), h('span.dim.small', {}, k.from));
      const all = K.book(s); return [h('h2', {}, `Using ${on.length} of ${K.slots(s)}`), h('div.pickgrid', {}, on.map((k) => row(k, true))), h('section.sect', {}, h('h2', {}, 'Your skill book'), h('p.dim', {}, 'Every skill of every class you own. A new choice takes the place of the last one.'), h('div.pickgrid', {}, all.filter((k) => !on.some((x) => x.key === k.key)).map((k) => row(k, false))), all.length <= on.length && h('p', {}, 'Buy more classes at the altar to learn more skills.'))];
    } });
    const cardEl = (k, run, note) => { const gr = gradeOf(k.score); return h('button.mcard', { type: 'button', class: `mcard${k.boss ? ' boss' : ''}`, style: { '--e': ELEMENTS[k.el].color }, onclick: run }, h('div.mpic', {}, art.apply(h('img', { alt: '' }), 'enemy', k.art, { art: k.art, color: k.color })), h('b', {}, k.name), h('span', { style: { color: gr.color } }, gr.text), h('span.small', {}, fxLine(K.cardFx(k))), note && h('em', {}, note)); };
    const cards = page(c, g, { stamp: () => JSON.stringify([g.s.cards.on, g.s.cards.own.length, g.s.cards.found, pickFor]), draw: () => {
      const { s } = g, left = s.cards.own.filter((x) => !Object.values(s.cards.on).includes(x.id)).sort((x, y) => K.cardWorth(y) - K.cardWorth(x));
      return [h('div.headrow', {}, h('div', {}, h('h2', {}, 'Cards in your gear'), h('p.dim.small', {}, 'Monsters sometimes drop a card of themselves. Boss cards are far stronger. The slot stays when you change gear, even after ascending.')), btn('Put in the best', () => { K.sortCards(s); done(); }, '.go.slim')),
        h('div.cardslots', {}, SLOT_KEYS.map((slot) => { const k = K.onSlot(s, slot); return h('div.cslot', { class: `cslot${pickFor === slot ? ' pick' : ''}` }, h('span.small.dim', {}, SLOTS[slot].name), k ? cardEl(k, () => { K.slotCard(s, slot, 0); done(); }, 'Take out') : h('button.cempty', { type: 'button', onclick: () => { pickFor = pickFor === slot ? null : slot; view.update(); } }, pickFor === slot ? 'Now choose a card below' : 'Empty')); })),
        h('section.sect', {}, h('h2', {}, `In the album: ${left.length}`), h('p.dim', {}, `Room for ${K.CARDS.keep}. The weakest extra is sold for gold by itself. ${s.cards.found} found so far.`), left.length ? h('div.album', {}, left.map((k) => cardEl(k, () => { const slot = pickFor || SLOT_KEYS.find((x) => !s.cards.on[x]) || SLOT_KEYS.reduce((x, y) => (K.cardWorth(K.onSlot(s, y)) < K.cardWorth(K.onSlot(s, x)) ? y : x)); K.slotCard(s, slot, k.id); pickFor = null; done(); }))) : h('p', {}, 'Nothing spare at the moment.'))];
    } });
    const view = { open() { tree.open(); use.open(); cards.open(); }, update() { ({ tree, use, cards })[nav.open].update(); } };
    return view;
  },
};
