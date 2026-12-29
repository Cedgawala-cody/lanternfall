/* events.js - events for the whole world. Which one runs is worked out from the clock alone, so every player gets the
   same event at the same second without asking anybody. An owner can also start one by hand (online/talk.js).
   gives: gold, xp, atk, gems (bosses and elites), loot, egg: times this much. luck: added. bits, comet: chance per enemy. */
export const EVERY = 20 * 60e3, LASTS = 5 * 60e3, LONGEST = 6 * 3600e3;
export const EVENTS = {
  goldrain:  { name: 'Golden Rain',     icon: 'gold',   sky: 'goldrain', tint: '#ffc94d', colours: ['#fff3b8', '#ffc94d', '#ff9d3d'], share: 5, text: 'Enemies drop 3 times the gold', gives: { gold: 3 } },
  glow:      { name: "Scholar's Glow",  icon: 'scroll', sky: 'fireflies', tint: '#b8ff8a', colours: ['#f0ff9a', '#8ee08a'], share: 5, text: '3 times the experience', gives: { xp: 3 } },
  thunder:   { name: 'Thunderstorm',    icon: 'star',   sky: 'storm',    tint: '#7fa8ff', colours: ['#bfe3ff', '#7f9dff'], share: 4, text: 'Everyone hits twice as hard', gives: { atk: 2 } },
  bloodmoon: { name: 'Blood Moon',      icon: 'gems',   sky: 'ash',      tint: '#ff2d45', colours: ['#ff9a8a', '#ff3d55'], share: 3, text: 'Bosses and elites give 3 times the gems', gives: { gems: 3 } },
  aurora:    { name: 'Aurora',          icon: 'bag',    sky: 'snow',     tint: '#5ff0c8', colours: ['#8ff5e0', '#8fa8ff', '#e08aff'], share: 3, text: 'Twice the loot, and much better luck', gives: { loot: 2, luck: 100 } },
  parade:    { name: 'Pet Parade',      icon: 'egg',    sky: 'petals',   tint: '#ff9ad5', colours: ['#ffc2e0', '#ff8ad0'], share: 3, text: '6 times as many pet eggs and cards', gives: { egg: 6 } },
  crystal:   { name: 'Crystal Shower',  icon: 'glimmer', sky: 'crystals', tint: '#6fd3ff', colours: ['#dff6ff', '#6fd3ff', '#b08bff'], share: 2, text: 'Any enemy can drop gems', gives: { bits: 0.3 } },
  frenzy:    { name: 'Fish Frenzy',     icon: 'fish',   sky: 'bubbles',  tint: '#5fd8ff', colours: ['#c8f6ff', '#5fd8ff', '#5fffc8'], share: 4, text: 'Fish bite 3 times as fast, and enemies can drop Pearls', gives: { bite: 3, pearl: 0.15 } },
  motherlode: { name: 'Motherlode',     icon: 'ore',    sky: 'dust',     tint: '#ffb06b', colours: ['#ffe0b0', '#ffb06b', '#c98bff'], share: 4, text: 'Miners swing 3 times as fast, and enemies can drop Quartz', gives: { dig: 3, quartz: 0.15 } },
  starfall:  { name: 'Starfall',        icon: 'comets', sky: 'starfall', tint: '#c98bff', colours: ['#fff3c4', '#e0a8ff', '#8fa8ff'], share: 1, text: 'Any enemy can drop a Comet Ticket', gives: { comet: 0.012, luck: 50 } },
};
export const EVENT_KEYS = Object.keys(EVENTS);
const BAG = EVENT_KEYS.flatMap((k) => Array(EVENTS[k].share).fill(k));
const mix = (n) => { let x = (n ^ 0x5bd1e995) >>> 0; x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d); x = Math.imul(x ^ (x >>> 12), 0x297a2d39); return (x ^ (x >>> 15)) >>> 0; };
const raw = (slot) => BAG[mix(slot) % BAG.length];
/** The event of a slot of twenty minutes. Odd slots avoid both neighbours, so no event ever follows itself. */
export function eventOf(slot) { if (slot % 2 === 0) return raw(slot); const list = BAG.filter((k) => k !== raw(slot - 1) && k !== raw(slot + 1)); return list[mix(slot) % list.length]; }
/** What runs at this moment: { id, from, until, byHand } or null. byHand is an event an owner started. */
export function eventAt(now, byHand = null) {
  if (byHand && now >= byHand.from - 5000 && now < byHand.until) return { ...byHand, byHand: true };
  const slot = Math.floor(now / EVERY), from = slot * EVERY; return now < from + LASTS ? { id: eventOf(slot), from, until: from + LASTS } : null;
}
/** The next ones on the clock. */
export function comingUp(now, n = 6) { const slot = Math.floor(now / EVERY) + 1; return Array.from({ length: n }, (_, i) => ({ id: eventOf(slot + i), from: (slot + i) * EVERY, until: (slot + i) * EVERY + LASTS })); }
/** An event started by hand is data from outside: check it. */
export function checkEvent(e) { return e && Object.hasOwn(EVENTS, String(e.id)) && Number.isFinite(e.from) && Number.isFinite(e.until) && e.until > e.from && e.until - e.from <= LONGEST ? { id: String(e.id), from: e.from, until: e.until } : null; }
export function findEvent(text) { const w = String(text).toLowerCase().replace(/[^a-z]/g, ''); return w ? EVENT_KEYS.find((k) => k === w || EVENTS[k].name.toLowerCase().replace(/[^a-z]/g, '') === w) || EVENT_KEYS.find((k) => EVENTS[k].name.toLowerCase().replace(/[^a-z]/g, '').startsWith(w) || k.startsWith(w)) || null : null; }
