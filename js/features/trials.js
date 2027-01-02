/* trials.js - Tower of Trials, the daily World Boss and the Arena ladder.
   Each fight can be watched, or settled on the spot by the same numbers. */
import { D, Decimal, curve } from '../core/bignum.js';
import { CURVE, COMBAT, ELEMENT_KEYS } from '../config/balance.js';
import { bossFor, roman, CALAMITIES, CALAMITY_KEYS } from '../config/bosses.js';
import { person } from '../config/people.js';
import { mitigate, elementMult } from '../engine/stats.js';
import { int, num, hash, newSeed, picker, dayOf, prowess } from './clean.js';
import { addEgg } from './pets.js';
import { reward as mountReward } from './mounts.js';

/* ---------- Tower ---------- */
export const RULES = {
  plain:   { name: 'Plain sight',    text: 'No tricks. Just a very large opponent.' },
  alone:   { name: 'Alone',          text: 'Companions and party members wait outside.', off: ['comp'] },
  silent:  { name: 'Silence',        text: 'Your own skills do not work.', off: ['skill'] },
  empty:   { name: 'Empty stage',    text: 'Your squad only watches.', off: ['squad'] },
  burning: { name: 'Everything is on fire', text: 'You lose 2% life every second.', burn: 0.02 },
  glass:   { name: 'Glass world',    text: 'Everyone hits twice as hard.', dealt: 2, taken: 2 },
  heavy:   { name: 'Heavy air',      text: 'You attack 40% slower.', slow: 0.6 },
  blunt:   { name: 'Blunt edges',    text: 'Nothing can crit.', nocrit: true },
};
const RULE_KEYS = Object.keys(RULES);
export const TOWER = { time: 45, gems: 6, cometEvery: 5, eggEvery: 10, every: 60 };
export const towerFloor = (t) => 6 + t * 2;
export function towerFoe(t) {
  const f = towerFloor(t), rule = t < 3 ? 'plain' : RULE_KEYS[hash(t, 91) % RULE_KEYS.length], b = bossFor(hash(t, 17) % 9000 * 5 + 65), R = RULES[rule];
  return { trial: 'tower', t, rule, boss: true, elite: false, name: b.name, art: b.art, color: b.color, deco: b.deco, el: b.el, traits: [], aspd: 1, regen: 0, critCut: 1, enrage: 0, reward: 0, time: TOWER.time, hp: curve(CURVE.enemyHp, f - 1).mul(COMBAT.bossHp * 1.4), atk: curve(CURVE.enemyAtk, f - 1).mul(COMBAT.bossAtk) };
}
/** Damage per second and the outcome of a fight, with a rule in force. */
export function foresee(st, e, limit) {
  const R = RULES[e.rule] || RULES.plain, m = st.elem * st.boss * (R.dealt || 1), off = R.off || [], crit = R.nocrit ? 1 : st.critMult;
  let rate = st.aspd * (R.slow || 1) * crit * elementMult(st.weaponEl, e.el);
  for (const c of st.companions) if (!off.includes(c.hero ? 'squad' : 'comp')) rate += c.hit / c.every * elementMult(c.el, e.el);
  if (!off.includes('squad')) for (const b of st.bursts) rate += b.hit / b.cd * elementMult(b.el, e.el);
  if (!off.includes('skill')) for (const k of st.skills) rate += k.hit / k.cd * elementMult(k.el, e.el);
  const dps = st.atk.mul(rate * m), kill = e.hp.div(dps).toNumber();
  const lost = mitigate(e.atk, st.def).mul(COMBAT.enemyAspd * (R.taken || 1)).add(st.hp.mul((R.burn || 0) - st.regen / 100 - (off.includes('skill') ? 0 : st.skillHeal) - (off.includes('squad') ? 0 : st.burstHeal))), die = lost.lte(0) ? Infinity : st.hp.div(lost).toNumber();
  return { dps, kill, die, win: kill <= limit && kill <= die };
}
export function clearTower(s) {
  const t = s.tower.best + 1, got = { gems: TOWER.gems + Math.min(100, Math.floor(t / 10) * 2) + (t % 10 ? 0 : 60), comets: t % TOWER.cometEvery ? 0 : 3, egg: t % TOWER.eggEvery === 0 };
  s.tower.best = t; s.gems += got.gems; s.wish.comets += got.comets; if (got.egg) addEgg(s, 3 + t / 25); got.shoe = mountReward(s, 'tower');
  return got;
}

/* ---------- World boss: one a day, worn down together ---------- */
export const WORLD = { strikes: 3, refill: 2 * 3600e3, seconds: 60, life: 13, gems: 120, perStrike: 40 };
const WHERE = ['the Sunken Gate', 'the Paper Desert', 'the Ninth Harbor', 'the Glass Orchard', 'the Old Moon Road', 'the Upside-Down Lake', 'the Last Station', 'the Whispering Quarry'];
export function worldFoe(day) {
  const id = CALAMITY_KEYS[hash(day, 3) % CALAMITY_KEYS.length], c = CALAMITIES[id], b = bossFor(hash(day, 5) % 9000 * 5 + 205), { pick } = picker(hash(day, 9));
  return { name: b.name, where: pick(WHERE), art: c.art, color: c.color, el: ELEMENT_KEYS[hash(day, 7) % 6], calamity: id, deco: { k: 1.7, hue: hash(day, 11) % 360, crown: pick(['spikes', 'gold', 'halo', null]), horns: hash(day, 13) % 2 === 0, aura: true } };
}
const lamp = (s) => Math.min(WORLD.strikes, Math.floor((Date.now() - s.world.at) / WORLD.refill));
export const strikesLeft = lamp;
export const nextStrike = (s) => (lamp(s) >= WORLD.strikes ? 0 : WORLD.refill - ((Date.now() - s.world.at) % WORLD.refill));
/** Share of its life the crowd has taken by now: about half of it over a day. */
export function worldState(s, now = Date.now()) {
  const day = dayOf(now), w = s.world;
  if (w.day !== day) { const old = w.day && !w.paid && w.mine > 0 ? payWorld(s) : null; Object.assign(w, { day, mine: 0, hits: 0, paid: false }); if (old) w.last = old; }
  const part = ((now - new Date(now).getTimezoneOffset() * 60000) % 864e5) / 864e5, others = part * 0.5;
  return { day, others, mine: w.mine, left: Math.max(0, 1 - others - w.mine) };
}
/** One strike is a minute of everything you have. Its worth is judged against your own strength that day. */
export function strike(s, share = 1) {
  if (lamp(s) < 1) return null;
  const full = lamp(s) >= WORLD.strikes; s.world.at = (full ? Date.now() - WORLD.strikes * WORLD.refill : s.world.at) + WORLD.refill;
  const dealt = share / WORLD.life; s.world.mine += dealt; s.world.hits++; s.world.total++;
  const st = worldState(s); let won = null;
  if (st.left <= 0 && !s.world.paid) won = payWorld(s, true);
  return { dealt, left: st.left, won };
}
export function payWorld(s, slain = false) {
  s.world.paid = true; if (slain) s.world.slain++;
  const got = { slain, gems: Math.round((WORLD.gems + s.world.hits * WORLD.perStrike) * (slain ? 1 : 0.5)), comets: slain ? 6 : 3, egg: slain };
  s.gems += got.gems; s.wish.comets += got.comets; if (slain) addEgg(s, 4 + Math.log2(1 + s.bestFloor / 40));
  return got;
}

/* ---------- Arena ladder ---------- */
export const ARENA = { tickets: 6, refill: 30 * 60e3, top: 100, gems: 5, promo: 120 };
const LEAGUES = ['Candle', 'Copper', 'Silver', 'Gold', 'Crystal', 'Comet', 'Moon', 'Sun', 'Nova', 'Eternal'];
export const leagueName = (n) => `${LEAGUES[(n - 1) % LEAGUES.length]} League${n > LEAGUES.length ? ' ' + roman(Math.floor((n - 1) / LEAGUES.length) + 1) : ''}`;
export const tickets = (s) => Math.min(ARENA.tickets, Math.floor((Date.now() - s.arena.at) / ARENA.refill));
export const nextTicket = (s) => (tickets(s) >= ARENA.tickets ? 0 : ARENA.refill - ((Date.now() - s.arena.at) % ARENA.refill));
export const foeStrength = (league, rank) => 1 + league * 0.8 + (1 - rank / ARENA.top) * 1;
/** Three people standing above you. They change when you climb. */
export function rivals(s) {
  const a = s.arena, gap = Math.max(1, Math.round(a.rank * 0.12)), ranks = a.rank <= 1 ? [1] : [...new Set([a.rank - gap * 2, a.rank - gap, a.rank - 1].map((r) => Math.max(1, r)))];
  return ranks.map((rank) => { const seed = hash(a.league, rank, a.salt), power = foeStrength(a.league, rank); return { seed, rank, power, score: Math.round(power * 5) / 5, bond: 0 }; });
}
export const arenaChance = (s, foe) => 1 / (1 + 10 ** ((foe.power - prowess(s)) / 1.6));
export function spendTicket(s) { const n = tickets(s); if (n < 1) return false; s.arena.at = (n >= ARENA.tickets ? Date.now() - ARENA.tickets * ARENA.refill : s.arena.at) + ARENA.refill; return true; }
export function arenaResult(s, foe, won) {
  const a = s.arena; won ? a.wins++ : a.losses++;
  if (!won) return { won, gems: 0 };
  const got = { won, gems: ARENA.gems + a.league * 2, from: a.rank };
  if (foe.rank <= 1 && a.rank <= 1 || foe.rank < a.rank) a.rank = foe.rank;
  if (a.rank <= 1 && foe.rank <= 1) { got.league = ++a.league; a.rank = ARENA.top; a.salt = newSeed(); got.gems += ARENA.promo; got.comets = 6; s.wish.comets += 6; }
  s.gems += got.gems; got.rank = a.rank;
  return got;
}

export const fresh = () => ({ tower: { best: 0, at: 0 }, world: { day: 0, mine: 0, hits: 0, paid: false, at: 0, slain: 0, total: 0 }, arena: { league: 1, rank: ARENA.top, wins: 0, losses: 0, at: 0, salt: 7 } });
export function clean(raw) {
  const t = raw.tower || {}, w = raw.world || {}, a = raw.arena || {};
  return { tower: { best: int(t.best), at: num(t.at) }, world: { day: int(w.day), mine: num(w.mine, 0, 0, 100), hits: int(w.hits), paid: !!w.paid, at: Math.min(num(w.at), Date.now()), slain: int(w.slain), total: int(w.total) },
    arena: { league: int(a.league, 1, 1), rank: int(a.rank, ARENA.top, 1, ARENA.top), wins: int(a.wins), losses: int(a.losses), at: Math.min(num(a.at), Date.now()), salt: int(a.salt, 7, 1) } };
}
