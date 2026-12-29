/* collect.js - endless companions and relics.
   The hand-made ones live in balance.js. Every other one is grown from its id:
     g<tier>-<seed>-<score>   tier 0-3 (Rare to Mythic), score = grade in fifths of a letter
   so a save only stores the id, and there is no limit to how many exist. */
import { RELICS, COMPANIONS, ELEMENT_KEYS } from './balance.js';
import { PACKS } from './library.js';
import { seeded } from './bosses.js';

export const COLLECT = {
  freshChance: 0.6,              // share of summons that bring something never seen before; the rest can be duplicates
  neutral: 4, perLetter: 1.22,   // grade B is average; each letter is a factor of 1.22
  releaseGems: [4, 9, 25, 90],   // for letting one go, by tier
  page: 40,
};
const RATE = [0.17, 0.31, 0.62, 1.35];           // companion damage per second, as a share of attack
const FX = [6, 14, 24, 36];                      // size of companion passives, in percent
const RELIC_FX = [1, 1.9, 3.4, 6.2];
const RELIC_STATS = { atkPct: 12, hpPct: 14, defPct: 18, crit: 3, critDmg: 20, haste: 7, regen: 0.4, elem: 14, boss: 16, comp: 18, gold: 25, xp: 18, luck: 10 };
const RELIC_KEYS = Object.keys(RELIC_STATS);
const SHAPES = ['slime', 'bat', 'mushroom', 'beetle', 'skull', 'wisp', 'golem', 'crab', 'serpent', 'eye', 'book', 'fox', 'owl', 'moth', 'toad', 'dragon', 'kraken', 'treant', 'hydra', 'knight'];
const KIND = { slime: 'Slime', bat: 'Bat', mushroom: 'Sporeling', beetle: 'Beetle', skull: 'Bonekin', wisp: 'Wisp', golem: 'Golem', crab: 'Crab', serpent: 'Serpent', eye: 'Watcher', book: 'Grimoire', fox: 'Fox', owl: 'Owl', moth: 'Moth', toad: 'Toad', dragon: 'Whelp', kraken: 'Krakenling', treant: 'Sapling', hydra: 'Hydrling', knight: 'Squire' };
const WILD = PACKS.flatMap((p) => p.monsters.map(([file, name]) => [`mon/${file}`, name]));

const P1 = ['Bis', 'Mo', 'Pud', 'Wob', 'Fen', 'Tuf', 'Nib', 'Gus', 'Ol', 'Pick', 'Zuz', 'Bram', 'Tib', 'Quin', 'Mar', 'Sno', 'Dap', 'Ru', 'Hob', 'Lum', 'Cin', 'Ver', 'Jas', 'Ko'];
const P2 = ['cuit', 'chi', 'dle', 'ble', 'nel', 'ty', 'bles', 'ter', 'ive', 'les', 'zy', 'bi', 'na', 'low', 'ple', 'by', 'gin', 'mo', 'per', 'do', 'ra', 'nut', 'wick', 'sy'];
const TITLE = ['', '', '', '', 'Sir ', 'Lady ', 'Captain ', 'Old ', 'Little ', 'Doctor ', 'Saint ', 'Baron '];
const R1 = ['Cracked', 'Humming', 'Borrowed', 'Sunken', 'Gilded', 'Weeping', 'Unblinking', 'Patient', 'Salt-Worn', 'Hollow', 'Singing', 'Forbidden', 'Moth-Bitten', 'Warm', 'Backwards', 'Starlit', 'Nameless', 'Stolen', 'Feathered', 'Ninth', 'Sleeping', 'Bottled', 'Crooked', 'Royal'];
const R2 = ['of the Deep Stair', 'of Small Mercies', 'of the Tidewife', 'of Lost Names', 'of the Quarry', 'of First Snow', 'of the Moon\u2019s Debt', 'of Quiet Fires', 'of the Old Guard', 'of Wrong Turns', 'of the Overdue', 'of Second Chances'];
const OBJECT = { candle: 'Candle', bell: 'Bell', seed: 'Seed', coin: 'Coin', feather: 'Quill', mask: 'Mask', compass: 'Compass', cup: 'Chalice', book: 'Ledger', hourglass: 'Hourglass', eye: 'Eye', key: 'Key', lantern: 'Lantern', crown: 'Crown' };
const ARTS = Object.keys(OBJECT);

const PATTERN = /^g([0-3])-(\d{1,10})-(\d{1,6})$/;
const HAND = { relics: RELICS, companions: COMPANIONS }, caches = { relics: new Map(), companions: new Map() };
export const known = (banner, id) => !!HAND[banner][id] || PATTERN.test(id);
export const makeId = (tier, score, rng) => `g${tier}-${1 + Math.floor(rng() * 2147483646)}-${Math.round(score * 5)}`;

/** Full description of a relic or companion, whichever kind it is. */
export function info(banner, id) {
  const hand = HAND[banner][id];
  if (hand) return (hand.score ??= COLLECT.neutral + 1, hand);
  const cache = caches[banner];
  let d = cache.get(id);
  if (d) return d;
  const m = PATTERN.exec(id);
  if (!m) return null;
  const tier = Number(m[1]), score = Number(m[3]) / 5, r = seeded(Number(m[2])), pick = (l) => l[Math.floor(r() * l.length)];
  const power = COLLECT.perLetter ** (score - COLLECT.neutral), round = (v) => (v >= 10 ? Math.round(v) : Math.round(v * 10) / 10);
  if (banner === 'companions') {
    const shape = pick(SHAPES), wild = r() < 0.6 ? pick(WILD) : null, every = Math.round((1.1 + r() * 1.7) * 10) / 10, fx = {};
    const stats = [...RELIC_KEYS];
    for (let i = 0; i < (tier >= 2 ? 2 : 1); i++) { const k = stats.splice(Math.floor(r() * stats.length), 1)[0]; fx[k] = round(FX[tier] * power * (RELIC_STATS[k] / 14) * (0.8 + r() * 0.4) * (tier >= 2 ? 0.7 : 1)); }
    d = { name: `${pick(TITLE)}${pick(P1)}${pick(P2)}`, kind: KIND[shape], wild: wild?.[1] || null, tier, score, el: pick(ELEMENT_KEYS), every, dmg: Math.round(RATE[tier] * power * every * (0.8 + r() * 0.4) * 100) / 100,
      art: [shape, `hsl(${Math.floor(r() * 360)} ${40 + Math.floor(r() * 45)}% ${46 + Math.floor(r() * 26)}%)`], pic: wild ? wild[0] : null, fx };
  } else {
    const art = pick(ARTS), fx = {}, stats = [...RELIC_KEYS], n = 1 + (r() < 0.5 ? 1 : 0) + (tier >= 2 && r() < 0.5 ? 1 : 0);
    for (let i = 0; i < n; i++) { const k = stats.splice(Math.floor(r() * stats.length), 1)[0]; fx[k] = round(RELIC_STATS[k] * RELIC_FX[tier] * power * (0.8 + r() * 0.4) / n ** 0.6); }
    d = { name: `${pick(R1)} ${OBJECT[art]}${r() < 0.55 ? ' ' + pick(R2) : ''}`, tier, score, art, hue: Math.floor(r() * 360), fx };
  }
  if (cache.size > 4000) cache.clear();
  cache.set(id, d);
  return d;
}
/** Rough worth, used for sorting and for "Slot strongest". */
export function worth(banner, id, starPower) {
  const d = info(banner, id);
  let v = d.dmg ? (d.dmg / d.every) * 60 : 0;
  for (const k in d.fx) v += (d.fx[k] / RELIC_STATS[k]) * ({ atkPct: 12, elem: 12, critDmg: 8, haste: 9, crit: 7, hpPct: 7, boss: 7 }[k] || 4);
  return v * starPower;
}
