/* idle.js - what happened while you were not looking: the big welcome after being away, and a small card after another tab. */
import { h, icon } from './dom.js';
import { art } from '../engine/art.js';
import { fmt, duration, Decimal } from '../core/bignum.js';
import { rarity, COMBAT } from '../config/balance.js';
import { itemName, grade } from '../engine/items.js';
import { heroLook } from '../config/cosmetics.js';

export const findTile = ({ item, fate }) => { const im = h('img', { alt: '' }); art.item(im, item); return h(`span.lt${fate === 'equipped' ? '.on' : ''}`, { style: { '--c': rarity(item.rar).color }, title: `${itemName(item)}, ${rarity(item.rar).name}${fate === 'equipped' ? ', now worn' : ''}` }, im, h('i', {}, grade(item).text)); };
const box = (pic, label, value, c) => h('div.idlebox', { style: { '--c': c } }, icon(pic, 30), h('div', {}, h('b', {}, value), h('span', {}, label)));
export function awaySummary(r, g) {
  const s = g?.s, me = h('img.idlehero', { alt: '' }); if (s) art.hero(me, heroLook(s, g.sim.st.cls), 0);
  const capped = r.seconds >= COMBAT.maxOffline - 60;
  return [h('div.idletop', {}, s && me, h('div', {}, h('p.idletime', {}, duration(r.seconds)), h('p', {}, 'You were away. The lantern stayed lit.'), r.floors > 0 ? h('p.idlefloor', {}, icon('flag', 22), h('b', {}, `Floor ${fmt(r.best - r.floors)}`), ' \u2192 ', h('b', {}, `Floor ${fmt(r.best)}`)) : h('p.idlefloor', {}, icon('flag', 22), h('b', {}, `Holding floor ${fmt(r.floor)}`)))),
    h('div.idlegrid', {}, box('gold', 'Gold', `+${fmt(r.gold)}`, '#ffc62e'), box('gems', 'Gems', `+${fmt(Math.max(0, r.gems))}`, '#3fd9ff'), box('dust', 'Forge dust', `+${fmt(r.dust)}`, '#c59bff'), box('star', 'Levels', r.levels > 0 ? `${fmt(r.fromLevel)} \u2192 ${fmt(r.level)}` : 'None', '#8a7dff'), box('sword', 'Enemies defeated', fmt(r.kills), '#ff7a4a'), box('crown', 'Bosses defeated', fmt(r.bosses), '#ff5c9a')),
    r.haul?.length > 0 && h('div.idlehaul', {}, h('h3', {}, `Best of ${fmt(r.items)} finds`), h('div.lts', {}, r.haul.map(findTile))),
    s && h('p.idlehours', {}, h('span', {}, h('i.dotline.on'), 'Online ', h('b', {}, duration(s.stats.online))), h('span', {}, h('i.dotline'), 'Offline ', h('b', {}, duration(s.stats.offline)))),
    capped && h('p.small.dim', {}, `Progress is counted for up to ${duration(COMBAT.maxOffline)} at a time.`)].filter(Boolean);
}
let last = null;
/** After another tab or the black screen: a card in the corner that goes away by itself. */
export function idleCard(g, from, seconds) {
  const now = g.sim.snapshot(), up = now.best - from.best, haul = g.sim.takeHaul(5), ms = 8000, chip = (pic, t) => h('span', {}, icon(pic, 20), t), gold = Decimal.max(0, now.gold.sub(from.gold));
  last?.remove(); const el = last = h('div.toast.lootcard.idlecard', { style: { '--c': '#8a7dff', '--ms': `${ms}ms` }, role: 'status', onclick: () => el.remove() }, h('div.loothead', {}, h('b', {}, `Back after ${duration(seconds)}`), h('span', {}, up > 0 ? `${fmt(up)} floor${up > 1 ? 's' : ''} deeper, now on ${fmt(g.s.floor)}` : `Still on floor ${fmt(g.s.floor)}`)),
    h('div.ltgain', {}, chip('gold', `+${fmt(gold)}`), now.gems > from.gems && chip('gems', `+${fmt(now.gems - from.gems)}`), chip('sword', fmt(now.kills - from.kills)), now.level > from.level && chip('star', `+${fmt(now.level - from.level)} levels`)), haul.length > 0 && h('div.lts', {}, haul.map(findTile)));
  document.getElementById('toasts').append(el); setTimeout(() => el.remove(), ms);
}
