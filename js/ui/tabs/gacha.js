/* gacha.js - the relic and companion collections, and the pull both of their banners share. */
import { h, text, bar, disable, attr, show, icon, keyed } from '../dom.js';
import { art } from '../../engine/art.js';
import { BANNERS, GACHA, GACHA_TIERS, ELEMENTS } from '../../config/balance.js';
import { TABLE, odds, pull, canPull, payment, TOKEN, slotKey, slotCount, toggleSlot, ranked, slotStrongest, weakOnes, release } from '../../engine/gacha.js';
import { CURRENCIES } from '../../config/shops.js';
import { fmt } from '../../core/bignum.js';
import { dialog } from '../overlay.js';
import { cinema } from '../cinema.js';
import { COLLECT, info } from '../../config/collect.js';
import { gradeOf } from '../../engine/items.js';
import { subnav } from '../subnav.js';
import { gradeClass } from '../fancy.js';
import { fxText } from './loadout.js';

const KIND = { relics: 'relic', companions: 'companion' };
const scaled = (fx, n) => Object.fromEntries(Object.entries(fx).map(([k, v]) => [k, v * GACHA.starPower(n)]));

/** Pull on the vault or the bell, with its own film. again() is called for another round. */
export function pullOn(g, b, n, done = () => {}) {
  const res = pull(g.s, b, n); if (!res) { g.toast('Not enough for that yet'); return; }
  g.sim.recompute(); g.gear(true); g.sim.dirty.collection = true; done();
  const wildKind = (d) => (d.wild && g.library.on && g.library.monster(d.pic) ? d.wild : d.kind || '');
  cinema(g, res.map((r) => { const d = info(b, r.id), gr = gradeOf(d.score), el = d.el && ELEMENTS[d.el]; return { stars: r.tier + 3, color: GACHA_TIERS[r.tier].color, el: el?.color || GACHA_TIERS[r.tier].color, name: d.name, sub: `${GACHA_TIERS[r.tier].name}${wildKind(d) ? ` ${wildKind(d)}` : ' relic'}, grade ${gr.text}`, line: null, detail: `${d.dmg ? `${el.name}, ${Math.round(d.dmg / d.every * 100)}% attack per second. ` : ''}${fxText(d.fx)}`, note: r.won ? 'Featured!' : r.isNew ? 'New!' : r.refund ? `+${r.refund} gems` : r.starUp ? `Star up! ${r.stars}\u2605` : 'Duplicate', big: (im) => { im.classList.add('thing'); art.own(im, b, r.id); } }; }),
    { scene: b === 'relics' ? 'vault' : 'bell', calm: g.s.settings.reducedMotion || g.s.settings.quickPull, again: canPull(g.s, b, n) ? { label: [`Summon ${n} again`, icon(payment(g.s, b, n).currency, 18), fmt(payment(g.s, b, n).amount)], run: () => pullOn(g, b, n, done) } : null });
}

export default {
  id: 'relics', label: 'Relics', icon: 'bell',
  mount(root, g, which = 'relics') {
    const kindOf = (d) => (d.wild && g.library.on && g.library.monster(d.pic) ? d.wild : d.kind || '');
    const parts = {};
    for (const b of Object.keys(BANNERS)) parts[b] = { head: h('span.dim.small') };
    const shown = { relics: COLLECT.page, companions: COLLECT.page };
    const colls = Object.keys(BANNERS).map((b) => {
      const p = parts[b];
      p.grid = h('div.coll'); p.none = h('p.dim', {}, 'Nothing here yet. Summon above to start your collection. There is no limit to how many you can find.');
      p.more = h('button.btn', { type: 'button', onclick: () => { shown[b] += COLLECT.page; view.update(); } }, 'Show more');
      p.best = h('button.btn.go.slim', { type: 'button', onclick: () => { slotStrongest(g.s, b); g.sim.recompute(); g.gear(); g.toast('Your strongest are slotted'); view.update(); } }, 'Slot strongest');
      p.letgo = h('button.btn.slim.quiet', { type: 'button', onclick: () => {
        const weak = weakOnes(g.s, b), gems = weak.reduce((n, id) => n + COLLECT.releaseGems[info(b, id).tier], 0);
        dialog(`Release ${weak.length} weak ${b}?`, h('p', {}, `You get ${fmt(gems)} gems. This only touches ones that are far weaker than what you have slotted, with no stars or duplicates. It cannot be undone.`), [{ label: 'Keep them' }, { label: 'Release', kind: 'go', run: () => { release(g.s, b, weak); g.toast(`+${fmt(gems)} gems`); g.changed(true); view.update(); } }]);
      } });
      return h('section.sect', {}, h('div.headrow', {}, h('h2', {}, b === 'relics' ? 'Relics' : 'Companions'), h('div.row', {}, p.head, p.letgo, p.best)), p.none, p.grid, h('div.row', { style: { 'justify-content': 'center', 'margin-top': '12px' } }, p.more));
    });
    const makeOwn = (b) => (id) => {
      const d = info(b, id), gr = gradeOf(d.score), im = art.own(h('img', { alt: '' }), b, id), v = { im, nm: h('b'), st: h('span.stars'), fx: h('div.dim') };
      const el = h('button.own', { type: 'button', style: { '--c': GACHA_TIERS[d.tier].color }, onclick: () => { toggleSlot(g.s, b, id); g.sim.recompute(); g.gear(); view.update(); } }, im,
        h('div', {}, v.nm, h('div', {}, h('b.gr' + gradeClass(d.score), { style: { color: gr.color } }, gr.text), ` ${GACHA_TIERS[d.tier].name}${kindOf(d) ? ' ' + kindOf(d) : ''} `, v.st), v.fx));
      el.v = v; return el;
    };
    root.append(colls[which === 'relics' ? 0 : 1]);

    const view = {
      open() { for (const b in parts) parts[b].stamp = ''; },
      update() {
        const { s } = g;
        for (const b of [which]) {
          const p = parts[b];
          const stamp = `${s.stats.pulls}|${s[slotKey[b]]}|${Object.keys(s[b]).length}|${shown[b]}|${slotCount[b](s)}|${g.library.ready.length}`;
          if (p.stamp === stamp) continue;
          p.stamp = stamp;
          const slots = s[slotKey[b]], max = slotCount[b](s), all = ranked(s, b), on = slots.filter((id) => all.includes(id));
          const list = [...on, ...all.filter((id) => !slots.includes(id))].slice(0, shown[b]), weak = weakOnes(s, b).length;
          text(p.head, `${Math.min(slots.length, max)} of ${max} slots used, ${all.length} collected`);
          show(p.none, !all.length); show(p.best, all.length); show(p.letgo, weak); text(p.letgo, `Release ${weak} weak`); show(p.more, all.length > shown[b]);
          keyed(p.grid, list, (id) => id, makeOwn(b), (el, id) => {
            const d = info(b, id), own = s[b][id], n = own.stars, is = slots.includes(id), v = el.v;
            art.own(v.im, b, id); attr(el, 'aria-pressed', is);
            text(v.nm, d.name + (is ? ' (slotted)' : '')); text(v.st, `${'\u2605'.repeat(n)}${n < GACHA.maxStars ? ` ${own.copies}/${GACHA.copiesForStar(n)}` : ''}`);
            text(v.fx, `${d.dmg ? `${ELEMENTS[d.el].name}, ${fmt(Math.round(d.dmg / d.every * GACHA.starPower(n) * 100))}% attack per second, ` : ''}${fxText(scaled(d.fx, n))}`);
          });
        }
      },
    };
    return view;
  },
};
