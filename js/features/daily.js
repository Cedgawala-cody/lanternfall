/* daily.js - four offers of your own in the Store, other ones every day at midnight (Manila time). Which four depends on the
   player and the day, so no two players see the same shop, and looking twice changes nothing. What somebody has already is not
   offered again; what was bought today stays where it was until the next day. */
import { DAY, ZONE, shopWeek } from '../config/weekly.js';
import { backIn } from '../config/wares.js';

export const OFFERS = 4, dayOf = (now) => Math.floor((now + ZONE) / DAY), dayStop = (now) => (dayOf(now) + 1) * DAY - ZONE;
const dice = (t) => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; h = Math.imul(h, 3266489917); return (h ^ h >>> 16) >>> 0; };
/* One big thing, one outfit, something for the name, and a surprise. */
const SEATS = [(w) => w.part === 'mount' || w.part === 'class', (w) => w.part === 'outfit', (w) => w.part === 'flair', () => true];
/** wares: the whole price list. bought: { id: { at } }. Returns up to four lines of the price list. */
export function offers(wares, bought, uid, now) {
  const day = dayOf(now), start = day * DAY - ZONE, here = new Set(backIn(shopWeek(now))), had = (id) => bought[id] && !(Number(bought[id].at) >= start);
  const pool = wares.filter((w) => w.on && w.one && !w.custom && !w.week && !w.until && ['mount', 'class', 'outfit', 'flair'].includes(w.part) && !here.has(w.id) && !had(w.id)).map((w) => [dice(`${uid}|${day}|${w.id}`), w]).sort((a, b) => a[0] - b[0] || (a[1].id < b[1].id ? -1 : 1)).map(([, w]) => w), out = [];
  for (const fits of SEATS) { const w = pool.find((x) => !out.includes(x) && fits(x)) || pool.find((x) => !out.includes(x)); if (w) out.push(w); } return out;
}
