/* cosmetics.js - endless looks for the hero, party members and strangers.
   A look is { s: seed, r: rarity, f: family }. Shape, colours, pattern and name all
   grow from it, so every piece of gear ever dropped has its own appearance. */
import { seeded } from './bosses.js';
import { ELEMENTS } from './balance.js';

/* Which gear slot each part of the outfit follows. */
export const PARTS = {
  hat:     { name: 'Headwear', from: 'helm',   hide: true },
  outfit:  { name: 'Outfit',   from: 'armor' },
  weapon:  { name: 'Weapon',   from: 'weapon' },
  back:    { name: 'Back and wings', from: 'charm',  hide: true },
  aura:    { name: 'Aura',     from: 'amulet', hide: true },
  lantern: { name: 'Lantern light', from: 'ring' },
  hands:   { name: 'Gloves',   from: 'gloves' },
  boots:   { name: 'Boots',    from: 'boots' },
};
export const PART_KEYS = Object.keys(PARTS);

/* Shapes per part. Gear families (its base type) pick from the matching row. */
export const SHAPES = {
  hat: [
    ['hood', 'wizard', 'bandana', 'jester', 'beret', 'mushroom', 'turban', 'nightcap', 'chef', 'propeller'],
    ['plume', 'horned', 'viking', 'pot', 'tophat', 'pumpkin', 'fishbowl', 'mask', 'bucket', 'crest'],
    ['crown', 'halo', 'antlers', 'flowers', 'catears', 'bunny', 'candles', 'crystal', 'straw', 'nest'],
  ],
  weapon: [
    ['sword', 'katana', 'greatsword', 'dagger', 'fish', 'saber'],
    ['axe', 'hammer', 'scythe', 'trident', 'pan', 'pickaxe'],
    ['staff', 'spear', 'wand', 'broom', 'umbrella', 'guitar'],
  ],
  outfit: [['plain', 'stripes', 'dots', 'hem', 'sash'], ['plate', 'scales', 'checks', 'sash', 'hem'], ['robe', 'stars', 'hem', 'dots', 'stripes']],
  back: [['none', 'pack', 'tail', 'kite', 'quiver'], ['shell', 'banner', 'shield', 'gears', 'pack'], ['angel', 'batwing', 'butterfly', 'fairy', 'leafwing']],
  aura: [['none', 'spark', 'leaf', 'bubble'], ['ember', 'flake', 'petal', 'coin'], ['star', 'note', 'heart', 'moon']],
  lantern: [['glow']], hands: [['grips'], ['gauntlets'], ['wraps']], boots: [['treads'], ['sabatons'], ['slippers']],
};
/* Kinds that engine/grown.js grows from a seed: same kind, never the same outline. Rows as above. */
export const KINDS = {
  hat: [['peaked', 'brimmed', 'cowl'], ['warhelm', 'hornhelm', 'spikehelm'], ['tiara', 'diadem', 'headdress']],
  weapon: [['longblade', 'scimitar', 'flamberge', 'sawblade', 'twinblade'], ['battleaxe', 'maul', 'mace', 'glaive', 'flail'], ['orbstaff', 'crescent', 'ringstaff', 'scepter', 'totem']],
  outfit: [['tunic'], ['warplate'], ['vestment']],
  back: [['cape', 'rucksack', 'tails'], ['spines', 'standard', 'bigshield'], ['plumewings', 'drakewings', 'shardwings', 'mothwings']],
};
const GROWN_SHARE = 0.75;                      // the rest are the hand-drawn oddities above
const SHAPE_NAME = { partyhat: 'Party Hat', winterhat: 'Winter Cap', bow: 'Ribbon Bow', rabbit: 'Rabbit Ears', streamers: 'Streamers', cupid: 'Cupid Wings', floatie: 'Swim Ring', giftsack: 'Gift Sack', peaked: 'Peaked Hat', brimmed: 'Brimmed Hat', warhelm: 'War Helm', hornhelm: 'Horned Helm', spikehelm: 'Spiked Helm', crescent: 'Crescent Staff', tails: 'Fox Tails', spines: 'Spined Shell', standard: 'Battle Standard', bigshield: 'Great Shield', plumewings: 'Feathered Wings', drakewings: 'Drake Wings', shardwings: 'Crystal Wings', mothwings: 'Moth Wings',  wizard: 'Wizard Hat', jester: 'Jester Hat', mushroom: 'Mushroom Cap', chef: 'Chef Hat', propeller: 'Propeller Cap', pumpkin: 'Pumpkin Head', mask: 'Plague Mask', bucket: 'Bucket Helm', crystal: 'Crystal Crown', straw: 'Straw Hat', banner: 'War Banner', shield: 'Back Shield',  catears: 'Cat Ears', fishbowl: 'Fishbowl', tophat: 'Top Hat', nightcap: 'Nightcap', plume: 'Plumed Helm', crest: 'Crested Helm', horned: 'Horned Cap', viking: 'Longhorn Helm', nest: 'Bird Nest', candles: 'Candle Crown', flowers: 'Flower Crown', bunny: 'Bunny Ears', pot: 'Cooking Pot', greatsword: 'Greatsword', pan: 'Frying Pan', fish: 'Fresh Fish', batwing: 'Bat Wings', angel: 'Angel Wings', butterfly: 'Butterfly Wings', fairy: 'Fairy Wings', leafwing: 'Leaf Wings', gears: 'Clockwork Rig', shell: 'Turtle Shell', tail: 'Fox Tail', pack: 'Backpack', plain: 'Coat', stripes: 'Striped Coat', dots: 'Dotted Coat', hem: 'Trimmed Coat', sash: 'Sashed Coat', plate: 'Plate', scales: 'Scale Mail', checks: 'Checkered Coat', robe: 'Robe', stars: 'Starry Robe', glow: 'Lantern Light', glove: 'Gloves', boot: 'Boots', none: 'Nothing', flake: 'Snowfall', spark: 'Sparks', leaf: 'Falling Leaves', bubble: 'Bubbles', ember: 'Embers', petal: 'Petals', coin: 'Coin Shower', star: 'Starlight', note: 'Music', heart: 'Hearts', moon: 'Moons' };
export const shapeName = (x) => SHAPE_NAME[x] || x[0].toUpperCase() + x.slice(1);
const HUES = [[15, 'Scarlet'], [40, 'Amber'], [62, 'Golden'], [95, 'Lime'], [150, 'Emerald'], [185, 'Teal'], [215, 'Azure'], [250, 'Cobalt'], [285, 'Violet'], [325, 'Orchid'], [345, 'Rose'], [361, 'Crimson']];
const FANCY = ['Plain', 'Neat', 'Fine', 'Ornate', 'Regal', 'Mythic', 'Astral', 'Umbral', 'Primordial'];

const hex = (h, s, l) => { const f = (n) => { const k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return `#${f(0)}${f(8)}${f(4)}`; };
const cache = new Map();
/** Everything needed to draw and name a look. */
export function lookOf(part, l) {
  const key = `${part}|${l.s}|${l.r}|${l.f}|${l.e || ''}|${l.n || ''}|${l.x || ''}`;
  let v = cache.get(key);
  if (v) return v;
  const r = seeded((l.s ^ (part.charCodeAt(0) * 7919)) >>> 0), rows = SHAPES[part], row = rows[(l.f ?? Math.floor(r() * rows.length)) % rows.length];
  const hue = Math.floor(r() * 360), rich = Math.min(0.9, 0.34 + l.r * 0.09), light = 0.42 + r() * 0.2, hue2 = (hue + [30, 150, 180, 210][Math.floor(r() * 4)]) % 360;
  let shape = row[Math.floor(r() * row.length)];
  if (shape === 'none') shape = row[1];                                   // anything worn is always visible
  const kinds = l.n && KINDS[part], g = kinds && r() < GROWN_SHARE ? Math.floor(r() * 4294967295) : undefined;   // n marks looks from this version on, so saved outfits never change
  if (l.x) shape = l.x;                                                    // festival pieces have a fixed shape
  if (g !== undefined && !l.x) { const k = kinds[(l.f ?? 0) % kinds.length]; shape = k[Math.floor(r() * k.length)]; }
  const c = part === 'weapon' && l.e ? ELEMENTS[l.e].color : part === 'weapon' ? hex(hue, rich * 0.7, 0.72) : part === 'lantern' ? hex(hue, 0.95, 0.72) : part === 'aura' ? hex(hue, 0.9, 0.72) : part === 'boots' || part === 'hands' ? hex(hue, rich * 0.6, 0.34 + r() * 0.2) : hex(hue, rich, light);
  v = { shape, ...(g !== undefined && !l.x ? { g } : {}), c, c2: hex(hue2, Math.min(0.95, rich + 0.1), 0.64), shine: l.r, name: `${FANCY[Math.min(l.r, FANCY.length - 1)]} ${part === 'weapon' && l.e ? ELEMENTS[l.e].name : HUES.find(([m]) => hue < m)[1]} ${shapeName(shape)}` };
  if (cache.size > 3000) cache.clear();
  cache.set(key, v);
  return v;
}
/** The look a piece of gear carries. */
export const gearLook = (it) => ({ s: (Math.imul(it.id, 2654435761) ^ Math.imul(it.ilvl + 1, 40503) ^ Math.round(it.q * 1000)) >>> 0, r: it.rar, f: it.base, n: 1, ...(it.el ? { e: it.el } : {}) });
const PART_OF = Object.fromEntries(PART_KEYS.map((k) => [PARTS[k].from, k]));
export const partOf = (slot) => PART_OF[slot];
const PENDANT = { spark: 'Spark', leaf: 'Leaf', bubble: 'Bubble', ember: 'Ember', flake: 'Frost', petal: 'Petal', coin: 'Coin', star: 'Star', note: 'Song', heart: 'Heart', moon: 'Moon' };
/** What an item is called. It is always the thing you see on your hero: Angel Wings, a Katana, a Top Hat. */
export function gearNoun(it, base) {
  const shape = lookOf(PART_OF[it.slot], gearLook(it)).shape;
  return it.slot === 'ring' ? base : it.slot === 'amulet' ? `${PENDANT[shape]} ${base}` : shapeName(shape);
}

/** The full appearance of the hero: what is chosen in the wardrobe, else the gear, else the class. */
export function heroLook(s, cls) {
  const L = {};
  for (const part of PART_KEYS) {
    const pick = s.looks.worn[part], it = s.equipped[PARTS[part].from];
    let v = null;
    if (pick === 'none') { L[part] = null; continue; }
    if (pick && typeof pick === 'object') v = lookOf(part, pick);
    else if (it && pick !== 'class') v = lookOf(part, gearLook(it));
    else if (cls) v = classPart(part, cls);
    if (v && s.looks.dyes[part]) v = { ...v, c: s.looks.dyes[part] };
    L[part] = v;
  }
  return L;
}
function classPart(part, cls) {
  if (part === 'hat') return { shape: cls.hat, c: cls.color || '#8a4b5c', c2: '#f0c46a', shine: 0 };
  if (part === 'outfit') return { shape: 'plain', c: cls.color || '#8a4b5c', c2: '#f0c46a', shine: 0 };
  if (part === 'weapon') return { shape: cls.arm, c: ELEMENTS[cls.el].color, c2: '#f0c46a', shine: 0 };
  return null;
}
/** Party members and strangers: their class weapon, with clothes of their own. */
export function personLook(seed, score, cls) {
  const r = Math.min(9, Math.floor(score / 1.6)), L = { weapon: classPart('weapon', cls) };
  for (const part of ['hat', 'outfit', 'back', 'boots', 'hands', 'lantern']) L[part] = lookOf(part, { s: (seed + part.length * 97) >>> 0, r });
  if (score < 5) L.back = null;
  return L;
}
export const classLook = (cls) => ({ hat: classPart('hat', cls), outfit: classPart('outfit', cls), weapon: classPart('weapon', cls) });
