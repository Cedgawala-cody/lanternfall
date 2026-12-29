/* shops.js - currencies and the three shops. Stock rolls by itself on a timer. */
export const CURRENCIES = {
  gold:   { name: 'Gold',         from: 'Every enemy drops it.' },
  gems:   { name: 'Gems',         from: 'Bosses, elites, quests and milestones.' },
  comets: { name: 'Comet Tickets', from: 'Daily gifts, the tower, the arena and wars. One ticket summons one hero.' },
  dust:   { name: 'Forge dust',   from: 'Salvaging gear.' },
  keys:   { name: 'Vault Keys',   from: 'Bosses and shops. One key opens the Relic Vault once.' },
  chimes: { name: 'Bell Chimes',  from: 'Bosses and shops. One chime rings the Wayfarer\u2019s Bell once.' },
  marks:  { name: 'Guild Marks',  from: 'Finishing contracts.' },
  scales: { name: 'Calamity Scales', from: 'Beating a Calamity, every 75 floors.' },
  shards: { name: 'Soul Shards',  from: 'Ascending.' },
  embers: { name: 'Embers',       from: 'Transcending. Each one makes you stronger just by having it.' },
};
export const DROPS = { bossToken: 0.3, guardianToken: 0.6, marks: (rank) => 5 + Math.floor(rank / 3), scalesFirst: 10, scalesRepeat: 2 };

/* Gear is made for your level: item level = level * ilvl. Prices in gold are counted in
   "kills": what that many enemies would pay at the stock's level.
   price for marks and scales is a plain number. */
export const SHOPS = {
  cart: {
    name: 'Lamplighter\u2019s Cart', blurb: 'Everyday gear cut to your level.', currency: 'gold', minutes: 10, ilvl: 0.95,
    gear: { count: 5, min: 2, luck: 60, price: [40, 60, 90, 300, 1200, 5000, 14000, 36000, 90000] },
    goods: [{ type: 'dust', price: 60, always: true }, { type: 'keys', n: 1, price: 420, chance: 0.4 }, { type: 'chimes', n: 1, price: 420, chance: 0.4 }],
  },
  guild: {
    name: 'Guild Quartermaster', blurb: 'Pays off contracts in better things than coin.', currency: 'marks', minutes: 30, ilvl: 1,
    gear: { count: 3, min: 3, luck: 120, price: [4, 6, 8, 16, 60, 180, 420, 900, 1800] },
    goods: [{ type: 'keys', n: 1, price: 8, always: true }, { type: 'chimes', n: 1, price: 8, always: true }, { type: 'gems', n: 150, price: 18, chance: 0.6 }, { type: 'dust', price: 6, chance: 0.6 }, { type: 'gold', price: 6, chance: 0.6 }],
  },
  bazaar: {
    name: 'Umbral Bazaar', blurb: 'Deals only in what falls off Calamities.', currency: 'scales', minutes: 120, ilvl: 1.05, unlock: { need: (s) => s.bestCalamity > 0, text: 'Opens after you beat your first Calamity on floor 75.' },
    gear: { count: 3, min: 4, luck: 400, price: [1, 1, 1, 3, 6, 14, 26, 45, 75] },
    goods: [{ type: 'keys', n: 10, price: 6, always: true }, { type: 'chimes', n: 10, price: 6, always: true }, { type: 'shards', price: 4, chance: 0.7 }],
  },
};
export const SHOP_KEYS = Object.keys(SHOPS);
export const REROLL = { gems: 10, growth: 1.6, max: 200 };   // cost of rolling early; resets with each automatic roll
