/* classes.js - endless classes and their skills.
   A class is only two numbers: a seed (which class) and a score (how strong).
   Everything else, from its name to its hat and its three skills, grows from the
   seed, so there are billions of them. Score uses the same letters as gear. */
import { ELEMENT_KEYS, rarity } from './balance.js';
import { seeded } from './bosses.js';
import { isWeeklySeed, weeklyClass, classPlan } from './weekly.js';

export const CLASS = {
  neutral: 4, perLetter: 1.3,              // a B-grade class is average; each letter above or below is a factor of 1.3
  offers: 3, freeMinutes: 24 * 60, rollGems: 300, rollGrowth: 1.5,   // paid rolls get dearer until the next free one
  prices: { base: 50, growth: 3 }  ,       // gems to take a class: base * growth ^ letter (F = 0, E = 1 ... S = 6), endless
  roster: 10,
  masteryKills: 40, masteryBonus: 0.02,    // mastery level n needs 40 * n^2 kills and gives +2% attack, life and defense
};
/** Strength of people and companions you find. Mostly ordinary, sometimes hopeless, rarely absurd; deeper heroes meet better ones. */
export function rollScore(bestFloor, rng = Math.random) {
  const depth = Math.max(0, Math.log2(Math.max(1, bestFloor) / 50)) * 0.9;
  return Math.max(0, Math.floor((rng() * 5 - Math.log(1 - rng()) * 1.5 + depth) * 5) / 5);
}

/** The altar is stingier: most classes are average or worse, and an S is a real find. */
const ALTAR = { spread: 3.4, tail: 0.75, depth: 0.2 };
const altarDepth = (floor) => Math.max(0, Math.log2(Math.max(1, floor) / 50)) * ALTAR.depth;
export function rollClassScore(bestFloor, rng = Math.random) {
  return Math.max(0, Math.floor((rng() * ALTAR.spread - Math.log(1 - rng()) * ALTAR.tail + altarDepth(bestFloor)) * 5) / 5);
}
/** Chance (0..1) that one altar class has exactly this letter (F = 0). Worked out from the same rule as the roll. */
export function classChance(bestFloor, letter) {
  const over = (x) => { const t = x - altarDepth(bestFloor); let sum = 0; for (let i = 0; i < 2000; i++) sum += Math.min(1, Math.exp(-(t - ALTAR.spread * (i + 0.5) / 2000) / ALTAR.tail)); return sum / 2000; };
  return (letter ? over(letter) : 1) - over(letter + 1);
}

/** Every letter is its own rarity, and its own price. */
export const classLetter = (score) => Math.floor(score + 1e-6);
export const classRarity = (score) => rarity(Math.max(0, classLetter(score) - 1));
export function classPrice(score) { const v = CLASS.prices.base * CLASS.prices.growth ** classLetter(score), step = 10 ** Math.max(1, Math.floor(Math.log10(v)) - 1); return Math.round(v / step) * step; }   // two clean figures

/* ---------- Skills ---------- */
export const SHAPES = {
  slash:  { names: ['Cleave', 'Crescent', 'Triple Cut', 'Reaping'],         text: 'Cuts through the enemy' },
  bolt:   { names: ['Bolt', 'Orb', 'Lance', 'Shot'],                        text: 'Hurls a bolt' },
  beam:   { names: ['Beam', 'Ray', 'Glare', 'Lantern Flash'],               text: 'Fires a beam' },
  meteor: { names: ['Meteor', 'Fallen Star', 'Skyfall', 'Anvil Drop'],      text: 'Calls something down from the sky' },
  nova:   { names: ['Nova', 'Shockwave', 'Pulse', 'Outburst'],              text: 'Bursts outward in a ring' },
  rain:   { names: ['Rain', 'Hail', 'Barrage', 'Downpour'],                 text: 'Rains shards from above' },
  spikes: { names: ['Spikes', 'Thornwall', 'Upheaval', 'Teeth of the Earth'], text: 'Raises spikes from the ground' },
  jaws:   { names: ['Jaws', 'Maw', 'Phantom Bite', 'Devouring'],            text: 'Summons a spectral bite' },
  vortex: { names: ['Vortex', 'Whirlpool', 'Cyclone', 'Spiral'],            text: 'Spins the enemy in a vortex' },
  chain:  { names: ['Arc', 'Chain', 'Judgement', 'Live Wire'],              text: 'Strikes with crackling arcs' },
  drain:  { names: ['Drain', 'Leech', 'Tithe', 'Siphon'],                   text: 'Steals life', heal: 0.1, power: 0.75 },
  bloom:  { names: ['Bloom', 'Mending Light', 'Second Wind', 'Warm Meal'],  text: 'Restores life', heal: 0.3, power: 0.25 },
};
const SHAPE_KEYS = Object.keys(SHAPES);
const EL_WORD = { fire: ['Burning', 'Cinder', 'Ember'], venom: ['Venom', 'Briar', 'Rotten'], storm: ['Thunder', 'Gale', 'Static'], frost: ['Frost', 'Rime', 'Glacial'], light: ['Radiant', 'Golden', 'Dawn'], shadow: ['Umbral', 'Midnight', 'Hollow'] };
const OF = ['of Bees', 'of Regret', 'of the Ninth Bell', 'of Spoons', 'of Old Debts', 'of the Tide', 'of Teeth', 'of Tuesday', 'of Lost Socks', 'of the Last Candle', 'of Bad Ideas', 'of Quiet Rooms'];

/* ---------- Classes ---------- */
const ADJ = ['Moonlit', 'Reluctant', 'Gilded', 'Feral', 'Hollow', 'Sleepless', 'Ashen', 'Clockwork', 'Drowned', 'Thrice-Fired', 'Honest', 'Storm-Touched', 'Velvet', 'Rusted', 'Starving', 'Uncrowned', 'Laughing', 'Salted', 'Backwards', 'Merciful', 'Infamous', 'Retired', 'Glass', 'Whispering', 'Thorned', 'Ember-Eyed', 'Borrowed', 'Bottomless', 'Pale', 'Untaxed', 'Twice-Born', 'Wandering', 'Polite', 'Doomed', 'Sunblind', 'Iron', 'Forgotten', 'Lucky', 'Bitter', 'Celestial'];
const NOUN = ['Beekeeper', 'Knight', 'Oracle', 'Butcher', 'Lamplighter', 'Duelist', 'Cartographer', 'Warlock', 'Monk', 'Gravedigger', 'Baker', 'Reaper', 'Druid', 'Accountant', 'Bard', 'Berserker', 'Tinker', 'Hexblade', 'Shepherd', 'Pirate', 'Astronomer', 'Paladin', 'Smuggler', 'Witch', 'Gladiator', 'Librarian', 'Stormcaller', 'Falconer', 'Alchemist', 'Exile', 'Fisherman', 'Inquisitor', 'Dancer', 'Tyrant', 'Apprentice', 'Dragoon', 'Plague Doctor', 'Locksmith', 'Prophet', 'Janitor'];
const TAIL = ['of the Deep', 'of Nowhere', 'of the Red Door', 'of the Long Night', 'of Small Gods', 'of the Broken Oath', 'of Seven Keys', 'of the Marsh', 'of the Empty Throne', 'of Last Orders'];
const HATS = ['hood', 'wizard', 'horned', 'straw', 'crown', 'antlers', 'bandana', 'plume', 'mask', 'halo'];
const ARMS = ['sword', 'staff', 'axe', 'scythe', 'hammer', 'spear'];
/* [stat, amount]. Every class gets two boons and one bane. */
export const BOONS = [['haste', 25], ['crit', 12], ['critDmg', 60], ['elem', 40], ['boss', 45], ['comp', 90], ['gold', 60], ['xp', 45], ['luck', 35], ['regen', 1.5], ['defPct', 60]];
export const BANES = [['haste', -15], ['crit', -4], ['critDmg', -30], ['boss', -20], ['comp', -50], ['gold', -30], ['xp', -20], ['luck', -20], ['defPct', -40]];

/* Classes that never appear at the altar. Their seeds are above every seed the game can roll. They only have boons. */
export const SPECIAL = { beta: { seed: 2147483101, score: 7 }, sovereign: { seed: 2147483102, score: 7 }, moondancer: { seed: 2147483103, score: 7 },
  /* Earned with Seals, see grind.js. */
  vanguard: { seed: 2147483104, score: 7 }, tidecaller: { seed: 2147483105, score: 7 }, delver: { seed: 2147483106, score: 7 }, sage: { seed: 2147483107, score: 7 }, stormblade: { seed: 2147483108, score: 7 }, arbiter: { seed: 2147483109, score: 7 }, nightkeeper: { seed: 2147483110, score: 10 } };
export const isSpecial = (seed) => isWeeklySeed(seed) || Object.values(SPECIAL).some((x) => x.seed === seed);
/** A special class by its id: one of the fixed ones, or the class of a week. */
export const specialOf = (id) => (Object.hasOwn(SPECIAL, id) ? SPECIAL[id] : weeklyClass(id));
const ofWeek = (seed) => { const p = classPlan(seed, BOONS, SHAPES); return { ...p, lean: 1.1, banes: [], skills: p.skills.map((k) => skill(...k)) }; };
function beta() {
  return { name: 'Beta Player', note: 'For those who played before it was finished. It cannot be found at the altar.', el: 'storm', lean: 1.1, hat: 'betacap', arm: 'hammer', color: '#5b4bd6', boons: [['xp', 45], ['gold', 60], ['luck', 35], ['boss', 45]], banes: [],
    skills: [skill('slash', 'light', 'Bug Swatter', 5, 0.32), skill('chain', 'storm', 'Emergency Patch', 8, 0.34), skill('bloom', 'light', 'Hotfix', 13, 0.32)] };
}
/* Two classes from the Store, as strong as the Beta Player. */
const sovereign = () => ({ name: 'Lantern Sovereign', note: 'The light answers to them. Only in the Store.', el: 'light', lean: 1.1, hat: 'crown', arm: 'spear', color: '#c9862a', boons: [['gold', 60], ['boss', 45], ['critDmg', 60], ['elem', 40]], banes: [],
  skills: [skill('beam', 'light', 'Royal Radiance', 5, 0.32), skill('meteor', 'fire', 'Fall of a Thousand Lanterns', 9, 0.34), skill('bloom', 'light', 'Everburning Wick', 13, 0.32)] });
const moondancer = () => ({ name: 'Moon Dancer', note: 'Steps between moonbeams. Only in the Store.', el: 'frost', lean: 1.1, hat: 'halo', arm: 'scythe', color: '#6a6fe0', boons: [['haste', 25], ['crit', 12], ['luck', 35], ['xp', 45]], banes: [],
  skills: [skill('slash', 'frost', 'Crescent Waltz', 5, 0.32), skill('rain', 'light', 'Falling Moonlight', 8, 0.34), skill('drain', 'shadow', 'Last Dance', 12, 0.36)] });
/* Classes that have to be earned, day by day. */
const earned = (name, note, el, hat, arm, color, boons, skills) => () => ({ name, note, el, lean: 1.1, hat, arm, color, boons, banes: [], skills: skills.map((k) => skill(...k)) });
const EARNED = {
  vanguard: earned('Ashen Vanguard', 'First into the kiln, last out of it.', 'fire', 'plume', 'hammer', '#a8402c', [['boss', 45], ['defPct', 60], ['critDmg', 60], ['regen', 1.5]], [['slash', 'fire', 'Banked Fury', 5, 0.32], ['nova', 'fire', 'Kiln Door', 9, 0.34], ['meteor', 'fire', 'Last Ember Standing', 13, 0.36]]),
  tidecaller: earned('Tidecaller', 'The sea owes them a favour, and they keep asking.', 'frost', 'straw', 'spear', '#2f7fb0', [['luck', 35], ['regen', 1.5], ['comp', 90], ['gold', 60]], [['vortex', 'frost', 'Undertow', 5, 0.32], ['rain', 'frost', 'High Water', 8, 0.34], ['bloom', 'frost', 'Slack Tide', 13, 0.32]]),
  delver: earned('Hollow Delver', 'Dug so deep that the dark got used to them.', 'shadow', 'mask', 'axe', '#54408f', [['critDmg', 60], ['crit', 12], ['gold', 60], ['elem', 40]], [['spikes', 'shadow', 'Cave-In', 5, 0.32], ['jaws', 'shadow', 'What Lives Below', 8, 0.34], ['drain', 'shadow', 'Take a Shift Off', 12, 0.36]]),
  sage: earned('Verdant Sage', 'Talks to moss. The moss has started to answer.', 'venom', 'antlers', 'staff', '#3f7a3c', [['regen', 1.5], ['comp', 90], ['xp', 45], ['elem', 40]], [['bloom', 'venom', 'First Green', 5, 0.32], ['spikes', 'venom', 'Bramble Law', 8, 0.34], ['vortex', 'venom', 'Pollen Storm', 13, 0.34]]),
  stormblade: earned('Stormblade', 'Never waits for the thunder.', 'storm', 'bandana', 'sword', '#c7a02a', [['haste', 25], ['crit', 12], ['critDmg', 60], ['boss', 45]], [['chain', 'storm', 'Before the Thunder', 5, 0.32], ['slash', 'storm', 'Split Sky', 8, 0.34], ['bolt', 'storm', 'Single Point', 11, 0.34]]),
  arbiter: earned('Dawn Arbiter', 'Every debt is settled at sunrise.', 'light', 'halo', 'sword', '#d9b45a', [['gold', 60], ['xp', 45], ['elem', 40], ['defPct', 60]], [['beam', 'light', 'Verdict', 5, 0.32], ['nova', 'light', 'Court Is in Session', 9, 0.34], ['bloom', 'light', 'Pardon', 13, 0.32]]),
  nightkeeper: earned('Keeper of the Long Night', 'A hundred days of work, three legends, and six masters. Then the night asked for a keeper.', 'shadow', 'crown', 'scythe', '#2c2360', [['critDmg', 60], ['haste', 25], ['boss', 45], ['elem', 40], ['xp', 45]], [['slash', 'shadow', 'Close the Shutters', 5, 0.34], ['meteor', 'shadow', 'The Moon Comes Down', 8, 0.36], ['drain', 'light', 'One Lantern Left', 12, 0.36]]),
};
const OWN = { [SPECIAL.beta.seed]: beta, [SPECIAL.sovereign.seed]: sovereign, [SPECIAL.moondancer.seed]: moondancer, ...Object.fromEntries(Object.keys(EARNED).map((k) => [SPECIAL[k].seed, EARNED[k]])) };
const cache = new Map();
export function classFor({ seed, score }) {
  const key = `${seed}|${score}`;
  if (cache.has(key)) return cache.get(key);
  const c = seed === 0 ? starter() : OWN[seed] ? OWN[seed]() : isWeeklySeed(seed) ? ofWeek(seed) : grow(seed);
  c.score = score;
  const m = CLASS.perLetter ** (score - CLASS.neutral);
  c.atk = m * c.lean; c.hp = m / c.lean;
  // Better classes push their boons harder and shrug off their bane.
  const s = Math.min(4, 0.5 + score / 8);
  c.fx = {};
  for (const [k, v] of c.boons) c.fx[k] = (c.fx[k] || 0) + Math.round(v * s * 10) / 10;
  for (const [k, v] of c.banes) c.fx[k] = (c.fx[k] || 0) + Math.round(v / Math.max(0.6, s) * 10) / 10;
  if (cache.size > 200) cache.clear();
  cache.set(key, c);
  return c;
}
function starter() {
  return { name: 'Lamplighter', el: 'light', lean: 1, hat: 'hood', arm: 'sword', color: null, boons: [['xp', 15]], banes: [],
    skills: [skill('slash', 'light', 'Wick Cut', 5, 0.2), skill('beam', 'light', 'Lantern Flash', 9, 0.2), skill('bloom', 'light', 'Warm Meal', 14, 0.2)] };
}
const skill = (shape, el, name, cd, rate) => ({ shape, el, name, cd, power: Math.round(cd * rate * (SHAPES[shape].power || 1) * 100) / 100, heal: SHAPES[shape].heal || 0 });
function grow(seed) {
  const r = seeded(seed), pick = (l) => l[Math.floor(r() * l.length)], draw = (l) => l.splice(Math.floor(r() * l.length), 1)[0];
  const el = pick(ELEMENT_KEYS), boonPool = [...BOONS], shapes = [...SHAPE_KEYS];
  const boons = [draw(boonPool), draw(boonPool)], banes = [pick(BANES.filter(([k]) => !boons.some(([b]) => b === k)))];
  const skills = [0, 1, 2].map((i) => {
    const shape = draw(shapes), e = i === 0 || r() < 0.55 ? el : pick(ELEMENT_KEYS), base = pick(SHAPES[shape].names);
    const of = r() < 0.3, name = of ? `${base} ${/ of /.test(base) ? pick(OF).replace(/^of /, 'and ') : pick(OF)}` : `${pick(EL_WORD[e])} ${base}`;
    return skill(shape, e, name, [4, 7, 11][i] + Math.floor(r() * 4), 0.14 + r() * 0.2);
  });
  const name = `${pick(ADJ)} ${pick(NOUN)}${r() < 0.25 ? ' ' + pick(TAIL) : ''}`;
  return { name, el, lean: 0.65 + r() * 0.95, hat: pick(HATS), arm: pick(ARMS), color: `hsl(${Math.floor(r() * 360)} ${35 + Math.floor(r() * 35)}% ${38 + Math.floor(r() * 18)}%)`, boons, banes, skills };
}
export const masteryLevel = (kills) => Math.floor(Math.sqrt(kills / CLASS.masteryKills));
export const masteryNeed = (lv) => CLASS.masteryKills * lv * lv;
