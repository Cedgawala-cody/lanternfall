/* shops.js - currencies and the three shops. Stock rolls by itself on a timer. */
export const CURRENCIES = {
  gold:   { name: 'Gold',          from: 'Every enemy drops it, and salvaged gear melts down to it.' },
  gems:   { name: 'Gems',          from: 'Bosses, Calamities, contracts, quests and milestones.' },
  comets: { name: 'Comet Tickets', from: 'Bosses, daily gifts, the tower, the arena and wars. They pay for every kind of summon.' },
};
/* Points that belong to one page only. Nothing else takes them, so they are not shown as money. */
export const POINTS = {
  shards: { name: 'Soul Shards',   from: 'Ascending.' },
  embers: { name: 'Embers',        from: 'Transcending. Each one makes you stronger just by having it.' },
  curios: { name: 'Curios',        from: 'Fishing, mining and the garden.' },
};
export const nameOfCoin = (k) => (CURRENCIES[k] || POINTS[k] || { name: k }).name;
/* What the kinds of money that are gone were worth: [what they became, how many for one]. Old saves, presents and codes use it. */
export const OLD_MONEY = { keys: ['comets', 1], chimes: ['comets', 1], bridles: ['comets', 12], glimmer: ['comets', 0.15], marks: ['gems', 5], scales: ['gems', 60], pearls: ['curios', 1], quartz: ['curios', 1], clover: ['curios', 1] };
export const DROPS = { bossToken: 0.3, guardianToken: 0.6, contract: (rank) => (5 + Math.floor(rank / 3)) * 5, calamityFirst: 600, calamityRepeat: 120 };

/* Gear is made for your level: item level = level * ilvl. Prices in gold are counted in
   "kills": what that many enemies would pay at the stock's level.
   Prices in gems are plain numbers. */
export const SHOPS = {
  cart: {
    name: 'Lamplighter\u2019s Cart', blurb: 'Everyday gear cut to your level.', currency: 'gold', minutes: 10, ilvl: 0.95,
    gear: { count: 5, min: 2, luck: 60, price: [40, 60, 90, 300, 1200, 5000, 14000, 36000, 90000] },
    goods: [{ type: 'comets', n: 1, price: 420, always: true }],
  },
  guild: {
    name: 'Guild Quartermaster', blurb: 'Good gear for members and friends of the guild.', currency: 'gems', minutes: 30, ilvl: 1,
    gear: { count: 3, min: 3, luck: 120, price: [20, 30, 40, 80, 300, 900, 2100, 4500, 9000] },
    goods: [{ type: 'comets', n: 2, price: 120, always: true }, { type: 'gold', price: 40, chance: 0.6 }],
  },
  bazaar: {
    name: 'Umbral Bazaar', blurb: 'Rare things, found where Calamities fell.', currency: 'gems', minutes: 120, ilvl: 1.05, unlock: { need: (s) => s.bestCalamity > 0, text: 'Opens after you beat your first Calamity on floor 75.' },
    gear: { count: 3, min: 4, luck: 400, price: [60, 60, 60, 180, 360, 840, 1560, 2700, 4500] },
    goods: [{ type: 'comets', n: 20, price: 1400, always: true }, { type: 'shards', price: 300, chance: 0.7 }],
  },
};
export const SHOP_KEYS = Object.keys(SHOPS);
export const REROLL = { gems: 10, growth: 1.6, max: 200 };   // cost of rolling early; resets with each automatic roll
