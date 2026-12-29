/* bosses.js - every boss in the game.
   Floors 1-60 use the hand-made bosses in balance.js. After that each boss floor
   grows its own boss from its floor number: name, shape, colours, ornaments and
   traits. The same floor always gives the same boss, and there is no last one.
   Every 75th floor holds a Calamity, which leaves a permanent trophy. */
import { BIOMES, FLOORS_PER_BIOME, COMBAT } from './balance.js';

export const CALAMITY_EVERY = 75;
export const CALAMITY = { hp: 16, atk: 1.9, time: 45, gems: 200, repeatGems: 25, reward: 40, drops: 5, minRarity: 3 };

/* mult: multiplicative per trophy level.  add: flat stat points per level. */
export const CALAMITIES = {
  dragon: { name: 'Cindermaw',           art: 'dragon', color: '#d9482f', tale: 'It swallowed a sunset and has been warm ever since.', bonus: 'Attack \u00d71.15',       mult: { atk: 1.15 } },
  kraken: { name: 'Mother Undertow',     art: 'kraken', color: '#3f8fb8', tale: 'Every drowned thing calls her home.',                 bonus: 'Life \u00d71.15',         mult: { hp: 1.15, def: 1.15 } },
  treant: { name: 'The Hollow King',     art: 'treant', color: '#7a5a3a', tale: 'The forest crowned him, then grew through him.',      bonus: 'Experience \u00d71.25',   mult: { xp: 1.25 } },
  knight: { name: 'Sir Nobody',          art: 'knight', color: '#8f9bb8', tale: 'The armor kept its oath. The man did not.',           bonus: '+25% crit damage',        add: { critDmg: 25 } },
  moon:   { name: 'The Second Moon',     art: 'moon',   color: '#d8d2f0', tale: 'It came down to see who was carrying the light.',     bonus: '+10% luck',               add: { luck: 10 } },
  hydra:  { name: 'Three Quarrels',      art: 'hydra',  color: '#5fae6a', tale: 'The heads agree on nothing except you.',              bonus: 'Gold \u00d71.25',         mult: { gold: 1.25 } },
};
export const CALAMITY_KEYS = Object.keys(CALAMITIES);

export const TRAITS = {
  stoneskin: { name: 'Stoneskin', text: '35% more life',                      hp: 1.35 },
  savage:    { name: 'Savage',    text: 'hits 30% harder',                    atk: 1.3 },
  frenzied:  { name: 'Frenzied',  text: 'attacks 50% faster',                 aspd: 1.5 },
  mending:   { name: 'Mending',   text: 'heals 0.8% of its life per second',  regen: 0.008 },
  warded:    { name: 'Warded',    text: 'halves your bonus crit damage',      critCut: 0.5 },
  enraged:   { name: 'Enraged',   text: 'grows 4% stronger every second',     enrage: 0.04 },
  gilded:    { name: 'Gilded',    text: '20% more life, double rewards',      hp: 1.2, reward: 2 },
  brittle:   { name: 'Brittle',   text: '25% less life, hits 50% harder',     hp: 0.75, atk: 1.5 },
};
const traitCount = (floor) => (floor <= 60 ? 0 : floor <= 200 ? 1 : floor <= 500 ? 2 : 3);

/* Small seeded generator so a floor number fully decides its boss. */
export function seeded(n) {
  let s = (Math.imul(n ^ 0x9e3779b9, 0x85ebca6b) ^ (n >>> 7)) >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const A = ['Vor', 'Mal', 'Ish', 'Dra', 'Kel', 'Oth', 'Zu', 'Bram', 'Nyx', 'Sar', 'Thal', 'Grim', 'Ael', 'Mor', 'Quil', 'Ren', 'Hes', 'Ub', 'Cael', 'Yth'];
const B = ['a', 'o', 'u', 'ae', 'i', 'era', 'ou', 'ia'];
const C = ['th', 'rax', 'gar', 'mir', 'nok', 'dis', 'vane', 'lith', 'shul', 'wen', 'goth', 'sar', 'phel', 'zane', 'drim', 'keth'];
const EPITHET = ['the Unlit', 'the Patient', 'of Nine Doors', 'the Uninvited', 'Who Remembers', 'the Last Tenant', 'of the Long Stair', 'the Overfed', 'Without a Shadow', 'the Kindly', 'Twice Buried', 'the Loud Silence', 'of the Wet Key', 'the Unfinished', 'Who Counts', 'the Borrowed Face', 'of Empty Chairs', 'the Late', 'Beneath the Beneath', 'the Moth-Eaten', 'of Bad Weather', 'the Almost King', 'Who Waited', 'the Second Opinion'];
const SHAPES = ['slime', 'bat', 'mushroom', 'beetle', 'skull', 'wisp', 'golem', 'crab', 'serpent', 'eye', 'book', 'dragon', 'treant', 'knight', 'kraken', 'hydra'];
const ELS = ['fire', 'venom', 'storm', 'frost', 'light', 'shadow'];
export const roman = (n) => { let out = ''; for (const [v, s] of [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]) while (n >= v) { out += s; n -= v; } return out; };

const cache = new Map();
/** Everything about the boss on a floor, except numbers that depend on the curves. */
export function bossFor(floor) {
  if (cache.has(floor)) return cache.get(floor);
  const rnd = seeded(floor), pick = (l) => l[Math.floor(rnd() * l.length)];
  const biome = BIOMES[Math.floor((floor - 1) / FLOORS_PER_BIOME) % BIOMES.length];
  const guardian = floor % FLOORS_PER_BIOME === 0;
  let b;
  if (floor % CALAMITY_EVERY === 0) {
    const n = floor / CALAMITY_EVERY, id = CALAMITY_KEYS[(n - 1) % CALAMITY_KEYS.length], c = CALAMITIES[id], turn = Math.floor((n - 1) / CALAMITY_KEYS.length) + 1;
    b = { name: turn > 1 ? `${c.name} ${roman(turn)}` : c.name, art: c.art, color: c.color, calamity: id, el: ELS[(n - 1) % 6], hp: CALAMITY.hp, atk: CALAMITY.atk, time: CALAMITY.time,
      deco: { k: 1.7, hue: (turn - 1) * 53, crown: turn > 1 ? 'spikes' : null, horns: turn > 2, aura: true } };
  } else if (floor <= 60) {
    const [name, art, color, name2, art2] = biome.bosses;
    b = { name: guardian ? name : name2, art: guardian ? art : art2, color, el: biome.el, deco: { k: 1.5, crown: guardian ? 'gold' : 'silver' } };
  } else {
    const h = Math.floor(rnd() * 360), s = 45 + Math.floor(rnd() * 40), l = 45 + Math.floor(rnd() * 25);
    b = { name: `${pick(A)}${pick(B)}${pick(C)} ${pick(EPITHET)}`, art: pick(SHAPES), color: `hsl(${h} ${s}% ${l}%)`, el: rnd() < 0.7 ? biome.el : pick(ELS),
      deco: { k: 1.5, crown: guardian ? pick(['gold', 'spikes', 'halo']) : pick(['silver', 'none', 'spikes', 'halo']), horns: rnd() < 0.4, wings: rnd() < (guardian ? 0.55 : 0.25), eyes: rnd() < 0.3, aura: guardian } };
  }
  b.boss = true; b.guardian = guardian;
  b.hp ??= COMBAT.bossHp * (guardian ? COMBAT.guardianHp : 1); b.atk ??= COMBAT.bossAtk; b.time ??= COMBAT.bossTime;
  b.traits = [];
  const pool = Object.keys(TRAITS);
  for (let i = traitCount(floor); i > 0; i--) b.traits.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
  Object.assign(b, { aspd: 1, regen: 0, critCut: 1, enrage: 0, reward: 1 });
  for (const t of b.traits) {
    const x = TRAITS[t];
    b.hp *= x.hp || 1; b.atk *= x.atk || 1; b.aspd *= x.aspd || 1; b.reward *= x.reward || 1; b.critCut *= x.critCut || 1; b.regen += x.regen || 0; b.enrage += x.enrage || 0;
  }
  if (cache.size > 300) cache.clear();
  cache.set(floor, b);
  return b;
}
export const nextBossFloor = (floor) => Math.ceil(floor / COMBAT.bossEvery) * COMBAT.bossEvery;
export const nextCalamity = (floor) => Math.ceil(floor / CALAMITY_EVERY) * CALAMITY_EVERY;
