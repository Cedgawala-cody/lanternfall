/* heroes.js - the squad. Heroes come from banners, are levelled with gold and fight by themselves.
   A hero is only an id: h<stars>-<seed>. Name, face, element, role and burst all grow from the
   seed, so new ones never run out. */
import { D, Decimal, curve } from '../core/bignum.js';
import { ELEMENT_KEYS, ELEMENTS } from '../config/balance.js';
import { SHAPES as SKILLS } from '../config/classes.js';
import { lookOf } from '../config/cosmetics.js';
import { int, num, list, map, picker } from './clean.js';

export const HERO_RULES = {
  size: 5, rate: { 3: 0.07, 4: 0.13, 5: 0.27 },           // damage per second as a share of your attack
  level: { base: 35, growth: 1.13 }, perLevel: 1.013, every: 25, jump: 1.2,   // gold per level; power per level; a jump every 25 levels
  flame: 0.18, bond: 0.02, bondSeconds: 600,              // flame = duplicate copies, endless
};
export const STAR_COLOR = { 3: '#5aa9ff', 4: '#c08bff', 5: '#ffc94d' };
export const ROLES = {
  blade:  { name: 'Blade',   text: 'steady damage',              rate: 1.2, burst: 1,   fx: { atkPct: 14 } },
  hunter: { name: 'Hunter',  text: 'hunts bosses',               rate: 1.1, burst: 1.1, fx: { boss: 22 } },
  mage:   { name: 'Mage',    text: 'huge bursts',                rate: 0.8, burst: 1.8, fx: { elem: 16 } },
  warden: { name: 'Warden',  text: 'keeps everyone standing',    rate: 0.8, burst: 0.8, fx: { hpPct: 24, defPct: 24 } },
  mender: { name: 'Mender',  text: 'bursts restore life',        rate: 0.7, burst: 0.7, fx: { regen: 1 }, heal: 0.3 },
  herald: { name: 'Herald',  text: 'brings in gold and lessons', rate: 0.8, burst: 0.9, fx: { gold: 28, xp: 20 } },
};
const ROLE_KEYS = Object.keys(ROLES);
const A = ['Ael', 'Bri', 'Cor', 'Dai', 'Eli', 'Fae', 'Gwen', 'Hiro', 'Ily', 'Jun', 'Kael', 'Lio', 'Mira', 'Nao', 'Ory', 'Pell', 'Qui', 'Rae', 'Sei', 'Tam', 'Uma', 'Vey', 'Wren', 'Xan', 'Yori', 'Zeph', 'Ash', 'Lune', 'Mei', 'Sora'];
const B = ['', '', 'na', 'ra', 'ven', 'lis', 'dor', 'mi', 'ko', 'wyn', 'ssa', 'thea', 'rin', 'ion', 'belle', 'ka', 'no', 'reth', 'line', 'zu'];
const T1 = ['Keeper', 'Daughter', 'Last Student', 'Captain', 'Thief', 'Gardener', 'Echo', 'Heir', 'Duelist', 'Choir', 'Cook', 'Astrologer', 'Courier', 'Judge', 'Clockmaker', 'Exile', 'Lighthouse', 'Dancer'];
const T2 = ['of the Ninth Bell', 'of Falling Snow', 'of the Glass Harbor', 'of Unsent Letters', 'of the Long Stair', 'of Midnight Bread', 'of a Kinder War', 'of the Paper Moon', 'of Empty Thrones', 'of the Red Thread', 'of Sleeping Giants', 'of Lost Umbrellas', 'of the Second Sun', 'of Quiet Storms', 'of Borrowed Time', 'of the Drowned Library'];
const LINES = ['You kept the light on. That is why I found you.', 'I only have three rules. I have already broken two for you.', 'Do not worry. Falling is my best subject.', 'Is this the part where we become friends? Good. I practised.', 'My blade is patient. I am not.', 'I brought tea. It may be on fire.', 'If we get lost, act like we meant to.', 'The stars said tomorrow. I came early.', 'I was promised monsters and a decent lunch.', 'Stand behind me. Or beside me. Beside is nicer.', 'I have forgotten my name twice. Yours, never.', 'Everything ends. Let us make this end late.', 'Quiet please. I am being mysterious.', 'I do not lose. I collect interesting delays.'];
const BURST = { fire: ['Sunset Encore', 'Ashfall Waltz', 'Hearth of Ruin'], venom: ['Garden of Teeth', 'Nightshade Letter', 'Verdant Verdict'], storm: ['Thunder\u2019s Homework', 'Skybreak Overture', 'Nine Bolts Bow'], frost: ['Winter Without End', 'Glass Requiem', 'Snowblind Promise'], light: ['Dawn, Interrupted', 'Lantern Cathedral', 'Ten Thousand Candles'], shadow: ['Eclipse for Two', 'The Quiet Between', 'Midnight Inheritance'] };
const HAIR = ['bob', 'long', 'twin', 'spiky', 'tail', 'waves', 'short', 'buns'];
const hsl = (h, s, l) => `hsl(${Math.round(h)} ${Math.round(s)}% ${Math.round(l)}%)`;
const EL_HUE = { fire: 12, venom: 110, storm: 48, frost: 200, light: 40, shadow: 268 };

const PATTERN = /^h([345])-(\d{1,10})$/, cache = new Map();
export const isHero = (id) => PATTERN.test(id), starsOf = (id) => +id[1];                    // the stars are in the id: no need to draw the whole hero
/** So many heroes can be kept. Beyond that the plainest leave: fewest stars and flames first, never one from the squad. */
export const MOST = 1200;
export function thin(own, line, most = MOST) { const all = Object.keys(own); if (all.length <= most) return 0; const stay = new Set(line), rest = all.filter((id) => !stay.has(id)).sort((a, b) => (own[a].f - own[b].f) || (starsOf(a) - starsOf(b)) || (own[a].bond - own[b].bond)), n = all.length - Math.floor(most * 0.9); for (const id of rest.slice(0, n)) delete own[id]; return Math.min(n, rest.length); }
export const heroId = (stars, seed) => `h${stars}-${seed}`;
export function heroInfo(id) {
  let d = cache.get(id);
  if (d) return d;
  const m = PATTERN.exec(id); if (!m) return null;
  const stars = +m[1], seed = +m[2], { r, pick } = picker(seed ^ 0x2f1b), el = pick(ELEMENT_KEYS), role = pick(ROLE_KEYS), R = ROLES[role];
  const name = pick(A) + pick(B), every = Math.round((1.2 + r() * 1.3) * 10) / 10, cd = 12 + Math.floor(r() * 8), size = { 3: 0.6, 4: 1, 5: 1.7 }[stars], fx = {};
  for (const k in R.fx) fx[k] = Math.round(R.fx[k] * size * 10) / 10;
  const rate = HERO_RULES.rate[stars] * (0.9 + r() * 0.2), tone = r() < 0.6 ? EL_HUE[el] + r() * 40 - 20 : r() * 360, pale = r();
  const hair = { shape: pick(HAIR), c: pale < 0.2 ? hsl(tone, 32, 84) : pale < 0.4 ? hsl(tone, 30, 26) : hsl(tone, 55 + r() * 25, 48 + r() * 18), c2: ELEMENTS[el].color };
  const skin = pick(['#f9dcbd', '#f7d3ad', '#f3c79a', '#e0a878', '#b97a50', '#8a5636']), eye = hsl(r() < 0.5 ? EL_HUE[el] + r() * 60 - 30 : r() * 360, 80, 55), hue = EL_HUE[el] + r() * 80 - 40, dark = r() < 0.5;
  const suit = { c: dark ? hsl(hue, 34, 27) : hsl(hue, 42, 46), c2: stars === 5 ? '#ffd98a' : hsl(hue + 160, 45, 72) }, s = seed >>> 0;
  const look = { hair, skin, eye, weapon: lookOf('weapon', { s, r: stars + 1, f: Math.floor(r() * 3), e: el, n: 1 }), outfit: { ...lookOf('outfit', { s, r: stars, f: Math.floor(r() * 3), n: 1 }), ...suit }, boots: lookOf('boots', { s, r: 3 }), hands: lookOf('hands', { s, r: 3 }), lantern: { shape: 'glow', c: ELEMENTS[el].color },
    back: stars === 5 ? { ...lookOf('back', { s, r: 6, f: r() < 0.65 ? 2 : 0, n: 1 }), c: suit.c, c2: suit.c2 } : null };
  d = { id, stars, seed, name, title: `${pick(T1)} ${pick(T2)}`, el, role, line: pick(LINES), every, hit: rate * R.rate * every, fx, look, heal: R.heal || 0,
    burst: { name: pick(BURST[el]), shape: pick(Object.keys(SKILLS).filter((x) => x !== 'bloom' && x !== 'drain')), el, cd, power: Math.round(rate * R.burst * cd * 0.9 * 100) / 100 } };
  if (cache.size > 6000) { let n = 3000; for (const k of cache.keys()) { cache.delete(k); if (--n <= 0) break; } }
  cache.set(id, d);
  return d;
}

/* ---------- State ---------- */
export const STARTERS = [heroId(4, 11), heroId(3, 7)];
export const fresh = () => ({ own: Object.fromEntries(STARTERS.map((id) => [id, { f: 0, lv: 1, bond: 0 }])), line: [...STARTERS] });
export function clean(raw) {
  if (!raw) return fresh();
  const own = map(raw.own, isHero, (v) => ({ f: int(v?.f), lv: int(v?.lv, 1, 1, 1e6), bond: num(v?.bond) }));
  const line = [...new Set(list(raw.line, (id) => own[id] && id, HERO_RULES.size))]; thin(own, line); return { own, line };
}
export const bondOf = (own) => Math.floor(Math.sqrt(own.bond / HERO_RULES.bondSeconds));
/** Gold levels lift the whole team, you included, so no single part of a build is left behind. In powers of ten. */
const liftLog = (lv) => (lv - 1) * Math.log10(HERO_RULES.perLevel) + Math.floor(lv / HERO_RULES.every) * Math.log10(HERO_RULES.jump);
export const teamLog = (s) => s.heroes.line.reduce((t, id) => t + liftLog(s.heroes.own[id].lv), 0) / HERO_RULES.size;
/** Everything about how strong an owned hero is, apart from gold levels when asked for lasting worth. */
export const lasting = (own) => (1 + own.f * HERO_RULES.flame) * (1 + bondOf(own) * HERO_RULES.bond);
export const levelCost = (lv) => curve(HERO_RULES.level, lv).ceil();
export const FLAMES = ['', 'Burst +50%', 'Passive +50%', 'Burst charges 20% faster', 'Passive doubled', 'Burst +100%', 'Bursts strike twice'];
const flameFx = (f) => ({ burst: (f >= 5 ? 2.5 : f >= 1 ? 1.5 : 1) * (f >= 6 ? 2 : 1), passive: f >= 4 ? 2.5 : f >= 2 ? 1.5 : 1, cd: f >= 3 ? 0.8 : 1 });

/** Team bonuses from the elements standing together. */
export function kindred(line) {
  const n = {}; for (const id of line) { const e = heroInfo(id).el; n[e] = (n[e] || 0) + 1; }
  const out = [], kinds = Object.keys(n);
  for (const e of kinds) if (n[e] >= 2) out.push({ el: e, n: n[e], text: `${n[e]} ${ELEMENTS[e].name}: +${[0, 0, 12, 28, 50, 80][n[e]]}% elemental damage`, fx: { elem: [0, 0, 12, 28, 50, 80][n[e]] } });
  if (kinds.length >= 4) out.push({ el: null, n: kinds.length, text: `${kinds.length} different elements: +25% luck, +15% attack`, fx: { luck: 25, atkPct: 15 } });
  return out;
}
/** What the squad adds to derive(): passive stats, attackers and bursts. boost = skill tree multiplier. */
export function squad(s, boost = 1, charge = 1) {
  const team = teamLog(s), out = { fx: [], fighters: [], bursts: [], lift: Decimal.pow(10, team) };
  for (const id of s.heroes.line) {
    const d = heroInfo(id), own = s.heroes.own[id], f = flameFx(own.f), p = lasting(own) * boost * Math.min(3, Math.max(0.3, 10 ** (liftLog(own.lv) - team)));
    out.fx.push([d.fx, f.passive]);
    out.fighters.push({ id, hero: true, el: d.el, every: d.every, hit: d.hit * p });
    out.bursts.push({ id, name: d.burst.name, shape: d.burst.shape, el: d.el, cd: d.burst.cd * f.cd * charge, hit: d.burst.power * f.burst * p, heal: d.heal });
  }
  for (const k of kindred(s.heroes.line)) out.fx.push([k.fx, 1]);
  return out;
}

/* ---------- Actions ---------- */
export function addHero(s, id) {
  const own = s.heroes.own[id];
  if (own) { own.f++; return { id, isNew: false, flame: own.f }; }
  s.heroes.own[id] = { f: 0, lv: 1, bond: 0 }; if ((s.heroes.n = (s.heroes.n || 0) + 1) % 100 === 0) thin(s.heroes.own, [...s.heroes.line, id]);
  if (s.heroes.line.length < HERO_RULES.size) s.heroes.line.push(id);
  return { id, isNew: true, flame: 0 };
}
export function levelHero(s, id, times = 1) {
  const own = s.heroes.own[id]; let n = 0;
  while (own && n < times) { const c = levelCost(own.lv); if (s.gold.lt(c)) break; s.gold = s.gold.sub(c); own.lv++; n++; }
  return n;
}
/** Raise the lowest fighter again and again until the budget runs out. Newcomers catch up first. */
export function levelSquad(s, share = 1, limit = 400) {
  let purse = s.gold.mul(share), n = 0;
  while (n < limit && s.heroes.line.length) {
    const own = s.heroes.line.map((id) => s.heroes.own[id]).reduce((a, b) => (b.lv < a.lv ? b : a)), c = levelCost(own.lv);
    if (purse.lt(c)) break;
    purse = purse.sub(c); s.gold = s.gold.sub(c); own.lv++; n++;
  }
  return n;
}
/** Lasting worth: used to choose a line-up. Levels are ignored, because gold catches anyone up. */
export const worth = (s, id) => { const d = heroInfo(id); return (d.hit / d.every + d.burst.power / d.burst.cd) * lasting(s.heroes.own[id]) * (1 + d.stars * 0.05); };
export const ranked = (s) => Object.keys(s.heroes.own).map((id) => [id, worth(s, id)]).sort((a, b) => b[1] - a[1]).map(([id]) => id);      // each is weighed once
/** Best five. A newcomer takes over the levels of whoever they replace, so swapping never sets you back. */
export function setLine(s, line) {
  const out = s.heroes.line.filter((id) => !line.includes(id)), fresh_ = line.filter((id) => !s.heroes.line.includes(id));
  fresh_.forEach((id, i) => { const old = out[i] && s.heroes.own[out[i]], me = s.heroes.own[id]; if (old && old.lv > me.lv) [old.lv, me.lv] = [me.lv, old.lv]; });
  s.heroes.line = line.slice(0, HERO_RULES.size);
}
/** The same order, but whoever the player asked for comes first: named ones, then those with enough stars. See equip.js. */
export function chosen(s) { const l = ranked(s), w = s.auto?.pilot?.want; if (!w || !(w.stars || w.pin.length || w.out.length)) return l; const v = (id) => (w.out.includes(id) ? -1 : w.pin.includes(id) ? 2 : w.stars && starsOf(id) >= w.stars ? 1 : 0); return l.map((id, i) => [id, v(id), i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).map(([id]) => id); }
export const wished = (s) => { const w = s.auto?.pilot?.want; return !!w && !!(w.stars || w.pin.length || w.out.length); };
export function bestLine(s) {
  const want = chosen(s).slice(0, HERO_RULES.size), same = want.every((id) => s.heroes.line.includes(id)) && want.length === s.heroes.line.length;
  if (!same) setLine(s, want);
  return !same;
}
export function toggleHero(s, id) { const l = s.heroes.line; if (l.includes(id)) { if (l.length > 1) setLine(s, l.filter((x) => x !== id)); } else setLine(s, l.length >= HERO_RULES.size ? [...l.slice(1), id] : [...l, id]); }
export const resetLevels = (s) => { for (const id in s.heroes.own) s.heroes.own[id].lv = 1; };
