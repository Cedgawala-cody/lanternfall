/* mind.js - Autopilot+. It works out fights before they happen, finds what is holding you back, tries every idea on paper
   first and only then does it. It also learns: each boss tells it whether it was too brave or too careful.
   It never does a job whose switch is off; it only says what that job would bring. */
import { slotStrongest } from '../engine/gacha.js';
import { D, Decimal, curve } from '../core/bignum.js';
import { CURVE, COMBAT, BIOMES, FLOORS_PER_BIOME, SLOT_KEYS, SLOTS, HERO, CONSTELLATION, ASCEND } from '../config/balance.js';
import { bossFor } from '../config/bosses.js';
import { classFor } from '../config/classes.js';
import { derive, rating, elementMult, mitigate, forgeCost } from '../engine/stats.js';
import { mainStat } from '../engine/items.js';
import { switchClass } from '../engine/kit.js';
import { ranked, slotKey, slotCount } from '../engine/gacha.js';
import { shardGain, canAscend, canBuyNode, nodeCost, buyNode } from '../engine/progress.js';
import { HERO_RULES, levelCost, ranked as rankedHeroes, setLine, bestLine, wished } from './heroes.js';
import { TREE, NODES, rankOf, nodeOpen, nodeCost as pointCost, pointsLeft, book, slots, skillsInUse } from './skills.js';
import { price, canWish } from './wish.js';
import { num, int } from './clean.js';
import { bestWeapon } from './foresight.js';
import { itemName } from '../engine/items.js';

/* Habits: how much it cares about armour, the squad, daring and starting over. 1 is the middle. They were found by practice, and
   practice goes on in every player's own game: see practice.js. */
export const HABITS = { armour: ['armour and life', 0.2, 5], squad: ['the squad\u2019s levels', 0.2, 5], daring: ['close bosses', 0.3, 3], restless: ['starting over', 0.3, 4], leap: ['a big leap before starting over', 0.3, 6], riches: ['stars that bring gold', 0.2, 5] };
export const BORN = { armour: 0.6, squad: 1, daring: 1, restless: 1.5, leap: 1, riches: 1 };
const habitsOf = (r) => Object.fromEntries(Object.entries(HABITS).map(([k, [, lo, hi]]) => [k, num(r?.[k], BORN[k], lo, hi)]));
export const fresh = () => ({ habits: { ...BORN }, tries: 0, wins: 0, better: 0, news: '', bias: 0, seen: 0, right: 0, from: 0, arm: 1, runs: [[0, 0], [0, 0], [0, 0]], school: { n: 0, ok: 0, got: 0, last: 0, words: {} }, deep: { n: 0, sum: 0, marks: [], own: [] } });
const ownOf = (l) => (Array.isArray(l) ? l : []).filter((x) => Array.isArray(x) && typeof x[0] === 'string' && x[1] && Array.isArray(x[1].do) && Array.isArray(x[1].rules) && JSON.stringify(x).length < 2400).slice(0, 30).map(([t, p]) => [t.slice(0, 300), { say: String(p.say || '').slice(0, 200), look: String(p.look || 'none').slice(0, 12), do: p.do.slice(0, 8), rules: p.rules.slice(0, 5) }]);
const deepOf = (r) => ({ n: int(r?.n), sum: num(r?.sum, 0, 0, 1e9), marks: (Array.isArray(r?.marks) ? r.marks : []).slice(-60).map((x) => num(x, 0, 0, 1)), own: ownOf(r?.own) });
const schoolOf = (r) => ({ n: int(r?.n), ok: int(r?.ok), got: int(r?.got), last: num(r?.last, 0, 0, 100), words: Object.fromEntries(Object.entries(r?.words && typeof r.words === 'object' ? r.words : {}).filter(([a, b]) => /^[a-z]{4,24}$/.test(a) && typeof b === 'string' && /^[a-z]{4,24}$/.test(b)).slice(0, 160)) });
export const clean = (r) => (r && typeof r === 'object' ? { habits: habitsOf(r.habits), tries: int(r.tries), wins: int(r.wins), better: num(r.better, 0, 0, 1000), news: typeof r.news === 'string' ? r.news.slice(0, 160) : '', bias: num(r.bias, 0, -0.5, 0.5), seen: int(r.seen), right: int(r.right), from: num(r.from, 0), arm: int(r.arm, 1, 0, 2), runs: [0, 1, 2].map((i) => [num(r.runs?.[i]?.[0], 0, 0, 1e6), num(r.runs?.[i]?.[1], 0, 0, 1e6)]), school: schoolOf(r.school), deep: deepOf(r.deep) } : fresh());
export const thinks = (sim) => !!sim.plus && sim.s.auto.on && sim.s.auto.think;

/* ---------- Seeing a fight before it happens ---------- */
const plain = (f) => ({ hp: curve(CURVE.enemyHp, f - 1), atk: curve(CURVE.enemyAtk, f - 1), el: BIOMES[Math.floor((f - 1) / FLOORS_PER_BIOME) % BIOMES.length].el, aspd: 1, regen: 0, critCut: 1, enrage: 0, time: 1e6, boss: false });
const foe = (f, boss) => { const e = plain(f); if (!boss) return e; const b = bossFor(f); return { ...e, ...b, hp: e.hp.mul(b.hp), atk: e.atk.mul(b.atk), boss: true }; };
/** Seconds to win, seconds to fall, and by how much (in powers of ten) damage and life are enough. */
export function forecast(st, f, boss) {
  const e = foe(f, boss), m = st.elem * (boss ? st.boss : 1);
  let rate = st.aspd * (1 + st.crit / 100 * st.critDmg / 100 * e.critCut) * elementMult(st.weaponEl, e.el);
  for (const c of st.companions) rate += c.hit / c.every * elementMult(c.el, e.el);
  for (const k of st.skills) rate += k.hit / k.cd * elementMult(k.el, e.el);
  for (const b of st.bursts) rate += b.hit / b.cd * elementMult(b.el, e.el);
  let dps = st.atk.mul(rate * m); if (e.regen) dps = Decimal.max(dps.sub(e.hp.mul(e.regen)), dps.mul(1e-6));
  const kill = Math.max(1 / st.aspd, Math.min(1e6, e.hp.div(dps).toNumber() + 0.4 / st.aspd)), hits = COMBAT.enemyAspd * e.aspd;
  const net = mitigate(e.atk, st.def).mul(hits * (1 + e.enrage * Math.min(kill, e.time) / 2)).sub(st.hp.mul(st.regen / 100 + st.skillHeal + st.burstHeal));
  const die = kill * hits < 1 || net.lte(0) ? Infinity : Math.max(1 / hits, Math.min(1e9, st.hp.div(net).toNumber()));
  const hurt = Math.log10(e.time / kill), life = Math.min(3, Math.log10(die / kill));
  return { kill, die, time: e.time, hurt, life, margin: Math.min(hurt, life) };
}
const wallOf = (s) => (s.retry ? s.retry.floor : Math.ceil(s.runBest / COMBAT.bossEvery) * COMBAT.bossEvery);
const isBoss = (f) => f % COMBAT.bossEvery === 0;

/** Try something on paper. change() alters the game, undo() puts it back. Help from squad and events is kept in the numbers. */
function paper(sim, change, undo) {
  const k = sim.mind.k; change(); let st; try { st = derive(sim.s); } finally { undo(); }
  if (k) { st.atk = st.atk.mul(k.atk); st.hp = st.hp.mul(k.hp); st.dps = st.dps.mul(k.atk); } return st;
}
/** How good a set-up is against the fight that stands in the way, with a little weight on being strong in general. */
const worth = (st, f) => { const p = forecast(st, f, isBoss(f)); return p.margin + 0.15 * Math.min(2, Math.max(p.hurt, p.life) - p.margin) + 0.25 * rating(st); };

/* ---------- Spending gold ---------- */
/** Buys whatever moves you most for its price: forging any one slot, or the squad member furthest behind. */
export function spend(sim, heroes, forge, limit = 150) {
  const s = sim.s, frail = sim.mind?.lack === 'life', parts = { atk: D(HERO.atk), hp: D(HERO.hp), def: D(HERO.def) }, own = {}; let forged = 0, n = 0;
  for (const k of SLOT_KEYS) { own[k] = s.equipped[k] ? mainStat(s.equipped[k], s.forge[k]) : D(0); parts[SLOTS[k].stat] = parts[SLOTS[k].stat].add(own[k]); }
  const step = Math.log10(CURVE.forge.growth), H = s.auto.mind.habits, care = { atk: 1, hp: (frail ? 0.9 : 0.25) * H.armour, def: (frail ? 0.7 : 0.2) * H.armour }, lift = H.squad * (Math.log10(HERO_RULES.perLevel) + Math.log10(HERO_RULES.jump) / HERO_RULES.every) / HERO_RULES.size;
  while (n++ < limit) {
    let best = null, top = 0;
    if (heroes && s.heroes.line.length) { const o = s.heroes.line.map((id) => s.heroes.own[id]).reduce((a, b) => (b.lv < a.lv ? b : a)), c = levelCost(o.lv); if (c.lte(s.gold)) { top = lift / c.div(s.gold).toNumber(); best = () => { s.gold = s.gold.sub(c); o.lv++; }; } }
    if (forge) for (const k of SLOT_KEYS) {
      const c = forgeCost(s, k), stat = SLOTS[k].stat; if (c.gold.gt(s.gold)) continue;
      const v = (step * own[k].div(parts[stat]).toNumber() * care[stat] + 0.0004) / c.gold.div(s.gold).toNumber();
      if (v > top) { top = v; best = () => { s.gold = s.gold.sub(c.gold); s.forge[k]++; s.stats.forges++; forged++; const was = own[k]; own[k] = was.mul(CURVE.forge.growth); parts[stat] = parts[stat].add(own[k].sub(was)); }; }
    }
    if (!best) break; best();
  }
  if (n > 1) { sim.recompute(); if (forged) { sim.dirty.inventory = true; sim.bus.emit('forge'); } }
  return n > 1;
}

/* ---------- Choosing a set-up by trying it ---------- */
/** Improve a list of chosen things one swap at a time while the paper fight gets better. */
function better(sim, now, pool, size, put) {
  const f = sim.mind.wall, test = (l) => worth(paper(sim, () => put(l), () => put(now)), f);
  let cur = [...now], top = test(cur), moved = false;
  for (let round = 0; round < 2; round++) {
    let any = false;
    for (let i = 0; i < size; i++) for (const x of pool) {
      if (cur.includes(x) || i > cur.length) continue; const l = [...cur]; l[i] = x; const v = test(l);
      if (v > top + 0.004) { top = v; cur = l; any = moved = true; }
    }
    if (!any) break;
  }
  if (moved) put(cur); return moved;
}
function dress(sim, did) {
  const s = sim.s, a = s.auto, out = [];
  if (a.slots) for (const b of ['relics', 'companions']) { const key = slotKey[b], size = slotCount[b](s); if (s.auto.pilot.want[b]) { const was = String(s[key]); slotStrongest(s, b); if (String(s[key]) !== was) out.push(b); } else if (better(sim, s[key].slice(0, size), ranked(s, b).slice(0, 14), size, (l) => { s[key] = l; })) out.push(b); }
  if (a.heroes && wished(s)) { if (bestLine(s)) out.push('squad'); } else if (a.heroes) {
    const now = [...s.heroes.line], lv = now.map((id) => s.heroes.own[id].lv), pool = rankedHeroes(s).slice(0, 10), real = Object.fromEntries([...new Set([...pool, ...now])].map((id) => [id, s.heroes.own[id].lv])); let want = null;
    if (better(sim, now, pool, HERO_RULES.size, (l) => { for (const id in real) s.heroes.own[id].lv = real[id]; if (l !== now) l.forEach((id, i) => { s.heroes.own[id].lv = lv[i] ?? 1; }); s.heroes.line = want = l; })) {
      for (const id in real) s.heroes.own[id].lv = real[id]; s.heroes.line = now; setLine(s, want); out.push('squad');
    }
  }
  if (s.settings.autoEquip) { const b = bestWeapon(sim), old = s.equipped.weapon; if (b && b.floors >= 1.5) { const was = old.lock; old.lock = true; sim.equip(b.item); old.lock = was; did.push(`Took ${itemName(b.item)} for the next boss`); out.push('weapon'); } }
  if (a.learn) { const all = book(s).map((k) => k.key), now = skillsInUse(s).map((k) => k.key); if (all.length > now.length && better(sim, now, all, slots(s), (l) => { s.skills.pick = l; })) out.push('skills'); }
  if (a.cls && s.roster.length) {
    const f = sim.mind.wall; let top = worth(paper(sim, () => {}, () => {}), f) + 0.03, pick = -1;
    s.roster.forEach((_, i) => { const v = worth(paper(sim, () => switchClass(s, i), () => switchClass(s, i)), f); if (v > top) { top = v; pick = i; } });
    if (pick >= 0) { switchClass(s, pick); out.push('class'); did.push(`Changed to ${classFor(s.cls).name}, who fares better here`); }
  }
  if (out.length) { sim.recompute(); sim.dirty.collection = true; } return out;
}
/** Skill points go where they help most for their price. A spare one is saved while the fourth slot is near. */
function study(sim) {
  const s = sim.s; let left = pointsLeft(s), n = 0;
  while (left > 0 && n++ < 60) {
    if (nodeOpen(s, 'fourth') && !rankOf(s, 'fourth')) { if (left < 10) break; s.skills.pts.fourth = 1; left -= 10; continue; }
    const base = worth(paper(sim, () => {}, () => {}), sim.mind.wall), open = NODES.filter((k) => k !== 'fourth' && nodeOpen(s, k) && !(TREE[k].cap && rankOf(s, k) >= TREE[k].cap) && pointCost(s, k) <= left);
    if (!open.length) break; const need = open.find((k) => !rankOf(s, k)) || (rankOf(s, 'quick') < 5 && open.includes('quick') && 'quick');      // open every road first
    const k = need || open.map((k_) => { const was = rankOf(s, k_); return [k_, (worth(paper(sim, () => { s.skills.pts[k_] = was + 1; }, () => { s.skills.pts[k_] = was; }), sim.mind.wall) - base) / pointCost(s, k_)]; }).sort((x, y) => y[1] - x[1])[0][0];
    left -= pointCost(s, k); s.skills.pts[k] = rankOf(s, k) + 1;
  }
  return n > 0;
}
/** Soul Shards: what each star is worth, divided by its price. */
const STAR = { wick: 1, glass: 0.55, oil: 0.75, primer: 0.6, tally: 0.8, stride: 1.2, leash: 3, keyring: 3, anvil: 1.5, bellows: 0.5, moth: 0.6, clover: 0.4, flicker: 0.6, flare: 0.9 };
const RICH = new Set(['tally', 'clover', 'bellows', 'moth']);
export function stars(s) {
  const R = s.auto?.mind?.habits?.riches ?? 1, W = (k) => STAR[k] * (RICH.has(k) ? R : 1);
  for (let n = 0; n < 2000; n++) { const k = Object.keys(CONSTELLATION).filter((id) => canBuyNode(s, id)).sort((x, y) => W(y) / nodeCost(s, y).toNumber() - W(x) / nodeCost(s, x).toNumber())[0]; if (!k) break; buyNode(s, k); }
}

/* ---------- Where to fight, and when to go back ---------- */
/** The floor that pays best per second without being dangerous. */
function pasture(sim, top) {
  let best = Math.max(1, top - 1), v = -Infinity;
  for (let f = Math.max(1, top - 1); f > Math.max(0, top - 40); f--) {
    const p = forecast(sim.st, f, false); if (p.life < 0.15) continue;
    const x = (f - top) * Math.log10(1.17) - Math.log10(p.kill + COMBAT.travelTime); if (x > v) { v = x; best = f; }
  }
  return best;
}
const SURE = 0.02;
function plan(sim) {
  const s = sim.s, m = sim.mind, a = s.auto, f = m.wall = wallOf(s), p = m.view = forecast(sim.st, f, isBoss(f));
  m.margin = p.margin + a.mind.bias; m.lack = p.life < p.hurt ? 'life' : 'damage'; const o = a.pilot, nerve = 0.06 * o.style + 0.05 * (a.mind.habits.daring - 1), ready = m.margin + nerve >= SURE;
  if (sim.trial || sim.duel || sim.raid || s.place) return;
  if (o.farm && !o.hold) { const at = pasture(sim, f); if (Math.abs(at - s.floor) > 1 && sim.phase !== 'down') { const r = s.retry; sim.goTo(at); s.retry = r; } return; }      // told to farm
  if (!s.autoAdvance) return;
  if (s.retry) {
    m.go = ready || s.stats.playTime >= m.dare;                             // now and then it tries anyway, to find out if it was too careful
    if (!m.go) { const at = pasture(sim, f); if (Math.abs(at - s.floor) > 1 && sim.phase !== 'down') { const r = s.retry; sim.goTo(at); s.retry = r; } }
  } else if (isBoss(s.floor) && s.floor === f && m.margin + nerve < (o.style < 0 ? SURE - 0.06 : -0.08) && !sim.enemy?.boss && s.stats.playTime >= (m.skip || 0)) {   // no point in losing half a minute
    s.retry = { floor: f, at: s.stats.playTime + 60, fails: 1, power: sim.rating }; m.dare = s.stats.playTime + 240; m.go = false; m.saved = (m.saved || 0) + 1; const r = s.retry; sim.goTo(pasture(sim, f)); s.retry = r;
  }
}
/** Asked by the game before it goes back up after a loss: true, false, or null for "as usual". */
export function verdict(sim) { return thinks(sim) && sim.mind && sim.s.retry ? !!sim.mind.go : null; }
/** After a boss: was the forecast right? */
export function learn(sim, won) {
  const m = sim.mind, k = sim.s.auto.mind; if (!m || !thinks(sim) || sim.enemy?.boss === false) { if (m && !won) wait(sim); return; }
  if (m.margin !== undefined && m.wall === sim.s.floor && Math.abs(m.margin) < 0.4) {
    const said = m.margin >= SURE; k.seen++; if (said === won) k.right++; else k.bias = Math.max(-0.5, Math.min(0.5, k.bias + (won ? 0.012 : -0.02)));
  }
  if (!won) wait(sim);
}
function wait(sim) { const m = sim.mind, t = sim.s.retry; m.go = false; m.dare = sim.s.stats.playTime + Math.min(420, 60 * 1.5 ** Math.min(6, t?.fails || 0)); m.skip = 0; }

/** Is a fresh start worth more than staying? It works out on paper how much stronger the Soul Shards would make you,
    and compares that with how fast this run is still climbing. */
let known = {};                               // working this out takes a while with a lot of shards, and it hardly moves
export function gain(s) {
  if (!canAscend(s)) return 0; const T = s.stats.playTime, A = s.stats.ascensions;
  if (known.s === s && known.a === A && known.best === s.runBest && Math.abs(T - known.t) < 120) return known.v;
  const v = gain_(s); known = { s, a: A, best: s.runBest, t: T, v }; return v;
}
function gain_(s) {
  const c = { constellation: { ...s.constellation }, shards: s.shards.add(shardGain(s)), auto: s.auto }, was = s.constellation; stars(c);
  let g = 0; for (const k of ['wick', 'glass', 'oil', 'primer']) g += ((c.constellation[k] || 0) - (was[k] || 0)) * { wick: 0.097, glass: 0.05, oil: 0.03, primer: 0.02 }[k];
  return g + Math.log10((1 + ASCEND.perAscension * (s.stats.ascensions + 1)) / (1 + ASCEND.perAscension * s.stats.ascensions));
}
/* How soon to give up on a run is something it tries out: three habits, and the one that has brought the most strength per hour
   is used most. Older runs count less and less, because what is best changes the deeper we get. */
const HASTE = [0.75, 1, 1.3];
export function ripe(sim) {
  const s = sim.s, k = s.auto.mind, now = s.stats.playTime, W = 300; if (now < k.from) k.from = now;
  const t = now - k.from, m = sim.mind; if (!m) return false;
  if (!m.look || m.look.run !== k.from || now < m.look.at) { m.look = { run: k.from, at: now, best: s.runBest }; m.slow = false; return false; }
  if (now - m.look.at >= W) { const pace = (s.runBest - m.look.best) / s.runBest / ((now - m.look.at) / 600); m.look.at = now; m.look.best = s.runBest; m.slow = t >= W && pace < 0.02 * HASTE[k.arm] * k.habits.restless; }
  return !!m.slow && gain(s) >= 0.3 * k.habits.leap;
}
export function reward(sim) { const s = sim.s, k = s.auto.mind, h = (s.stats.playTime - k.from) / 3600; if (h < 0.05 || !canAscend(s)) return; for (const r of k.runs) { r[0] *= 0.85; r[1] *= 0.85; } k.runs[k.arm][0]++; k.runs[k.arm][1] += gain(s) / (h + 0.05); }
export const newRun = (s) => { const k = s.auto.mind; k.from = s.stats.playTime; const n = k.runs.reduce((a, r) => a + r[0], 0), avg = k.runs.map((r) => (r[0] ? r[1] / r[0] : 0)), top = Math.max(...avg, 1e-9), worth_ = k.runs.map((r, i) => (r[0] < 0.2 ? (i === 1 ? 3 : 2) : avg[i] / top + 0.22 * Math.sqrt(Math.log(n + 1) / r[0]))); k.arm = worth_.indexOf(Math.max(...worth_)); };

/* ---------- One round of thinking ---------- */
export function think(sim) {                                                  // quick: every couple of seconds
  sim.mind ??= {}; const s = sim.s, raw = derive(s); sim.mind.k = { atk: sim.st.atk.div(raw.atk), hp: sim.st.hp.div(raw.hp) }; plan(sim);
}
export function ponder(sim, did) {                                            // slow: about twice a minute of play
  const m = sim.mind, s = sim.s, key = [m.wall, Object.keys(s.relics).length, Object.keys(s.companions).length, Object.keys(s.heroes.own).length, s.roster.length].join();
  if (s.auto.learn) study(sim);
  if (key === m.key && s.stats.playTime - (m.at || 0) < 300) return false;
  m.key = key; m.at = s.stats.playTime; const changed = dress(sim, did); m.dressed = changed.length ? changed : m.dressed; think(sim); return changed.length > 0;
}

/* ---------- Saying it in words ---------- */
const sec = (x) => (x >= 1e5 ? 'far too long' : x >= 100 ? `${Math.round(x)} s` : `${Math.round(x * 10) / 10} s`);
export function words(sim) {
  const s = sim.s, m = sim.mind, k = s.auto.mind; if (!m?.view) return null;
  const p = m.view, name = isBoss(m.wall) ? `${bossFor(m.wall).name} on floor ${m.wall}` : `floor ${m.wall}`, chance = Math.round(100 / (1 + 10 ** (-m.margin * 12)));
  const doing = sim.trial || sim.duel || sim.raid ? 'Busy with a special fight.' : s.place ? 'Resting. The climb goes on when you are back on the stairs.' : s.retry ? `Gathering strength on floor ${s.floor}, where it pays best.` : `Climbing. Next: ${name}.`;
  const why = m.margin >= SURE ? `Winning should take ${sec(p.kill)}${p.time < 1e6 ? ` of the ${p.time} s allowed` : ''}.` : m.lack === 'damage' ? `Winning would take ${sec(p.kill)}, but only ${p.time} s are allowed. So gold goes into damage.` : `You would fall after ${sec(p.die)}, and winning takes ${sec(p.kill)}. So more gold goes into life and defense.`;
  return { doing, target: name, chance, why, learned: k.seen ? `Right about ${k.right} of ${k.seen} close bosses. ${k.bias > 0.01 ? 'It has grown braver.' : k.bias < -0.01 ? 'It has grown more careful.' : 'Its judgement needs no correction.'}` : 'It learns from every close boss fight.' };
}
/** What a switched-off job would bring right now. [switch, sentence] */
export function advice(sim) {
  const s = sim.s, a = s.auto, out = [];
  if (!a.wish && canWish(s, 10) && s.gems - price(s, 10).gems >= a.reserve) out.push(['wish', 'You can afford ten hero summons and still keep your gem reserve.']);
  if (!a.pulls && !a.wish && !a.stable && s.wish.comets >= 10) out.push(['pulls', `${s.wish.comets} Comet Tickets are lying around.`]);
  if (!a.ascend && canAscend(s) && ripe(sim)) out.push(['ascend', 'This run has slowed down. Ascending now would pay more than staying.']);
  for (const [k, t] of [['heroes', 'Your squad is not being levelled.'], ['forge', 'Your gear is not being forged.'], ['slots', 'Your relics and companions are not being chosen for you.']]) if (!a[k]) out.push([k, t]);
  return out.slice(0, 3);
}
