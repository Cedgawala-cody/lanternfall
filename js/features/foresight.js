/* foresight.js - Autopilot+ looks further than the next fight: the road ahead, what would help most, what would happen if,
   and a plan for the hours to come. Everything is tried out on paper with the real rules of the game, never guessed. */
import { D, fmt, curve } from '../core/bignum.js';
import { CURVE, COMBAT, ELEMENTS, SLOTS, SLOT_KEYS } from '../config/balance.js';
import { bossFor } from '../config/bosses.js';
import { classFor } from '../config/classes.js';
import { TYPES, ENH } from '../config/grind.js';
import { derive } from '../engine/stats.js';
import { itemName, gradeOf, gradeScore } from '../engine/items.js';
import { switchClass } from '../engine/kit.js';
import { canAscend, shardGain } from '../engine/progress.js';
import { forecast, gain, ripe } from './mind.js';
import { pointsLeft } from './skills.js';
import * as Grind from './grind.js';

const EVERY = COMBAT.bossEvery, odds = (m) => Math.max(1, Math.min(99, Math.round(100 / (1 + 10 ** (-m * 12))))), bias = (s) => s.auto.mind.bias;
export const nextBoss = (s) => Math.ceil(Math.max(1, s.retry?.floor || s.runBest) / EVERY) * EVERY;
/** The next bosses, with our chance against each as strong as we are now. */
export function road(sim, n = 8) { const s = sim.s, from = nextBoss(s); return Array.from({ length: n }, (_, i) => { const f = from + i * EVERY, b = bossFor(f), p = forecast(sim.st, f, true); return { floor: f, name: b.name, el: b.el, art: b.art, color: b.color, chance: odds(p.margin + bias(s)), lack: p.life < p.hurt ? 'life' : 'damage' }; }); }
/** The first boss that would stop us for good: it, and two of the three after it, are too strong. */
export function wall(sim) {
  const s = sim.s; let f = nextBoss(s); const ok = (x) => forecast(sim.st, x, true).margin + bias(s) >= -0.02; for (let i = 0; i < 400; i++, f += EVERY) if (!ok(f) && [1, 2, 3].filter((k) => !ok(f + k * EVERY)).length >= 2) break; const b = bossFor(f); return { floor: f, name: b.name, el: b.el, chance: odds(forecast(sim.st, f, true).margin + bias(s)) };
}
/** How many floors a gain is worth: enemies grow by a fixed share per floor down here. */
const steep = (f) => Math.max(1e-6, D(curve(CURVE.enemyHp, f + 49)).div(curve(CURVE.enemyHp, f - 1)).log10() / 50);
function paper(sim, change, undo) { change(); let st; try { st = derive(sim.s); } finally { undo(); } const raw = derive(sim.s); st.atk = st.atk.mul(sim.st.atk.div(raw.atk)); st.hp = st.hp.mul(sim.st.hp.div(raw.hp)); return st; }
/** Try something out. Returns how many more floors it would carry us, against the boss in the way. */
export function whatIf(sim, change, undo) { const f = nextBoss(sim.s), now = forecast(sim.st, f, true), then = forecast(paper(sim, change, undo), f, true); return { floors: Math.max(-999, Math.min(9999, (then.margin - now.margin) / steep(f))), before: odds(now.margin + bias(sim.s)), after: odds(then.margin + bias(sim.s)) }; }

/** Everything that would make a difference, best first: { id, label, floors, act } */
export function helps(sim) {
  const s = sim.s, out = [], add = (id, label, r, act, note) => { if (r.floors >= 0.5) out.push({ id, label, floors: Math.round(r.floors), before: r.before, after: r.after, act, note }); };
  for (const k of SLOT_KEYS) if (s.equipped[k]) { const n = Math.max(10, Math.round(s.forge[k] / 40) * 10); add(`forge:${k}`, `Forge ${SLOTS[k].name.toLowerCase()} ${n} more times`, whatIf(sim, () => { s.forge[k] += n; }, () => { s.forge[k] -= n; }), ['forge', {}]); }
  const line = s.heroes.line; if (line.length) { const n = Math.max(10, Math.round(Math.min(...line.map((id) => s.heroes.own[id].lv)) / 40) * 10); add('squad', `Level the whole squad by ${n}`, whatIf(sim, () => { for (const id of line) s.heroes.own[id].lv += n; }, () => { for (const id of line) s.heroes.own[id].lv -= n; }), ['squad', {}]); }
  for (const k of ['weapon', 'class']) { const e = s.grind.enh[k], t = e?.on || Grind.suggest(sim, k), had = !!e; const E = had ? e : { on: t, lv: {} }; add(`enh:${k}`, `Enhance ${ENH[k][0].toLowerCase()} with ${TYPES[t].name}, five levels`, whatIf(sim, () => { s.grind.enh[k] = E; E.lv[t] = (E.lv[t] || 0) + 5; }, () => { E.lv[t] -= 5; if (!had) delete s.grind.enh[k]; }), ['grind', { id: `enh:${k}:${t}`, n: 5 }]); }
  const w = bestWeapon(sim); if (w && w.floors >= 1) out.push({ id: 'weapon', label: `Wear ${itemName(w.item)} against this boss`, floors: Math.round(w.floors), before: w.before, after: w.after, act: ['wield', {}] });
  const c = bestClass(sim); if (c && c.floors >= 1) out.push({ id: 'class', label: `Fight as ${c.name}`, floors: Math.round(c.floors), before: c.before, after: c.after, act: ['gear', {}] });
  const g = gain(s); if (g > 0.02) out.push({ id: 'ascend', label: `Ascend for ${fmt(shardGain(s))} Soul Shards`, floors: Math.round(g / steep(Math.max(50, s.runBest))), act: ['ascend', {}], note: 'You start again at floor 1, but climb faster and deeper.' });
  if (pointsLeft(s) > 0) out.push({ id: 'points', label: `Spend ${pointsLeft(s)} skill point${pointsLeft(s) > 1 ? 's' : ''}`, floors: 1, act: ['gear', {}] });
  const one = out.filter((x) => x.id.startsWith('forge:')).sort((a, b) => b.floors - a.floors).slice(0, 2), rest = out.filter((x) => !x.id.startsWith('forge:')); return [...one, ...rest].sort((a, b) => b.floors - a.floors);
}
/** The weapon from the bag that does best against the boss in the way. */
export function bestWeapon(sim) {
  const s = sim.s, now = s.equipped.weapon; if (!now || now.lock) return null; let best = null;
  for (const it of s.inventory.filter((x) => x.slot === 'weapon' && gradeScore(x) >= Math.min(s.auto.pilot?.want?.floor?.weapon || 0, gradeScore(now))).sort((a, b) => b.ilvl - a.ilvl || b.rar - a.rar).slice(0, 14)) { const r = whatIf(sim, () => { s.equipped.weapon = it; }, () => { s.equipped.weapon = now; }); if (!best || r.floors > best.floors) best = { ...r, item: it }; } return best;
}
export function bestClass(sim) { const s = sim.s; let best = null; s.roster.forEach((c, i) => { const r = whatIf(sim, () => switchClass(s, i), () => switchClass(s, i)); if (!best || r.floors > best.floors) best = { ...r, i, name: classFor(c).name, grade: gradeOf(c.score).text }; }); return best; }

/* ---------- A plan for the hours to come ---------- */
/** Steps in the order they make sense, each with its reason: { t, why, order } */
export function dayPlan(sim, hours = 8) {
  const s = sim.s, out = [], left = Grind.quests(s, false).filter((q) => !q.done && !q.ready), w = wall(sim), grow = helps(sim).filter((h) => h.id !== 'ascend')[0], dry = Date.now() >= s.altar.freeAt;
  if (left.length) out.push({ t: `Finish ${left.length} daily quest${left.length > 1 ? 's' : ''}`, why: 'They earn seals for the special classes, and are gone at midnight.', order: { i: 'dailies' } });
  if (canAscend(s) && ripe(sim)) out.push({ t: `Ascend for ${fmt(shardGain(s))} Soul Shards`, why: 'This run has slowed down, and a fresh start climbs faster.', order: { i: 'ascend' } });
  else out.push({ t: `Climb to floor ${fmt(Math.max(w.floor - EVERY, s.runBest))}`, why: `Up to there the numbers say we win. ${w.name} on floor ${fmt(w.floor)} is the next real wall.`, order: { i: 'push', floor: Math.max(w.floor - EVERY, s.runBest + EVERY) } });
  if (grow?.id.startsWith('enh:')) out.push({ t: grow.label, why: `Worth about ${grow.floors} floors. I hunt for the materials.`, order: { i: 'grind', id: grow.act[1].id, n: 5 } });
  if (hours >= 3) { const k = ['fishing', 'mining', 'farm'].map((m) => [m, s[m].n || 0]).sort((a, b) => a[1] - b[1])[0][0]; out.push({ t: { fishing: 'Fish for 30 minutes', mining: 'Mine for 30 minutes', farm: 'Work in the garden for 30 minutes' }[k], why: 'You have done the least of it so far, and early levels come quickly.', order: { i: { fishing: 'fish', mining: 'mine', farm: 'garden' }[k], sec: 1800 } }); }
  if (s.auto.contest === false && hours >= 1) out.push({ t: 'Try the weekly dungeon', why: 'Three minutes, and the best try of the week counts.', order: { i: 'dungeon' } });
  if (dry) out.push({ t: 'Take the free class roll', why: 'It is free once a day.', order: { i: 'class' } });
  out.push({ t: 'Keep climbing', why: 'For the rest of the time I climb, forge and level where it helps most.', order: { i: 'push' } }); return out.slice(0, 6);
}

/* ---------- In words ---------- */
const floors = (n) => `${fmt(D(n))} floor${n === 1 ? '' : 's'}`;
export const SAY = {
  helps(sim) { const l = helps(sim).slice(0, 4); if (!l.length) return { t: 'Nothing we own right now would change much. New gear, heroes and levels come while we climb.' }; const f = nextBoss(sim.s); return { t: `I tried everything on paper against ${bossFor(f).name}, floor ${fmt(f)}. What helps most:\n${l.map((x) => `\u2022 ${x.label}: about ${floors(x.floors)} deeper${x.after && x.after - x.before >= 3 ? `, ${x.before}% \u2192 ${x.after}%` : ''}`).join('\n')}`, c: l.filter((x) => x.act[0] !== 'forge' && x.act[0] !== 'squad').slice(0, 3).map((x) => [x.label, ...x.act]) }; },
  road(sim) { const l = road(sim, 5), w = wall(sim), s = sim.s; return { t: `${w.floor > l[0].floor ? `As strong as we are now, I see us winning up to floor ${fmt(w.floor - EVERY)}. The wall is ${w.name} on floor ${fmt(w.floor)}.` : `${w.name} on floor ${fmt(w.floor)} is the wall right now. I give us ${w.chance}%.`}\n${l.map((b) => `\u2022 Floor ${fmt(b.floor)}, ${b.name}: ${b.chance}%`).join('\n')}${canAscend(s) && gain(s) > 0.3 ? `\nAscending first would carry us about ${floors(Math.round(gain(s) / steep(s.runBest)))} further.` : ''}`, c: [['What would help most?', 'helps', {}]] }; },
  plan(sim, a = {}) { const l = dayPlan(sim, a.sec ? a.sec / 3600 : 8); return { t: `Here is my plan${a.sec ? ` for ${Math.round(a.sec / 360) / 10} hours` : ''}:\n${l.map((x, i) => `${i + 1}. ${x.t}. ${x.why}`).join('\n')}`, c: [['Do it', 'doplan', a.sec ? { sec: a.sec } : {}]] }; },
  weapon(sim) { const s = sim.s, b = bestWeapon(sim), f = nextBoss(s), B = bossFor(f), beats = Object.entries(ELEMENTS).find(([, e]) => e.beats === B.el)?.[1].name; return !b || b.floors < 0.5 ? { t: `The one you hold, ${itemName(s.equipped.weapon)}, is the best we have against ${B.name}.${beats ? ` A strong ${beats} weapon would be even better.` : ''}` } : { t: `Against ${B.name} on floor ${fmt(f)} I would take ${itemName(b.item)}: about ${floors(Math.round(b.floors))} deeper than with the one you hold.`, c: [['Wear it', 'wield', {}]] }; },
  best(sim) { const c = bestClass(sim), f = nextBoss(sim.s); return !c || c.floors < 0.5 ? { t: `${classFor(sim.s.cls).name} is our best class against ${bossFor(f).name}. I tried every class we own.` } : { t: `Against ${bossFor(f).name} the best class we own is ${c.name}, grade ${c.grade}: about ${floors(Math.round(c.floors))} deeper than now.`, c: [['Find the best set-up', 'gear', {}]] }; },
  whatif(sim, a) {
    const s = sim.s, t = a.t || ''; if (/ascen|prestige|reset/.test(t)) { if (!canAscend(s)) return { t: `We cannot ascend yet. That opens at floor 50, and this run got to ${fmt(s.runBest)}.` }; const g = gain(s); return { t: `We would start at floor 1 with ${fmt(shardGain(s))} more Soul Shards, about ${fmt(10 ** g)} times as strong, which is worth about ${floors(Math.round(g / steep(s.runBest)))}. Weapons, enhancements, heroes, relics and gems stay. Gold, armour and levels go.`, c: [['Ascend now', 'ascend', {}]] }; }
    const n = Math.min(500, a.n || 10), slot = SLOT_KEYS.find((k) => t.includes(k)) || (/\b(?:sword|blade)\b/.test(t) ? 'weapon' : ''); if (/forg|upgrade/.test(t)) { const k = slot || 'weapon', r = whatIf(sim, () => { s.forge[k] += n; }, () => { s.forge[k] -= n; }); return { t: `${n} more forge levels on ${SLOTS[k].name.toLowerCase()} would carry us about ${floors(Math.max(0, Math.round(r.floors)))} deeper. Against the next boss: ${r.before}% now, ${r.after}% then.` }; }
    if (/hero|squad|level/.test(t) && s.heroes.line.length) { const L = s.heroes.line, r = whatIf(sim, () => { for (const id of L) s.heroes.own[id].lv += n; }, () => { for (const id of L) s.heroes.own[id].lv -= n; }); return { t: `${n} more levels for the whole squad would carry us about ${floors(Math.max(0, Math.round(r.floors)))} deeper. Against the next boss: ${r.before}% now, ${r.after}% then.` }; }
    if (/enhanc|might|fortune|arcane|tempest|guardian|mender/.test(t)) { const k = slot in ENH ? slot : /class/.test(t) ? 'class' : 'weapon', y = Object.keys(TYPES).find((x) => t.includes(x)) || s.grind.enh[k]?.on || Grind.suggest(sim, k), had = s.grind.enh[k], E = had || { on: y, lv: {} }, on = E.on, r = whatIf(sim, () => { s.grind.enh[k] = E; E.on = y; E.lv[y] = (E.lv[y] || 0) + n; }, () => { E.on = on; E.lv[y] -= n; if (!E.lv[y]) delete E.lv[y]; if (!had) delete s.grind.enh[k]; }); return { t: `${n} more levels of ${TYPES[y].name} on ${ENH[k][0].toLowerCase()} would carry us about ${floors(Math.max(0, Math.round(r.floors)))} deeper. Against the next boss: ${r.before}% now, ${r.after}% then.`, c: [['Work toward it', 'grind', { id: `enh:${k}:${y}`, n }]] }; }
    return null;
  },
};
