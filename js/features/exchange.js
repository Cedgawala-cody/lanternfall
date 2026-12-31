/* exchange.js - one kind of money for another. Gems and Comet Tickets go both ways, at a loss, so nobody can go round in a
   circle and end up with more. Gold buys a few gems a day, dearer each time, priced by what enemies pay on your floor. */
import { curve } from '../core/bignum.js';
import { CURVE } from '../config/balance.js';
import { int, dayOf } from './clean.js';
export const RATE = { ticket: 90, back: 50, goldGems: 100, goldKills: 1500, goldGrowth: 1.8, daily: 5 };
export const fresh = () => ({ day: 0, n: 0 });
export const clean = (raw) => ({ day: int(raw?.day), n: int(raw?.n, 0, 0, RATE.daily) });
export const usedToday = (s) => (s.swaps.day === dayOf() ? s.swaps.n : 0);
export const goldPrice = (s) => curve(CURVE.gold, Math.max(1, s.runBest) - 1).mul(RATE.goldKills * RATE.goldGrowth ** usedToday(s)).ceil();
export function buyTickets(s, n) { if (n < 1 || s.gems < n * RATE.ticket) return false; s.gems -= n * RATE.ticket; s.wish.comets += n; return true; }
export function sellTickets(s, n) { if (n < 1 || s.wish.comets < n) return false; s.wish.comets -= n; s.gems += n * RATE.back; return true; }
export function goldForGems(s) { const c = goldPrice(s), n = usedToday(s); if (n >= RATE.daily || s.gold.lt(c)) return false; s.gold = s.gold.sub(c); s.gems += RATE.goldGems; s.swaps = { day: dayOf(), n: n + 1 }; return true; }
