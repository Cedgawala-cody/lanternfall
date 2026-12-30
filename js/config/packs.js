/* packs.js - what can be bought with real money, and for how much. Contents are presents: [kind, id, amount], see features/give.js.
   php: pesos. usd: for payments from abroad; packs without it are too small for that. once: one for each player. */
const g = (n) => ['coin', 'gems', n], c = (n) => ['coin', 'comets', n];
export const PACKS = {
  starter: { name: 'Starter Bundle', php: 50, part: 'bundle', once: true, pic: 'gift', note: 'Once per player', has: [g(10000), c(25), ['coin', 'keys', 15], ['coin', 'chimes', 15]] },
  pass:    { name: 'Lantern Pass', php: 100, usd: 2, part: 'bundle', pic: 'lantern', note: '2,000 gems and 2 Comet Tickets a day, for 30 days you play', has: [['pass', '', 30]] },
  plus:    { name: 'Autopilot+', php: 150, usd: 3, part: 'bundle', pic: 'auto', note: 'Yours for good on this account', plus: true, has: [] },
  gems1:   { name: '4,000 Gems', php: 20, part: 'gems', pic: 'gems', has: [g(4000)] },
  gems2:   { name: '11,000 Gems', php: 50, part: 'gems', pic: 'gems', has: [g(11000)] },
  gems3:   { name: '24,000 Gems', php: 100, usd: 2, part: 'gems', pic: 'gems', has: [g(24000)] },
  gems4:   { name: '65,000 Gems', php: 250, usd: 5, part: 'gems', pic: 'gems', has: [g(65000)] },
  gems5:   { name: '140,000 Gems', php: 500, usd: 9, part: 'gems', pic: 'gems', has: [g(140000)] },
  star1:   { name: '20 Comet Tickets', php: 50, part: 'tickets', pic: 'comets', has: [c(20)] },
  star2:   { name: '45 Comet Tickets', php: 100, usd: 2, part: 'tickets', pic: 'comets', has: [c(45)] },
  star3:   { name: '120 Comet Tickets', php: 250, usd: 5, part: 'tickets', pic: 'comets', has: [c(120)] },
  vault:   { name: '60 Vault Keys, 60 Bell Chimes', php: 50, part: 'tickets', pic: 'keys', has: [['coin', 'keys', 60], ['coin', 'chimes', 60]] },
  shoes:   { name: '15 Golden Horseshoes', php: 50, part: 'tickets', pic: 'bridles', has: [['stock', 'bridles', 15]] },
  shoes2:  { name: '35 Golden Horseshoes', php: 100, usd: 2, part: 'tickets', pic: 'bridles', has: [['stock', 'bridles', 35]] },
};
export const PASS = { gems: 2000, comets: 2 };
export const PARTS = { bundle: 'Bundles', gems: 'Gems', tickets: 'Tickets and keys' };
export const peso = (n) => `\u20b1${n.toLocaleString('en-US')}`;
const text = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, '').trim().slice(0, n) : '');
/** The payment details the owner typed in, made safe to show. */
export const cleanPay = (v) => ({ on: !!v?.on, gname: text(v?.gname, 60), gnum: text(v?.gnum, 24), qr: /^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test(v?.qr || '') && v.qr.length < 140000 ? v.qr : '', kofi: /^https:\/\/ko-fi\.com\/[\w/-]{1,60}$/.test(v?.kofi || '') ? v.kofi : '', help: text(v?.help, 120) });
export const ways = (p) => [...(p?.gnum || p?.qr ? ['gcash'] : []), ...(p?.kofi ? ['kofi'] : [])];
export const refOf = (t) => String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 24);
