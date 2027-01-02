/* ------------------------------------------------------------------
   balance.js - every tunable number in the game lives here.
   Nothing in this file has side effects, so edit freely and reload.
------------------------------------------------------------------- */

import Decimal from '../vendor/break_infinity.esm.js';

/* ---------- Core curves (value = base * growth ^ (n - 1)) ---------- */
export const CURVE = {
  enemyHp:   { base: 26,  growth: 1.225 },
  enemyAtk:  { base: 5,   growth: 1.195 },
  gold:      { base: 4,   growth: 1.160 },
  xp:        { base: 6,   growth: 1.150 },
  xpNeed:    { base: 30,  growth: 1.180 },
  gear:      { growth: 1.118 },          // item main stat per item level
  forge:     { growth: 1.035 },          // main stat per +N on a slot
  forgeGold: { base: 40,  growth: 1.27 },
  salvage:   { base: 1,   growth: 1.16 },  // gold for a salvaged item, by item level: a quarter of what an enemy there pays
  heroLevel: { growth: 1.022 },          // attack / life per hero level
};

export const HERO = {
  atk: 9, hp: 90, def: 4, aspd: 1.1, crit: 5, critDmg: 50, regen: 1.5,
  maxAspd: 5,               // attack speed past this becomes damage instead
  healOnKill: 0.06,
};

export const COMBAT = {
  step: 0.1,                // seconds per fixed simulation step
  killsPerFloor: 5,
  bossEvery: 5,
  bossTime: 30,
  bossHp: 6, bossAtk: 1.6, guardianHp: 1.6, // guardian = biome boss, every 10th floor
  enemyAspd: 0.8,
  travelTime: 0.7,
  reviveTime: 2.5,
  eliteChance: 0.05, eliteHp: 3, eliteAtk: 1.3, eliteReward: 5,
  bossReward: 8,
  elemStrong: 1.35, elemWeak: 0.85,
  retry: { base: 15, growth: 1.5, max: 240, powerJump: 1.2 },
  fastForwardThreshold: 90, // seconds of missed time before switching to per-encounter maths
  stalemate: 120,           // seconds: nobody wins, so the ordinary fight is called off
  maxEncounters: 24000,     // offline: detailed encounters before averaging the remainder
  maxOffline: 7 * 24 * 3600,
};

/* ---------- Elements ---------- */
export const ELEMENTS = {
  fire:   { name: 'Fire',   color: '#ff7a4d', beats: 'venom' },
  venom:  { name: 'Venom',  color: '#8fd14f', beats: 'storm' },
  storm:  { name: 'Storm',  color: '#ffd84d', beats: 'frost' },
  frost:  { name: 'Frost',  color: '#6fd3ff', beats: 'fire' },
  light:  { name: 'Light',  color: '#fff3b8', beats: 'shadow' },
  shadow: { name: 'Shadow', color: '#b48cff', beats: 'light' },
};
export const ELEMENT_KEYS = Object.keys(ELEMENTS);

/* ---------- Biomes: ten floors each, then they repeat hue-shifted ---------- */
export const FLOORS_PER_BIOME = 10;
export const BIOMES = [
  { id: 'mosswood', name: 'Mosswood', el: 'venom', accent: '#9be36a', prop: 'trees',
    sky: ['#16323a', '#2c5a52', '#6f9c62'], far: '#24504b', mid: '#17383a', ground: ['#4d7a3c', '#2f4a2e'],
    mobs: [['slime', 'Moss Slime', '#7cc957'], ['mushroom', 'Spore Cap', '#d9694f'], ['beetle', 'Bark Beetle', '#a8773f'], ['bat', 'Dusk Bat', '#6d5a9c']],
    bosses: ['Old Rootjaw', 'mushroom', '#b5483f', 'Elder Slime', 'slime'] },
  { id: 'saltglass', name: 'Saltglass Shore', el: 'frost', accent: '#7fdcf5', prop: 'crystals',
    sky: ['#1a2b52', '#3f6fa3', '#a9d8e6'], far: '#4b7fae', mid: '#2c4f80', ground: ['#cfe3ea', '#7fa3bd'],
    mobs: [['crab', 'Glass Crab', '#5fb7d9'], ['wisp', 'Rime Wisp', '#b7ecff'], ['serpent', 'Tide Eel', '#3f7fc4'], ['slime', 'Brine Slime', '#8fe0dc']],
    bosses: ['The Pale Pincer', 'crab', '#e8f6ff', 'Undertow', 'serpent'] },
  { id: 'cinder', name: 'Cinder Quarry', el: 'fire', accent: '#ff9d5c', prop: 'rocks',
    sky: ['#2a1320', '#6b2a2b', '#d96a3c'], far: '#54222a', mid: '#321722', ground: ['#5a3434', '#33202a'],
    mobs: [['golem', 'Slag Golem', '#a8583f'], ['wisp', 'Cinder Wisp', '#ffb04d'], ['beetle', 'Coal Beetle', '#6b4a52'], ['skull', 'Burnt Miner', '#e6cdb0']],
    bosses: ['Foreman Ash', 'golem', '#d9542f', 'Kilnheart', 'wisp'] },
  { id: 'stormreach', name: 'Stormreach', el: 'storm', accent: '#ffe066', prop: 'spires',
    sky: ['#191c3d', '#3c3f78', '#8c83b8'], far: '#474a82', mid: '#292b58', ground: ['#6f7194', '#3d3f63'],
    mobs: [['bat', 'Gale Bat', '#7f8fd9'], ['eye', 'Watching Squall', '#e8e2f5'], ['golem', 'Charged Cairn', '#8a8fb0'], ['serpent', 'Spark Wyrmling', '#e0c040']],
    bosses: ['Thunder Regent', 'eye', '#ffe066', 'Skybreaker', 'bat'] },
  { id: 'library', name: 'Drowned Library', el: 'shadow', accent: '#c7a1ff', prop: 'shelves',
    sky: ['#170f2b', '#35245c', '#64488f'], far: '#3a2966', mid: '#21173f', ground: ['#57426f', '#30244a'],
    mobs: [['book', 'Biting Folio', '#9a4f8f'], ['eye', 'Lidless Reader', '#cdb8f0'], ['skull', 'Late Scholar', '#d8d2e8'], ['wisp', 'Ink Wisp', '#8a6be0']],
    bosses: ['The Overdue', 'book', '#4f3aa8', 'Head Archivist', 'skull'] },
  { id: 'basilica', name: 'Sunken Basilica', el: 'light', accent: '#ffe9a3', prop: 'arches',
    sky: ['#3a2a3f', '#8a6a5c', '#f0cf94'], far: '#a07f6d', mid: '#664b54', ground: ['#d6bd94', '#8a705f'],
    mobs: [['skull', 'Gilded Penitent', '#f2deb0'], ['beetle', 'Votive Scarab', '#e0b040'], ['book', 'Hymnal', '#c96f4f'], ['golem', 'Fallen Buttress', '#cdbfa6']],
    bosses: ['Saint of Rust', 'skull', '#ffd36b', 'Keystone', 'golem'] },
];

/* ---------- Rarities. Indexes past the table are generated endlessly. ---------- */
export const RARITIES = [
  { name: 'Common',    color: '#a9b3c9', mult: 1.00, affixes: 1, weight: 600,  minFloor: 1 },
  { name: 'Uncommon',  color: '#6fd38a', mult: 1.20, affixes: 2, weight: 260,  minFloor: 1 },
  { name: 'Rare',      color: '#5aa9ff', mult: 1.45, affixes: 3, weight: 105,  minFloor: 3 },
  { name: 'Epic',      color: '#bd7bff', mult: 1.75, affixes: 4, weight: 28,   minFloor: 10 },
  { name: 'Legendary', color: '#ffa53d', mult: 2.15, affixes: 5, weight: 6,    minFloor: 20 },
  { name: 'Mythic',    color: '#ff5c7a', mult: 2.70, affixes: 5, weight: 1,    minFloor: 40 },
  { name: 'Astral',    color: '#5ff0e0', mult: 3.60, affixes: 5, weight: 0.5,  minFloor: 60 },
  { name: 'Umbral',    color: '#e06bff', mult: 4.80, affixes: 5, weight: 0.3,  minFloor: 80 },
  { name: 'Primordial',color: '#ffffff', mult: 6.40, affixes: 5, weight: 0.2,  minFloor: 100 },
];
export const MYTHIC = 5;
export const LAST_BASE_TIER = 5; // Transcendence unlocks tiers past this one at a time
const rarityCache = [];
export function rarity(i) {
  if (i < RARITIES.length) return RARITIES[i];
  if (!rarityCache[i]) {
    const extra = i - RARITIES.length + 1;
    const top = RARITIES[RARITIES.length - 1];
    rarityCache[i] = {
      name: `${top.name} +${extra}`,
      color: `hsl(${(extra * 47) % 360} 95% 78%)`,
      mult: top.mult * 1.33 ** extra, affixes: 5, weight: 0.2 * 0.75 ** extra, minFloor: 100 + extra * 10,
    };
  }
  return rarityCache[i];
}

/* ---------- Gear grades ----------
   Rarity says which tier an item is. The grade says how good it is for its item
   level: rarity sets the starting point, then the actual rolls push it up or down.
   Each letter has five steps: -- , - , plain , + , ++ */
export const GRADES = [
  ['F', '#8f98b3'], ['E', '#a9b3c9'], ['D', '#9cc99a'], ['C', '#6fd38a'], ['B', '#5aa9ff'], ['A', '#bd7bff'],
  ['S', '#ffc94d'], ['SS', '#ffa53d'], ['SSS', '#ff7a4d'], ['SSX', '#ff5c7a'], ['SXX', '#ff6bc4'], ['XXX', '#e06bff'],
  ['EX', '#9f8cff'], ['EXX', '#6fc3ff'], ['Z', '#5ff0e0'], ['ZZ', '#b8ff7a'], ['ZZZ', '#ffffff'],
];                                     // past ZZZ it keeps counting: ZZZ2, ZZZ3 ...
export const GRADE_STEPS = ['--', '-', '', '+', '++'];
export const GRADE = { base: 0.9, perRarity: 1.3, rollSpread: 3 };

/* ---------- Equipment ---------- */
export const SLOTS = {
  weapon: { name: 'Weapon', stat: 'atk', base: 6.0, bases: ['Falchion', 'Hatchet', 'Wickstaff'] },
  gloves: { name: 'Gloves', stat: 'atk', base: 2.0, bases: ['Grips', 'Gauntlets', 'Wraps'] },
  ring:   { name: 'Ring',   stat: 'atk', base: 2.0, bases: ['Lantern Band', 'Lantern Signet', 'Lantern Loop'] },
  helm:   { name: 'Helm',   stat: 'hp',  base: 22,  bases: ['Hood', 'Sallet', 'Circlet'] },
  armor:  { name: 'Armor',  stat: 'hp',  base: 36,  bases: ['Coat', 'Cuirass', 'Vestment'] },
  amulet: { name: 'Amulet', stat: 'hp',  base: 22,  bases: ['Pendant', 'Locket', 'Talisman'] },
  boots:  { name: 'Boots',  stat: 'def', base: 4.0, bases: ['Treads', 'Sabatons', 'Slippers'] },
  charm:  { name: 'Back',  stat: 'def', base: 4.0, bases: ['Knot', 'Idol', 'Vial'] },
};
export const SLOT_KEYS = Object.keys(SLOTS);

/* Affix roll = base * strength(rarity) * random(0.7..1.3). All values are percentages. */
export const AFFIXES = {
  atkPct:  { name: 'Attack',           base: 7,   prefix: 'Savage',    suffix: 'of the Boar' },
  hpPct:   { name: 'Life',             base: 7,   prefix: 'Stout',     suffix: 'of the Ox' },
  defPct:  { name: 'Defense',          base: 8,   prefix: 'Ironbound', suffix: 'of the Tortoise' },
  crit:    { name: 'Crit chance',      base: 2,   prefix: 'Keen',      suffix: 'of the Hawk' },
  critDmg: { name: 'Crit damage',      base: 9,   prefix: 'Cruel',     suffix: 'of the Viper' },
  haste:   { name: 'Attack speed',     base: 3,   prefix: 'Swift',     suffix: 'of the Hare' },
  regen:   { name: 'Life per second',  base: 0.3, prefix: 'Mending',   suffix: 'of the Newt' },
  elem:    { name: 'Elemental damage', base: 6,   prefix: 'Smouldering', suffix: 'of the Drake' },
  boss:    { name: 'Boss damage',      base: 6,   prefix: 'Defiant',   suffix: 'of the Giantkiller' },
  comp:    { name: 'Companion damage', base: 8,   prefix: 'Loyal',     suffix: 'of the Pack' },
  gold:    { name: 'Gold found',       base: 8,   prefix: 'Gilded',    suffix: 'of the Magpie' },
  xp:      { name: 'Experience',       base: 7,   prefix: 'Studious',  suffix: 'of the Owl' },
  luck:    { name: 'Luck',             base: 4,   prefix: 'Charmed',   suffix: 'of the Cat' },
};
export const AFFIX_KEYS = Object.keys(AFFIXES);
export const affixStrength = (r) => 1 + r * 0.22;

export const SET_CHANCE = 0.28;      // for Rare and better
export const SET_MIN_RARITY = 2;
export const SETS = {
  wicktrimmer: { name: 'Wicktrimmer', color: '#ffb35c', two: { critDmg: 40 },          four: { crit: 12, atkPct: 40 } },
  tidewarden:  { name: 'Tidewarden',  color: '#6fd3ff', two: { hpPct: 30 },            four: { regen: 2.5, defPct: 60 } },
  galehart:    { name: 'Galehart',    color: '#ffe066', two: { haste: 12 },            four: { haste: 20, atkPct: 30 } },
  menagerie:   { name: 'Menagerie',   color: '#9be36a', two: { comp: 40 },             four: { comp: 120, luck: 10 } },
  magpie:      { name: 'Magpie',      color: '#f5c94b', two: { gold: 40, xp: 20 },     four: { gold: 80, luck: 25 } },
  kingsbane:   { name: 'Kingsbane',   color: '#ff6b8b', two: { boss: 35 },             four: { boss: 80, elem: 30 } },
};
export const SET_KEYS = Object.keys(SETS);

export const LOOT = {
  dropChance: 0.16, eliteDrop: 1, bossDrops: 2,
  inventoryCap: 60,
};

/* ---------- Gacha. Rarity keys: 0 Rare, 1 Epic, 2 Legendary, 3 Mythic ---------- */
export const GACHA_TIERS = [
  { name: 'Rare', color: '#5aa9ff' }, { name: 'Epic', color: '#bd7bff' },
  { name: 'Legendary', color: '#ffa53d' }, { name: 'Mythic', color: '#ff5c7a' },
];
export const GACHA = {
  cost1: 100, cost10: 900,
  rates: [0.786, 0.17, 0.038, 0.006],
  epicPity: 10, legendPity: 50, legendSoft: 38, legendSoftStep: 0.06, mythicPity: 160,
  maxStars: 10,
  copiesForStar: (star) => star + 1,          // copies needed to go from star to star+1
  overflowGems: [10, 25, 80, 300],            // refund for copies past max stars
  starPower: (star) => 1 + 0.45 * star,
};
export const BANNERS = {
  relics:     { name: 'Relic Vault',      blurb: 'Relics give passive bonuses while slotted.' },
  companions: { name: 'Wayfarer\u2019s Bell', blurb: 'Companions attack beside you with their own element.' },
};
export const RELICS = {
  tallow:    { name: 'Tallow Stub',        tier: 0, art: 'candle',    fx: { atkPct: 12 } },
  copperbell:{ name: 'Copper Bell',        tier: 0, art: 'bell',      fx: { comp: 18 } },
  mudseed:   { name: 'Mudseed',            tier: 0, art: 'seed',      fx: { hpPct: 14 } },
  bentcoin:  { name: 'Bent Coin',          tier: 0, art: 'coin',      fx: { gold: 25 } },
  goosequill:{ name: 'Goose Quill',        tier: 0, art: 'feather',   fx: { xp: 18 } },
  tinmask:   { name: 'Tin Mask',           tier: 1, art: 'mask',      fx: { defPct: 35, regen: 0.6 } },
  lodestone: { name: 'Lodestone Compass',  tier: 1, art: 'compass',   fx: { luck: 22 } },
  duelcup:   { name: 'Duelist\u2019s Cup', tier: 1, art: 'cup',       fx: { crit: 7, critDmg: 25 } },
  fieldnotes:{ name: 'Field Notes',        tier: 1, art: 'book',      fx: { boss: 35 } },
  stillglass:{ name: 'Stillglass',         tier: 2, art: 'hourglass', fx: { haste: 18, atkPct: 20 } },
  catseye:   { name: 'Cat\u2019s Eye',     tier: 2, art: 'eye',       fx: { critDmg: 90 } },
  oldkey:    { name: 'Key to Nowhere',     tier: 2, art: 'key',       fx: { luck: 40, gold: 60 } },
  firstlamp: { name: 'The First Lamp',     tier: 3, art: 'lantern',   fx: { atkPct: 80, elem: 60 } },
  drowncrown:{ name: 'Drowned Crown',      tier: 3, art: 'crown',     fx: { hpPct: 90, boss: 90 } },
};
/* dmg = share of the hero's attack per hit; every = seconds between hits */
export const COMPANIONS = {
  pip:     { name: 'Pip',         kind: 'Moth',   tier: 0, el: 'light',  art: ['moth', '#e8d9a8'],    dmg: 0.30, every: 1.8, fx: { xp: 6 } },
  bramble: { name: 'Bramble',     kind: 'Toad',   tier: 0, el: 'venom',  art: ['toad', '#7fae52'],    dmg: 0.40, every: 2.4, fx: { hpPct: 6 } },
  soot:    { name: 'Soot',        kind: 'Bat',    tier: 0, el: 'shadow', art: ['bat', '#5a4a7a'],     dmg: 0.26, every: 1.4, fx: { crit: 2 } },
  scuttle: { name: 'Scuttle',     kind: 'Crab',   tier: 0, el: 'frost',  art: ['crab', '#e07a5f'],    dmg: 0.42, every: 2.5, fx: { defPct: 10 } },
  ember:   { name: 'Ember',       kind: 'Fox',    tier: 1, el: 'fire',   art: ['fox', '#e8763a'],     dmg: 0.55, every: 1.7, fx: { critDmg: 15 } },
  hoot:    { name: 'Professor Hoot', kind: 'Owl', tier: 1, el: 'storm',  art: ['owl', '#a98a63'],     dmg: 0.62, every: 2.0, fx: { xp: 15 } },
  marrow:  { name: 'Marrow',      kind: 'Skull',  tier: 1, el: 'shadow', art: ['skull', '#e6e0d0'],   dmg: 0.75, every: 2.4, fx: { boss: 15 } },
  glint:   { name: 'Glint',       kind: 'Wisp',   tier: 2, el: 'light',  art: ['wisp', '#fff0a0'],    dmg: 0.95, every: 1.5, fx: { elem: 25 } },
  cobble:  { name: 'Cobble',      kind: 'Golem',  tier: 2, el: 'fire',   art: ['golem', '#9a8f8a'],   dmg: 1.60, every: 2.6, fx: { hpPct: 25 } },
  frosta:  { name: 'Frosta',      kind: 'Fox',    tier: 2, el: 'frost',  art: ['fox', '#cfeaf7'],     dmg: 1.00, every: 1.5, fx: { luck: 15 } },
  nidra:   { name: 'Nidra',       kind: 'Serpent',tier: 3, el: 'venom',  art: ['serpent', '#4fd19a'], dmg: 1.90, every: 1.3, fx: { atkPct: 35 } },
  halcyon: { name: 'Halcyon',     kind: 'Owl',    tier: 3, el: 'storm',  art: ['owl', '#f0e6ff'],     dmg: 2.40, every: 1.7, fx: { haste: 20 } },
};
export const RELIC_SLOTS = 3, COMPANION_SLOTS = 2;

export const GEMS = { firstBoss: 40, repeatBoss: 3, elite: 2 };

/* ---------- Ascension: resets the run, pays Soul Shards ---------- */
export const ASCEND = {
  minFloor: 40,
  shards: (floor) => Decimal.pow(1.018, floor - 40).mul(6 * (floor - 30) / 10),
  perAscension: 0.08,        // permanent attack/life per ascension
};
/* mult: multiplicative per level.  add: flat stat points per level.  cap: 0 = endless */
export const CONSTELLATION = {
  wick:    { name: 'Wick',        x: 50, y: 86, req: null,      cap: 0,  cost: 2,   growth: 1.6, text: 'Attack \u00d71.25 per rank',            mult: { atk: 1.25 } },
  glass:   { name: 'Glass',       x: 28, y: 74, req: 'wick',    cap: 0,  cost: 2,   growth: 1.6, text: 'Life and defense \u00d71.25 per rank',  mult: { hp: 1.25, def: 1.25 } },
  oil:     { name: 'Oil',         x: 72, y: 74, req: 'wick',    cap: 0,  cost: 2,   growth: 1.6, text: 'Gold \u00d71.3 per rank',               mult: { gold: 1.3 } },
  stride:  { name: 'Long Stride', x: 50, y: 66, req: 'wick',    cap: 4,  cost: 4,   growth: 2.6,  text: 'Floors below half your deepest need 1 fewer kill per rank' },
  anvil:   { name: 'Quiet Anvil', x: 84, y: 58, req: 'oil',     cap: 1,  cost: 6,   growth: 1,    text: 'Forging costs 25% less' },
  primer:  { name: 'Primer',      x: 16, y: 58, req: 'glass',   cap: 0,  cost: 3,   growth: 1.6, text: 'Experience \u00d71.3 per rank',         mult: { xp: 1.3 } },
  leash:   { name: 'Third Leash', x: 36, y: 50, req: 'stride',  cap: 1,  cost: 25,  growth: 1,    text: 'One more companion slot' },
  keyring: { name: 'Keyring',     x: 64, y: 50, req: 'stride',  cap: 1,  cost: 25,  growth: 1,    text: 'One more relic slot' },
  moth:    { name: 'Moth Light',  x: 22, y: 38, req: 'leash',   cap: 0,  cost: 8,   growth: 1.5,  text: '+40% companion damage per rank',        add: { comp: 40 } },
  clover:  { name: 'Clover',      x: 78, y: 38, req: 'keyring', cap: 20, cost: 8,   growth: 1.4,  text: '+12% luck per rank',                    add: { luck: 12 } },
  flicker: { name: 'Flicker',     x: 38, y: 26, req: 'moth',    cap: 15, cost: 15,  growth: 1.5,  text: '+5% attack speed per rank',             add: { haste: 5 } },
  bellows: { name: 'Bellows',     x: 62, y: 26, req: 'clover',  cap: 10, cost: 15,  growth: 1.6,  text: 'Forging costs 8% less per rank' },
  flare:   { name: 'Flare',       x: 50, y: 14, req: 'flicker', cap: 0,  cost: 30,  growth: 1.5,  text: '+30% crit and boss damage per rank',    add: { critDmg: 30, boss: 30 } },
  tally:   { name: 'Tally',       x: 50, y: 38, req: 'keyring', cap: 0,  cost: 20,  growth: 1.7,  text: '+20% Soul Shards per rank' },
};

/* ---------- Transcendence: resets Ascension too, pays Embers ---------- */
export const TRANSCEND = {
  minFloor: 200, minAscensions: 5,
  embers: (floor) => 1 + Math.floor((floor - 200) / 50),
  powerPerEmber: 1.5,         // attack / life multiplier, compounding
  gemsPerEmber: 500,
};

/* ---------- Milestones: endless tiers. goal(t) for tier t = 0,1,2... ---------- */
const steps = (list, grow) => (t) => (t < list.length ? list[t] : Math.round(list[list.length - 1] * grow ** (t - list.length + 1)));
export const MILESTONES = {
  floor:     { name: 'Deeper',        text: (g) => `Reach floor ${g}`,              value: (s) => s.bestFloor,             goal: (t) => (t < 4 ? [5, 10, 20, 30][t] : 30 + (t - 3) * 15), gems: (t) => Math.min(1500, 60 + t * 10) },
  kills:     { name: 'Pest Control',  text: (g) => `Defeat ${g.toLocaleString()} enemies`, value: (s) => s.stats.kills,     goal: steps([50, 250, 1000, 5000, 20000], 2.5),  gems: (t) => 40 + t * 15 },
  bosses:    { name: 'Giantkiller',   text: (g) => g === 1 ? 'Defeat a boss' : `Defeat ${g.toLocaleString()} bosses`,  value: (s) => s.stats.bosses,    goal: steps([1, 5, 20, 60, 150], 2),             gems: (t) => 50 + t * 15 },
  items:     { name: 'Magpie',        text: (g) => `Find ${g.toLocaleString()} items`,     value: (s) => s.stats.items,     goal: steps([20, 100, 500, 2000, 8000], 2.5),    gems: (t) => 40 + t * 10 },
  legends:   { name: 'Good Eye',      text: (g) => g === 1 ? 'Find a Legendary or better item' : `Find ${g.toLocaleString()} Legendary or better items`, value: (s) => s.stats.legendaries, goal: steps([1, 5, 20, 60, 200], 2.5), gems: (t) => 80 + t * 20 },
  forge:     { name: 'Hammer Time',   text: (g) => `Forge ${g.toLocaleString()} times`,    value: (s) => s.stats.forges,    goal: steps([10, 50, 150, 400, 1000], 2),        gems: (t) => 40 + t * 10 },
  pulls:     { name: 'Bell Ringer',   text: (g) => `Summon ${g.toLocaleString()} times`,   value: (s) => s.stats.pulls,     goal: steps([10, 50, 150, 400], 2),              gems: (t) => 80 + t * 20 },
  ascend:    { name: 'Rekindled',     text: (g) => `Ascend ${g} time${g > 1 ? 's' : ''}`,  value: (s) => s.stats.ascensions, goal: steps([1, 3, 7, 15, 30], 1.6),            gems: (t) => 150 + t * 40 },
  heroes:    { name: 'Open Door',     text: (g) => `Meet ${g} squad heroes`,               value: (s) => Object.keys(s.heroes.own).length, goal: steps([5, 15, 40, 100, 200], 1.8),     gems: (t) => 100 + t * 40 },
  fives:     { name: 'Star Catcher',  text: (g) => `Summon ${g} five-star hero${g > 1 ? 'es' : ''}`, value: (s) => s.wish.fives, goal: steps([1, 3, 10, 25, 60], 1.8),      gems: (t) => 200 + t * 50 },
  pets:      { name: 'Full House',    text: (g) => `Hatch ${g} egg${g > 1 ? 's' : ''}`,    value: (s) => s.pets.hatched,    goal: steps([1, 5, 15, 40, 100], 2),             gems: (t) => 60 + t * 20 },
  cards:     { name: 'Card Sharp',    text: (g) => `Find ${g} monster cards`,              value: (s) => s.cards.found,     goal: steps([5, 25, 100, 300], 2.2),             gems: (t) => 60 + t * 20 },
  tower:     { name: 'Head for Heights', text: (g) => `Clear tower floor ${g}`,            value: (s) => s.tower.best,      goal: (t) => 5 + t * 10,                         gems: (t) => Math.min(1500, 80 + t * 10) },
  world:     { name: 'Many Hands',    text: (g) => `Help beat ${g} world boss${g > 1 ? 'es' : ''}`, value: (s) => s.world.slain, goal: steps([1, 3, 7, 15, 30], 1.6),         gems: (t) => 120 + t * 40 },
  arena:     { name: 'Crowd Favourite', text: (g) => `Win ${g} arena duel${g > 1 ? 's' : ''}`, value: (s) => s.arena.wins,  goal: steps([1, 10, 40, 120, 300], 2),           gems: (t) => 60 + t * 20 },
  crafts:    { name: 'Busy Hands',    text: (g) => `Make ${g} things in the workshop`,     value: (s) => s.stats.crafts,    goal: steps([5, 25, 80, 200], 2),                gems: (t) => 60 + t * 15 },
  days:      { name: 'Creature of Habit', text: (g) => `Collect ${g} daily gift${g > 1 ? 's' : ''}`, value: (s) => s.daily.total, goal: steps([1, 7, 30, 60, 100], 1.4),    gems: (t) => 80 + t * 40 },
  transcend: { name: 'Past the Flame',text: (g) => `Transcend ${g} time${g > 1 ? 's' : ''}`, value: (s) => s.transcensions, goal: (t) => t + 1,                              gems: (t) => 600 + t * 200 },
};
