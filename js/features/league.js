/* league.js - everything that happens in months and weeks: the season, the contests, rated duels, the weekly dungeon,
   the world boss everybody fights together, and treasure maps. Rules only; online/hub.js talks to the others.
   s.league = { month, pts, tier, week, best: { board: [value, words] }, owed: [board], duel, duels: [at...], codes, maps, dug, bosses, trades, bids: { auction: { g, t } } } */
import { D, curve } from '../core/bignum.js';
import { CURVE, COMBAT, ELEMENT_KEYS } from '../config/balance.js';
import { bossFor } from '../config/bosses.js';
import { addFound } from '../config/titles.js';
import { int, num, list, map, str, hash, newSeed, picker } from './clean.js';
import { RULES } from './trials.js';
import { addEgg } from './pets.js';

const DAY = 864e5;
export const monthOf = (t) => new Date(t).toISOString().slice(0, 7), weekOf = (t) => Math.floor((t / DAY + 3) / 7);
export const monthEnds = (t) => { const d = new Date(t); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1); }, weekEnds = (t) => ((weekOf(t) + 1) * 7 - 3) * DAY;
const S1 = ['Ember', 'Frost', 'Lantern', 'Thunder', 'Blossom', 'Tide', 'Comet', 'Harvest', 'Hollow', 'Aurora', 'Ash', 'Starlight'], S2 = ['Crown', 'Oath', 'Vigil', 'March', 'Song', 'Wake', 'Promise', 'Trial'];
export const seasonName = (m) => { const [y, n] = m.split('-').map(Number); return `Season of the ${S1[n - 1]} ${S2[hash(y, n) % S2.length]}`; };

/* ---------- Boards. Every one is the same kind of list online. ---------- */
export const CONTESTS = {
  fish: { name: 'Biggest fish', icon: 'fish', text: 'The longest fish caught this week, in any water.', show: (v) => `${v.toFixed(1)} cm` },
  ore:  { name: 'Finest gem', icon: 'quartz', text: 'Rarity counts first, then size.', show: (v) => ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Mythic'][Math.min(5, Math.floor(v / 1000))] + `, ${(v % 1000).toFixed(1)} cm` },
  crop: { name: 'Strangest crop', icon: 'clover', text: 'The crop whose mutations are worth the most.', show: (v) => `\u00d7${v}` },
  dung: { name: 'Weekly dungeon', icon: 'tower', text: 'Rooms cleared in three minutes.', show: (v) => `${Math.floor(v / 1000)} rooms, ${Math.floor(v % 1000 / 10)}%` },
};
export const board = (k, s) => (k === 'season' || k === 'duel' ? `${k}-${s.league.month}` : `${k}-${s.league.week}`);
/** A better result for this week. Returns true when it is your best. */
export function enter(s, k, v, words = '') { const id = board(k, s), old = s.league.best[id]; if (!(v > (old?.[0] || 0))) return false; s.league.best[id] = [Math.round(v * 100) / 100, String(words).slice(0, 24)]; return true; }
/** A new month or week begins: what was good enough waits for its prize. */
export function turn(s, now) {
  const L = s.league, m = monthOf(now), w = weekOf(now), out = {};
  if (L.month !== m) { if (L.month) { out.season = { month: L.month, pts: L.pts, tier: L.tier }; owe(L, `season-${L.month}`); owe(L, `duel-${L.month}`); } L.month = m; L.pts = 0; L.tier = 0; L.duel = Math.round(1000 + (L.duel - 1000) * 0.5); }
  if (L.week !== w) { if (L.week) for (const k in CONTESTS) owe(L, `${k}-${L.week}`); L.week = w; }
  return out;
}
const owe = (L, id) => { if (L.best[id] && !L.owed.includes(id)) L.owed.unshift(id); L.owed.length = Math.min(12, L.owed.length); };
/** Prize for a place on a finished board. place 0 = not among the first fifty. */
export function prize(s, id, place) {
  const big = id.startsWith('season') ? 3 : 1, [gems, comets, name] = place === 1 ? [600, 30, 'Champion'] : place && place <= 3 ? [350, 18, 'Medalist'] : place && place <= 10 ? [200, 9, 'Contender'] : place ? [100, 3, ''] : [40, 0, ''];
  s.league.owed = s.league.owed.filter((x) => x !== id); delete s.league.best[id]; s.gems += gems * big; s.wish.comets += comets * big; const k = id.split('-')[0], what = k === 'season' ? seasonName(id.slice(7)) : k === 'duel' ? 'the Duelists' : CONTESTS[k]?.name || 'the week';
  if (name) title(s, k === 'season' ? `${name}, ${what}` : `${name} of ${{ fish: 'the Big Catch', ore: 'the Finest Gem', crop: 'the Strangest Crop', dung: 'the Dungeon', duel: 'the Duelists' }[k]}`, place === 1 ? 11 : 8); return { id, place, gems: gems * big, comets: comets * big, what };
}
export function title(s, text, r = 8) { addFound(s, { s: newSeed(), r, t: text.slice(0, 32) }); }

/* ---------- The season track: free, thirty steps, then on for ever ---------- */
export const STEPS = 30, needFor = (n) => (n <= STEPS ? Math.round(120 * n ** 1.5) : Math.round(120 * STEPS ** 1.5 + (n - STEPS) * 2500));
export function stepPrize(n) { return n % 10 === 0 && n <= STEPS ? { title: true, gems: 200, comets: 9 } : n > STEPS ? { gems: 80 } : n % 5 === 0 ? { comets: 6, gems: 60 } : [{ gems: 50 }, { treats: 10 }, { comets: 12 }, { gems: 80 }][n % 4]; }
export const prizeText = (p) => [p.title && 'A season title', p.gems && `${p.gems} gems`, p.comets && `${p.comets} Comet Tickets`, p.treats && `${p.treats} Pet Treats`].filter(Boolean).join(', ');
export function earn(s, n) { s.league.pts += n; let up = 0; while (s.league.pts >= needFor(s.league.tier + 1) && up < 500) { s.league.tier++; up++; const p = stepPrize(s.league.tier); s.gems += p.gems || 0; s.wish.comets += p.comets || 0; s.pets.treats += p.treats || 0; if (p.title) title(s, `${['Walker', 'Keeper', 'Legend'][s.league.tier / 10 - 1]}, ${seasonName(s.league.month)}`.replace('Season of the ', ''), 5 + s.league.tier / 10 * 2); } s.league.best[board('season', s)] = [Math.floor(s.league.pts), '']; return up; }

/* ---------- Rated duels against real players ---------- */
export const DUELS = 10;                                                       // a day
export const duelsLeft = (s, now) => { s.league.duels = s.league.duels.filter((t) => t > now - DAY && t <= now + 1000); return DUELS - s.league.duels.length; };
export function duelFoe(sim, p, rng = Math.random) {
  const st = sim.st, mine = Math.log10(Math.max(1, D(sim.power).toNumber() || 1)), my = Number.isFinite(mine) && mine > 0 ? mine : D(sim.power).max(1).log10(), edge = Math.max(0.35, Math.min(2.6, 10 ** ((p.power - my) * 0.3))) * (0.85 + rng() * 0.3);
  return { trial: 'pvp', real: { look: p.look, gear: p.gear || 0, name: p.name }, name: p.name, art: 'skull', color: '#ffffff', el: ELEMENT_KEYS[hash(p.name.length, Math.floor(p.power)) % 6], traits: [], boss: false, elite: false, aspd: 1, regen: 0, critCut: 1, enrage: 0, reward: 0, hp: st.dps.mul(11 * edge), atk: st.hp.mul(((1 / 12) * edge + st.regen / 100 + st.skillHeal + st.burstHeal) / COMBAT.enemyAspd), flat: true };
}
export function duelDone(s, theirs, won, now) { const L = s.league, e = 1 / (1 + 10 ** ((theirs - L.duel) / 400)), d = Math.round(32 * ((won ? 1 : 0) - e)); L.duel = Math.max(100, L.duel + d); L.duels.push(now); L.best[board('duel', s)] = [L.duel, '']; const gems = won ? 15 : 0; s.gems += gems; return { d, gems, rating: L.duel }; }

/* ---------- The weekly dungeon: the same rooms for everybody ---------- */
export const DUNG = { seconds: 180 }, dungFloor = (n) => Math.round(1 + n * 3 + n ** 1.8);
export function dungFoe(week, n) { const f = dungFloor(n), ks = Object.keys(RULES), rule = n < 3 ? 'plain' : ks[hash(week, n, 5) % ks.length], b = bossFor(hash(week, n) % 9000 * 5 + 65); return { trial: 'dung', rule, boss: true, elite: false, name: b.name, art: b.art, color: b.color, deco: b.deco, el: b.el, traits: [], aspd: 1, regen: 0, critCut: 1, enrage: 0, reward: 0, time: 1e9, hp: curve(CURVE.enemyHp, f - 1).mul(COMBAT.bossHp * 0.5), atk: curve(CURVE.enemyAtk, f - 1).mul(1.2) }; }
export const dungName = (w) => { const { pick } = picker(hash(w, 21)); return `The ${pick(['Sunken', 'Burning', 'Paper', 'Silent', 'Upside-Down', 'Clockwork', 'Hungry', 'Frozen'])} ${pick(['Archive', 'Crypt', 'Kitchen', 'Observatory', 'Aqueduct', 'Theatre', 'Prison', 'Garden'])}`; };

/* ---------- Treasure maps, found while fishing, digging and gardening ---------- */
export const mapFor = (lv) => { const { pick } = picker(hash(lv, 404)); return { name: `Map to the ${pick(['Weeping', 'Crooked', 'Drowned', 'Laughing', 'Seventh', 'Nameless', 'Golden', 'Buried'])} ${pick(['Oak', 'Tower', 'Well', 'Bridge', 'Island', 'Lighthouse', 'Chapel', 'Mill'])}` }; };
export function findMap(s, chance, rng = Math.random) { if (s.league.maps >= 20 || rng() >= chance) return false; s.league.maps++; return true; }
export function mapFoe(sim) { const n = sim.s.league.dug + 1, b = bossFor(hash(n, 33) % 9000 * 5 + 65); return { trial: 'map', boss: true, elite: false, name: b.name, art: b.art, color: b.color, deco: { ...b.deco, crown: 'gold', aura: true }, el: b.el, traits: [], aspd: 0.8, regen: 0, critCut: 1, enrage: 0, reward: 0, time: 60, hp: sim.st.dps.mul(sim.st.boss * 26), atk: sim.st.hp.mul(0.03) }; }
export function openTreasure(sim, rng = Math.random) { const s = sim.s, L = s.league; L.maps = Math.max(0, L.maps - 1); L.dug++; const gems = 60 + Math.min(240, L.dug * 6); s.gems += gems; const got = [`${gems} gems`, sim.giveGear(s.bestFloor + 5, 3)]; if (rng() < 0.4) { s.wish.comets += 6; got.push('6 Comet Tickets'); } if (rng() < 0.25) { s.wish.comets += 12; got.push('12 more Comet Tickets'); } if (rng() < 0.2 && addEgg(s, 5 + rng() * 3, rng)) got.push('an egg'); sim.addGold(curve(CURVE.gold, Math.max(1, s.runBest) - 1).mul(400)); return got; }

/* ---------- The world boss: at ten and at forty past every hour, for eight minutes, for everybody at once ---------- */
export const BOSS = { every: 30 * 60e3, shift: 10 * 60e3, lasts: 8 * 60e3, each: 260 };
export function bossAt(now, byHand = null) { if (byHand && now >= byHand.from - 5000 && now < byHand.until) return { id: `h${Math.floor(byHand.from / 1000)}`, from: byHand.from, until: byHand.until, byHand: true }; const n = Math.floor((now - BOSS.shift) / BOSS.every), from = n * BOSS.every + BOSS.shift; return now < from + BOSS.lasts ? { id: String(n), from, until: from + BOSS.lasts } : null; }
export const nextBoss = (now) => { const n = Math.floor((now - BOSS.shift) / BOSS.every) + 1; return { id: String(n), from: n * BOSS.every + BOSS.shift }; };
export function bossOf(id) { const k = hash(...[...String(id)].map((c) => c.charCodeAt(0))), b = bossFor(k % 9000 * 5 + 205), { pick } = picker(k); return { trial: 'everyone', boss: true, elite: false, traits: [], aspd: 0.8, regen: 0, critCut: 1, enrage: 0, reward: 0, time: 1e9, art: b.art, color: b.color, el: b.el, name: b.name, deco: { ...b.deco, k: 1.9, hue: k % 360, crown: pick(['spikes', 'gold', 'halo']), horns: true, aura: true } }; }
/** hits: { uid: { n, v } }. What is left, and who did what. */
export function tally(hits) { const l = Object.entries(hits || {}).map(([uid, h]) => ({ uid, name: h.n, v: h.v })).filter((h) => h.v > 0).sort((a, b) => b.v - a.v), sum = l.reduce((n, h) => n + h.v, 0), full = BOSS.each * Math.max(1, l.length); return { list: l, sum, full, left: Math.max(0, 1 - sum / full), dead: l.length > 0 && sum >= full }; }
export function bossPrize(sim, place, won, v, rng = Math.random) { const s = sim.s, gems = Math.round((won ? 90 : 35) * Math.min(1, 0.4 + v / 150) * (place === 1 ? 2 : place <= 3 ? 1.5 : 1)), comets = won ? (place <= 3 ? 6 : 3) : 0; s.gems += gems; s.wish.comets += comets; if (won) s.league.bosses++; const got = [`${gems} gems`, comets && `${comets} Comet Ticket${comets > 1 ? 's' : ''}`].filter(Boolean); if (won && rng() < 0.3) { if (addEgg(s, 5 + rng() * 3, rng)) got.push('an egg'); } if (won) got.push(sim.giveGear(s.bestFloor + 4, 3)); return got; }

export const fresh = () => ({ month: '', pts: 0, tier: 0, week: 0, best: {}, owed: [], duel: 1000, duels: [], codes: [], maps: 0, dug: 0, bosses: 0, boss: '', dungAt: 0, trades: [], bids: {}, visits: {}, clan: '', listed: false, crest: '' });
export function clean(raw) {
  const f = fresh(); if (!raw || typeof raw !== 'object') return f; const id = (x) => typeof x === 'string' && /^[a-z]{3,6}-[\d-]{4,7}$/.test(x) && x;
  return { month: /^\d{4}-\d\d$/.test(raw.month) ? raw.month : '', pts: num(raw.pts, 0, 0, 1e12), tier: int(raw.tier, 0, 0, 1e6), week: int(raw.week), best: map(raw.best, (k) => id(k), (v) => (Array.isArray(v) && Number.isFinite(v[0]) ? [num(v[0]), str(v[1], 24)] : null)), owed: list(raw.owed, id, 12), duel: int(raw.duel, 1000, 100, 9999), duels: list(raw.duels, (t) => Number.isFinite(t) && t, 20), codes: list(raw.codes, (c) => typeof c === 'string' && c.slice(0, 20), 300), maps: int(raw.maps, 0, 0, 20), dug: int(raw.dug), bosses: int(raw.bosses), boss: str(raw.boss, 16), dungAt: num(raw.dungAt), trades: list(raw.trades, (c) => typeof c === 'string' && c.slice(0, 24), 200), bids: map(raw.bids, (k) => /^[\w-]{1,40}$/.test(k), (v) => (v && num(v.g) > 0 ? { g: num(v.g, 0, 0, 1e9), t: str(v.t, 60) } : null)), visits: map(raw.visits, (k) => /^[\w-]{1,128}$/.test(k), (v) => num(v)), clan: str(raw.clan, 24), listed: raw.listed === true, crest: str(raw.crest, 24) };
}
