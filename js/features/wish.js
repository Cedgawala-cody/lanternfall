/* wish.js - hero banners: two limited ones that change every week and a lasting one.
   Soft pity, hard pity, and a coin toss for the featured hero that you cannot lose twice. */
import { heroInfo, heroId, addHero, isHero, starsOf } from './heroes.js';
import { int, num, list, hash, newSeed, weekOf, picker, map } from './clean.js';

export const WISH = {
  gems: 320, tickets: 3, rate5: 0.006, rate4: 0.051, soft: 73, step: 0.06, hard: 90, hard4: 10, coin: 0.5,
  hero3: 0.3, fresh4: 0.55, fresh5: 0.7, back: { new4: 0, dup4: 1, new5: 2, dup5: 6 }, history: 60,
};
/* One kind of ticket pays for everything, so the autopilot shares them out: what each kind may use, out of 1. */
export const SHARE = { relics: 0.2, companions: 0.2, heroes: 0.32, mounts: 0.28 };
/** Whose turn is it? Of the kinds that are switched on, the one that has had the least of its share. */
export function turnOf(s) { const a = s.auto, on = [...(a.pulls ? ['relics', 'companions'] : []), ...(a.wish ? ['heroes'] : []), ...(a.stable ? ['mounts'] : [])]; return on.length ? on.reduce((x, y) => ((s.wish.paid[y] || 0) / SHARE[y] < (s.wish.paid[x] || 0) / SHARE[x] ? y : x)) : ''; }
export const paid = (s, k, n) => { s.wish.paid[k] = (s.wish.paid[k] || 0) + n; };
export const KEEPSAKES = {      // what fills the 3-star slots
  treat: { name: 'Pet Treats', icon: 'treat', n: 3 }, gift: { name: 'Wrapped Gift', icon: 'gift', n: 1 }, ore: { name: 'Star Ore', icon: 'ore', n: 25 },
  herb: { name: 'Moon Herbs', icon: 'herb', n: 25 }, wood: { name: 'Lantern Wood', icon: 'wood', n: 25 }, fish: { name: 'Silver Fish', icon: 'fish', n: 25 },
};
const KEEP = Object.keys(KEEPSAKES);
const POEM = ['Letters Never Sent', 'The Long Way Down', 'A Lamp for Nobody', 'Tea at the End of the World', 'Between Two Thunders', 'What the Tide Kept', 'Borrowed Constellations', 'The Night Has Your Name', 'Paper Crowns', 'Snow Remembers', 'Encore for a Falling Star', 'One Candle, Ten Thousand Doors'];
/** The banner on show. which: 'a', 'b' or 'home'. Everyone sees the same ones in the same week. */
export function bannerOf(which, week = weekOf()) {
  if (which === 'home') return { which, name: 'The Open Door', blurb: 'Always here. Any hero can answer.', five: null, fours: [] };
  const n = which === 'a' ? 1 : 2, five = heroId(5, hash(week, n, 5)), { pick } = picker(hash(week, n));
  return { which, name: pick(POEM), blurb: 'Here until the week ends.', five, fours: [1, 2, 3].map((i) => heroId(4, hash(week, n, 40 + i))) };
}
export const fresh = () => ({ comets: 30, paid: {}, pulls: 0, fives: 0, limited: { five: 0, four: 0, sure: false }, home: { five: 0, four: 0, sure: false }, log: [] });
export function clean(raw) {
  if (!raw) return { ...fresh(), comets: 30 };                      // saves from before banners start with a welcome gift
  const p = (x) => ({ five: int(x?.five, 0, 0, 200), four: int(x?.four, 0, 0, 200), sure: !!x?.sure });
  return { comets: int(raw.comets), paid: map(raw.paid, (k) => k in SHARE, (v) => num(v)), pulls: int(raw.pulls), fives: int(raw.fives), limited: p(raw.limited), home: p(raw.home), log: list(raw.log, (l) => l && isHero(l.id) && { id: l.id, at: num(l.at), n: int(l.n) }, WISH.history) };
}
export const pityOf = (s, which) => s.wish[which === 'home' ? 'home' : 'limited'];
export const chance5 = (pity) => (pity.five + 1 >= WISH.hard ? 1 : Math.min(1, WISH.rate5 + Math.max(0, pity.five + 1 - WISH.soft) * WISH.step));
/** gemsOnly: leave the tickets alone. */
export const price = (s, n, gemsOnly = false) => { const c = gemsOnly ? 0 : Math.min(n, Math.floor(s.wish.comets / WISH.tickets)); return { comets: c * WISH.tickets, gems: (n - c) * WISH.gems }; };
export const canWish = (s, n) => s.gems >= price(s, n).gems;
export function wish(s, which, n, rng = Math.random, week = weekOf(), gemsOnly = false) {
  const pay = price(s, n, gemsOnly); if (s.gems < pay.gems) return null;
  const b = bannerOf(which, week), pity = pityOf(s, which), out = [];
  s.wish.comets -= pay.comets; s.gems -= pay.gems;
  for (let i = 0; i < n; i++) {
    s.wish.pulls++; s.stats.pulls++;
    const x = rng(), c5 = chance5(pity); pity.five++; pity.four++;
    if (x < c5) {
      let id, won = null;
      if (b.five) { won = pity.sure || rng() < WISH.coin; pity.sure = !won; id = won ? b.five : any(s, 5, rng); } else id = any(s, 5, rng);
      out.push(take(s, id, { won, at: pity.five })); s.wish.fives++;
      s.wish.log.unshift({ id, at: Date.now(), n: pity.five }); if (s.wish.log.length > WISH.history) s.wish.log.length = WISH.history;
      pity.five = 0;
    } else if (x < c5 + WISH.rate4 || pity.four >= WISH.hard4) {
      pity.four = 0;
      out.push(take(s, b.fours.length && rng() < 0.5 ? b.fours[Math.floor(rng() * b.fours.length)] : any(s, 4, rng), {}));
    } else if (rng() < WISH.hero3) out.push(take(s, any(s, 3, rng), {}));
    else { const k = KEEP[Math.floor(rng() * KEEP.length)]; keepsake(s, k); out.push({ keep: k, stars: 3, n: KEEPSAKES[k].n }); }
  }
  return out;
}
/** Mostly someone nobody has met; sometimes one you know, which feeds their flame. */
function any(s, stars, rng) {
  const mine = Object.keys(s.heroes.own).filter((id) => starsOf(id) === stars);
  if (mine.length > 2 && rng() > (stars === 5 ? WISH.fresh5 : WISH.fresh4)) return mine[Math.floor(rng() * mine.length)];
  return heroId(stars, newSeed(rng));
}
function take(s, id, extra) {
  const r = addHero(s, id), stars = heroInfo(id).stars, g = stars === 3 ? 0 : WISH.back[(r.isNew ? 'new' : 'dup') + stars];
  s.wish.comets += g;
  return { ...r, stars, back: g, ...extra };
}
export function keepsake(s, k, n = KEEPSAKES[k].n) { if (k === 'treat') s.pets.treats += n; else if (k === 'gift') s.gifts += n; else s.craft.mat[k] += n; }
