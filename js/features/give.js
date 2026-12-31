/* give.js - presents by name: turns "mythic weapon" into something that can be handed over, and hands it over.
   Knows nothing about players or the internet. A present is plain data: { kind, id, n, text? }. */
import { D, fmt } from '../core/bignum.js';
import { CURRENCIES, POINTS, OLD_MONEY } from '../config/shops.js';
import { SLOTS, SLOT_KEYS, GACHA_TIERS, RELICS, COMPANIONS, RARITIES, LOOT } from '../config/balance.js';
import { BUFFS, BUFF_KEYS } from '../config/buffs.js';
import { makeId, info } from '../config/collect.js';
import { addFound, wearTitle, cleanFx, fxText } from '../config/titles.js';
import { bossFor } from '../config/bosses.js';
import { makeItem } from '../engine/items.js';
import { grant } from '../engine/gacha.js';
import { addBuff, grantClass } from '../engine/kit.js';
import { SPECIAL, specialOf, classFor } from '../config/classes.js';
import { addHero, heroId, heroInfo } from './heroes.js';
import { hatch, addEgg, petInfo, PETS } from './pets.js';
import { findCard, sortCards } from './skills.js';
import { newFurniture, decorate } from './home.js';
import { BREEDS, STORE_BREEDS, MOUNTS, give as giveMount, mountInfo } from './mounts.js';
import { OUTFITS, NAMES, HONOURS, outfitOf, inkOf, honourOf } from '../config/exclusive.js';
import { JOB_KEYS } from './craft.js';
import { newSeed } from './clean.js';

const SAFE = 1e15, HUGE = 1e300, GRADES = [3.4, 5.4, 7.4, 9.4];
export const plain = (t) => String(t).toLowerCase().replace(/['\u2019]/g, '').replace(/[^a-z0-9+]+/g, ' ').trim();
const byName = new Map(), byKey = new Map();
/** Everything that can be given: [{ kind, id, name, max }]. */
export const GOODS = [];
function add(kind, id, name, max, ...more) {
  const x = { kind, id: String(id), name, max }; GOODS.push(x); byKey.set(`${kind}|${id}`, x);
  for (const w of [name, ...more].map(plain)) for (const v of [w, w.replace(/s$/, '')]) if (v && !byName.has(v)) byName.set(v, x);
}
for (const [k, c] of Object.entries({ ...CURRENCIES, ...POINTS })) add('coin', k, c.name, ['gold', 'shards'].includes(k) ? HUGE : k === 'embers' ? 1e5 : SAFE, k, ...({ gems: ['diamonds'], comets: ['tickets', 'ticket'] }[k] || []));
for (const [k, n, ...more] of [['treats', 'Pet treats', 'treats'], ['gifts', 'Friendship gifts', 'gifts'], ...JOB_KEYS.map((k) => [k, k[0].toUpperCase() + k.slice(1)])]) add('stock', k, n, 1e12, ...more);
add('levels', '', 'Levels', 1e6); add('seats', '', 'Party places', 100, 'seats');
RARITIES.map((r, i) => [r, i]).sort((a, b) => (b[1] === 5) - (a[1] === 5) || b[1] - a[1]).forEach(([r, i]) => {
  const first = i === 5;                                                                       // no rarity named: Mythic
  for (const k of SLOT_KEYS) add('gear', `${k}:${i}`, `${r.name} ${SLOTS[k].name}`, 50, `${r.name} ${k}`, ...(first ? [SLOTS[k].name, k] : []));
  add('gear', `any:${i}`, `${r.name} Gear`, 50, `${r.name} item`, ...(first ? ['gear', 'item'] : [])); add('set', i, `${r.name} Gear Set`, 5, `${r.name} set`, ...(first ? ['gear set', 'set'] : []));
});
[3, 2, 1, 0].forEach((t) => {
  const T = GACHA_TIERS[t].name, first = (w) => (t === 3 ? [w] : []);
  for (const [k, w] of [['relics', 'Relic'], ['companions', 'Companion']]) add(k, `tier${t}`, `${T} ${w}`, 100, ...first(w));
  add('mount', `wild${t}`, `${T} Mount`, 100, ...first('mount')); add('pet', t, `${T} Pet`, 50, ...first('pet')); add('egg', t, `${T} Egg`, 12, ...first('egg'));
  add('card', t, `${T} Card`, 40, ...first('card')); add('home', t, `${T} Furniture`, 50, ...first('furniture'));
});
for (const n of [5, 4, 3]) add('hero', n, `${n}-Star Hero`, 100, `${n}star hero`, `hero ${n}`, ...(n === 5 ? ['hero'] : []));
for (const k of BUFF_KEYS) add('buff', k, `${BUFFS[k].name} Buff`, 1e5, BUFFS[k].name, k); add('buff', 'all', 'All Buffs', 1e5);
for (const k of [...BREEDS, ...STORE_BREEDS]) add('mount', k, MOUNTS[k].name, 100, k);
for (const [b, all, w] of [['relics', RELICS, 'relic'], ['companions', COMPANIONS, 'companion']]) for (const [k, d] of Object.entries(all)) add(b, k, byName.has(plain(d.name)) ? `${d.name} the ${w}` : d.name, 100, `${d.name} ${w}`);
for (const k in SPECIAL) add('class', k, `${classFor(SPECIAL[k]).name} Class`, 1, classFor(SPECIAL[k]).name, k);
for (const [k, o] of Object.entries(OUTFITS)) add('outfit', k, `${o.name} Outfit`, 1, o.name); for (const [k, o] of Object.entries(NAMES)) add('names', k, `${o.name} Name Colour`, 1); for (const [k, o] of Object.entries(HONOURS)) add('honour', k, `\u201c${o.text}\u201d Title`, 1, o.text);
byKey.set('pass|', { kind: 'pass', id: '', name: 'Lantern Pass', max: 365 });
byKey.set('title|', { kind: 'title', id: '', name: 'Title', max: 1 });

/** Something from the exclusives of a week. It has no place in GOODS, there is no end to them. */
const weekly = (kind, id) => { if (typeof id !== 'string' || !/^w(eekly~)?\d{4,6}[ab]?$/.test(id)) return null; const c = kind === 'class' && specialOf(id), x = kind === 'mount' ? mountInfo(id) : kind === 'outfit' ? outfitOf(id) : kind === 'names' ? inkOf(id) : kind === 'honour' ? honourOf(id) : c ? classFor(c) : null; return x ? { kind, id, max: 1, name: kind === 'mount' ? x.name : kind === 'honour' ? `\u201c${x.text}\u201d Title` : `${x.name} ${{ outfit: 'Outfit', names: 'Name Colour', class: 'Class' }[kind]}` } : null; };
export const find = (text) => { const w = plain(text); return byName.get(w) || byName.get(w.replace(/s$/, '')) || null; };
/** Good suggestions for something half typed. */
export function suggest(text, n = 8) { const w = plain(text); return GOODS.filter((x) => plain(x.name).startsWith(w)).concat(GOODS.filter((x) => !plain(x.name).startsWith(w) && plain(x.name).includes(w))).slice(0, n); }
/** "10", "2,500", "10k", "1.5m", "1e30" - or null. */
export function amount(t) { const m = /^(\d[\d,]*(?:\.\d+)?(?:e\d{1,3})?)([kmbt]?)$/i.exec(t || ''); if (!m) return null; const v = Number(m[1].replace(/,/g, '')) * { '': 1, k: 1e3, m: 1e6, b: 1e9, t: 1e12 }[m[2].toLowerCase()]; return Number.isFinite(v) && v >= 1 ? v : null; }
/** Words, with "several in quotes" kept together. */
export const words = (t) => [...String(t).matchAll(/"([^"]*)"|\u201c([^\u201d]*)\u201d|(\S+)/g)].map((m) => ({ t: m[1] ?? m[2] ?? m[3], q: m[3] === undefined }));
/** "mythic weapon Ced 3" -> { good, who, n }. The amount may also stand before the name; the item may come after it. */
export function parse(text) {
  let w = words(text), n = null; const join = (l) => l.map((x) => x.t).join(' ');
  if (w.length > 1 && !w.at(-1).q && (n = amount(w.at(-1).t))) w = w.slice(0, -1);
  for (let i = w.length; i > 0; i--) { const good = find(join(w.slice(0, i))); if (!good) continue; let rest = w.slice(i); if (n === null && rest.length && !rest[0].q && (n = amount(rest[0].t))) rest = rest.slice(1); return { good, who: join(rest), n: n ?? 1 }; }
  for (let i = 1; i < w.length; i++) { const good = find(join(w.slice(i))); if (good) return { good, who: join(w.slice(0, i)), n: n ?? 1 }; }
  return null;
}
/** A present is only data from outside: null unless it is something real, and never more than allowed. */
export function check(p) {
  if ((p?.kind === 'coin' || p?.kind === 'stock') && Object.hasOwn(OLD_MONEY, p.id)) { const [id, each] = OLD_MONEY[p.id]; p = { ...p, kind: 'coin', id, n: Math.max(1, Math.round(Number(p.n) * each)) }; } else if (p?.kind === 'coin' && p.id === 'dust') p = { ...p, id: 'gold' };
  const good = byKey.get(`${p?.kind}|${p?.id}`) || weekly(p?.kind, p?.id), n = Math.floor(Number(p?.n)); if (!good || !Number.isFinite(n) || n < 1) return null;
  if (good.kind === 'title') { const text = String(p.text || '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f]/g, '').trim().slice(0, 32); const fx = typeof p.b === 'string' ? cleanFx(Object.fromEntries(p.b.slice(0, 400).split(',').map((x) => x.split(':')))) : null; return text ? { good, n: 1, text, ...(fx ? { fx } : {}) } : null; }
  return { good, n: Math.min(good.max, n) };
}
export const count = (n) => (n < 1e6 ? Number(n).toLocaleString('en-US') : fmt(D(n)));
export function describe({ good, n, text, fx }) { return ['class', 'outfit', 'names', 'honour'].includes(good.kind) ? `the ${good.name}` : good.kind === 'title' ? `the title \u201c${text}\u201d${fx ? ` (${fxText(fx)})` : ''}` : good.kind === 'pass' ? `${good.name}, ${n} days` : good.kind === 'buff' ? `${good.name}, ${count(n)} minute${n > 1 ? 's' : ''}` : `${count(n)} \u00d7 ${good.name}`; }

/** Things that are kept for good: is it there already? Used to bring back what was bought after starting over. */
export const KEEPS = ['mount', 'class', 'outfit', 'names', 'honour'];
export function has(s, { kind, id }) {
  return kind === 'mount' ? id.startsWith('wild') || !!s.mounts.own[id] : kind === 'class' ? [s.cls, ...s.roster].some((x) => x.seed === specialOf(id)?.seed) : kind === 'names' ? s.names.own.includes(id) : kind === 'honour' ? s.title.found.some((x) => x.s === honourOf(id)?.s) : kind === 'outfit' ? Object.entries(outfitOf(id)?.look || {}).every(([p, l]) => s.looks.own[p].some((x) => x.s === l.s && x.x === l.x)) : false;
}
/** Hand it over. Returns what it was, or null when it was nothing real. */
export function hand(sim, present, rng = Math.random) {
  const p = check(present); if (!p) return null;
  const { good: { kind, id }, n } = p, s = sim.s, each = (fn) => { let last; for (let i = 0; i < n; i++) last = fn(); return last; };
  const item = (slot, rar) => { const it = makeItem(s.nextId++, { floor: Math.max(1, s.bestFloor), rar, slot, rng }); if (s.settings.autoEquip && sim.isUpgrade(it)) sim.equip(it); else { while (s.inventory.length >= LOOT.inventoryCap && s.inventory.some((x) => !x.lock)) { it.lock = true; s.inventory.push(it); sim.trimInventory(); it.lock = false; return; } s.inventory.push(it); } };
  let name = '';
  if (kind === 'coin') { if (id === 'comets') s.wish.comets = Math.min(SAFE, s.wish.comets + n); else if (typeof s[id] === 'number') { s[id] = Math.min(SAFE, s[id] + n); if (id === 'embers') s.emberTotal += n; } else s[id] = s[id].add(n); }
  else if (kind === 'stock') { const at = id === 'treats' ? s.pets : id === 'gifts' ? s : s.craft.mat; at[id] = Math.min(SAFE, at[id] + n); }
  else if (kind === 'pass') s.pass.left = Math.min(3650, s.pass.left + n);
  else if (kind === 'levels') s.level += n;
  else if (kind === 'seats') s.seats = Math.min(1000, s.seats + n);
  else if (kind === 'gear') { const [slot, rar] = id.split(':'); each(() => item(slot === 'any' ? undefined : slot, Number(rar))); }
  else if (kind === 'set') each(() => { for (const k of SLOT_KEYS) item(k, Number(id)); });
  else if (kind === 'relics' || kind === 'companions') name = info(kind, each(() => { const x = /^tier\d$/.test(id) ? makeId(Number(id[4]), GRADES[id[4]], rng) : id; grant(s, kind, x); return x; })).name;
  else if (kind === 'mount') name = mountInfo(each(() => giveMount(s, /^wild\d$/.test(id) ? `${id}~${newSeed(rng)}` : id).id)).name;
  else if (kind === 'hero') name = heroInfo(each(() => addHero(s, heroId(Number(id), newSeed(rng))).id)).name;
  else if (kind === 'pet') name = petInfo(each(() => hatch(s, { id: s.pets.next++, seed: newSeed(rng), score: GRADES[id] }))).name;
  else if (kind === 'egg') each(() => { if (s.pets.eggs.length < PETS.eggs) addEgg(s, GRADES[id], rng); else hatch(s, { id: s.pets.next++, seed: newSeed(rng), score: GRADES[id] }); });
  else if (kind === 'card') { name = each(() => { const c = findCard(s, { ...bossFor(65 + Math.floor(rng() * 4000) * 5), boss: true }, rng); c.score = GRADES[id]; return c; }).name; sortCards(s); }
  else if (kind === 'home') { name = each(() => newFurniture(s, GRADES[id], rng)).name; decorate(s); }
  else if (kind === 'buff') for (const k of id === 'all' ? BUFF_KEYS : [id]) addBuff(s, k, 1, n);
  else if (kind === 'class') { if (grantClass(s, id)) sim.bus.emit('newclass', specialOf(id)); else return `${describe(p)}, which you already had`; }
  else if (kind === 'outfit') { const o = outfitOf(id), dyes = o.dyes || {}; for (const [p, l] of Object.entries(o.look)) { if (!s.looks.own[p].some((x) => x.s === l.s && x.x === l.x)) s.looks.own[p].unshift({ ...l }); s.looks.worn[p] = { ...l }; if (dyes[p]) s.looks.dyes[p] = dyes[p]; else delete s.looks.dyes[p]; } if (!s.looks.outfits.some((x) => x.name === o.name)) s.looks.outfits.push({ name: o.name, worn: structuredClone(o.look), dyes: { ...dyes } }); }
  else if (kind === 'names') { if (!s.names.own.includes(id)) s.names.own.push(id); s.names.on = id; }
  else if (kind === 'honour') { const o = honourOf(id); if (!s.title.found.some((x) => x.s === o.s)) addFound(s, { s: o.s, r: 9.4, t: o.text, b: { ...o.fx } }); wearTitle(s, `f:${o.s}`, true); }
  else if (kind === 'title') { const f = { s: newSeed(rng), r: 9.4, t: p.text, ...(p.fx ? { b: p.fx } : {}) }; addFound(s, f); wearTitle(s, `f:${f.s}`, true); }
  sim.recompute(); sim.dirty.inventory = true;
  return describe(p) + (name && n === 1 && plain(name) !== plain(p.good.name) ? ` (${name})` : '');
}
