/* titles.js - titles worn above your head. Each family follows one feat and never runs out of
   ranks: past its last name it keeps counting (The Endless II, III ...). Several can be worn at once, and every worn
   title gives bonuses: families follow their feat, found ones grow theirs from the seed, handwritten ones say what they give. */
import { AFFIXES, AFFIX_KEYS } from './balance.js';
import { guildLevel } from '../engine/guild.js';
import { classFor, rollScore } from './classes.js';
import { seeded } from './bosses.js';

const sum = (o) => Object.values(o || {}).reduce((a, b) => a + b, 0);
const best = (s) => [s.cls, ...s.roster].reduce((a, b) => (b.kills > a.kills ? b : a));
const trade = (s) => { const w = classFor(best(s)).name.split(' '); return w[1] || w[0]; };
/* rank n needs base * grow^(n - 1) */
export const TITLES = {
  depth:  { feat: 'Deepest floor', color: '#7ac8ff', base: 10, grow: 2, value: (s) => s.bestFloor, names: ['Stair Climber', 'Lantern Bearer', 'Deepwalker', 'Abyss Strider', 'Voidborn', 'The Endless'] },
  slayer: { feat: 'Enemies defeated', color: '#ff6b5c', base: 500, grow: 5, value: (s) => s.stats.kills, names: ['Scrapper', 'Monster Hunter', 'Slayer', 'Night Reaper', 'Walking Calamity', 'Extinction Itself'] },
  boss:   { feat: 'Bosses defeated', color: '#ff9a4d', base: 5, grow: 3, value: (s) => s.stats.bosses, names: ['Giantkiller', 'Kingbreaker', 'Titan\u2019s Bane', 'Crownless Terror', 'Godslayer', 'Ender of Legends'] },
  woe:    { feat: 'Calamities beaten', color: '#c86bff', base: 1, grow: 2, value: (s) => sum(s.trophies), names: ['Calamity\u2019s Rival', 'Calamity\u2019s Equal', 'Calamity\u2019s End', 'Worldsaver', 'The Last Word'] },
  hoard:  { feat: 'Legendary finds', color: '#ffc94d', base: 3, grow: 4, value: (s) => s.stats.legendaries, names: ['Treasure Seeker', 'Relic Baron', 'Vault Heir', 'Hoard Dragon', 'Golden Myth'] },
  fate:   { feat: 'Summons', color: '#ff8ad0', base: 20, grow: 4, value: (s) => s.stats.pulls, names: ['Bell Ringer', 'Fate Caller', 'Star Summoner', 'Destiny\u2019s Favourite', 'Voice of the Bell'] },
  master: { feat: 'Kills as your best class', color: '#8fe07a', base: 1000, grow: 5, value: (s) => best(s).kills, names: ['Adept', 'Master', 'Grandmaster', 'Paragon', 'Avatar'], after: trade },
  guild:  { feat: 'Guild level', color: '#e0635c', base: 1, grow: 2, value: (s) => (s.guild ? guildLevel(s.guild) : 0), names: ['Guildmaster', 'Banner Lord', 'Guild King', 'High Sovereign', 'Emperor of Owls'] },
  raid:   { feat: 'Raid tiers beaten', color: '#ff7a9c', base: 2, grow: 2, value: (s) => (s.guild ? sum(s.guild.house.best) : 0), names: ['Raid Captain', 'Warlord', 'Dungeon Sovereign', 'Raidbreaker', 'The First Through the Door'] },
  flame:  { feat: 'Ascensions', color: '#ffd9a0', base: 1, grow: 3, value: (s) => s.stats.ascensions, names: ['Reborn', 'Twice-Lit', 'Phoenix', 'Eternal Flame', 'The Unextinguished'] },
};
export const TITLE_KEYS = Object.keys(TITLES);
/* ---------- Bonuses ---------- */
const FAMILY = { depth: ['hpPct', 7], slayer: ['atkPct', 6], boss: ['boss', 7], woe: ['elem', 7], hoard: ['gold', 10], fate: ['luck', 6], master: ['critDmg', 9], guild: ['comp', 8], raid: ['defPct', 8], flame: ['xp', 8] };
const GROWN = { atkPct: 10, hpPct: 12, defPct: 12, crit: 3, critDmg: 16, haste: 4, regen: 0.4, elem: 9, boss: 12, comp: 12, gold: 16, xp: 12, luck: 8 }, r1 = (v) => Math.round(v * 10) / 10, NO_FX = {};
const familyFx = (id, n) => (n > 0 && FAMILY[id] ? { [FAMILY[id][0]]: r1(FAMILY[id][1] * n ** 0.85) } : NO_FX);
function grownFx(s, score) { const r = seeded((s ^ 0x5f3759) >>> 0), a = AFFIX_KEYS[Math.floor(r() * AFFIX_KEYS.length)], rest = AFFIX_KEYS.filter((k) => k !== a), b = rest[Math.floor(r() * rest.length)], m = 1.16 ** (Math.min(score, 200) - 4); return { [a]: r1(GROWN[a] * m * (0.85 + r() * 0.3)), [b]: r1(GROWN[b] * m * 0.6 * (0.85 + r() * 0.3)) }; }
export const FX_LIMIT = 1e6;
/** Bonuses written by hand, or arriving from outside: only real attributes, only sane numbers. Null when there are none. */
export function cleanFx(o) { const out = {}; for (const k of AFFIX_KEYS) { const v = Number(o?.[k]); if (Number.isFinite(v) && v !== 0) out[k] = r1(Math.max(-90, Math.min(FX_LIMIT, v))); } return Object.keys(out).length ? out : null; }
export const fxText = (fx) => Object.entries(fx).map(([k, v]) => `${v > 0 ? '+' : '\u2212'}${Math.abs(v).toLocaleString('en-US')}% ${AFFIXES[k].name.toLowerCase()}`).join(', ');
const SHORT = { atk: 'atkPct', attack: 'atkPct', damage: 'atkPct', hp: 'hpPct', life: 'hpPct', health: 'hpPct', def: 'defPct', defense: 'defPct', defence: 'defPct', crit: 'crit', critchance: 'crit', critdamage: 'critDmg', critdmg: 'critDmg', speed: 'haste', haste: 'haste', attackspeed: 'haste', aspd: 'haste', regen: 'regen', lifepersecond: 'regen', elem: 'elem', elemental: 'elem', elementaldamage: 'elem', element: 'elem', boss: 'boss', bossdamage: 'boss', comp: 'comp', companion: 'comp', companions: 'comp', companiondamage: 'comp', gold: 'gold', goldfound: 'gold', xp: 'xp', exp: 'xp', experience: 'xp', luck: 'luck' };
/** "attack 50, gold +100%" or "all 25" becomes { atkPct: 50, gold: 100 }. Returns { fx } or { bad: the part not understood }. */
export function readFx(text) { const out = {}; for (const part of String(text).split(/,|\band\b/).map((x) => x.trim()).filter(Boolean)) { const m = /^([a-z %]*?)\s*[+]?(-?\d[\d.]*)\s*%?\s*([a-z ]*)$/i.exec(part), w = m && `${m[1]}${m[3]}`.toLowerCase().replace(/[^a-z]/g, ''), v = m && Number(m[2]); if (!m || !Number.isFinite(v) || !(w === 'all' || w === 'everything' || Object.hasOwn(SHORT, w))) return { bad: part }; for (const k of w === 'all' || w === 'everything' ? AFFIX_KEYS : [SHORT[w]]) out[k] = v; } const fx = cleanFx(out); return fx ? { fx } : { bad: String(text) }; }
export const goal = (id, n) => Math.ceil(TITLES[id].base * TITLES[id].grow ** (n - 1) - 1e-9);
/** How many ranks of a family you hold. Every title you ever earned stays yours. */
export function rankOf(s, id) {
  const v = TITLES[id].value(s); let n = Math.max(0, Math.floor(Math.log(Math.max(v, 0.1) / TITLES[id].base) / Math.log(TITLES[id].grow)) + 1);
  while (n > 0 && v < goal(id, n)) n--;
  while (v >= goal(id, n + 1)) n++;
  return Math.max(n, s.title.seen[id] || 0);
}
const roman = (n) => [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']].reduce((t, [v, r]) => { while (n >= v) { t += r; n -= v; } return t; }, '');
/** { id, n, text, color, tier } - tier 1 to 5 decides how ornate the frame is; past 5 the colours keep turning. */
export function titleOf(s, id, n) {
  const d = TITLES[id], last = d.names.length, name = d.names[Math.min(n, last) - 1];
  return { id, n, text: `${name}${d.after ? ` ${d.after(s)}` : ''}${n > last ? ` ${roman(n - last + 1)}` : ''}`, color: d.color, tier: Math.min(5, n), turn: Math.max(0, n - 5) * 40, fx: familyFx(id, n) };
}
/* ---------- Wearing several at once. s.title.pick is the first, s.title.more the others; 'auto' fills every place. ---------- */
export const PLACES_FREE = 3, titlePlaces = (s) => PLACES_FREE + (s.title.places || 0), placePrice = (s) => Math.min(1e12, Math.round(800 * 2.2 ** (s.title.places || 0)));
export function buyPlace(s) { const c = placePrice(s); if (s.gems < c) return false; s.gems -= c; s.title.places = (s.title.places || 0) + 1; return true; }
export const titleId = (t) => (t.id === 'f' ? `f:${t.seed}` : `${t.id}:${t.n}`), sameKind = (a, b) => a === b || (!a.startsWith('f:') && a.split(':')[0] === b.split(':')[0]);
const weight = (t) => Object.entries(t.fx).reduce((n, [k, v]) => n + v / GROWN[k], 0), seen = new WeakMap();
function resolve(s, p) { if (p.startsWith('f:')) { const f = s.title.found.find((x) => x.s === Number(p.slice(2))); return f ? foundTitle(f) : null; } const [id, n] = p.split(':'); return TITLES[id] && rankOf(s, id) >= Number(n) ? titleOf(s, id, Number(n)) : null; }
/** Every title worn right now, the main one first. */
export function wornAll(s) {
  const T = s.title, room = titlePlaces(s); if (T.pick === 'none') return []; const ranks = TITLE_KEYS.map((id) => rankOf(s, id)), key = `${T.pick}|${(T.more || []).join()}|${room}|${T.found.length}|${T.found[0]?.s}|${ranks}|${best(s).seed}`, old = seen.get(s); if (old?.key === key) return old.list;
  let list = []; if (T.pick !== 'auto') { const ids = []; for (const p of [T.pick, ...(T.more || [])]) { if (ids.some((x) => sameKind(x, p))) continue; const t = resolve(s, p); if (t) { ids.push(p); list.push(t); } } list = list.slice(0, room); }
  if (!list.length) list = [...TITLE_KEYS.map((id, i) => ranks[i] > 0 && titleOf(s, id, ranks[i])).filter(Boolean), ...T.found.map(foundTitle)].sort((a, b) => weight(b) - weight(a)).slice(0, room);
  seen.set(s, { key, list }); return list;
}
const setWorn = (s, ids) => { s.title.pick = ids[0] || 'none'; s.title.more = ids.slice(1); };
/** Put one on in front, or take it off when it is worn already (unless keep). Returns the title that had to make room, if any. */
export function wearTitle(s, id, keep = false) {
  const now = wornAll(s).map(titleId); if (now.includes(id)) { if (!keep) setWorn(s, now.filter((x) => x !== id)); else setWorn(s, [id, ...now.filter((x) => x !== id)]); return null; }
  const ids = [id, ...now.filter((x) => !sameKind(x, id))], out = ids.length > titlePlaces(s) ? ids.pop() : null; const lost = out && resolve(s, out); setWorn(s, ids); return lost;
}
/** Together: { atkPct: 12, ... } */
export function titlesFx(s) { const out = {}; for (const t of wornAll(s)) for (const [k, v] of Object.entries(t.fx)) out[k] = r1((out[k] || 0) + v); return out; }
/** Add a title to the collection; when it is full the plainest one that is not worn makes room. */
export function addFound(s, f) { const all = s.title.found, on = new Set([s.title.pick, ...(s.title.more || [])]); all.unshift(f); while (all.length > FOUND.keep) { let low = -1; all.forEach((x, i) => { if (i && !on.has(`f:${x.s}`) && !x.b && (low < 0 || x.r < all[low].r)) low = i; }); all.splice(low < 0 ? all.length - 1 : low, 1); } return foundTitle(f); }
/** The main one, or null. */
export const worn = (s) => wornAll(s)[0] || null;
/* ---------- Found titles: { s: seed, r: grade score }. Name, colours and frame all grow from the seed. ---------- */
export const FOUND = { bossChance: 0.03, raidChance: 0.3, keep: 300, gems: 250, page: 24 };
const W = {
  adj: ['Unbribable', 'Moonlit', 'Reluctant', 'Nine-Fingered', 'Honey-Tongued', 'Sleepless', 'Uninvited', 'Gilded', 'Twice-Buried', 'Thunderous', 'Polite', 'Starving', 'Ashen', 'Velvet', 'Unread', 'Salt-Eyed', 'Merciless', 'Forgotten', 'Silver', 'Wandering', 'Immovable', 'Laughing', 'Crownless', 'Blessed', 'Overdue', 'Crimson', 'Barefoot', 'Last', 'Unsinkable', 'Whispering', 'Radiant', 'Hollow', 'Spectral', 'Undefeated', 'Tireless', 'Frostbitten', 'Celestial', 'Ill-Advised', 'Storm-Fed', 'Quiet'],
  noun: ['Moth King', 'Lamplighter', 'Duelist', 'Oathkeeper', 'Dragon', 'Baker', 'Wolf', 'Archivist', 'Saint', 'Tyrant', 'Wayfarer', 'Champion', 'Heretic', 'Star', 'Phantom', 'Beekeeper', 'Warden', 'Prophet', 'Corsair', 'Blade', 'Sovereign', 'Hermit', 'Gravedigger', 'Falcon', 'Alchemist', 'Titan', 'Nightmare', 'Bard', 'Sentinel', 'Emperor', 'Cat', 'Executioner', 'Valkyrie', 'Gardener', 'Judge', 'Vagabond', 'Witch', 'Colossus', 'Regent', 'Fool'],
  doer: ['Breaker', 'Keeper', 'Thief', 'Eater', 'Tamer', 'Mender', 'Bane', 'Herald', 'Slayer', 'Collector', 'Whisperer', 'Bearer', 'Devourer', 'Heir', 'Enemy', 'Guardian'],
  things: ['Bells', 'Thrones', 'Old Debts', 'Storms', 'Kingdoms', 'Cold Soup', 'Lost Socks', 'Dragons', 'Dawn', 'Stairs', 'Oaths', 'Moons', 'Teeth', 'Small Gods', 'Nightmares', 'Lanterns', 'Winter', 'Secrets', 'Giants', 'Graves', 'Spoons', 'Stars', 'Silence', 'Tuesdays'],
  a: ['Vel', 'Mor', 'Ash', 'Tir', 'Oss', 'Kae', 'Lun', 'Bra', 'Fen', 'Yr', 'Dra', 'Sel', 'Quil', 'Thal', 'Nim', 'Gor', 'Ili', 'Hesh', 'Cor', 'Wyn'],
  b: ['a', 'e', 'o', 'ia', 'u', 'ae', 'ora', 'eri', 'ul', 'an', 'ith', 'os'],
  c: ['dell', 'mere', 'thas', 'vane', 'gard', 'lis', 'rook', 'moor', 'wyth', 'dun', 'reth', 'fall', 'nor', 'heim', 'zar', 'spire'],
};
function words(r) {
  const p = (k) => W[k][Math.floor(r() * W[k].length)], land = () => p('a') + p('b') + p('c');
  switch ([0, 1, 1, 2, 2, 2, 2, 3, 4, 4, 5, 5, 6, 7, 7, 7][Math.floor(r() * 16)]) {      // forms with more possible names come up more often
    case 0: return `The ${p('adj')} ${p('noun')}`;
    case 1: return `${p('noun')} of ${land()}`;
    case 2: return `${p('adj')} ${p('noun')} of ${land()}`;
    case 3: return `${p('doer')} of ${p('things')}`;
    case 4: return `${land()}\u2019s ${p('noun')}`;
    case 5: return `${p('doer')} of ${land()}`;
    case 6: return `${p('noun')} of ${p('things')}`;
    default: return `The ${p('adj')} ${p('doer')} of ${p('things')}`;
  }
}
const hex = (h, s, l) => { const f = (n) => { const k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return `#${f(0)}${f(8)}${f(4)}`; };
const cache = new Map();
export function foundTitle({ s, r: score, t: own, b: given }) {      // t = words written by hand instead of grown, b = bonuses chosen by hand
  const key = `${s}|${score}|${own || ''}|${given ? JSON.stringify(given) : ''}`;
  if (cache.has(key)) return cache.get(key);
  const r = seeded(s); let name = words(r);
  for (let i = 0; name.length > 32 && i < 20; i++) name = words(r);
  const h = Math.floor(r() * 360), t = { id: 'f', n: s, seed: s, score, text: own || name, color: hex(h, 0.85, 0.68), color2: hex((h + [40, 150, 180, 210][Math.floor(r() * 4)]) % 360, 0.75, 0.66), tier: score < 2 ? 1 : score < 4 ? 2 : score < 6 ? 3 : score < 8 ? 4 : 5, turn: 0, fx: given || grownFx(s, score) };
  if (cache.size > 800) cache.clear();
  cache.set(key, t); return t;
}
/** Add a new one-of-a-kind title. When the collection is full, the plainest one that is not worn makes room. */
export function findTitle(s, rng = Math.random) {
  const all = s.title.found, have = new Set(all.map((x) => foundTitle(x).text)), f = { s: 0, r: rollScore(s.bestFloor, rng) };
  for (let i = 0; i < 50; i++) { f.s = 1 + Math.floor(rng() * 4294967294); if (!have.has(foundTitle(f).text)) break; }      // never the same name twice
  return addFound(s, f);
}
/** Bosses beaten since the last look (offline ones too) may each have left a title. Returns the new ones. */
export function bossTitles(s, rng = Math.random) {
  const n = Math.min(2000, s.stats.bosses - s.title.bosses), out = [];
  s.title.bosses = s.stats.bosses;
  for (let i = 0; i < n && out.length < 12; i++) if (rng() < FOUND.bossChance) out.push(findTitle(s, rng));
  return out;
}
