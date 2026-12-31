/* wallet.js - everything you own that can be spent, what it is for, and where to get more. Opened from the bar at the top. */
import { h, icon } from './dom.js';
import { D, fmt } from '../core/bignum.js';
import { dialog } from './overlay.js';

/* id: [colour, name, amount, what it buys, where it comes from, page where it is spent, words on the button] */
export const MONEY = {
  gold:    ['#ffc62e', 'Gold', (s) => s.gold, 'Forging gear, levelling the squad and the cart', 'Every enemy', 'squad', 'Level the squad'],
  lumens: ['#ff8ad0', 'Lumens', (s, g) => g?.cloud?.till?.lumens || 0, 'Exclusives and everything else in the Store', 'The Store, under Get Lumens', 'topup', 'Open the Store'],
  gems:    ['#3fd9ff', 'Gems', (s) => s.gems, 'Summons, classes, party places and early rolls', 'Bosses, elites, quests and milestones', 'summon', 'Summon'],
  comets:  ['#c58bff', 'Comet Tickets', (s) => s.wish.comets, 'One ticket summons one hero', 'Daily gifts, the tower, the arena and wars', 'summon', 'Summon heroes'],
  dust:    ['#d6b3ff', 'Forge dust', (s) => s.dust, 'Forging gear', 'Salvaging gear', 'loadout', 'Forge gear'],
  keys:    ['#ffd95a', 'Vault Keys', (s) => s.keys, 'One key opens the Relic Vault once', 'Bosses and shops', 'summon', 'Open the vault'],
  chimes:  ['#62f0c0', 'Bell Chimes', (s) => s.chimes, 'One chime rings for one companion', 'Bosses and shops', 'summon', 'Ring the bell'],
  bridles: ['#ff9a4a', 'Golden Horseshoes', (s) => s.mounts.bridles, 'Calling exclusive mounts', 'The season, guardians and events', 'summon', 'The Sky Stable'],
  marks:   ['#7fb0ff', 'Guild Marks', (s) => s.marks, 'The Guild Quartermaster', 'Finishing contracts', 'shops', 'To the shops'],
  scales:  ['#ff6b5c', 'Calamity Scales', (s) => s.scales, 'The Umbral Bazaar', 'Calamities, every 75 floors', 'shops', 'To the shops'],
  shards:  ['#b98bff', 'Soul Shards', (s) => s.shards, 'Stars in the constellation, for good', 'Ascending', 'ascension', 'Constellation'],
  embers:  ['#ff8a3c', 'Embers', (s) => s.embers, 'Each one makes you stronger just by having it', 'Transcending', 'ascension', 'Ascension'],
  treats:  ['#ffb59a', 'Pet Treats', (s) => s.pets.treats, 'Feeding and breeding pets', 'Daily gifts, summons and visits', 'pets', 'Feed a pet'],
  glimmer: ['#8df0ff', 'Glimmer', (s) => s.wish.glimmer, '20 become a Comet Ticket', '4 and 5-star heroes', 'summon', 'Trade it'],
  pearls:  ['#bfe6ff', 'Pearls', (s) => s.fishing.pearls, 'Better fishing gear and new waters', 'Fishing', 'explore', 'Go fishing'],
  quartz:  ['#f0a6ff', 'Quartz', (s) => s.mining.quartz, 'Better mining gear and new layers', 'Mining', 'explore', 'Go mining'],
  clover:  ['#7be86a', 'Clovers', (s) => s.farm.clover, 'Seeds, beds and garden tools', 'The garden', 'explore', 'To the garden'],
};
export const BAR = ['gold', 'gems', 'comets', 'dust', 'keys', 'chimes', 'marks', 'scales', 'shards', 'embers'];
const ART = { treats: 'treat' };
let open = null;
export function openWallet(g, first = 'gold') {
  open?.closeNow?.(); const s = g.s, go = (id) => { box.closeNow(); g.renderer.focus(false); g.renderer.open(id); }, store = g.cloud?.till && ['gems', 'comets', 'keys', 'chimes', 'bridles'];
  const big = h('div.walletbig'), show = (id) => { const [c, name, have, use, from, page, words] = MONEY[id]; big.style.setProperty('--c', c); big.replaceChildren(h('div.walletpic', {}, icon(ART[id] || id, 72)), h('div', {}, h('b.walletn', {}, id === 'lumens' ? have(s, g).toLocaleString('en-US') : fmt(D(have(s, g)))), h('h3', {}, name), h('dl', {}, h('dt', {}, 'Buys'), h('dd', {}, use), h('dt', {}, 'From'), h('dd', {}, from)), h('div.row.gap', {}, h('button.btn.go.slim', { type: 'button', onclick: () => go(page) }, words), store && store.includes(id) && h('button.btn.slim.storebtn', { type: 'button', onclick: () => go('topup') }, icon('chest', 20), 'Store')))); for (const b of grid.children) b.setAttribute('aria-pressed', String(b.dataset.id === id)); };
  const grid = h('div.walletgrid', {}, Object.entries(MONEY).filter(([id]) => id !== 'lumens' || g.cloud?.till).map(([id, [c, name, have]]) => { const n = D(have(s, g)); return h('button.walletone', { type: 'button', 'data-id': id, class: `walletone${n.lte(0) ? ' none' : ''}`, style: { '--c': c }, onclick: () => show(id) }, icon(ART[id] || id, 30), h('div', {}, h('b', {}, fmt(n)), h('span', {}, name))); }));
  const box = open = dialog('Your purse', h('div.wallet', {}, big, grid), [{ label: 'Close' }]); show(MONEY[first] ? first : 'gold');
}
