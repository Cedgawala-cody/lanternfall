/* wallet.js - everything you own that can be spent, what it is for, and where to get more. Opened from the bar at the top. */
import { RATE, goldPrice, usedToday, buyTickets, sellTickets, goldForGems } from '../features/exchange.js';
import { openShop } from './tabs/topup.js';
import { h, icon } from './dom.js';
import { D, fmt } from '../core/bignum.js';
import { dialog } from './overlay.js';

/* id: [colour, name, amount, what it buys, where it comes from, page where it is spent, words on the button] */
export const MONEY = {
  gold:    ['#ffc62e', 'Gold', (s) => s.gold, 'Forging gear, levelling the squad and the cart', 'Every enemy, and salvaged gear', 'squad', 'Level the squad'],
  gems:    ['#3fd9ff', 'Gems', (s) => s.gems, 'Summons, classes, shops, party places and early rolls', 'Bosses, Calamities, contracts and quests', 'summon', 'Summon'],
  comets:  ['#c58bff', 'Comet Tickets', (s) => s.wish.comets, 'Every summon: heroes 3, relics and companions 1, mounts 12', 'Bosses, daily gifts, the tower, the arena and wars', 'summon', 'Summon'],
  lumens:  ['#ff8ad0', 'Lumens', (s, g) => g?.cloud?.till?.lumens || 0, 'Exclusives and everything else in the Store', 'The Store, or Vigils: 10 become 5', 'topup', 'Open the Store'],
  vigils:  ['#6fd6ff', 'Vigils', (s, g) => g?.cloud?.vigils?.n || 0, 'Lumens: 10 become 5', 'Being online: one every 10 minutes, up to 30 a day', 'topup', 'Swap for Lumens'],
};
/** Swap one kind for another, right in the purse. */
function swapBox(g, redraw) {
  const s = g.s, does = (fn, words) => () => { if (!fn()) return; g.chimes.play('rare'); g.changed(true); g.toast(words, { color: 'var(--gold)' }); redraw(); }, price = goldPrice(s), left = RATE.daily - usedToday(s);
  const row = (from, a, to, b, on, fn) => h('button.swap', { type: 'button', disabled: !on, onclick: does(fn, `You got ${b} ${MONEY[to][1]}`) }, h('span', {}, icon(from, 22), a), h('i', {}, '\u2192'), h('span', {}, icon(to, 22), b));
  return h('div.swaps', {}, h('h3', {}, 'Exchange'), h('div.swapgrid', {}, row('gems', fmt(RATE.ticket * 10), 'comets', '10', s.gems >= RATE.ticket * 10, () => buyTickets(s, 10)), row('gems', fmt(RATE.ticket * 100), 'comets', '100', s.gems >= RATE.ticket * 100, () => buyTickets(s, 100)), row('comets', '10', 'gems', fmt(RATE.back * 10), s.wish.comets >= 10, () => sellTickets(s, 10)), row('gold', fmt(price), 'gems', String(RATE.goldGems), left > 0 && s.gold.gte(price), () => goldForGems(s))),
    h('p.dim.small', {}, `Gold for gems: ${left} of ${RATE.daily} left today, dearer each time.`, g.cloud?.vigils ? ' Vigils become Lumens in the Store. ' : ' ', g.cloud?.hub ? 'Tickets can also be sold to other players for gems, under World, Online.' : ''));
}
let open = null;
export function openWallet(g, first = 'gold') {
  open?.closeNow?.(); const s = g.s, go = (id, at = '') => { box.closeNow(); if (at) return openShop(g, at); g.renderer.focus(false); g.renderer.open(id); }, store = g.cloud?.till && ['gems', 'comets'];
  let at = ''; const big = h('div.walletbig'), show = (id) => { at = id; const [c, name, have, use, from, page, words] = MONEY[id]; big.style.setProperty('--c', c); big.replaceChildren(h('div.walletpic', {}, icon(id, 72)), h('div', {}, h('b.walletn', {}, id === 'lumens' || id === 'vigils' ? have(s, g).toLocaleString('en-US') : fmt(D(have(s, g)))), h('h3', {}, name), h('dl', {}, h('dt', {}, 'Buys'), h('dd', {}, use), h('dt', {}, 'From'), h('dd', {}, from)), h('div.row.gap', {}, h('button.btn.go.slim', { type: 'button', onclick: () => go(page, id === 'vigils' ? 'lumens' : '') }, words), store && store.includes(id) && h('button.btn.slim.storebtn', { type: 'button', onclick: () => go('topup') }, icon('chest', 20), 'Store')))); for (const b of grid.children) b.setAttribute('aria-pressed', String(b.dataset.id === id)); };
  const grid = h('div.walletgrid'), fillGrid = () => grid.replaceChildren(...Object.entries(MONEY).filter(([id]) => !['lumens', 'vigils'].includes(id) || g.cloud?.till).map(([id, [c, name, have]]) => { const n = D(have(s, g)); return h('button.walletone', { type: 'button', 'data-id': id, class: `walletone${n.lte(0) ? ' none' : ''}`, style: { '--c': c }, onclick: () => show(id) }, icon(id, 30), h('div', {}, h('b', {}, fmt(n)), h('span', {}, name))); }));
  const swaps = h('div'), drawSwaps = () => swaps.replaceChildren(swapBox(g, () => { drawSwaps(); fillGrid(); show(at); })); drawSwaps();
  const box = open = dialog('Your purse', h('div.wallet', {}, big, grid, swaps), [{ label: 'Close' }]); show(MONEY[first] ? first : 'gold');
}
