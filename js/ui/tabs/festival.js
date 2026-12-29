/* festival.js - the festival of the moment and the daily gift. */
import { h, icon } from '../dom.js';
import { art } from '../../engine/art.js';
import { page, btn } from '../page.js';
import { fmt } from '../../core/bignum.js';
import { lookOf, heroLook, PARTS } from '../../config/cosmetics.js';
import { dayOf } from '../../features/clean.js';
import * as F from '../../features/season.js';

export default {
  id: 'festival', label: 'Festival', icon: 'party',
  mount(root, g) {
    const view = page(root, g, { stamp: () => JSON.stringify([dayOf(), g.s.fest.got, g.s.daily]), draw: ({ t, can }) => {
      const { s } = g, f = F.sync(s), nx = F.nextFestival(), ready = F.dailyReady(s), i = s.daily.total % 7;
      const daily = h('section.sect', {}, h('div.headrow', {}, h('div', {}, h('h2', {}, 'A gift for every day'), h('p.dim.small', {}, 'Miss a day and nothing is lost: you carry on where you were. Every round of seven pays a little more.')), h('button.btn.go', { type: 'button', disabled: !ready, onclick: () => { const d = F.claimDaily(s); if (d) { g.chimes.play('legendary'); g.toast(`Daily gift: ${d.text}`); g.changed(true); view.update(); } } }, ready ? 'Open today\u2019s gift' : 'Come back tomorrow')), h('div.days', {}, F.DAILY.map((d, n) => { const got = n < i || (!ready && i === 0 && s.daily.total > 0); return h('div.dayb', { class: `dayb${got ? ' got' : ready && n === i ? ' now' : ''}` }, h('span.small', {}, `Day ${n + 1}`), icon(d.icon, 40), h('b', {}, d.text)); })));
      if (!f) return [h('section.festbox', { style: { '--e': nx.color } }, h('p.small', {}, 'No festival today'), h('h2', {}, `${nx.name} begins in ${nx.days} days`), h('p', {}, nx.blurb)), daily];
      const good = (id, name, price, pic, left) => h('div.good', {}, pic, h('b', {}, name), h('span.small.dim', {}, left), can(btn([icon('party', 16), fmt(price)], () => { const r = F.buyFest(s, id); if (r) { g.chimes.play('legendary'); g.toast(r.look ? `${lookOf(r.part, r.look).name} is in your wardrobe` : `Bought: ${name}`); g.sim.recompute(); g.gear(true); view.update(); } }, '.go.slim'), () => s.fest.tokens >= price && !left.startsWith('Sold')));
      return [h('section.festbox', { style: { '--e': f.color } }, h('p.small', {}, `${f.year}, ${F.daysLeft()} day${F.daysLeft() > 1 ? 's' : ''} left`), h('h2', {}, f.name), h('p', {}, f.blurb), h('p.tokens', {}, icon('party', 24), h('b', {}, t(() => fmt(s.fest.tokens))), ` ${f.token}. Enemies drop them while the festival lasts.`)),
        h('div.goods', {}, f.looks.map(([part], n) => { const l = F.festLook(f, n), base = heroLook(s, g.sim.st.cls), im = art.hero(h('img.wearpic', { alt: '' }), { ...base, [part]: lookOf(part, l) }); return good(`look${n}`, lookOf(part, l).name.replace(/^\w+ /, ''), F.LOOK_PRICE[n], im, s.fest.got[`look${n}`] ? 'Sold: it is yours' : `${PARTS[part].name}, only this year`); }), F.GOODS.map((x) => good(x.id, x.name, x.price, icon(x.icon, 56), (s.fest.got[x.id] || 0) >= x.max ? 'Sold out' : `${x.max - (s.fest.got[x.id] || 0)} left`))), daily];
    } });
    return view;
  },
};
