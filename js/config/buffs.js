/* buffs.js - timed buffs and one-time boosts. Time counts only while the hero is fighting. */
export const BUFFS = {
  might:   { name: 'Might',        color: '#ff7a4d', text: (p) => `Attack \u00d7${n(1 + p)}`,           mult: { atk: 1 } },
  stone:   { name: 'Stoneblood',   color: '#a9b3c9', text: (p) => `Life and defense \u00d7${n(1 + p)}`, mult: { hp: 1, def: 1 } },
  quick:   { name: 'Quickstep',    color: '#ffe066', text: (p) => `+${n(60 * p)}% attack speed`,        add: { haste: 60 } },
  fortune: { name: 'Fortune',      color: '#ffc94d', text: (p) => `Gold \u00d7${n(1 + 2 * p)}`,         mult: { gold: 2 } },
  insight: { name: 'Insight',      color: '#8f9cff', text: (p) => `Experience \u00d7${n(1 + 2 * p)}`,   mult: { xp: 2 } },
  clover:  { name: 'Clover',       color: '#6fd38a', text: (p) => `+${n(100 * p)}% luck`,               add: { luck: 100 } },
  pack:    { name: 'Packsong',     color: '#c9966b', text: (p) => `+${n(150 * p)}% companion damage`,   add: { comp: 150 } },
  keen:    { name: 'Keen Edge',    color: '#ff5c7a', text: (p) => `+${n(20 * p)}% crit chance, +${n(80 * p)}% crit damage`, add: { crit: 20, critDmg: 80 } },
  bane:    { name: 'Giantsbane',   color: '#e06bff', text: (p) => `+${n(120 * p)}% boss damage`,        add: { boss: 120 } },
  wild:    { name: 'Wildfire',     color: '#5ff0e0', text: (p) => `Skill damage \u00d7${n(1 + 1.5 * p)}`, skill: 1.5 },
};
function n(v) { return Math.round(v * 100) / 100; }
export const BUFF_KEYS = Object.keys(BUFFS);
/* p = how strong a buff is compared with its base effect. */
export const BUFF_SIZES = [
  { name: 'Small', p: 0.5, weight: 45 }, { name: '', p: 1, weight: 35 }, { name: 'Grand', p: 2, weight: 15 }, { name: 'Absurd', p: 5, weight: 5 },
];
export const buffName = (b) => `${(BUFF_SIZES.find((s) => s.p === b.p)?.name || '')} ${BUFFS[b.k].name}`.trim();
export const SHRINE = { chance: 0.2, minutes: 5 };     // elites may leave one behind

export const BOOSTS = {
  warp:   { name: 'Bottled Hours', color: '#7fdcf5', text: (n) => `Skips ahead ${n} minutes of fighting` },
  levels: { name: 'Borrowed Wisdom', color: '#8f9cff', text: (n) => `+${n} levels at once` },
  forge:  { name: 'Anvil Storm',   color: '#ffa53d', text: (n) => `+${n} forge levels on every slot` },
};
/* The two lucky slots each shop rolls on top of its normal stock.
   Prices: cart in kills of gold, the others in their own currency. */
export const LUCKY = {
  slots: 2, kinds: [['gear', 0.4], ['buff', 0.35], ['boost', 0.25]],
  gear: { ilvl: [8, 26], luck: 500, rarityUp: 1, price: 2.4 },        // price multiplies the shop's normal gear price
  buff: { minutes: [15, 60], price: { cart: 260, guild: 35, bazaar: 120 } },
  boost: {
    warp:   { n: [30, 60, 120], price: { cart: 1100, guild: 50, bazaar: 120 } },
    levels: { n: [2, 3, 5],     price: { cart: 700, guild: 45, bazaar: 120 } },
    forge:  { n: [2, 3, 5],     price: { cart: 900, guild: 50, bazaar: 120 } },
  },
};
