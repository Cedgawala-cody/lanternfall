/* wares.js - everything the Store sells for Lumens. This is the first price list: the owner can change prices, take things
   off sale and add new things in the game itself (the list in the database decides, see online/till.js).
   has: presents, [kind, id, amount], see features/give.js. c: price in Lumens. one: once for each player. */
import { FIRST, shopWeek, weekShelf, weekStart, weekStop, weeklyMount, weeklyOutfit, weeklyInk, weeklyTitle, weeklyClass } from './weekly.js';
import { classFor } from './classes.js';
const g = (n) => ['coin', 'gems', n], c = (n) => ['coin', 'comets', n];
export const PASS = { gems: 2000, comets: 2 };
export const WARES = {
  m_lantern: { name: 'Lantern Dragon', part: 'mount', c: 1800, one: true, has: [['mount', 'lanterndragon', 1]] },
  m_sun:     { name: 'Sun Lion', part: 'mount', c: 1800, one: true, has: [['mount', 'sunlion', 1]] },
  m_moon:    { name: 'Moonlit Stag', part: 'mount', c: 1500, one: true, has: [['mount', 'moonstag', 1]] },
  m_fox:     { name: 'Blossom Fox', part: 'mount', c: 1500, one: true, has: [['mount', 'blossomfox', 1]] },
  m_abyss:   { name: 'Abyss Serpent', part: 'mount', c: 1500, one: true, has: [['mount', 'abyssserpent', 1]] },
  c_sov:     { name: 'Lantern Sovereign', part: 'class', c: 2000, one: true, has: [['class', 'sovereign', 1]] },
  c_moon:    { name: 'Moon Dancer', part: 'class', c: 2000, one: true, has: [['class', 'moondancer', 1]] },
  o_dawn:    { name: 'Dawnguard', part: 'outfit', c: 800, one: true, has: [['outfit', 'dawn', 1]] },
  o_moon:    { name: 'Moonveil', part: 'outfit', c: 800, one: true, has: [['outfit', 'moon', 1]] },
  o_bloom:   { name: 'Blossom Festival', part: 'outfit', c: 800, one: true, has: [['outfit', 'bloom', 1]] },
  o_night:   { name: 'Night Reaper', part: 'outfit', c: 800, one: true, has: [['outfit', 'night', 1]] },
  n_aurora:  { name: 'Aurora', part: 'flair', c: 400, one: true, has: [['names', 'aurora', 1]] },
  n_sun:     { name: 'Sunfire', part: 'flair', c: 400, one: true, has: [['names', 'sunfire', 1]] },
  n_bloom:   { name: 'Blossom', part: 'flair', c: 400, one: true, has: [['names', 'blossom', 1]] },
  n_venom:   { name: 'Toxic', part: 'flair', c: 400, one: true, has: [['names', 'venom', 1]] },
  t_light:   { name: 'Keeper of the Last Light', part: 'flair', c: 500, one: true, has: [['honour', 'light', 1]] },
  t_storm:   { name: 'Stormborn Sovereign', part: 'flair', c: 500, one: true, has: [['honour', 'storm', 1]] },
  t_moon:    { name: 'Child of the Moon', part: 'flair', c: 500, one: true, has: [['honour', 'moon', 1]] },
  rename:    { name: 'New name', part: 'flair', c: 300, pic: 'crown', note: 'Change your name. Every name belongs to one player only.', has: [] },
  starter:   { name: 'Starter Bundle', part: 'bundle', c: 500, one: true, pic: 'gift', note: 'The best start for a new player. Once per player.', has: [g(10000), c(25), ['coin', 'keys', 15], ['coin', 'chimes', 15]] },
  pass:      { name: 'Lantern Pass', part: 'bundle', c: 1000, pic: 'lantern', note: 'A present on every day you play. Days you miss are not lost.', has: [['pass', '', 30]] },
  plus:      { name: 'Autopilot+', part: 'bundle', c: 1500, one: true, pic: 'auto', note: 'Autopilot that thinks: it plans fights, spending and the right moment to ascend. Yours for good.', has: [] },
  gems1:     { name: '4,000 Gems', part: 'supply', c: 200, has: [g(4000)] },
  gems2:     { name: '11,000 Gems', part: 'supply', c: 500, has: [g(11000)] },
  gems3:     { name: '24,000 Gems', part: 'supply', c: 1000, has: [g(24000)] },
  gems4:     { name: '65,000 Gems', part: 'supply', c: 2500, has: [g(65000)] },
  star1:     { name: '20 Comet Tickets', part: 'supply', c: 500, has: [c(20)] },
  star2:     { name: '45 Comet Tickets', part: 'supply', c: 1000, has: [c(45)] },
  star3:     { name: '120 Comet Tickets', part: 'supply', c: 2500, has: [c(120)] },
  vault:     { name: '60 Keys and 60 Chimes', part: 'supply', c: 500, has: [['coin', 'keys', 60], ['coin', 'chimes', 60]] },
  shoes:     { name: '15 Golden Horseshoes', part: 'supply', c: 500, has: [['stock', 'bridles', 15]] },
  shoes2:    { name: '35 Golden Horseshoes', part: 'supply', c: 1000, has: [['stock', 'bridles', 35]] },
};
export const PARTS = { special: 'New in the Store', mount: 'Mounts', class: 'Classes', outfit: 'Outfits', flair: 'Name colours and titles', bundle: 'Bundles', supply: 'Gems, tickets and keys' };
const KIND_PART = { mount: 'mount', class: 'class', outfit: 'outfit', names: 'flair', honour: 'flair' };
const line = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, '').trim().slice(0, n) : '');
/* The older exclusives take turns: three of them come back every week. */
const TURNS = Object.keys(WARES).filter((id) => /^[mcont]_/.test(id)), ROUND = [0, 5, 7, 1, 6, 11, 2, 8, 12, 3, 9, 13, 4, 10, 14, 15, 16, 17];
export const backIn = (w) => { const at = ((w - FIRST) % 6 + 6) % 6 * 3; return ROUND.slice(at, at + 3).map((i) => TURNS[i]); };
/** One of the exclusives of a week, from its id on the price list. */
export function weekWare(id) {
  const w = Number(/^w(\d{4})_[mcont]\d$/.exec(id)?.[1]), x = w && weekShelf(w).find((l) => l[0] === id); if (!x) return null; const [, part, c, kind, what] = x;
  const name = kind === 'mount' ? weeklyMount(what).name : kind === 'class' ? classFor(weeklyClass(what)).name : kind === 'outfit' ? weeklyOutfit(what).name : kind === 'names' ? weeklyInk(what).name : weeklyTitle(what).text;
  return { name, part, c, one: true, week: w, from: weekStart(w), until: weekStop(w), has: [[kind, what, 1]] };
}
/** The lines the price list needs from now on: this week and the half year after it, so the Store changes by itself. */
export const AHEAD = 26; export const stock = (now) => Object.fromEntries(Array.from({ length: AHEAD }, (_, i) => weekShelf(shopWeek(now) + i)).flat().map(([id]) => [id, weekWare(id)]));
/** One line of the price list as the database has it, or null when it is nonsense. What it holds comes from here for known things, else from the line itself. */
export function readWare(id, x) {
  const known = Object.hasOwn(WARES, id) ? WARES[id] : weekWare(id), cost = Math.floor(Number(x?.c)); if (!/^[a-z0-9_]{1,24}$/.test(id) || !(cost > 0)) return null;
  const base = { id, c: cost, on: x.on === true, one: x.one === true, until: Number(x.until) || 0, at: Number(x.at) || 0 }; if (known) return { ...known, ...base };
  const [kind, what, n] = line(x.h, 200).split('|'); if (!kind || !(Number(n) >= 1)) return null;
  return { ...base, custom: true, name: line(x.t, 40) || 'Something special', note: line(x.n, 160), part: KIND_PART[kind] || 'special', has: [[kind, what, Number(n)]] };
}
export const onSale = (w, now) => w.on && (!w.until || w.until > now) && (!w.from || w.from <= now) && (!TURNS.includes(w.id) || backIn(shopWeek(now)).includes(w.id));
