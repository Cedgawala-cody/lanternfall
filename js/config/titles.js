/* titles.js - titles worn above your head. Each family follows one feat and never runs out of
   ranks: past its last name it keeps counting (The Endless II, III ...). Titles are only for show. */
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
  return { id, n, text: `${name}${d.after ? ` ${d.after(s)}` : ''}${n > last ? ` ${roman(n - last + 1)}` : ''}`, color: d.color, tier: Math.min(5, n), turn: Math.max(0, n - 5) * 40 };
}
/** What is worn: a chosen title, nothing, or (auto) the highest rank held. */
export function worn(s) {
  const p = s.title.pick;
  if (p === 'none') return null;
  if (p.startsWith('f:')) { const f = s.title.found.find((x) => x.s === Number(p.slice(2))); if (f) return foundTitle(f); }
  else if (p !== 'auto') { const [id, n] = p.split(':'); if (TITLES[id] && rankOf(s, id) >= Number(n)) return titleOf(s, id, Number(n)); }
  let top = null;
  for (const id of TITLE_KEYS) { const n = rankOf(s, id); if (n && (!top || n > top.n)) top = { id, n }; }
  return top && titleOf(s, top.id, top.n);
}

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
export function foundTitle({ s, r: score, t: own }) {      // t = words written by hand instead of grown
  const key = `${s}|${score}|${own || ''}`;
  if (cache.has(key)) return cache.get(key);
  const r = seeded(s); let name = words(r);
  for (let i = 0; name.length > 32 && i < 20; i++) name = words(r);
  const h = Math.floor(r() * 360), t = { id: 'f', n: s, seed: s, score, text: own || name, color: hex(h, 0.85, 0.68), color2: hex((h + [40, 150, 180, 210][Math.floor(r() * 4)]) % 360, 0.75, 0.66), tier: score < 2 ? 1 : score < 4 ? 2 : score < 6 ? 3 : score < 8 ? 4 : 5, turn: 0 };
  if (cache.size > 800) cache.clear();
  cache.set(key, t); return t;
}
/** Add a new one-of-a-kind title. When the collection is full, the plainest one that is not worn makes room. */
export function findTitle(s, rng = Math.random) {
  const all = s.title.found, have = new Set(all.map((x) => foundTitle(x).text)), f = { s: 0, r: rollScore(s.bestFloor, rng) };
  for (let i = 0; i < 50; i++) { f.s = 1 + Math.floor(rng() * 4294967294); if (!have.has(foundTitle(f).text)) break; }      // never the same name twice
  all.unshift(f);
  if (all.length > FOUND.keep) { let low = -1; all.forEach((x, i) => { if (i && s.title.pick !== `f:${x.s}` && (low < 0 || x.r < all[low].r)) low = i; }); all.splice(low, 1); }
  return foundTitle(f);
}
/** Bosses beaten since the last look (offline ones too) may each have left a title. Returns the new ones. */
export function bossTitles(s, rng = Math.random) {
  const n = Math.min(2000, s.stats.bosses - s.title.bosses), out = [];
  s.title.bosses = s.stats.bosses;
  for (let i = 0; i < n && out.length < 12; i++) if (rng() < FOUND.bossChance) out.push(findTitle(s, rng));
  return out;
}
