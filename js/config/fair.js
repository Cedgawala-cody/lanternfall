/* fair.js - how fast an honest game can grow. The published database rules hold the same numbers, so change both together.
   Even with endless power a hero climbs about eleven floors a minute. Whoever is ahead of these limits (after a long
   time away from the rankings, say) simply sees their line catch up over the next minutes. */
/** key: [allowed on the first line ever, more for every minute since the last line, and a little extra] */
export const PACE = { floor: [300, 12, 10], level: [300, 30, 20], power: [30, 0.3, 0.5], tower: [200, 12, 10], climbs: [50, 3, 5], found: [1000, 60, 30] };
export const SCORE = { season: [5000, 60, 100], duel: [2500, 0.25, 40] }, SEAT = { perSecond: 2, more: 100 }, TOP_PRICE = 1e6;
/** The most that may be sent now. was: { v, at } or null. A little under the limit, because clocks differ. */
export const most = ([first, per, more], was, now) => Math.max(first, was ? was.v + per * 0.95 * Math.max(0, now - was.at) / 60e3 + more : 0);
