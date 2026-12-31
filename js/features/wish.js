/* wish.js - hero banners: two limited ones that change every week and a lasting one.
   Soft pity, hard pity, and a coin toss for the featured hero that you cannot lose twice. */
import { heroInfo, heroId, addHero, isHero, starsOf } from './heroes.js';
import { int, num, list, hash, newSeed, weekOf, picker } from './clean.js';

export const WISH = {
  gems: 320, rate5: 0.006, rate4: 0.051, soft: 73, step: 0.06, hard: 90, hard4: 10, coin: 0.5,
  hero3: 0.3, fresh4: 0.55, fresh5: 0.7, glimmer: { new4: 2, dup4: 8, new5: 12, dup5: 40 }, ticket: 20, history: 60,
};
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
export const fresh = () => ({ comets: 10, glimmer: 0, pulls: 0, fives: 0, limited: { five: 0, four: 0, sure: false }, home: { five: 0, four: 0, sure: false }, log: [] });
export function clean(raw) {
  if (!raw) return { ...fresh(), comets: 30 };                      // saves from before banners start with a welcome gift
  const p = (x) => ({ five: int(x?.five, 0, 0, 200), four: int(x?.four, 0, 0, 200), sure: !!x?.sure });
  return { comets: int(raw.comets), glimmer: int(raw.glimmer), pulls: int(raw.pulls), fives: int(raw.fives), limited: p(raw.limited), home: p(raw.home), log: list(raw.log, (l) => l && isHero(l.id) && { id: l.id, at: num(l.at), n: int(l.n) }, WISH.history) };
}
export const pityOf = (s, which) => s.wish[which === 'home' ? 'home' : 'limited'];
export const chance5 = (pity) => (pity.five + 1 >= WISH.hard ? 1 : Math.min(1, WISH.rate5 + Math.max(0, pity.five + 1 - WISH.soft) * WISH.step));
export const price = (s, n) => { const c = Math.min(n, s.wish.comets); return { comets: c, gems: (n - c) * WISH.gems }; };
export const canWish = (s, n) => s.gems >= price(s, n).gems;
export function wish(s, which, n, rng = Math.random, week = weekOf()) {
  if (!canWish(s, n)) return null;
  const pay = price(s, n), b = bannerOf(which, week), pity = pityOf(s, which), out = [];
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
  const r = addHero(s, id), stars = heroInfo(id).stars, g = stars === 3 ? 0 : WISH.glimmer[(r.isNew ? 'new' : 'dup') + stars];
  s.wish.glimmer += g;
  return { ...r, stars, glimmer: g, ...extra };
}
export function keepsake(s, k, n = KEEPSAKES[k].n) { if (k === 'treat') s.pets.treats += n; else if (k === 'gift') s.gifts += n; else s.craft.mat[k] += n; }
export function trade(s, n = 1) { const c = n * WISH.ticket; if (s.wish.glimmer < c) return false; s.wish.glimmer -= c; s.wish.comets += n; return true; }
