/* summon.js - hero banners first, then the Relic Vault and the Wayfarer's Bell. */
import { h, icon } from '../dom.js';
import { art } from '../../engine/art.js';
import { page, btn } from '../page.js';
import { subnav } from '../subnav.js';
import { dialog } from '../overlay.js';
import { cinema } from '../cinema.js';
import { fmt, duration } from '../../core/bignum.js';
import { ELEMENTS } from '../../config/balance.js';
import { weekEnds, weekOf } from '../../features/clean.js';
import * as W from '../../features/wish.js';
import { heroInfo, ROLES } from '../../features/heroes.js';
import { heroDetail, stars } from './squad.js';
import gacha, { pullOn } from './gacha.js';
import { FEATURED, featured, odds, payment, canPull, TOKEN } from '../../engine/gacha.js';
import { BANNERS, GACHA, GACHA_TIERS } from '../../config/balance.js';
import { info } from '../../config/collect.js';
import { gradeOf } from '../../engine/items.js';
import { CURRENCIES } from '../../config/shops.js';
import { fxText } from './loadout.js';
import { skyBanner, skyRules, thumb } from './mounts.js';

export default {
  id: 'summon', label: 'Summon', icon: 'comets',
  mount(root, g) {
    const a = h('div'), b = h('div'), b2 = h('div'), c = h('div'); let which = 'a';
    const nav = subnav([['heroes', 'Banners', [a]], ['relics', 'My relics', [b]], ['companions', 'My companions', [b2]]], () => view?.update()); root.append(nav.el, a, b, b2);
    const pull = (n) => {
      const r = W.wish(g.s, which, n); if (!r) return g.toast('Not enough gems or Comet Tickets yet');
      g.sim.recompute(); g.gear(true); g.sim.dirty.collection = true;
      const cards = r.map((x) => { if (x.keep) { const k = W.KEEPSAKES[x.keep]; return { stars: 3, color: '#7f8bb8', name: k.name, sub: `\u00d7${x.n}`, big: (im) => { im.classList.add('thing'); art.apply(im, 'icon', k.icon); } }; }
        const d = heroInfo(x.id); return { stars: d.stars, name: d.name, sub: d.title, short: `${ELEMENTS[d.el].name} ${ROLES[d.role].name}`, line: d.stars > 3 ? d.line : null, el: ELEMENTS[d.el].color, note: x.isNew ? 'New!' : `Flame ${x.flame}`, big: (im) => art.bust(im, d) }; });
      cinema(g, cards, { calm: g.s.settings.reducedMotion || g.s.settings.quickPull, again: { label: [`Summon ${n} again`], run: () => pull(n) } }); view.update();
    };
    /** Every banner in one row: three for heroes, the vault and the bell. */
    const picker = () => h('div.bannerpick', {}, ['a', 'b', 'home', 'relics', 'companions', 'mounts'].map((k) => {
      if (k === 'mounts') return h('button', { type: 'button', 'aria-pressed': String(k === which), style: { '--e': '#c77dff' }, onclick: () => { which = k; view.update(); } }, thumb(), h('span', {}, 'The Sky Stable'));
      const mine = BANNERS[k], x = mine || W.bannerOf(k), f = !mine && x.five && heroInfo(x.five), top = mine && featured(k).mythic, color = f ? ELEMENTS[f.el].color : k === 'relics' ? '#d9a83c' : k === 'companions' ? '#5fc0a0' : '#8fa8ff';
      return h('button', { type: 'button', 'aria-pressed': String(k === which), style: { '--e': color }, onclick: () => { which = k; view.update(); } }, f ? art.bust(h('img', { alt: '' }), f) : mine ? art.own(h('img.thingpic', { alt: '' }), k, top) : icon('home'), h('span', {}, x.name));
    }));
    const facts = (k, id) => { const d = info(k, id), gr = gradeOf(d.score); return { d, gr, tier: GACHA_TIERS[d.tier], text: `${d.dmg ? `${ELEMENTS[d.el].name}, ${Math.round(d.dmg / d.every * 100)}% attack per second. ` : ''}${fxText(d.fx)}` }; };
    const look = (k, id) => { const x = facts(k, id), own = g.s[k][id]; dialog(x.d.name, h('div.herosheet', { style: { '--e': x.tier.color } }, h('div.splash.thingsplash', {}, art.own(h('img', { alt: '' }), k, id)), h('div', {}, h('p', {}, h('b', { style: { color: x.gr.color } }, x.gr.text), ' ', h('span', { style: { color: x.tier.color } }, x.tier.name)), h('p', { style: { margin: '8px 0' } }, x.text), h('p.dim', {}, own ? `Yours, with ${own.stars} star${own.stars === 1 ? '' : 's'}. Duplicates add stars.` : 'Not yours yet.')))); };
    /** The vault and the bell, dressed like a hero banner. */
    function other({ t, can, fill }) {
      const { s } = g, k = which, F = featured(k), top = facts(k, F.mythic), y = s.pity[k], color = top.d.el ? ELEMENTS[top.d.el].color : '#d9a83c', cost = (n) => { const el = h('span.costs'); let was = ''; return { el, paint() { const p = payment(s, k, n), key = p.currency + p.amount; if (key !== was) { was = key; el.replaceChildren(h('span.price', { title: CURRENCIES[p.currency].name }, icon(p.currency, 20), fmt(p.amount))); } } }; }, one = cost(1), ten = cost(10);
      const again = () => view.update(), row = (id, name, max, tier) => h('div.pityrow', {}, h('span', { style: { color: GACHA_TIERS[tier].color } }, name), fill(() => y[id] / max, GACHA_TIERS[tier].color), h('b', {}, t(() => max - y[id])));
      return h('section.herobanner.thingbanner', { style: { '--e': color } }, h('div.cine-rays'), h(`div.bannerart.pedestal.${k}`, {}, art.own(h('img', { alt: top.d.name }), k, F.mythic)),
        h('div.bannerwords', {}, h('p.small', {}, t(() => `Limited, ends in ${duration(weekEnds() / 1000)}`)), h('h2', {}, BANNERS[k].name), h('button.featured', { type: 'button', onclick: () => look(k, F.mythic) }, h('b', {}, top.d.name), h('span', {}, h('span', { style: { color: top.tier.color } }, top.tier.name), ' ', h('b.gr', { style: { color: top.gr.color } }, top.gr.text)), h('span.small', {}, top.text)),
          h('div.fours', {}, F.legends.map((id) => { const x = facts(k, id); return h('button', { type: 'button', title: `${x.d.name}, details`, style: { '--e': x.tier.color }, onclick: () => look(k, id) }, art.own(h('img', { alt: '' }), k, id), h('span', {}, x.d.name)); })), h('p.small.dim', {}, BANNERS[k].blurb)),
        h('div.bannerfoot', {}, h('div.pitybox', {}, h('div.small', {}, 'Certain within this many summons'), row('epic', 'Epic', GACHA.epicPity, 1), row('legend', 'Legendary', GACHA.legendPity, 2), row('mythic', 'Mythic', GACHA.mythicPity, 3), h('div.small', {}, t(() => (y.sure ? `The next Mythic is certain to be ${top.d.name}` : `The next Mythic has a 50% chance to be ${top.d.name}`)))),
          h('div', {}, h('div.row.small.have', {}, 'You have ', icon(TOKEN[k], 18), h('b', {}, t(() => fmt(s[TOKEN[k]]))), CURRENCIES[TOKEN[k]].name), h('div.row', {}, can(btn(['Summon 1', one.el], () => pullOn(g, k, 1, again)), () => { one.paint(); return canPull(s, k, 1); }), can(btn(['Summon 10', ten.el], () => pullOn(g, k, 10, again), '.go'), () => { ten.paint(); return canPull(s, k, 10); })))));
    }
    const foot = (run) => h('div.row.spread.bannerextra', {}, h('span.dim', {}, `${CURRENCIES[TOKEN[which]].name} are used first, then gems.`), btn('Rates and rules', run, '.slim.quiet'));
    const rulesOther = () => { const o = odds(g.s.pity[which]); dialog('Rates and rules', h('div.rules', {}, h('ul', {}, [`Your next summon: ${o.map((v, i) => `${GACHA_TIERS[i].name} ${(v * 100).toFixed(1)}%`).join(', ')}.`, `An Epic or better at least every ${GACHA.epicPity}, a Legendary within ${GACHA.legendPity}, a Mythic within ${GACHA.mythicPity}.`, 'A Mythic has a 50% chance to be the featured one. If it is not, the next Mythic will be. That promise carries over to next week.', 'Half of all Legendaries are one of the two featured ones.', 'Duplicates turn into stars, which make it stronger.', 'The featured ones change every Monday.'].map((x) => h('li', {}, x))))); };
    const heroes = page(a, g, { stamp: () => JSON.stringify([which, weekOf(), g.s.stats.pulls, g.s.mounts.pulls, g.s.heroes.line.length]), draw: (kit) => {
      const { t, can, fill } = kit; if (which === 'mounts') return [picker(), skyBanner(g, kit, () => view.update()), h('div.row.spread.bannerextra', {}, h('span.dim', {}, 'Golden Horseshoes are used first, then gems.'), h('div.row', {}, btn('My mounts', () => g.renderer.open('pets', false, 'mounts'), '.slim.quiet'), btn('Rates and rules', skyRules, '.slim.quiet')))]; if (BANNERS[which]) return [picker(), other(kit), foot(rulesOther)];
      const { s } = g, ban = W.bannerOf(which), five = ban.five && heroInfo(ban.five), color = five ? ELEMENTS[five.el].color : '#8fa8ff', pity = W.pityOf(s, which), show5 = five ? [five] : [5011, 733, 1471].map((n) => heroInfo(`h5-${n}`));
      const pay = (n) => { const p = W.price(s, n); return [p.comets > 0 && h('span.price', {}, icon('comets', 20), p.comets), p.gems > 0 && h('span.price', {}, icon('gems', 20), fmt(p.gems))]; }; const cost = (n) => { const el = h('span.costs'); let was = ''; return { el, paint() { const p = JSON.stringify(W.price(s, n)); if (p !== was) { was = p; el.replaceChildren(...pay(n).filter(Boolean)); } } }; }, one = cost(1), ten = cost(10);
      const node = [picker(),
        h('section.herobanner', { style: { '--e': color } }, h('div.cine-rays'), h('div.bannerart', { class: `bannerart n${show5.length}` }, show5.map((d) => art.bust(h('img', { alt: '' }), d))),
          h('div.bannerwords', {}, h('p.small', {}, ban.five ? t(() => `Limited, ends in ${duration(weekEnds() / 1000)}`) : 'Always open'), h('h2', {}, ban.name), five ? h('button.featured', { type: 'button', onclick: () => heroDetail(g, ban.five) }, h('b', {}, five.name), stars(5), h('span', {}, five.title), h('span', { style: { color } }, `${ELEMENTS[five.el].name} ${ROLES[five.role].name}`)) : h('p', {}, ban.blurb),
            ban.fours.length > 0 && h('div.fours', {}, ban.fours.map((id) => { const d = heroInfo(id); return h('button', { type: 'button', title: `${d.name}, details`, style: { '--e': ELEMENTS[d.el].color }, onclick: () => heroDetail(g, id) }, art.bust(h('img', { alt: '' }), d), h('span', {}, d.name)); }))),
          h('div.bannerfoot', {}, h('div.pitybox', {}, h('div', {}, 'A 5-star hero within ', h('b', {}, t(() => W.WISH.hard - pity.five)), ' summons'), fill(() => pity.five / W.WISH.hard, '#ffd257'), h('div.small', {}, five ? t(() => (pity.sure ? `The next one is certain to be ${five.name}` : `The next one has a 50% chance to be ${five.name}`)) : 'Any 5-star hero can answer')),
            h('div.row', {}, can(btn(['Summon 1', one.el], () => pull(1)), () => { one.paint(); return W.canWish(s, 1); }), can(btn(['Summon 10', ten.el], () => pull(10), '.go'), () => { ten.paint(); return W.canWish(s, 10); })))),
        h('div.row.spread.bannerextra', {}, h('div.row', {}, icon('glimmer', 22), h('b', {}, t(() => fmt(s.wish.glimmer))), h('span.dim', {}, 'Glimmer, from 4 and 5-star heroes'), can(btn(['Trade 20 for a ticket'], () => { if (W.trade(s)) { g.chimes.play('rare'); g.changed(true); view.update(); } }, '.slim'), () => s.wish.glimmer >= W.WISH.ticket), can(btn('Trade all', () => { W.trade(s, Math.floor(s.wish.glimmer / W.WISH.ticket)); g.chimes.play('rare'); g.changed(true); }, '.slim'), () => s.wish.glimmer >= W.WISH.ticket * 2)), btn('Rates and rules', rules, '.slim.quiet'))];
      return node;
    } });
    const rules = () => dialog('Rates and rules', h('div.rules', {}, h('p', {}, 'Every summon can bring a 3, 4 or 5-star hero, or a small keepsake in place of a 3-star one.'), h('ul', {}, ['5-star: 0.6% each. From the 74th summon the chance climbs by 6% a time, and the 90th is certain.', '4-star: 5.1% each, and at least one in every ten.', 'On a limited banner a 5-star has a 50% chance to be the featured hero. If it is not, the next one will be.', 'Your count carries over from one limited banner to the next. The Open Door keeps its own count.', 'Meeting a hero again raises their flame.', 'Banners change every Monday. Everything is earned by playing; nothing can be bought with money.'].map((x) => h('li', {}, x)))));
    const quick = h('label.check', {}, h('input', { type: 'checkbox', checked: g.s.settings.quickPull, onchange: (e) => { g.s.settings.quickPull = e.target.checked; g.changed(); } }), 'Skip the film and show results at once'); a.append(quick, h('details.fold', {}, h('summary', {}, 'Summoning history'), c));
    const relics = gacha.mount(b, g, 'relics'), companions = gacha.mount(b2, g, 'companions');
    const log = page(c, g, { stamp: () => g.s.wish.pulls, draw: () => { const l = g.s.wish.log; return [h('h2', {}, '5-star history'), h('p.dim', {}, `${fmt(g.s.wish.pulls)} summons in all, ${g.s.wish.fives} five-star heroes.`), l.length ? h('div.stack', {}, l.map((x) => { const d = heroInfo(x.id); return h('div.rowcard', { style: { '--e': ELEMENTS[d.el].color } }, h('div.faces', {}, art.bust(h('img', { alt: '' }), d)), h('h3', {}, d.name, ' ', h('span.dim.small', {}, d.title)), h('span', {}, `on summon ${x.n}, ${new Date(x.at).toLocaleDateString()}`)); })) : h('p', {}, 'Your first 5-star hero will be written down here.')]; } });
    const view = { show(k) { which = k; nav.pick('heroes'); view.update(); }, open() { heroes.open(); log.open(); relics.open?.(); companions.open?.(); }, update() { ({ heroes, relics, companions })[nav.open].update(); if (nav.open === 'heroes') log.update(); } };
    return view;
  },
};
