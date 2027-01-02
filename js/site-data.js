/* site-data.js - the searchable wiki: items, shops, quests, areas, monsters, people, titles and badges. Every entry is read from
   the files the game itself uses, so a change in js/config is a change here too. */
import { h } from './site.js';
import { icon } from './ui/dom.js';
import { art } from './engine/art.js';
import { orePic } from './engine/oreart.js';
import { plate } from './ui/titles.js';
import { nameOf as grindName } from './features/grind.js';
import * as B from './config/balance.js';
import * as BO from './config/bosses.js';
import * as C from './config/classes.js';
import * as K from './config/cosmetics.js';
import * as T from './config/titles.js';
import * as P from './config/people.js';
import * as Q from './config/quests.js';
import * as S from './config/shops.js';
import * as F from './config/buffs.js';
import * as GR from './config/grind.js';
import * as W from './config/wares.js';
import { STORE_MOUNTS, OUTFITS } from './config/exclusive.js';
import { PACKS } from './config/library.js';
import { AUCTION } from './online/auctions.js';
import { RATE } from './features/exchange.js';

const p = (...t) => h('p', {}, ...t), num = (n) => Number(n).toLocaleString('en-US'), img = (w) => h('img', { alt: '', style: { width: `${w}px` } }), cap = (t) => t[0].toUpperCase() + t.slice(1);
const fx = (o) => Object.entries(o || {}).filter(([k]) => B.AFFIXES[k]).map(([k, v]) => `${v > 0 ? '+' : '\u2212'}${Math.abs(Math.round(v * 10) / 10)}% ${B.AFFIXES[k].name.toLowerCase()}`).join(', '), el = (k) => B.ELEMENTS[k]?.name || '', area = (id) => B.BIOMES.find((b) => b.id === id)?.name || cap(id);
const need = (c) => Object.entries(c).map(([k, n]) => `${num(n)} ${grindName(k)}`).join(', '), rar = (t) => [B.rarity(t).name, B.rarity(t).color, t], body = C.classFor({ seed: 0, score: 4 });
const shown = (slot, look) => art.hero(img(110), { ...K.heroLook({ looks: { worn: {}, dyes: {} }, equipped: {} }, body), [slot]: K.lookOf(slot, look) }), ore = (pic, c = null) => { const i = img(84); i.src = orePic(pic, c); return i; };
const LEVEL = (t) => (t >= 7 ? 7 : t);
/* Each entry: { n: name, pic, kind, rare: [name, colour, order], text, facts: [[what, value]], from, el } */
const MAKE = {
  items: () => [
    ...Object.entries(GR.MATS).map(([, d]) => ({ n: d.name, pic: () => ore(d.pic, d.rare ? '#7f8fe0' : null), kind: 'Material', rare: rar(d.rare ? 2 : 0), text: `Drops in ${area(d.area)}${d.rare ? ', mostly from elites and bosses' : ''}.`, area: area(d.area) })),
    ...Object.entries(GR.PARTS).map(([, d]) => ({ n: d.name, pic: () => ore(d.pic, '#6fd38a'), kind: 'Part', rare: rar(3), text: 'A part for heirlooms, great works and special classes.', facts: [['Made from', need(d.cost)]], area: area(d.area) })),
    ...Object.entries(GR.WORKS).map(([, d]) => ({ n: d.name, pic: () => ore(d.pic, '#ff9d5c'), kind: 'Great work', rare: rar(5), text: 'Needed for legends.', facts: [['Made from', need(d.cost)]] })),
    ...Object.entries(GR.FINDS).map(([, d]) => ({ n: d.name, pic: () => ore(d.pic, '#ff9ad8'), kind: 'Find', rare: rar(6), text: 'A very rare drop. More copies give more.', facts: [['Gives', fx(d.fx)]], area: area(d.area) })),
    ...Object.entries(GR.HEIRLOOMS).map(([, d]) => ({ n: d.name, pic: () => shown(d.slot, d.look), kind: 'Heirloom', rare: rar(6), text: d.text, facts: [['Gives', `${fx(d.fx)}, always on`], ['Made from', need(d.cost)]] })),
    ...Object.entries(GR.LEGENDS).map(([, d]) => ({ n: d.name, pic: () => shown(d.slot, d.look), kind: 'Legend', rare: rar(7), text: d.text, facts: [['Gives', Object.entries(d.mult).map(([k, v]) => `+${Math.round(v * 100)}% ${{ atk: 'attack', hp: 'life', def: 'defense', gold: 'gold', xp: 'experience' }[k]}`).join(', ')], ['Made from', need(d.cost)], ['Heirlooms', Object.entries(d.need).map(([k, n]) => `${GR.HEIRLOOMS[k]?.name || grindName(k)} level ${n}`).join(', ')], ['Finds', d.finds.map(grindName).join(', ')]] })),
    ...Object.entries(B.RELICS).map(([id, d]) => ({ n: d.name, pic: () => art.apply(img(84), 'relic', id), kind: 'Relic', rare: rar(LEVEL(d.tier + 2)), text: 'From the Relic Vault under Summon. Every copy makes it stronger.', facts: [['Gives', fx(d.fx)]] })),
    ...Object.entries(B.COMPANIONS).map(([id, d]) => ({ n: d.name, pic: () => art.apply(img(96), 'companion', id), kind: 'Companion', rare: rar(LEVEL(d.tier + 2)), text: `${d.kind}. Strikes every ${d.every} seconds.`, facts: [['Gives', fx(d.fx)]], el: el(d.el) })),
    ...Object.entries(STORE_MOUNTS).map(([id, d]) => ({ n: d.name, pic: () => { const i = art.mount(img(130), id); i.style.height = 'auto'; return i; }, kind: 'Exclusive mount', rare: rar(7), text: 'Only from the Store.', facts: [['Gives', fx(d.fx)]], el: el(d.el) })),
    ...Object.entries(OUTFITS).filter(([id]) => id !== 'firstlight').map(([, d]) => ({ n: d.name, pic: () => art.hero(img(110), { ...K.heroLook({ looks: { worn: {}, dyes: {} }, equipped: {} }, body), ...Object.fromEntries(Object.entries(d.look).map(([k, l]) => [k, K.lookOf(k, l)])) }), kind: 'Exclusive look', rare: rar(7), text: d.note })),
    ...Object.entries(B.SETS).map(([, d]) => ({ n: `${d.name} set`, pic: () => icon('shirt', 64), kind: 'Gear set', rare: [B.rarity(B.SET_MIN_RARITY).name, d.color, B.SET_MIN_RARITY], text: 'Pieces with this name help each other.', facts: [['Two pieces', fx(d.two)], ['Four pieces', fx(d.four)]] })),
    ...P.FOODS.map(([n, b]) => ({ n, pic: () => icon('mug', 64), kind: 'Food', rare: rar(1), text: 'Sold in the Night Market.', facts: [['Gives', `${F.BUFFS[b]?.name || cap(b)} for a while`]] })),
  ],
  shops: () => [
    ...Object.values(S.SHOPS).map((d) => ({ n: d.name, pic: () => icon('shop', 72), kind: 'Shop', text: d.blurb, facts: [['Pays with', S.CURRENCIES[d.currency]?.name || cap(d.currency)], ['New stock', `every ${d.minutes >= 60 ? `${d.minutes / 60} hours` : `${d.minutes} minutes`}`], ['Gear', `${d.gear.count} pieces, ${B.rarity(d.gear.min).name} or better`], ['Cheapest piece', d.currency === 'gold' ? `the gold of ${num(d.gear.price[d.gear.min])} enemies` : `${num(d.gear.price[d.gear.min])} ${S.CURRENCIES[d.currency]?.name.toLowerCase()}`], ...(d.unlock ? [['Opens', d.unlock.text]] : [])] })),
    ...Object.entries(W.WARES).filter(([, d]) => d.c > 0 && d.name && !d.hidden).map(([, d]) => ({ n: d.name, pic: () => { const [k, id] = d.has?.[0] || []; if (k === 'mount') { const i = art.mount(img(120), id); i.style.height = 'auto'; return i; } return icon(k === 'gems' ? 'gems' : k === 'comets' ? 'comets' : 'gift', 64); }, kind: 'Store', text: d.text || d.note || 'For sale in the Store.', facts: [['Price', `${num(d.c)} Lumens`], ...(d.one ? [['Limit', 'one for each player']] : [])] })),
  ],
  quests: () => [
    ...Q.STORY.map((s, i) => ({ n: s.title, pic: () => icon('scroll', 64), kind: 'Story', ord: i, text: s.text, facts: [['Chapter', String(i + 1)], ['Goal', goal(s.goal)], ['Pays', `${s.gems} gems`]] })),
    ...Q.CONTRACTS.map((c) => ({ n: c.names[0], pic: () => icon('flag', 64), kind: 'Contract', text: `Also seen as ${c.names.slice(1).join(' and ')}. Goals grow with your adventurer rank.`, facts: [['First goal', c.text(c.amount(0), c.kind === 'el' ? 'fire' : 2)]] })),
    ...Object.entries(GR.LINES).filter(([, l]) => l.dayName).map(([k, l]) => ({ n: l.dayName, pic: () => icon('star', 64), kind: 'Daily', text: `A daily for the ${grindName(k)} class. Its weekly is called ${l.weekName}.`, facts: [['Goal', goal(l.day)], ['Weekly goal', goal(l.week)], ['Pays', l.seal]] })),
  ],
  areas: () => [...B.BIOMES.map((b, i) => ({ n: b.name, pic: () => scene(i), wide: true, kind: 'Area', el: el(b.el), text: `Floors ${i * B.FLOORS_PER_BIOME + 1} to ${(i + 1) * B.FLOORS_PER_BIOME} first, then again every ${B.BIOMES.length * B.FLOORS_PER_BIOME} floors in new colours.`, facts: [['Monsters', b.mobs.map((m) => m[1]).join(', ')], ['Guardian', b.bosses[0]], ['Materials', Object.values(GR.MATS).filter((m) => m.area === b.id).map((m) => m.name).join(', ')], ['Bring', `${Object.values(B.ELEMENTS).find((e) => e.beats === b.el)?.name || ''} weapons`]] })),
    ...Object.entries(P.PLACES).map(([k, d]) => ({ n: d.name, pic: () => { const l = h('div.scene'); art.placeLayer(l, k, {}); return l; }, wide: true, kind: 'Town', text: d.blurb }))],
  monsters: () => [
    ...B.BIOMES.flatMap((b) => b.mobs.map((m) => ({ n: m[1], pic: () => art.apply(img(96), 'enemy', m[0], { art: m[0], color: m[2] }), kind: 'Monster', el: el(b.el), area: b.name, text: `Lives in ${b.name}.`, facts: [['Weak to', Object.values(B.ELEMENTS).find((e) => e.beats === b.el)?.name]] }))),
    ...BO.CALAMITY_KEYS.map((k, i) => { const c = BO.CALAMITIES[k], f = (i + 1) * BO.CALAMITY_EVERY, b = BO.bossFor(f); return { n: c.name, pic: () => art.apply(img(130), 'boss', b.art, { art: b.art, color: b.color, deco: b.deco }), kind: 'Calamity', el: el(b.el), text: c.tale, facts: [['First on', `floor ${f}`], ['Time', `${BO.CALAMITY.time} seconds`], ['First win', `${BO.CALAMITY.gems} gems and ${c.bonus}, forever`]] }; }),
    ...Array.from({ length: 40 }, (_, i) => (i + 1) * B.COMBAT.bossEvery).filter((f) => f % BO.CALAMITY_EVERY).map((f) => { const b = BO.bossFor(f); return { n: b.name, pic: () => art.apply(img(110), 'boss', b.art, { art: b.art, color: b.color, deco: b.deco }), kind: 'Boss', el: el(b.el), ord: f, text: `Waits on floor ${f}.`, facts: [['Time', `${b.time} seconds`], ...(b.traits?.length ? [['Traits', b.traits.map((t) => `${BO.TRAITS[t].name} (${BO.TRAITS[t].text})`).join(', ')]] : [])] }; }),
    ...[...new Map(PACKS.flatMap((x) => x.monsters.map((m) => [m[1], x]))).keys()].sort().map((n) => ({ n, pic: () => icon('tower', 56), kind: 'Wanderer', text: 'A stray from another dungeon. It can turn up in any area.' })),
  ],
  people: () => [
    ...Array.from({ length: 48 }, (_, i) => { const x = P.person({ seed: i * 7919 + 31, score: 2 + (i % 11) }); return { n: x.name, pic: () => art.hero(img(110), x.look), kind: P.ROLES[x.role].name, text: `\u201c${P.line(x, 'greet')}\u201d`, facts: [['Class', x.cls.name], ['Mood', cap(x.mood)], ['In your party', fx(x.fx)]] }; }),
  ],
  titles: () => Object.entries(T.TITLES).flatMap(([id, t]) => t.names.map((n, i) => ({ n, pic: () => plate(T.titleOf({ title: {} }, id, i + 1)), plate: true, kind: t.feat, ord: i, rare: [`Step ${i + 1}`, t.color, i], text: i === t.names.length - 1 ? 'After this one the title goes on with numbers, without end.' : `Step ${i + 1} of this title.`, facts: [[t.feat, num(T.goal(id, i + 1))]] }))),
  badges: () => [
    ...BO.CALAMITY_KEYS.map((k, i) => { const c = BO.CALAMITIES[k], b = BO.bossFor((i + 1) * BO.CALAMITY_EVERY); return { n: `Trophy of ${c.name}`, pic: () => art.apply(img(110), 'boss', b.art, { art: b.art, color: b.color, deco: b.deco }), kind: 'Trophy', text: `Beat ${c.name}, first on floor ${(i + 1) * BO.CALAMITY_EVERY}.`, facts: [['Keeps giving', c.bonus]] }; }),
    ...Object.values(B.MILESTONES).map((m) => ({ n: m.name, pic: () => icon('star', 64), kind: 'Milestone', text: `It starts with: ${m.text(m.goal(0)).toLowerCase()}. Every step has a next one.`, facts: [['Steps', [0, 1, 2, 3].map((t) => num(m.goal(t))).join(', ')], ['First step pays', `${m.gems(0)} gems`]] })),
  ],
};
const COUNT = { best: (n) => `Reach floor ${n}`, forges: (n) => `Forge ${n} times`, trophies: (n) => `Beat ${n} Calamit${n === 1 ? 'y' : 'ies'}` };
function goal([k, n]) { if (COUNT[k]) return COUNT[k](n); if (k.startsWith('el:')) return `Defeat ${num(n)} ${el(k.slice(3))} enemies`; const w = k.replace(/([A-Z])/g, ' $1').replace(/[:_]/g, ' ').toLowerCase(); return ({ kills: `Defeat ${num(n)} enemies`, bosses: `Beat ${num(n)} bosses`, elites: `Beat ${num(n)} elites`, pulls: `Summon ${num(n)} times`, ascensions: `Ascend ${num(n)} time${n === 1 ? '' : 's'}`, salvaged: `Salvage ${num(n)} pieces of gear`, level: `Reach level ${num(n)}`, bestLevel: `Reach level ${num(n)}` })[k] || `${cap(w)}: ${num(n)}`; }
function scene(i) { const b = { ...B.BIOMES[i], index: i, cycle: 0 }, v = h('div.scene'); for (const k of ['sky', 'far', 'mid', 'ground']) { const l = h('div.layer'); art.layer(l, b, k); v.append(l); } return v; }

/* ---------- Pages of plain words ---------- */
const WICK = [
  ['Climbing', ['Push to the next boss', 'Stay on floor 200', 'Farm gold for 30 minutes', 'Be careful', 'Ascend when it is worth it']],
  ['Saving', ['Save my gems', 'Keep 5000 gems', 'Never ascend', 'Stop summoning']],
  ['Getting stronger', ['What helps most?', 'Equip the best gear', 'Get me 5 five-star heroes', 'Get me SSS gear', 'Level up my squad']],
  ['Every day', ['Do the dailies', 'Can you do the weeklies?', 'Fish for 20 minutes', 'When you are stuck, fish for 10 minutes', 'When do the dailies reset?']],
];
const WORDS = {
  market: () => [h('h2', {}, 'Auction house'), p(`Players sell gear and materials to each other for gems. You find it in the game under Shops.`), h('ol.steps', {}, [['Put something up', `Choose the first bid and how long it runs: ${AUCTION.hours.join(', ')} hours. You can have ${AUCTION.mine} at a time.`], ['People bid', `Each bid is at least ${AUCTION.step * 100}% more than the last. If somebody bids more than you, your gems come back.`], ['The highest bid wins', `The seller gets the gems, less ${AUCTION.fee * 100}% for the house.`]].map(([a, b]) => h('li', {}, h('b', {}, a), h('span', {}, b)))), h('h2', {}, 'Exchange'), h('div.scroll', {}, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'You give'), h('th', {}, 'You get'))), h('tbody', {}, h('tr', {}, h('td', {}, `${RATE.ticket} gems`), h('td', {}, '1 Comet Ticket')), h('tr', {}, h('td', {}, '1 Comet Ticket'), h('td', {}, `${RATE.back} gems`)), h('tr', {}, h('td', {}, `Gold, up to ${RATE.daily} times a day`), h('td', {}, `${RATE.goldGems} gems`)))))],
  codes: () => [h('h2', {}, 'How codes work'), h('ol.steps', {}, [['Find a code', 'We hand them out in the news and in the game chat.'], ['Open Codes in the game', 'It is in the Menu.'], ['Type it in', 'What it gives lands in your game at once. Most codes work once for each player, and some only for a while.']].map(([a, b]) => h('li', {}, h('b', {}, a), h('span', {}, b)))), h('a.big.go', { href: 'news.html' }, 'Look in the news')],
  wick: () => [h('h2', {}, 'Telling Wick what to do'), p('Wick is your pilot. With Autopilot+ you can talk to him in your own words, in English or Taglish. Copy one of these, or say it your way.'), ...WICK.map(([t, l]) => h('section.say', {}, h('h3', {}, t), h('div.says', {}, l.map((x) => { const b = h('button', { type: 'button', title: 'Copy', onclick: async () => { try { await navigator.clipboard.writeText(x); b.dataset.done = 'Copied'; setTimeout(() => { delete b.dataset.done; }, 1500); } catch { /* not allowed */ } } }, x); return b; })))), p('You can put several wishes in one message, such as \u201cFish for 20 minutes, then push to the next boss, and keep 5000 gems\u201d.')],
};
const LEAD = { items: 'Materials, heirlooms, relics, companions and exclusives.', shops: 'Who sells what, and what the Store has.', quests: 'The story, contracts and dailies.', areas: 'Where the climb leads, and the places in town.', monsters: 'Everything that wants to stop you.', people: 'Some of the adventurers you can meet. There is no end to them.', market: 'Trading with other players.', titles: 'The signs above your head.', badges: 'Trophies and milestones that stay with you.', codes: 'Free gifts.', wick: 'Ready-made wishes for your pilot.' };

/* ---------- The list ---------- */
const box = document.getElementById('data'), made = {}, SIZE = 24;
function catalog(k) {
  const all = made[k] ??= MAKE[k]().map((x, i) => ({ ord: i, ...x, find: [x.n, x.kind, x.text, x.el, x.area, ...(x.facts || []).flat()].join(' ').toLowerCase() })), uniq = (f) => [...new Set(all.map((x) => x[f]).filter(Boolean))]; let shown_ = SIZE;
  const q = h('input.search', { type: 'search', placeholder: `Search ${num(all.length)} entries`, 'aria-label': 'Search' }), pick = (label, l) => h('select', { 'aria-label': label }, h('option', { value: '' }, label), l.map((v) => h('option', { value: v }, v))), kind = pick('All kinds', uniq('kind')), els = pick('Any element', uniq('el')), ar = pick('Any area', uniq('area')), rs = all.some((x) => x.rare) && k === 'items' ? pick('Any rarity', [...new Map(all.filter((x) => x.rare).map((x) => [x.rare[2], x.rare[0]]))].sort((a, b) => a[0] - b[0]).map((x) => x[1])) : null, sort = h('select', { 'aria-label': 'Order' }, [['', 'In order'], ['az', 'Name'], ...(rs ? [['rare', 'Rarest first']] : [])].map(([v, t]) => h('option', { value: v }, t)));
  const grid = h('div.tiles'), count = h('p.dim'), more = h('button.big', { type: 'button', onclick: () => { shown_ += SIZE * 2; draw(); } }, 'Show more');
  const draw = () => { const w = q.value.toLowerCase().split(/\s+/).filter(Boolean), l = all.filter((x) => (!kind.value || x.kind === kind.value) && (!els.value || x.el === els.value) && (!ar.value || x.area === ar.value) && (!rs?.value || x.rare?.[0] === rs.value) && w.every((t) => x.find.includes(t))); if (sort.value === 'az') l.sort((a, b) => a.n.localeCompare(b.n)); else if (sort.value === 'rare') l.sort((a, b) => (b.rare?.[2] ?? -1) - (a.rare?.[2] ?? -1)); count.textContent = l.length === all.length ? `${num(l.length)} entries` : `${num(l.length)} of ${num(all.length)}`; more.hidden = l.length <= shown_;
    grid.replaceChildren(...l.slice(0, shown_).map(tile), l.length ? '' : p('Nothing matches that. Try fewer words or another filter.')); };
  const fresh = () => { shown_ = SIZE; draw(); }; for (const s of [kind, els, ar, rs, sort].filter(Boolean)) s.addEventListener('change', fresh); q.addEventListener('input', fresh); draw();
  return [h('div.filters', {}, q, uniq('kind').length > 1 && kind, uniq('el').length > 1 && els, uniq('area').length > 1 && ar, rs, sort), count, grid, more];
}
function tile(x) { let pic = null; try { pic = x.pic?.(); } catch (e) { console.warn(x.n, e); } return h(`article.entry${x.wide ? '.wide' : ''}`, {}, pic && h(`div.epic${x.plate ? '.plates' : ''}`, {}, pic), h('div.ebody', {}, h('h3', {}, x.n), h('div.meta', {}, h('span.tag', { style: { '--k': '#b9b7ff' } }, x.kind), x.rare && h('b', { style: { color: x.rare[1] } }, x.rare[0]), x.el && h('b', { style: { color: Object.values(B.ELEMENTS).find((e) => e.name === x.el)?.color } }, x.el)), h('p', {}, x.text), x.facts?.length ? h('dl', {}, x.facts.filter((f) => f[1]).map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b)))) : '')); }
function open() {
  const k = Object.hasOwn(LEAD, location.hash.slice(1)) ? location.hash.slice(1) : 'items'; let title = ''; for (const a of document.querySelectorAll('#kinds a')) { const on = a.getAttribute('href') === `#${k}`; on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); if (on) { title = a.textContent; a.scrollIntoView({ block: 'nearest', inline: 'center' }); } } document.title = `${title} | Lanternfall wiki`;
  box.replaceChildren(h('div.bar', {}, h('h1', {}, title)), h('p.lead', {}, LEAD[k]), ...(MAKE[k] ? catalog(k) : [h('div.guide', {}, WORDS[k]())]).filter(Boolean)); scrollTo(0, 0);
}
addEventListener('hashchange', open); open();
export { MAKE, WICK };
