/* auto-modes.js - Autopilot for fishing, mining, the garden, the kitchen and everything that is played together. */
import * as Fish from './fishing.js';
import * as Mine from './mining.js';
import * as Farm from './farm.js';
import * as L from './league.js';
import * as Pets from './pets.js';

const cheapest = (s, M) => M.TACKLE_KEYS.reduce((a, b) => (M.upCost(s, b) < M.upCost(s, a) ? b : a));
let last = {};
const every = (k, ms) => { const t = Date.now(); if (t - (last[k] || 0) < ms) return false; last[k] = t; return true; };
export function run(g) {
  const { s, sim } = g, a = s.auto, did = [], now = g.together?.time() ?? Date.now(); if (!a.on) return did;
  if (a.tools) for (const M of [Fish, Mine, Farm]) for (let i = 0; i < 12 && M.upgrade(s, cheapest(s, M)); i++);
  if (a.tools && Fish.canOpen(s, s.fishing.open + 1)) { Fish.openWater(s, s.fishing.open + 1); sim.rod = null; did.push(`New water: ${Fish.water(s.fishing.open).name}`); }
  if (a.garden) {
    const F = s.farm; if (F.plots.length < Farm.PLOTS && F.clover > Farm.plotPrice(s) * 1.3) Farm.buyPlot(s);
    for (const x of Farm.stock(s, now).list.filter((o) => o.n > 0).reverse()) { let n = x.n; while (n-- > 0 && F.clover >= x.c.price) { let i = F.plots.indexOf(null); if (i < 0) { i = F.plots.reduce((b, p, q) => (F.plots[b].k <= p.k ? b : q), 0); if (F.plots[i].k >= x.c.i || Farm.times(F.plots[i].mut) > 5) break; } if (!Farm.plant(s, x.c.i, i, now, sim.rng)) break; } }
    for (const p of F.plots) Farm.water(s, p, now); if (!F.auto) F.plots.forEach((_, i) => Farm.pick(sim, i, now));
  }
  if (a.spend && every('spend', 60e3)) for (const [M, purse] of [[Fish, 'pearls'], [Mine, 'quartz'], [Farm, 'clover']]) { const S = M === Fish ? s.fishing : M === Mine ? s.mining : s.farm; for (let i = 0; i < 20; i++) { const k = M.WARE_KEYS.filter((w) => M.wareCost(s, w) <= S[purse] * 0.1).sort((x, y) => M.wareCost(s, y) - M.wareCost(s, x))[0]; if (!k) break; const r = M.buy(sim, k); if (i === 0 && r) did.push(`Bought with ${purse}: ${r}`); } }
  if (a.kitchen && every('kitchen', 30e3)) Farm.DISHES.forEach((d, i) => { if (d[1] !== '*' && !s.buffs.some((b) => b.k === d[1]) && Farm.canCook(s, i)) { const n = Farm.cook(s, i, (k, p, m, w) => sim.gainBuff(k, p, m, w)); if (n) did.push(`Cooked ${n}`); } });
  if (a.maps && s.league.maps > 0 && every('maps', 60e3)) { const got = L.openTreasure(sim); did.push(`Treasure: ${got.join(', ')}`); }
  if (a.breed && every('breed', 60e3)) { const [x, y] = s.pets.own.filter((p) => Pets.levelOf(p) >= Pets.BREED.level).sort((p, q) => q.score - p.score); if (x && y && s.pets.treats >= Pets.breedPrice(s) * 2) { const r = Pets.breed(s, x, y); if (r) did.push(r.rare ? 'Bred a rare egg' : 'Bred an egg'); } }
  const free = !sim.trial && !sim.duel && !sim.raid && !s.paused && !s.place && g.together;
  if (free && sim.want === 'dungeon') { if (g.together.dungeon(true)) { sim.want = null; sim.went = true; } }
  else if (free && (a.bosses || sim.want === 'worldboss') && g.together.bossOn()) { sim.want = null; g.together.joinBoss(); }
  else if (free && a.contest && every('contest', 10 * 60e3)) { const rooms = s.league.best[L.board('dung', s)]; if (!rooms || now - (s.league.dungAt || 0) > 12 * 36e5) g.together.dungeon(true); else if (L.duelsLeft(s, now) > 0) g.cloud?.hub && import('../ui/tabs/online.js').then((m) => m.opponents(g)).then((l) => { if (l.length && !sim.trial && !sim.duel && !sim.raid && !s.place) g.together.duel(l[Math.floor(Math.random() * l.length)], true); }).catch(() => {}); }
  if (did.length) a.did = [...did.map((t) => ({ at: Date.now(), t })), ...a.did].slice(0, 30); return did;
}
