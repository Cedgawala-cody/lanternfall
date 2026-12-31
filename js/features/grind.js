/* grind.js - collects materials, counts the daily and weekly quests, makes things, and hunts for what is missing.
   hunt     { area, boss, by } : stay in one area until told otherwise. by: 'you', or the goal it belongs to.
   A goal is anything with a recipe. toward() works out what is missing all the way down, hunts for it, makes the parts, then the thing. */
import { MATS, PARTS, FINDS, HEIRLOOMS, WORKS, LEGENDS, LINES, PAY, DROP, CLASS_SEALS, FINAL, AREAS, areaOf, halfOf, timesCost, growth, QUEST_TEXT, TYPES, ENH, enhId, enhOf, enhCost } from '../config/grind.js';
import { derive, rating } from '../engine/stats.js';
import { ELEMENTS, BIOMES, FLOORS_PER_BIOME, COMBAT } from '../config/balance.js';
import { SPECIAL, classFor } from '../config/classes.js';
import { grantClass } from '../engine/kit.js';
import { JOBS } from './craft.js';
import { forecast } from './mind.js';
import { int, num, map, dayOf, weekOf, str } from './clean.js';

export const COUNT = { fish: (s) => s.stats.fish, mined: (s) => s.mining.n, bosses: (s) => s.stats.bosses, elites: (s) => s.stats.elites, contracts: (s) => s.quests.done };
export const count = (s, k) => (k.startsWith('el:') ? s.tally.el[k.slice(3)] || 0 : COUNT[k](s));
export const KEYS = Object.keys(LINES), LATE = 40 * 60;                    // seconds of play it tries one quest a day before it goes on
export const fresh = () => ({ mat: {}, seal: {}, crest: 0, marks: 0, own: {}, enh: {}, finds: {}, dry: {}, day: 0, week: 0, from: {}, wfrom: {}, done: {}, wdone: {}, hunt: null, spent: {}, days: 0, auto: 0 });
const known = (k) => MATS[k] || PARTS[k] || WORKS[k];
export function clean(raw) {
  const d = fresh(); if (!raw || typeof raw !== 'object') return d; const n = (v) => int(v), nums = (o, ok) => map(o, ok, n), q = (k) => k in LINES;
  const h = raw.hunt; return { mat: nums(raw.mat, known), seal: nums(raw.seal, q), crest: n(raw.crest), marks: n(raw.marks), own: map(raw.own, (k) => HEIRLOOMS[k] || LEGENDS[k], (v) => int(v, 1, 1, 9999)), enh: map(raw.enh, (k) => k in ENH, (e) => ({ on: e?.on in TYPES ? e.on : 'might', lv: map(e?.lv, (t) => t in TYPES, (v) => int(v, 0, 0, 9999)) })), finds: nums(raw.finds, (k) => FINDS[k]), dry: nums(raw.dry, (k) => FINDS[k]),
    day: n(raw.day), week: n(raw.week), from: nums(raw.from, q), wfrom: nums(raw.wfrom, q), done: nums(raw.done, q), wdone: nums(raw.wdone, q), spent: map(raw.spent, () => true, (v) => num(v, 0)), days: n(raw.days), auto: n(raw.auto),
    hunt: h && AREAS.includes(h.area) ? { area: h.area, ...(h.boss === 0 || h.boss === 1 ? { boss: h.boss } : {}), by: str(h.by, 30) || 'you' } : null };
}

/* ---------- Daily and weekly quests ---------- */
/** While catching up, "now" is the moment that is being played, so every day away has its own quests. */
export const clock = (sim) => Date.now() - (sim?.ago || 0) * 1000;
function open(s, week) { const G = s.grind; for (const k of KEYS) G[week ? 'wfrom' : 'from'][k] = count(s, LINES[k][week ? 'week' : 'day'][0]); G[week ? 'wdone' : 'done'] = {}; }
/** Starts a new day or week when it is time. Whatever was finished but not collected is collected first. */
export function turn(sim, now = clock(sim)) {
  const s = sim.s, G = s.grind, d = dayOf(now), w = weekOf(now); let any = false;
  if (d > G.day || G.day > dayOf() + 1) { if (G.day && d > G.day) claimAll(sim, false); G.day = d; G.spent = {}; open(s, false); any = true; }
  if (w > G.week || G.week > weekOf() + 1) { if (G.week && w > G.week) claimAll(sim, true); G.week = w; open(s, true); any = true; } return any;
}
export function quest(s, k, week) {
  const L = LINES[k], [kind, goal] = L[week ? 'week' : 'day'], G = s.grind, got = Math.max(0, count(s, kind) - (G[week ? 'wfrom' : 'from'][k] ?? count(s, kind))), done = !!G[week ? 'wdone' : 'done'][k];
  return { k, week, kind, goal, got: done ? goal : Math.min(goal, got), done, ready: !done && got >= goal, name: L[week ? 'weekName' : 'dayName'], text: QUEST_TEXT[kind].replace('#', goal.toLocaleString('en-US')), seals: week ? PAY.weekSeals : PAY.daySeals, seal: L.seal, gems: week ? PAY.weekGems : PAY.gems, area: L.area };
}
export const quests = (s, week) => KEYS.map((k) => quest(s, k, week));
const give = (o, k, n) => { o[k] = (o[k] || 0) + n; };
export function claim(sim, k, week) {
  const s = sim.s, G = s.grind, q = quest(s, k, week); if (!q.ready) return null; G[week ? 'wdone' : 'done'][k] = 1; give(G.seal, k, q.seals); s.gems += q.gems; const x = week ? 4 : 1; give(G.mat, `${q.area}_a`, PAY.common * x); give(G.mat, `${q.area}_b`, PAY.rare * x); if (week) G.crest += PAY.crest;
  if (!week && KEYS.every((j) => G.done[j])) { G.marks++; G.days++; q.mark = true; } return q;
}
export const claimAll = (sim, week) => KEYS.map((k) => claim(sim, k, week)).filter(Boolean);
export const ready = (s) => quests(s, false).filter((q) => q.ready).length + quests(s, true).filter((q) => q.ready).length;

/* ---------- Drops ---------- */
export function drops(sim, e, area) {
  const s = sim.s, G = s.grind, here = G.hunt?.area === area, x = (here ? DROP.hunt : 1) * (sim.event?.loot || 1), r = sim.rng; let n = DROP.a * x * (e.boss ? 4 : e.elite ? 3 : 1); n = Math.floor(n) + (r() < n % 1 ? 1 : 0); if (n) give(G.mat, `${area}_a`, n);
  if (r() < Math.min(1, e.boss ? DROP.bBoss * x : e.elite ? DROP.bElite * x : DROP.bAny * x)) give(G.mat, `${area}_b`, 1);
  if (!e.boss) return null; const id = `${area}${halfOf(s.floor)}`; give(G.dry, id, 1); if (r() >= DROP.find && G.dry[id] < DROP.pity) return null; const tries = G.dry[id]; G.dry[id] = 0; give(G.finds, id, 1); return { id, tries, ...FINDS[id] };
}

/* ---------- Recipes ---------- */
export const kindOf = (id) => (enhOf(id) ? 'enh' : PARTS[id] ? 'part' : WORKS[id] ? 'work' : HEIRLOOMS[id] ? 'heir' : LEGENDS[id] ? 'legend' : LINES[id] || id === FINAL.key ? 'class' : MATS[id] ? 'mat' : FINDS[id] ? 'find' : null);
export const nameOf = (id) => (enhOf(id) ? `${ENH[enhOf(id).slot][0]} enhancement: ${TYPES[enhOf(id).type].name}` : id[0] === '#' ? JOBS[id.slice(1)].mat : id === '@crest' ? 'Weekly Crest' : id === '@mark' ? 'Day Mark' : id[0] === '*' ? LINES[id.slice(1)].seal : kindOf(id) === 'class' ? classFor(SPECIAL[id]).name : (known(id) || HEIRLOOMS[id] || LEGENDS[id] || FINDS[id]).name);
export const have = (s, id) => (id[0] === '#' ? Math.floor(s.craft.mat[id.slice(1)]) : id === '@crest' ? s.grind.crest : id === '@mark' ? s.grind.marks : id[0] === '*' ? s.grind.seal[id.slice(1)] || 0 : FINDS[id] ? s.grind.finds[id] || 0 : s.grind.mat[id] || 0);
const take = (s, id, n) => { if (id[0] === '#') s.craft.mat[id.slice(1)] -= n; else if (id === '@crest') s.grind.crest -= n; else if (id === '@mark') s.grind.marks -= n; else if (id[0] === '*') s.grind.seal[id.slice(1)] -= n; else s.grind.mat[id] -= n; };
export const classOwned = (s, k) => [s.cls, ...s.roster].find((c) => c.seed === SPECIAL[k].seed);
export const classRank = (s, k) => { const c = classOwned(s, k); return c ? 1 + Math.max(0, Math.round((c.score - SPECIAL[k].score) / 0.2)) : 0; };
export const enhLevel = (s, slot, type) => s.grind.enh[slot]?.lv[type] || 0;
export const levelOf = (s, id) => (enhOf(id) ? enhLevel(s, enhOf(id).slot, enhOf(id).type) : kindOf(id) === 'class' ? classRank(s, id) : s.grind.own[id] || 0);
/** What making it (or its next level) uses up. */
export function costOf(s, id) {
  const lv = levelOf(s, id); switch (kindOf(id)) {
    case 'enh': return enhCost(enhOf(id).slot, enhOf(id).type, lv);
    case 'part': return PARTS[id].cost; case 'work': return WORKS[id].cost; case 'heir': return timesCost(HEIRLOOMS[id].cost, growth(lv)); case 'legend': return timesCost(LEGENDS[id].cost, lv ? 0.2 * growth(lv, 0.25) : 1);
    case 'class': return id === FINAL.key ? { '@mark': lv ? Math.ceil(10 * growth(lv, 0.25)) : FINAL.marks, alloy: lv ? 1 : 10, cloth: lv ? 1 : 10, wick: lv ? 1 : 10 } : { [`*${id}`]: Math.ceil(lv ? 12 * growth(lv, 0.25) : CLASS_SEALS), ...(lv ? timesCost(LINES[id].cost, 0.4 * growth(lv, 0.25)) : LINES[id].cost) }; } return {};
}
/** Conditions that are not used up: [[words, met]]. */
export function wants(s, id) {
  const l = LEGENDS[id]; if (l && !levelOf(s, id)) return [...Object.entries(l.need).map(([k, n]) => [`${HEIRLOOMS[k].name}, level ${n}`, levelOf(s, k) >= n, k, n]), ...l.finds.map((k) => [FINDS[k].name, have(s, k) > 0, k, 1])];
  if (id === FINAL.key && !levelOf(s, id)) return [...Object.keys(LEGENDS).map((k) => [LEGENDS[k].name, levelOf(s, k) > 0, k, 1]), ...KEYS.map((k) => [`${nameOf(k)}, rank ${FINAL.rank}`, classRank(s, k) >= FINAL.rank, k, FINAL.rank])]; return [];
}
/** Not to be made by anyone who was not given it. */
export const locked = (s, id) => !!HEIRLOOMS[id]?.gift && !levelOf(s, id);
export const canMake = (s, id) => !!kindOf(id) && !locked(s, id) && !['mat', 'find'].includes(kindOf(id)) && Object.entries(costOf(s, id)).every(([k, n]) => have(s, k) >= n) && wants(s, id).every((w) => w[1]);
/** Makes it once. Returns { id, name, level, first } or null. */
export function make(sim, id) {
  const s = sim.s, G = s.grind; if (!canMake(s, id)) return null; const kind = kindOf(id), was = levelOf(s, id); for (const [k, n] of Object.entries(costOf(s, id))) take(s, k, n); if (kind !== 'enh') s.stats.crafts++;
  if (kind === 'enh') { const { slot, type } = enhOf(id), e = (G.enh[slot] ??= { on: type, lv: {} }); e.on = type; e.lv[type] = was + 1; } else  if (kind === 'part' || kind === 'work') give(G.mat, id, 1);
  else if (kind === 'class') { const c = classOwned(s, id); if (c) c.score = Math.round((c.score + 0.2) * 10) / 10; else if (grantClass(s, id)) sim.bus.emit('newclass', SPECIAL[id]); }
  else { G.own[id] = was + 1; const d = HEIRLOOMS[id] || LEGENDS[id], own = s.looks.own[d.slot]; if (!own.some((x) => x.s === d.look.s && x.x === d.look.x && x.r === d.look.r)) { own.unshift({ ...d.look }); s.looks.worn[d.slot] = { ...d.look }; delete s.looks.dyes[d.slot]; } }
  sim.recompute(); return { id, kind, name: nameOf(id), level: was + 1, first: !was };
}
/** Hands over an heirloom that cannot be made. */
export function gift(sim, id) { const s = sim.s, d = HEIRLOOMS[id], own = s.looks.own[d.slot]; if (s.grind.own[id]) return false; s.grind.own[id] = 1; if (!own.some((x) => x.s === d.look.s && x.x === d.look.x)) own.unshift({ ...d.look }); sim.recompute(); return true; }
/** Everything that is still missing, worked out down to the raw materials: { id: amount }. */
export function missing(s, id, times = 1) {
  const out = {}, left = {}, need = (k, n) => { left[k] ??= have(s, k); const use = Math.min(left[k], n); left[k] -= use; n -= use; if (n <= 0) return; if (PARTS[k] || WORKS[k]) for (const [j, m] of Object.entries(costOf(s, k))) need(j, m * n); else give(out, k, n); };
  if (kindOf(id) === 'mat' || kindOf(id) === 'find') { give(out, id, times); return out; } for (const [k, n] of Object.entries(costOf(s, id))) need(k, n * times); for (const [, ok, k] of wants(s, id)) if (!ok && FINDS[k]) give(out, k, 1); return out;
}

/* ---------- Enhancements ---------- */
export function setType(sim, slot, type) { const e = sim.s.grind.enh[slot]; if (!(e?.lv[type] > 0)) return false; e.on = type; sim.recompute(); return true; }
/** The type that would make us strongest in this slot, tried out on paper. No type goes into more than two slots, so every area's materials find a use. */
export function suggest(sim, slot) {
  const s = sim.s, E = s.grind.enh, was = E[slot]; let best = 'might', top = -Infinity; const used = (t) => Object.keys(E).filter((k) => k !== slot && E[k].on === t && E[k].lv[t] > 0).length; for (const t in TYPES) { if (used(t) >= 2) continue; E[slot] = { on: t, lv: { [t]: Math.max(10, was ? was.lv[was.on] || 0 : 0) } }; const v = rating(derive(s)); if (v > top) { top = v; best = t; } } if (was) E[slot] = was; else delete E[slot]; return best;
}
/** Spends materials on the lowest enhancements. share: how much of what we have one step may take. */
export function enhanceAll(sim, share = 1, most = 200) {
  const s = sim.s; let n = 0; const on = {}, E = s.grind.enh, plan = []; for (const k in ENH) { on[k] = E[k]?.on || suggest(sim, k); if (!E[k]) { E[k] = { on: on[k], lv: { [on[k]]: 1 } }; plan.push(k); } } for (const k of plan) delete E[k];      // planned together, so they do not all pick the same
  for (; n < most; n++) { const l = Object.keys(ENH).map((k) => enhId(k, on[k])).filter((id) => canMake(s, id) && Object.entries(costOf(s, id)).every(([k, c]) => c <= have(s, k) * (ENH[enhOf(id).slot][1] < 1 ? share : Math.min(1, share * 2.5)))).sort((a, b) => levelOf(s, a) / ENH[enhOf(a).slot][1] - levelOf(s, b) / ENH[enhOf(b).slot][1]); if (!l.length || !make(sim, l[0])) break; } return n;
}

/* ---------- Hunting ---------- */
/** The best floor of an area that we can hold. 0 when we have not been there, or not strongly enough. */
export function huntFloor(sim, area, boss) {
  const s = sim.s, top = s.runBest, span = FLOORS_PER_BIOME, round = span * BIOMES.length; let best = 0, v = -Infinity;
  for (let f = top; f > Math.max(0, top - round * 2); f--) {
    if (AREAS[Math.floor((f - 1) / span) % AREAS.length] !== area) continue; const isBoss = f % COMBAT.bossEvery === 0; if (boss === undefined ? isBoss : !isBoss || halfOf(f) !== boss) continue;
    const p = forecast(sim.st, f, isBoss); if (isBoss ? p.margin < 0.05 : p.life < 0.15) continue; const x = -(p.kill + COMBAT.travelTime) + f * 0.004; if (x > v) { v = x; best = f; }
  } return best;
}
export function hunt(sim, area, boss, by = 'you') { const G = sim.s.grind; G.hunt = { area, ...(boss === undefined ? {} : { boss }), by }; sim.huntAt = -1e9; steer(sim); return !!sim.hunting; }
export function stop(sim) { const s = sim.s; if (!s.grind.hunt) return false; s.grind.hunt = null; sim.hunting = 0; s.autoAdvance = true; return true; }
/** Keeps the hero where the hunt is. While the area is still out of reach, climbing goes on. */
export function steer(sim) {
  const s = sim.s, H = s.grind.hunt; if (!H || s.place || sim.trial || sim.duel || sim.raid) return; const t = s.stats.playTime; if (t - (sim.huntAt ?? -1e9) < 120 && t >= sim.huntAt && sim.hunting === s.floor) { s.autoAdvance = false; return; }
  sim.huntAt = t; const f = sim.hunting = huntFloor(sim, H.area, H.boss); if (!f) { s.autoAdvance = true; return; } s.autoAdvance = false; s.retry = null; if (s.floor !== f && sim.phase !== 'down') sim.goTo(f);
}
/** What to hunt for next, for a goal. null: nothing that hunting can bring. */
function target(sim, id) {
  const s = sim.s, m = missing(s, id), l = Object.entries(m).filter(([k]) => MATS[k] || FINDS[k]).map(([k, n]) => { const d = MATS[k] || FINDS[k], b = FINDS[k] ? d.half : undefined; return { k, n, area: d.area, boss: b, floor: huntFloor(sim, d.area, b) }; });
  const now = s.grind.hunt, ok = l.filter((x) => x.floor); return ok.find((x) => now && x.area === now.area && x.boss === now.boss) || ok.sort((a, b) => (a.boss !== undefined) - (b.boss !== undefined) || b.n - a.n)[0] || (l.length ? { ...l[0], wait: true } : null);
}
/** One step toward a goal: { id, n } wanted, { made } so far. Returns 'done', or words for what it is doing. */
export function toward(sim, goal) {
  const s = sim.s, { id } = goal, kind = kindOf(id); if (!kind) return 'done';
  if (kind === 'mat' || kind === 'find') { goal.at ??= have(s, id) + (goal.n || (kind === 'find' ? 1 : 100)); if (have(s, id) >= goal.at) { stop(sim); return 'done'; } }
  else { const want = goal.n || 1; goal.made ??= 0; for (let i = 0; i < 60 && goal.made < want; i++) { if (canMake(s, id)) { const r = make(sim, id); if (!r) break; goal.made++; goal.last = r.level; continue; } if (!underParts(sim, id)) break; } if (goal.made >= want) { stop(sim); return 'done'; } }
  const x = kind === 'mat' || kind === 'find' ? { k: id, area: known(id)?.area || FINDS[id].area, boss: FINDS[id]?.half, floor: 1 } : target(sim, id);
  if (!x) { if (s.grind.hunt) stop(sim); return waits(s, id); }
  const H = s.grind.hunt; if (!H || H.area !== x.area || H.boss !== x.boss) hunt(sim, x.area, x.boss, id); return `${x.wait || !sim.hunting ? 'Climbing toward' : 'Hunting in'} ${areaOf(x.area).name} for ${nameOf(x.k)}`;
}
/** Makes whatever part of a recipe can be made right now. */
function underParts(sim, id) { const s = sim.s; for (const [k, n] of Object.entries(costOf(s, id))) if ((PARTS[k] || WORKS[k]) && have(s, k) < n) { if (canMake(s, k)) return !!make(sim, k); if (underParts(sim, k)) return true; } return false; }
/** What a goal waits for that no hunt can bring. */
export function waits(s, id) {
  const m = missing(s, id), l = Object.entries(m).filter(([k]) => !MATS[k] && !FINDS[k]).map(([k, n]) => `${n.toLocaleString('en-US')} ${nameOf(k)}${n > 1 && !/[^s]s$/.test(nameOf(k)) && /Seal|Crest|Mark/.test(nameOf(k)) ? 's' : ''}`), w = wants(s, id).filter(([, ok, k]) => !ok && !FINDS[k]).map(([t]) => t); return l.length || w.length ? `Waiting for ${[...l, ...w].slice(0, 3).join(', ')}` : 'Almost there';
}

/* ---------- Doing the quests ---------- */
/** The next quest worth working on now, dailies first. Each gets a limited time a day, so climbing is not forgotten. */
export function nextQuest(s) { return [...quests(s, false), ...quests(s, true)].find((q) => !q.done && !q.ready && (s.grind.spent[`${q.week ? 'w' : 'd'}${q.k}`] || 0) < LATE * (q.week ? 0.5 : 1)) || null; }
/** Where a quest is done: 'harbor', 'mine', an area to hunt in, or '' for ordinary climbing. */
export const placeFor = (q) => (q.kind === 'fish' ? 'harbor' : q.kind === 'mined' ? 'mine' : q.kind.startsWith('el:') ? BIOMES.find((b) => b.el === q.kind.slice(3)).id : q.kind === 'elites' ? 'any' : '');
/** Nobody was there to play these days one by one, so they are settled like the ones that were. */
export function skipDays(sim, sec) {
  const s = sim.s, G = s.grind, n = Math.min(7, Math.floor(sec / 86400)); if (n < 1 || !G.auto || G.days < 1) return 0; for (let i = 0; i < n; i++) { for (const k of KEYS) { give(G.seal, k, PAY.daySeals); give(G.mat, `${LINES[k].area}_a`, PAY.common); give(G.mat, `${LINES[k].area}_b`, PAY.rare); s.gems += PAY.gems; } G.marks++; G.days++; } return n;
}
/** Every couple of seconds, whether Autopilot is on or not. */
export function tick(sim) { turn(sim); steer(sim); }
export const elName = (k) => ELEMENTS[k]?.name;
