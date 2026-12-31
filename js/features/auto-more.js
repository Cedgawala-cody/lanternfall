/* auto-more.js - the rest of Autopilot's jobs: pulls, shops, people, town, guild, raids, classes and tidying up.
   Each job gets (sim, did), changes the game, and adds a short line to did when something worth telling happened. */
import { wish, turnOf, paid } from './wish.js';
import { D } from '../core/bignum.js';
import { GACHA_TIERS } from '../config/balance.js';
import { SHOPS, SHOP_KEYS } from '../config/shops.js';
import { BUFF_KEYS } from '../config/buffs.js';
import { classFor, classPrice } from '../config/classes.js';
import { PARTY, partySize, person, bondLevel } from '../config/people.js';
import { GUILD, EVENT_KEYS, LENGTHS, QUESTIONS, claimed, eventName, nameOf } from '../config/guild.js';
import { ROOM_KEYS, ROOMS, RAIDS } from '../config/house.js';
import { canBuy, price } from '../engine/shops.js';
import { pull, slotStrongest, weakOnes, release } from '../engine/gacha.js';
import { info } from '../config/collect.js';
import { altarFree, rollAltar, takeClass } from '../engine/kit.js';
import { restock, talk, drink, drinkPrice, willing, invite, sendHome, eat, foodPrice, fortune, fortuneReady } from '../engine/town.js';
import { accept, deny, ask, learned, guildLevel, roomLeft, hold, chance, might } from '../engine/guild.js';
import { free, buildRoom, roomPrice, meetingReady, callMeeting, holdMeeting, feastPrice, raidReady, topTier, outlook } from '../engine/house.js';
import { GOODS, LOOK_PRICE, buyFest, sync as festival } from './season.js';
import { LANDS, NEAR } from './war.js';
import { keep } from './goals.js';
import { call, mountInfo, sendHome as mountsHome } from './mounts.js';
import { letGo, worth as petWorth } from './pets.js';

const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
/** True if the cost is at most this share of the gold in hand. */
const small = (s, cost, share) => D(cost).lte(s.gold.mul(share));

/* ---------- Summoning ---------- */
export function pulls(sim, did) {
  const s = sim.s; let any = false;
  for (const b of ['relics', 'companions']) for (let i = 0; i < 5 && s.wish.comets >= 10; i++) {
    const r = pull(s, b, 10, sim.rng), best = r.reduce((x, y) => (y.tier > x.tier ? y : x)); any = true;
    did.push(`Ten ${b} pulled, the best is ${info(b, best.id).name} (${GACHA_TIERS[best.tier].name})`); slotStrongest(s, b);
  }
  if (any) sim.dirty.collection = true;
  return any;
}
export function stable(sim, did) {
  const s = sim.s; if (s.wish.comets < 120) return false;
  const d = mountInfo(call(s, 10, sim.rng).reduce((x, y) => (y.tier > x.tier ? y : x)).id);
  did.push(`Ten mounts answered, the best is ${d.name} (${GACHA_TIERS[d.tier].name})`); return true;
}
/** Shares the Comet Tickets out between everything that is switched on, ten summons at a time. */
export function tickets(sim, did) {
  const s = sim.s, best = {}, count = {}; let any = false;
  for (let i = 0; i < 20; i++) {
    const k = turnOf(s), n = { relics: 10, companions: 10, heroes: 30, mounts: 120 }[k]; if (!n || s.wish.comets < n) break; any = true; paid(s, k, n); count[k] = (count[k] || 0) + 10;
    if (k === 'heroes') { const f = wish(s, 'a', 10, sim.rng).filter((x) => x.stars === 5).length; if (f) did.push(`Summoned ${many(f, 'five-star hero', 'five-star heroes')}`); }
    else { const top = (k === 'mounts' ? call(s, 10, sim.rng) : pull(s, k, 10, sim.rng)).reduce((x, y) => (y.tier > x.tier ? y : x)); if (!best[k] || top.tier > best[k].tier) best[k] = top; }
  }
  for (const [k, x] of Object.entries(best)) { const d = k === 'mounts' ? mountInfo(x.id) : info(k, x.id); did.push(`${count[k]} ${k} summoned, the best is ${d.name} (${GACHA_TIERS[x.tier].name})`); if (k !== 'mounts' && s.auto.slots) slotStrongest(s, k); }
  if (any) sim.dirty.collection = true; return any;
}
/** Only when things pile up: whoever is far weaker than what you use goes home, for gems or experience. */
export function tidy(sim, did) {
  const s = sim.s; let n = 0;
  for (const b of ['relics', 'companions']) if (Object.keys(s[b]).length > 60) { const w = weakOnes(s, b); if (w.length) { release(s, b, w); n += w.length; } }
  if (s.pets.own.length > 40) for (const p of [...s.pets.own].sort((a, b) => petWorth(b) - petWorth(a)).slice(30)) if (letGo(s, p.id)) n++;
  if (Object.keys(s.mounts.own).length > 60) n += mountsHome(s, 40);
  if (n) { sim.dirty.collection = true; did.push(`Tidied up: ${many(n, 'weak one')} went home`); }
  return n > 0;
}

/* ---------- Shops ---------- */
export function shops(sim, did) {
  const s = sim.s, bought = [];
  for (const id of SHOP_KEYS) for (const o of [...s.shops[id].stock]) {
    if (!canBuy(s, id, o) || (SHOPS[id].currency !== 'gold' && !s.auto.gemshop)) continue;
    const c = price(s, id, o).amount, gold = SHOPS[id].currency === 'gold', ok = (share) => (gold ? small(s, c, share) : D(c).lte(Math.max(0, s.gems - keep(s)) * share));
    // Warp potions stay on the shelf: they are more fun by hand, and must not run inside another leap in time.
    const want = o.type === 'gear' ? ok(0.5) && sim.isUpgrade(o.item) : o.type === 'boost' ? o.k !== 'warp' && ok(0.3) : o.type === 'buff' ? ok(0.1) : ok(0.25);
    if (!want) continue;
    const r = sim.buy(id, o.id, true); if (r) bought.push(r.type);
  }
  if (festival(s)) {                                                    // festival clothes first, since they leave with the festival
    const looks = LOOK_PRICE.map((_, i) => `look${i}`), left = () => looks.some((id) => !s.fest.got[id]);
    for (const id of looks) if (buyFest(s, id)) bought.push('festival');
    if (!left()) for (const g of GOODS) while (buyFest(s, g.id)) bought.push('festival');
  }
  const gear = bought.filter((t) => t === 'gear').length;
  if (bought.length) did.push(`Shopping: ${many(bought.length, 'thing')}${gear ? `, ${many(gear, 'better piece')} of gear` : ''}`);
  return bought.length > 0;
}

/* ---------- People and town ---------- */
const strength = (m) => person(m).strength * (1 + bondLevel(m.bond || 0) * PARTY.bondBonus);
export function party(sim, did) {
  const s = sim.s; let any = false; restock(s, Date.now(), sim.rng);
  const met = s.encounter && s.encounter.until > s.stats.playTime ? s.encounter : null;
  for (const who of [met, ...s.town.tavern, ...s.town.square].filter(Boolean).sort((a, b) => strength(b) - strength(a)).slice(0, 4)) {
    const full = s.party.length >= partySize(s), weak = full && s.party.reduce((a, b) => (strength(b) < strength(a) ? b : a));
    if (full && strength(who) < strength(weak) * 1.3) break;             // everyone after this one is weaker still
    if (who !== met) { while (who.talked < 3) talk(s, who, sim.rng); for (let i = 0; i < 8 && !willing(who) && small(s, drinkPrice(s), 0.05); i++) drink(s, who); if (!willing(who)) continue; }
    if (full) sendHome(s, weak.seed);                                    // back to your friends list, bond and all
    if (invite(s, who, { force: who === met, rng: sim.rng }).ok) { any = true; did.push(`${person(who).name} joined your party${full ? `, ${person(weak).name} is resting with your friends` : ''}`); }
  }
  return any;
}
export function town(sim, did) {
  const s = sim.s; let ate = 0, any = false; restock(s, Date.now(), sim.rng);
  s.town.food.forEach((f, i) => { if (!f.eaten && small(s, foodPrice(s), 0.04)) { const r = eat(s, i); if (r) { sim.gainBuff(r.k, r.p, r.minutes, `${r.name}:`); ate++; } } });
  if (fortuneReady(s)) { const f = fortune(s, Date.now(), sim.rng); any = true; if (f.p) sim.gainBuff(BUFF_KEYS[Math.floor(sim.rng() * BUFF_KEYS.length)], f.p, 30, 'Your fortune:'); did.push(`Fortune drawn: ${f.title}`); }
  return any || ate > 0;
}

/* ---------- Guild ---------- */
/** An interview: what they claim, and how their three answers sounded. */
const promise = (a) => { const v = Object.values(learned(a)); return claimed(a) + (v.length ? v.reduce((x, y) => x + y, 0) / v.length - 3 : 0); };
export function guild(sim, did) {
  const s = sim.s, g = s.guild, built = []; if (!g) return false; let any = false;
  for (const a of g.applicants) for (let i = 0; a.asked.length < GUILD.questions && i < 20; i++) ask(s, a.seed, Math.floor(sim.rng() * QUESTIONS.length));
  for (const a of [...g.applicants].sort((x, y) => promise(y) - promise(x))) { if (roomLeft(g) < 1) break; if (accept(s, a.seed).ok) { any = true; did.push(`${nameOf(a)} joined ${g.name} after an interview`); } }
  if (g.applicants.length >= GUILD.waiting) for (const a of [...g.applicants].sort((x, y) => promise(x) - promise(y)).slice(0, 4)) deny(s, a.seed);
  for (let i = 0; i < 10; i++) { const k = ROOM_KEYS.reduce((a, b) => (roomPrice(s, b).lt(roomPrice(s, a)) ? b : a)); if (!small(s, roomPrice(s, k), 0.1) || !buildRoom(s, k)) break; any = true; built.push(k); }
  if (built.length) did.push(`Guild house: ${[...new Set(built)].map((k) => `${ROOMS[k].name.toLowerCase()} ${g.house.rooms[k]}`).join(', ')}`);
  if (g.members.length && (g.house.meeting || meetingReady(s))) {
    if (!g.house.meeting) callMeeting(s, Date.now(), sim.rng);
    if (g.house.meeting) { const topics = [!g.house.plan && 'plan', 'train', small(s, feastPrice(s), 0.1) && 'feast', 'praise'].filter(Boolean), r = holdMeeting(s, topics[Math.floor(sim.rng() * topics.length)], 0, Date.now(), sim.rng); if (r) { any = true; did.push(`Guild meeting: ${r.result}`); } }
  }
  const slots = GUILD.eventSlots(guildLevel(g)), on = () => g.events.filter((e) => !e.result).length;
  for (let i = on(); i < slots; i++) {
    const here = free(s).sort((a, b) => might(b) - might(a)), team = here.slice(0, Math.ceil(here.length / (slots - i))).map((m) => m.seed); if (!team.length) break;
    const running = g.events.filter((e) => !e.result).map((e) => e.kind), kind = EVENT_KEYS.filter((k) => !running.includes(k)).map((k) => [k, chance(g, k, team) + sim.rng() * 0.3]).sort((a, b) => b[1] - a[1])[0]?.[0]; if (!kind) break;
    if (!hold(s, { kind, name: eventName(kind, sim.rng), minutes: LENGTHS[1][0], team })) break; any = true; did.push(`${g.events[0].name} has started`);
  }
  const W = s.war; if (W.land.length && !(W.goal >= 0 && W.land[W.goal] !== 0)) {       // the softest land next to ours
    const near = LANDS.map((_, i) => i).filter((i) => W.land[i] !== 0 && NEAR[i].some((j) => W.land[j] === 0)), hard = (i) => (W.land[i] < 0 ? 0 : W.might[W.land[i]]);
    W.goal = near.length ? near.reduce((a, b) => (hard(b) < hard(a) ? b : a)) : -1;
  }
  return any;
}
/** Raids with good odds, settled at once so the climb never stops. */
export function raids(sim, did) {
  const s = sim.s; if (!s.guild?.members.length) return false; let any = false;
  for (const kind of Object.keys(RAIDS)) {
    if (!raidReady(s, kind)) continue;
    const team = s.guild.members.map((m) => m.seed); let tier = topTier(s, kind), n = 0;
    while (tier > 0 && n++ < 25 && outlook(s, sim.st, kind, tier, team).ratio >= 0.8) tier--;
    if (tier < 1 || n > 25) continue;
    const r = sim.settleRaid(kind, tier, team); any = true; did.push(`${RAIDS[kind].name}, tier ${tier}: ${r.boss} was beaten`);
  }
  return any;
}

/* ---------- Class ---------- */
/** Takes the free roll, and changes class when an offer is a full letter better and leaves your gem reserve alone. */
export function cls(sim, did) {
  const s = sim.s; if (altarFree(s)) { rollAltar(s, Date.now(), sim.rng); did.push('Rolled the free set of classes'); }
  const i = s.altar.offers.reduce((b, c, j) => (c.score > (s.altar.offers[b]?.score ?? -1) ? j : b), -1), c = s.altar.offers[i];
  if (!c || c.score < s.cls.score + 1 || s.gems - classPrice(c.score) < keep(s) || !takeClass(s, i)) return false;
  did.push(`New class: ${classFor(c).name}`); return true;
}
