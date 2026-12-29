/* town.js - travelling to town, meeting people, the party, and things to do on a break. */
import { D, curve } from '../core/bignum.js';
import { CURVE } from '../config/balance.js';
import { rollScore } from '../config/classes.js';
import { atHouse } from './house.js';
import { crowdLeaves, apply } from './guild.js';
import { PARTY, partySize, seatPrice, REST, PLACES, FOODS, FORTUNES, CATCHES, cityOf, person, line, bondLevel } from '../config/people.js';

const stranger = (s, rng) => ({ seed: 1 + Math.floor(rng() * 2147483000), score: rollScore(s.bestFloor, rng), bond: 0, liking: 0, talked: 0 });
const kills = (s, n) => curve(CURVE.gold, Math.max(1, s.runBest) - 1).mul(n).ceil();
export const drinkPrice = (s) => kills(s, PARTY.drinkKills);
export const foodPrice = (s) => kills(s, 90);

/* ---------- Travel ---------- */
export function visit(s, id, now = Date.now(), rng = Math.random) {
  if (!PLACES[id] || (id === 'house' && !s.guild)) return false;
  s.place = id;
  restock(s, now, rng);
  return true;
}
export function leave(s) { s.place = null; }
/** New faces and new food every so often, and whenever you reach a new town. */
export function restock(s, now = Date.now(), rng = Math.random) {
  const t = s.town, city = cityOf(s.runBest);
  if (t.city === city && now < t.at && t.at < now + PARTY.refreshMinutes * 60000 + 1000) return false;
  crowdLeaves(s, t.tavern, 'the tavern', rng); crowdLeaves(s, t.square, 'the town square', rng);
  Object.assign(t, { city, at: now + PARTY.refreshMinutes * 60000, tavern: Array.from({ length: PARTY.tavern }, () => stranger(s, rng)), square: Array.from({ length: PARTY.square }, () => stranger(s, rng)), food: [] });
  const menu = FOODS.map((_, i) => i);
  while (t.food.length < 3) t.food.push({ dish: menu.splice(Math.floor(rng() * menu.length), 1)[0], p: rng() < 0.2 ? 2 : 1, eaten: false });
  return true;
}
/** Time passing in town. Returns the seconds used; the rest is spent back on the stairs. */
export function relax(s, sec) {
  const rate = s.place === 'spring' ? REST.spring : REST.per, room = Math.max(0, REST.cap * 60 - s.rested), used = Math.min(sec, room / rate);
  s.rested += used * rate;
  if (s.place === 'house') for (const m of atHouse(s)) m.bond += used;
  for (const m of s.party) m.bond += used * (s.place === 'spring' ? 3 : 1);
  if (s.rested >= REST.cap * 60 - 0.5) { s.rested = REST.cap * 60; if (s.settings.autoReturn) leave(s); else return sec; }
  return used;
}

/* ---------- People ---------- */
export const crowd = (s) => (s.place === 'tavern' ? s.town.tavern : s.place === 'square' ? s.town.square : s.place === 'house' ? atHouse(s) : []);
/** Chatting: a few times per person until the crowd changes. Returns what they say. */
export function talk(s, who, rng = Math.random) {
  const p = person(who), first = who.talked === 0;
  if (who.talked < 3) who.liking += 1;
  who.talked++;
  return who.talked > 4 ? 'You two have run out of things to say for today.' : line(p, first ? 'greet' : 'talk', rng);
}
export function drink(s, who) {
  const c = drinkPrice(s);
  if (s.gold.lt(c)) return false;
  s.gold = s.gold.sub(c); who.liking += 2;
  return true;
}
export const willing = (who) => who.liking >= person(who).needs;
/** Invite someone. Returns { ok, says, full }. force = the guild vouches for you. */
export function invite(s, who, { force = false, rng = Math.random } = {}) {
  const p = person(who);
  if (s.party.some((m) => m.seed === who.seed)) return { ok: false, says: 'I am right here.' };
  if (s.party.length >= partySize(s)) return { ok: false, full: true, says: `Your party already has ${partySize(s)} members. Send someone home, or buy another place in Shops.` };
  if (!force && !willing(who)) return { ok: false, says: line(p, 'refuse', rng) };
  s.party.push({ seed: who.seed, score: who.score, bond: who.bond || 0, liking: who.liking, talked: 0 });
  for (const k of ['tavern', 'square']) s.town[k] = s.town[k].filter((x) => x.seed !== who.seed);
  s.friends = s.friends.filter((x) => x.seed !== who.seed);
  if (s.encounter?.seed === who.seed) s.encounter = null;
  s.stats.allies++;
  return { ok: true, says: line(p, 'join', rng) };
}
/** One more place in the party, for good. */
export function buySeat(s) { const c = seatPrice(s); if (s.gems < c) return false; s.gems -= c; s.seats++; return true; }
export function hire(s, who, rng = Math.random) {
  if (s.marks < PARTY.hireMarks || s.party.length >= partySize(s)) return { ok: false, says: s.party.length >= partySize(s) ? 'Your party is full. Send someone home first.' : `The guild asks ${PARTY.hireMarks} Guild Marks.` };
  s.marks -= PARTY.hireMarks;
  return invite(s, who, { force: true, rng });
}
/** Leaving the party on good terms: they wait in your friends list, bond intact. */
export function sendHome(s, seed) {
  const m = s.party.find((x) => x.seed === seed);
  if (!m) return false;
  s.party = s.party.filter((x) => x !== m);
  s.friends.unshift(m);
  while (s.friends.length > PARTY.friends) { const i = s.friends.reduce((a, b, j) => (b.bond < s.friends[a].bond ? j : a), 0); s.friends.splice(i, 1); }
  return true;
}
/** Someone on the stairs, going the same way. */
export function meet(s, rng = Math.random) {
  if (s.encounter && s.encounter.until > s.stats.playTime) return null;
  if (s.encounter && rng() < 0.6) apply(s, s.encounter, 'the stairs');     // someone you passed may look you up later
  s.encounter = { ...stranger(s, rng), until: s.stats.playTime + PARTY.meetMinutes * 60 };
  return s.encounter;
}
/** Party members as combat numbers for stats.js. */
export function allies(s) {
  return s.party.map((m) => { const p = person(m), b = 1 + bondLevel(m.bond) * PARTY.bondBonus; return { id: `ally-${m.seed}`, seed: m.seed, el: p.skill.el, every: p.every, hit: PARTY.rate * p.strength * b * p.every, skill: p.skill, fx: p.fx, b }; });
}

/* ---------- Things to do ---------- */
export function eat(s, i) {
  const f = s.town.food[i], c = foodPrice(s);
  if (!f || f.eaten || s.gold.lt(c)) return null;
  s.gold = s.gold.sub(c); f.eaten = true;
  return { k: FOODS[f.dish][1], p: f.p, name: FOODS[f.dish][0], minutes: 20 };
}
export const fortuneReady = (s, now = Date.now()) => now >= s.town.fortuneAt || s.town.fortuneAt > now + 2 * 3600e3 + 1000;
export function fortune(s, now = Date.now(), rng = Math.random) {
  if (!fortuneReady(s, now)) return null;
  s.town.fortuneAt = now + 2 * 3600e3;
  let x = rng();
  for (const [w, title, text, p] of FORTUNES) { x -= w; if (x < 0) return { title, text, p }; }
  return { title: FORTUNES[2][1], text: FORTUNES[2][2], p: 1 };
}
export function fish(s, rng = Math.random) {
  let x = rng() * CATCHES.reduce((n, c) => n + c[0], 0), c = CATCHES[0];
  for (const k of CATCHES) { c = k; x -= k[0]; if (x < 0) break; }
  const [, name, cur, n] = c, amount = cur === 'gold' ? kills(s, n) : cur === 'dust' ? curve(CURVE.dust, s.runBest - 1).mul(n).ceil() : D(n);
  if (typeof s[cur] === 'number') s[cur] += amount.toNumber(); else s[cur] = s[cur].add(amount);
  s.stats.fish++;
  return { name, cur, amount };
}
