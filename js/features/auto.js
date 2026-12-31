/* auto.js - Autopilot. Every chore in the game, done for you, each with its own switch. */
import { levelSquad, bestLine } from './heroes.js';
import { tend } from './pets.js';
import { tend as saddleUp } from './mounts.js';
import * as More from './auto-more.js';
import { learnAll, sortCards } from './skills.js';
import { TOWER, towerFoe, foresee, clearTower, strike, strikesLeft, worldState, tickets, spendTicket, rivals, arenaChance, arenaResult } from './trials.js';
import { RECIPES, RECIPE_KEYS, costOf, craft } from './craft.js';
import { decorate } from './home.js';
import { claimDaily, dailyReady } from './season.js';
import { tale, claimTale, openTales, giveGift } from './bonds.js';
import { wish, canWish, price } from './wish.js';
import { slotStrongest } from '../engine/gacha.js';
import { claimAll, canAscend, ascend, canTranscend, transcend, emberGain, canBuyNode, nodeCost, buyNode } from '../engine/progress.js';
import { claimQuests } from '../engine/quests.js';
import * as Grind from './grind.js';
import { CONSTELLATION } from '../config/balance.js';
import { num } from './clean.js';
import * as Mind from './mind.js';
import * as Pilot from './pilot.js';
import * as Goals from './goals.js';

/* Each job: name, what it does, on at first?, group. Off at first = spends something you may want to enjoy yourself. */
export const GROUPS = { fight: 'Fighting', grow: 'Gear and squad', call: 'Summoning', world: 'Town and guild', modes: 'Fishing, mining, garden and online', far: 'The long climb' };
export const SWITCHES = {
  trials: ['Fight trials', 'Tower floors you can win, daily boss strikes and arena duels.', true, 'fight'],
  raids:  ['Send out raids', 'Guild and dungeon raids with good odds, as soon as they are ready.', true, 'fight'],
  forge:  ['Forge gear', 'Spends about half your gold on the weakest slot.', true, 'grow'],
  enhance: ['Enhance weapon, class and gear', 'Spends spare materials on the enhancements that help most, never more than a fifth at once. Waits while your pilot collects for something.', true, 'grow'],
  heroes: ['Level the squad', 'Raises whoever is behind, and swaps in stronger heroes.', true, 'grow'],
  slots:  ['Slot relics and companions', 'Always the strongest you own.', true, 'grow'],
  pets:   ['Look after pets', 'Picks who walks and who carries, and hands out treats.', true, 'grow'],
  learn:  ['Learn skills and slot cards', 'Spends skill points evenly and puts in your best cards.', true, 'grow'],
  shops:  ['Go shopping', 'Better gear, tickets, buffs and festival goods for gold. Never with gems.', true, 'grow'],
  gemshop: ['Shop with gems too', 'Better gear from the Quartermaster and the Bazaar, keeping your gem reserve.', false, 'grow'],
  wish:   ['Summon heroes', 'Ten at a time on the first limited banner, with Comet Tickets and gems, keeping your gem reserve.', false, 'call'],
  pulls:  ['Pull relics and companions', 'Ten at a time with Comet Tickets. Never with gems.', false, 'call'],
  stable: ['Call mounts', 'Ten at a time with Comet Tickets. Never with gems.', false, 'call'],
  tidy:   ['Send weak ones home', 'When collections grow large, far weaker relics, companions, pets and mounts leave.', false, 'call'],
  party:  ['Find party members', 'Talks to people in town, buys drinks, and invites whoever is stronger.', true, 'world'],
  town:   ['Eat and draw fortunes', 'Buffs from street food and the shrine, without leaving the stairs.', true, 'world'],
  guild:  ['Run your guild', 'Interviews, events, meetings, rooms and the war map, once you have founded one.', true, 'world'],
  craft:  ['Run the workshop', 'Makes things whenever materials pile up, and decorates the house.', true, 'world'],
  tools:  ['Better rods, picks and soil', 'Spends Curios on tools, and opens new waters.', true, 'modes'],
  garden: ['Tend the garden', 'Buys beds and the best seeds, waters, plants and picks.', true, 'modes'],
  kitchen: ['Cook meals', 'Cooks whenever a boost has run out and the ingredients are there.', true, 'modes'],
  maps:   ['Follow treasure maps', 'Digs up what the maps lead to.', true, 'modes'],
  bosses: ['Join world bosses', 'Joins every world boss while you are on the stairs. It never pulls you out of fishing, mining or the garden.', true, 'modes'],
  contest: ['Duels and the weekly dungeon', 'Fights your daily duels and tries the dungeon twice a day.', false, 'modes'],
  spend:  ['Spend Curios', 'Buys from the three shops whatever costs less than a tenth of your Curios.', false, 'modes'],
  breed:  ['Breed pets', 'Pairs your two best grown pets while treats are plenty.', false, 'modes'],
  dailies: ['Do dailies and weeklies', 'Fishes, digs and hunts for the daily and weekly quests of the earned classes. For Autopilot+.', false, 'far'],
  claim:  ['Collect rewards', 'Quests, dailies, weeklies, milestones, daily gifts and party stories.', true, 'far'],
  cls:    ['Find better classes', 'Takes the free daily roll, and buys a class a full letter better, keeping your gem reserve.', false, 'far'],
  ascend: ['Ascend when stuck', 'When half an hour brings hardly any new floors. Also spends the Soul Shards.', false, 'far'],
  transcend: ['Transcend when stuck', 'The same, one step further: five ascensions and floor 200 become Embers.', false, 'far'],
};
export const fresh = () => ({ on: true, think: true, mind: Mind.fresh(), pilot: Pilot.fresh(), reserve: 5000, did: [], ...Object.fromEntries(Object.entries(SWITCHES).map(([k, v]) => [k, v[2]])) });
export function clean(raw) {
  const d = fresh(); if (!raw) return d;
  for (const k in d) if (k !== 'did' && k !== 'mind' && k !== 'pilot' && typeof raw[k] === typeof d[k]) d[k] = typeof d[k] === 'number' ? num(raw[k], d[k]) : raw[k];
  if (raw.stable === undefined && raw.wish === true) d.stable = true;     // mounts used to be part of summoning heroes
  d.mind = Mind.clean(raw.mind); d.pilot = Pilot.clean(raw.pilot);
  d.did = (Array.isArray(raw.did) ? raw.did : []).filter((x) => x && typeof x.t === 'string').slice(0, KEEP).map((x) => ({ at: num(x.at, 0), t: x.t.slice(0, 160) }));
  return d;
}
const KEEP = 30, routine = (t) => /^(Tower|Shopping|Guild house|Tidied up|A party story|Guild meeting)/.exec(t)?.[0];       // only the latest of these stays in the report

/** Quick chores every couple of seconds; slow ones about once a minute of play. */
export function run(sim) {
  const s = sim.s, a = s.auto, did = [];
  if (!a.on) return did;
  let dirty = false, collection = false;
  const smart = Mind.thinks(sim);                                  // Autopilot+
  if (smart) Pilot.tick(sim, did);                                  // orders from the player come first
  if (smart) { Mind.think(sim); const G = Goals.purse(sim); if (G === 'squad' || G === 'forge') { Mind.spend(sim, G === 'squad', G === 'forge'); Mind.spend(sim, G !== 'squad' && a.heroes, G !== 'forge' && a.forge); } else if (G !== 'hold' && (a.heroes || a.forge)) Mind.spend(sim, a.heroes, a.forge); }
  else if (a.heroes) dirty = levelSquad(s, 0.5) > 0 || dirty;
  if (!smart && a.forge && sim.forgeAll(50)) dirty = false;                 // forging already works everything out again
  const now = s.stats.playTime;
  if (now - (sim.slowAt ?? -1e9) >= 30 || now < sim.slowAt) {
    sim.slowAt = now;
    if (a.claim) {
      for (const w of [false, true]) { const l = Grind.claimAll(sim, w); if (l.length) did.push(`${w ? 'Weekly' : 'Daily'} quest${l.length > 1 ? 's' : ''} done: ${l.map((q) => q.name).join(', ')}`); if (l.some((q) => q.mark)) did.push('All dailies done: +1 Day Mark'); }
      if (dailyReady(s)) { const d = claimDaily(s); did.push(`Daily gift: ${d.text}`); }
      claimAll(s); if (claimQuests(s, sim.st).count) dirty = true;
      openTales(s); for (const m of s.party) if (tale(s, m).ready) { claimTale(s, m); did.push('A party story moved on'); }
    }
    const held = smart && Goals.claims(s, 'tickets'); if (!held && (a.wish || a.pulls || a.stable)) collection = More.tickets(sim, did) || collection;
    if (a.wish && !held) for (let i = 0; i < 5 && s.gems - price(s, 10, true).gems >= (smart ? Goals.keep(s) : a.reserve); i++) { const r = wish(s, 'a', 10, sim.rng, undefined, true); collection = true; const five = r.filter((x) => x.stars === 5); if (five.length) did.push(`Summoned ${five.length} five-star hero${five.length > 1 ? 'es' : ''}`); }
    if (a.heroes && !(smart && s.heroes.line.length)) dirty = bestLine(s) || dirty;
    if (a.slots && !(smart && s.relicSlots.length && s.companionSlots.length)) { const was = `${s.relicSlots}|${s.companionSlots}`; slotStrongest(s, 'relics'); slotStrongest(s, 'companions'); if (was !== `${s.relicSlots}|${s.companionSlots}`) dirty = true; }
    if (a.pets) { dirty = tend(s) || dirty; dirty = saddleUp(s) || dirty; }
for (const k of ['cls', 'tidy']) if (a[k]) dirty = More[k](sim, did) || dirty;
    if (a.learn) { dirty = (smart ? false : learnAll(s) > 0) || dirty; const was = JSON.stringify(s.cards.on); const gone = sortCards(s); if (gone) sim.cardGold(gone); if (was !== JSON.stringify(s.cards.on)) dirty = true; }
    if (dirty) sim.recompute();
    if (a.enhance && a.pilot.now?.i !== 'grind') { const n = Grind.enhanceAll(sim, 0.2, 6); if (n) did.push(`Enhanced ${n} time${n > 1 ? 's' : ''}`); }
    if (smart) Mind.ponder(sim, did);
    for (const k of ['shops', 'party', 'town', 'guild']) if (a[k]) More[k](sim, did);
    sim.recompute();
    if (a.raids && !sim.trial && !sim.duel && !sim.raid) More.raids(sim, did);
    if (a.trials && !sim.trial && !sim.duel && !sim.raid) trials(sim, did);
    if (a.craft) {
      for (const k of RECIPE_KEYS) { if (k === 'stew' && s.rested > 600) continue; const c = costOf(s, k); if (Object.entries(c).every(([m, n]) => s.craft.mat[m] >= Math.max(60, n * 2.5))) craft(sim, k, sim.rng); }
      if (s.gifts > 0 && s.heroes.line.length) for (let i = 0; s.gifts > 0 && i < 20; i++) giveGift(s, s.heroes.line.reduce((x, y) => (s.heroes.own[y].bond < s.heroes.own[x].bond ? y : x)));
      if (decorate(s)) dirty = true;
    }
    if (a.ascend || a.transcend) stuck(sim, did);
    dirty = true;
  }
  if (dirty) sim.recompute();
  if (collection) sim.dirty.collection = true;
  if (did.length) { const fresh_ = did.map((t) => ({ at: Date.now(), t })).reverse(), kinds = new Set(did.map(routine).filter(Boolean)); a.did = [...fresh_, ...a.did.filter((d) => !kinds.has(routine(d.t)))].slice(0, KEEP); }
  return did;
}
export function trials(sim, did = []) {
  const s = sim.s; let floors = 0;
  while (floors < 25 && foresee(sim.st, towerFoe(s.tower.best + 1), TOWER.time).win) { clearTower(s); floors++; }
  if (floors) did.push(`Tower: ${floors} floor${floors > 1 ? 's' : ''} cleared, now ${s.tower.best}`);
  worldState(s); while (strikesLeft(s) > 0 && !s.world.paid) { const r = strike(s); if (r.won) { did.push(`Daily boss beaten: +${r.won.gems} gems`); break; } }
  while (tickets(s) > 0) { const foe = rivals(s).sort((a, b) => arenaChance(s, b) * (2 + 100 - b.rank) - arenaChance(s, a) * (2 + 100 - a.rank))[0]; spendTicket(s); const r = arenaResult(s, foe, sim.rng() < arenaChance(s, foe)); if (r.league) did.push('Promoted in the arena'); }
}
/** Every half hour, look back: if the run has slowed to a crawl, start over, stronger. */
function stuck(sim, did) {
  if (Mind.thinks(sim)) { if (!Mind.ripe(sim)) return; return again(sim, did); }
  const s = sim.s, run_ = sim.run ??= { best: 0, at: s.stats.playTime, from: s.stats.playTime };
  if (s.stats.playTime - run_.at < 1800) return;
  const slow = s.runBest < run_.best * 1.025 + 1; run_.best = s.runBest; run_.at = s.stats.playTime;
  if (slow) again(sim, did);
}
export function again(sim, did) {
  const s = sim.s; if (Mind.thinks(sim)) Mind.reward(sim);
  if (s.auto.transcend && canTranscend(s) && emberGain(s) > 0) { did.push(`Transcended for ${transcend(s)} Embers`); Mind.newRun(s); sim.run = null; sim.afterAscend = true; return; }
  if (!s.auto.ascend || !canAscend(s)) return;
  const got = ascend(s); did.push(`Ascended for ${got.toString()} Soul Shards`);
  Mind.newRun(s); if (Mind.thinks(sim)) Mind.stars(s); else for (let n = 0; n < 500; n++) { const c = Object.keys(CONSTELLATION).filter((id) => canBuyNode(s, id)).sort((x, y) => nodeCost(s, x).cmp(nodeCost(s, y)))[0]; if (!c) break; buyNode(s, c); }
  sim.run = null; sim.afterAscend = true;
}
