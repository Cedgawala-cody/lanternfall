/* shops.js - three shops, their timers and offers. */
import { h, text, show, disable, toggle, icon, keyed } from '../dom.js';
import { art } from '../../engine/art.js';
import { D, fmt, duration } from '../../core/bignum.js';
import { SHOPS, SHOP_KEYS, CURRENCIES } from '../../config/shops.js';
import { BUFFS, BOOSTS, buffName } from '../../config/buffs.js';
import { dialog } from '../overlay.js';
import { awaySummary } from '../idle.js';
import { SLOTS, AFFIXES, SETS, rarity } from '../../config/balance.js';
import { price, contents, canBuy, reroll, rerollCost, shopOpen } from '../../engine/shops.js';
import { itemName, mainStat, grade, gradeScore } from '../../engine/items.js';
import { subnav } from '../subnav.js';
import { partySize, seatPrice } from '../../config/people.js';
import { buySeat } from '../../engine/town.js';
import { gradeClass, rarityTier, luxClass } from '../fancy.js';

const STAT = { atk: 'attack', hp: 'life', def: 'defense' };
const USE = { dust: 'For forging gear.', keys: 'Opens the Relic Vault.', chimes: 'Rings the Wayfarer\u2019s Bell.', gems: 'For summoning and early rolls.', gold: 'For forging and the cart.', shards: 'For the constellation.' };
const label = (type, n) => `${fmt(n)} ${n.eq(1) ? CURRENCIES[type].name.replace(/s$/, '') : CURRENCIES[type].name}`;

export default {
  id: 'shops', label: 'Shops', icon: 'shop',
  mount(root, g) {
    const parts = {};
    const buy = (id, o) => {
      const r = g.sim.buy(id, o.id);
      if (!r) return;
      g.chimes.play(r.type === 'gear' && r.item.rar >= 4 ? 'legendary' : 'rare');
      if (r.summary) dialog('Bottled Hours', awaySummary(r.summary, g), [{ label: 'Carry on', kind: 'go' }]);
      g.toast(r.type === 'buff' ? `${buffName(r)} for ${r.min} minutes` : r.type === 'boost' ? BOOSTS[r.k].text(r.n) : r.type === 'gear' ? `Bought ${itemName(r.item)}${r.equipped ? ' and put it on' : '. It is in your bag'}` : `Bought ${label(r.type, r.amount)}`);
      if (r.type === 'gear' || r.type === 'boost') g.gear(true); else g.changed(true);
      view.update();
    };
    const make = (id) => (o) => {
      const v = { cost: h('span'), pow: h('span.small') }, p = price(g.s, id, o);
      v.btn = h('button.btn.go.slim', { type: 'button', onclick: () => buy(id, o) }, icon(p.currency, 18), v.cost);
      let el;
      if (o.type === 'gear') {
        const it = o.item, r = rarity(it.rar), gr = grade(it), im = h('img.art', { alt: '' });
        art.item(im, it); v.im = im;
        el = h('article.offer', { style: { '--c': r.color } },
          h('div.tile', { 'data-shine': String(rarityTier(it.rar)) }, im, h('span.gr', {}, h('b' + gradeClass(gradeScore(it)), { style: { color: gr.color } }, gr.text))),
          h('div', {}, h('b.nm' + luxClass(rarityTier(it.rar)), {}, itemName(it)), h('div.dim.small', {}, `${r.name} ${SLOTS[it.slot].name.toLowerCase()}, item level ${it.ilvl}`),
            h('div', {}, h('b', {}, `+${fmt(mainStat(it, g.s.forge[it.slot]))} ${STAT[SLOTS[it.slot].stat]}`), ' ', v.pow),
            h('div.small.dim', {}, it.affixes.map((a) => `+${a.v}% ${AFFIXES[a.k].name.toLowerCase()}`).join(', ') + (it.set ? `. ${SETS[it.set].name} set` : ''))), v.btn);
      } else if (o.type === 'buff' || o.type === 'boost') {
        const d = o.type === 'buff' ? BUFFS[o.k] : BOOSTS[o.k];
        el = h('article.offer', { style: { '--c': d.color } }, h('div.tile', {}, art.apply(h('img.art', { alt: '' }), o.type === 'buff' ? 'potion' : 'boost', o.k, { color: d.color })),
          h('div', {}, h('b.nm', {}, o.type === 'buff' ? buffName(o) : d.name), h('div', {}, d.text(o.type === 'buff' ? o.p : o.n)), h('div.dim.small', {}, o.type === 'buff' ? `Buff, lasts ${o.min} minutes` : 'Boost, works at once')), v.btn);
      } else {
        el = h('article.offer', { style: { '--c': '#6a78d1' } }, h('div.tile', {}, icon(o.type, 38)),
          h('div', {}, h('b.nm', {}, label(o.type, contents(g.s, id, o))), h('div.dim.small', {}, USE[o.type])), v.btn);
      }
      if (o.lucky) { el.classList.add('lucky'); el.prepend(h('span.lucktag', {}, 'Lucky')); }
      el.v = v;
      return el;
    };
    const shops = SHOP_KEYS.map((id) => {
      const d = SHOPS[id], p = parts[id] = { time: h('span'), have: h('span'), list: h('div.offers'), re: h('span'), lv: h('span'), shut: h('p.dim', {}, d.unlock?.text || '') };
      p.btn = h('button.btn.slim', { type: 'button', title: 'Roll new stock now', onclick: () => { if (reroll(g.s, id)) { g.chimes.play('forge'); g.changed(true); view.update(); } } }, 'Roll now', icon('gems', 16), p.re);
      p.head = h('div.headrow', {}, h('span.dim.small', {}, p.lv, ' New stock in ', p.time), p.btn);
      return h('section.sect.shop', {}, h('div.row.spread', {}, h('div', {}, h('h2', {}, d.name), h('p.dim', {}, d.blurb)),
        h('div.wallet', {}, icon(d.currency, 24), p.have, h('span.dim.small', {}, CURRENCIES[d.currency].name))), p.head, p.shut, p.list);
    });
    const auto = h('input', { type: 'checkbox', onchange: () => { g.s.settings.autoBuy = auto.checked; g.changed(); } });
    const guide = h('dl.money', {}, Object.entries(CURRENCIES).flatMap(([k, c]) => [h('dt', {}, icon(k, 22), c.name), h('dd', {}, c.from)]));
    const autoRow = h('label.check', {}, auto, h('span', {}, 'Buy gear upgrades from the cart automatically', h('br'), h('span.dim.small', {}, 'Spends gold only when an item is better than what you wear.')));
    const guideSect = h('details.fold', {}, h('summary', {}, 'Where currencies come from'), guide);
    shops[0].append(autoRow);
    const nav = subnav([...SHOP_KEYS.map((id, i) => [id, SHOPS[id].name, [shops[i]]])]);
    /* Never rotates and never sells out. */
    const seat = { have: h('span.dim.small'), cost: h('span') };
    seat.btn = h('button.btn.go.slim', { type: 'button', onclick: () => { if (!buySeat(g.s)) return; g.chimes.play('legendary'); g.toast(`Your party now has room for ${partySize(g.s)}`); g.changed(true); view.update(); } }, icon('gems', 18), seat.cost);
    const always = h('section.always', {}, h('article.offer', { style: { '--c': '#ffd257' } }, h('div.tile', {}, icon('party', 38)), h('div', {}, h('b.nm', {}, 'One more party place'), h('div', {}, 'Another adventurer can travel and fight with you, for good.'), seat.have), seat.btn), h('span.lucktag', {}, 'Always here'));
    root.append(nav.el, always, ...shops, guideSect);

    const view = {
      update() {
        const { s, sim } = g, now = Date.now();
        auto.checked = s.settings.autoBuy;
        text(seat.have, `You have ${partySize(s)}, ${s.party.length} taken. The next one always costs twice as much.`); text(seat.cost, fmt(seatPrice(s))); disable(seat.btn, s.gems < seatPrice(s));
        for (const id of SHOP_KEYS) {
          const p = parts[id], shop = s.shops[id], open = shopOpen(s, id);
          show(p.shut, !open); show(p.list, open); show(p.head, open); text(p.have, fmt(D(s[SHOPS[id].currency])));
          if (!open) continue;
          text(p.time, duration((shop.at - now) / 1000)); text(p.lv, `Stock for level ${shop.lv}.`); text(p.re, rerollCost(s, id)); disable(p.btn, s.gems < rerollCost(s, id));
          keyed(p.list, shop.stock, (o) => o.id, make(id), (el, o) => {
            const v = el.v; text(v.cost, o.sold ? 'Sold' : fmt(price(s, id, o).amount)); disable(v.btn, !canBuy(s, id, o)); toggle(el, 'sold', o.sold);
            if (o.type === 'gear' && el._rate !== sim.rating) {       // only when your own power changed
              el._rate = sim.rating;
              const n = Math.round((10 ** sim.compare(o.item) - 1) * 100);
              text(v.pow, o.sold ? '' : n > 0 ? `+${n}% power` : n < 0 ? `\u2212${-n}% power` : 'same power'); v.pow.className = `small ${n > 0 ? 'good' : 'dim'}`;
              art.item(v.im, o.item);
            }
          });
        }
      },
    };
    return view;
  },
};
