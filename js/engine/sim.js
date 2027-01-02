/* sim.js - the game itself. No DOM access, so it also runs under Node.
   advance(dt)      live play in fixed 0.1 s steps
   fastForward(dt)  long gaps, resolved one encounter at a time with the same rules */
import { D, Decimal, curve, ZERO } from '../core/bignum.js';
import { LOG_CAP } from '../core/state.js';
import {
  CURVE, COMBAT, HERO, BIOMES, FLOORS_PER_BIOME, LOOT, GEMS, SLOT_KEYS, rarity, ELEMENT_KEYS,
} from '../config/balance.js';
import { rollRarity, makeItem, itemName, salvageValue, gradeScore, grade } from './items.js';
import { bossFor, CALAMITY } from '../config/bosses.js';
import { SHRINE, buffName } from '../config/buffs.js';
import { relax, meet, restock } from './town.js';
import * as Fishing from '../features/fishing.js';
import * as Mining from '../features/mining.js';
import { PARTY } from '../config/people.js';
import { unlockLook, showGear } from './wardrobe.js';
import { tickGuild, duelResult } from './guild.js';
import { person } from '../config/people.js';
import { raiders, raidMult, sharing, raidFoe, raidPay, raidReady, topTier } from './house.js';
import { RAIDS } from '../config/house.js';
import { openAltar, addBuff, randomBuff } from './kit.js';
import { DROPS } from '../config/shops.js';
import { tickShops, buy, canBuy } from './shops.js';
import { claimQuests, fillBoard } from './quests.js';
import { run as autopilot } from '../features/auto.js';
import * as Mind from '../features/mind.js';
import { over as pilotOver } from '../features/pilot.js';
import { warm, addEgg, find as findPet, PETS } from '../features/pets.js';
import { CARDS, findCard, trim as trimCards } from '../features/skills.js';
import { gather } from '../features/craft.js';
import * as Grind from '../features/grind.js';
import { festivalAt, sync as syncFestival } from '../features/season.js';
import { chase } from '../features/bonds.js';
import { tickWar } from '../features/war.js';
import { reward as mountReward } from '../features/mounts.js';
import * as League from '../features/league.js';
import { RULES, TOWER, WORLD, ARENA, towerFoe, worldFoe, worldState, clearTower, strike, strikesLeft, tickets, spendTicket, arenaResult } from '../features/trials.js';
import { dayOf } from '../features/clean.js';
import { derive, rating, power, elementMult, mitigate, forgeCost, xpNeed, rank } from './stats.js';

export const biomeOf = (floor) => {
  const n = Math.floor((floor - 1) / FLOORS_PER_BIOME);
  return { ...BIOMES[n % BIOMES.length], index: n % BIOMES.length, cycle: Math.floor(n / BIOMES.length) };
};
export const isBossFloor = (floor) => floor % COMBAT.bossEvery === 0;

export class Sim {
  constructor(state, bus, rng = Math.random) {
    this.cheat = {};                   // only ever set by ui/admin.js, never saved
    this.s = state; this.bus = bus; this.rng = rng;
    this.dirty = { inventory: true, collection: true };   // the interface clears these after redrawing
    fillBoard(state, rng); openAltar(state, rng);
    this.skillTimers = [0, 0, 0, 0]; this.burstTimers = {}; this.tapAt = 0;
    this.recompute();
    this.heroHp = this.st.hp;
    this.acc = 0;
    this.travel(0);
  }

  /* ---------- Derived stats ---------- */
  recompute() {
    const frac = this.st && this.heroHp ? this.heroHp.div(this.st.hp) : D(1);
    this.st = derive(this.s); const C = this.cheat;
    if (C.power > 1) { this.st.atk = this.st.atk.mul(C.power); this.st.dps = this.st.dps.mul(C.power); } if (C.life > 1) this.st.hp = this.st.hp.mul(C.life);
    const alone = rating(this.st), M = this.mates;                    // M: help from the online squad, set by online/squad.js, never saved
    if (M) { this.st.atk = this.st.atk.mul(M.atk); this.st.dps = this.st.dps.mul(M.atk); this.st.hp = this.st.hp.mul(M.hp); }
    const E = this.event;                                             // the world event of the moment, set by ui/events.js, never saved
    if (E?.atk) { this.st.atk = this.st.atk.mul(E.atk); this.st.dps = this.st.dps.mul(E.atk); } if (E?.luck) this.st.luck += E.luck;
    this.buffEnd = this.s.buffs.reduce((m, b) => (b.until > this.s.stats.playTime ? Math.min(m, b.until) : m), Infinity);
    this.heroHp = Decimal.min(this.st.hp, this.st.hp.mul(frac));
    this.rating = alone;                                              // gear is compared without the squad's help
    this.power = power(this.st);
    const old = this.compTimers || {};
    this.compTimers = Object.fromEntries([...this.st.companions, ...(this.raid?.crew || [])].map((c) => [c.id, old[c.id] || 0]));
    for (const b of this.st.bursts) this.burstTimers[b.id] ??= b.cd * 0.4;
    if (this.enemy && !this.duel) this.prepareMatchup();
  }

  /* ---------- Encounters ---------- */
  killsNeeded(floor = this.s.floor) {
    const quick = floor < this.s.bestFloor / 2 ? rank(this.s, 'stride') : 0;
    return Math.max(1, COMBAT.killsPerFloor - quick);
  }
  /** Bosses only appear when pushing forward, never while farming an old floor. */
  bossNext() { return isBossFloor(this.s.floor) && this.s.kills >= this.killsNeeded() && this.pushing(); }
  pushing() { return this.s.autoAdvance && !this.s.retry; }

  spawn() {
    if (this.raid) return this.spawnRaid();
    if (this.trial) return this.spawnTrial();
    const f = this.s.floor, biome = biomeOf(f), boss = this.bossNext();
    const elite = !boss && this.rng() < COMBAT.eliteChance;
    let hp = curve(CURVE.enemyHp, f - 1), atk = curve(CURVE.enemyAtk, f - 1);
    let name, art, color, guest = null;
    const b = boss ? bossFor(f) : null;
    if (boss) {
      ({ name, art, color } = b);
      hp = hp.mul(b.hp); atk = atk.mul(b.atk);
    } else {
      [art, name, color] = biome.mobs[Math.floor(this.rng() * biome.mobs.length)];
      // Wanderers come from the picture library, when the page has one loaded.
      if (!this.bus.quiet) guest = this.wanderer?.(elite, this.rng) || null;
      if (guest) ({ name } = guest);
      if (elite) { name = `Elite ${name}`; hp = hp.mul(COMBAT.eliteHp); atk = atk.mul(COMBAT.eliteAtk); }
    }
    // One in five ordinary enemies brings an off-biome element.
    const el = boss ? b.el : this.rng() < 0.2 ? ELEMENT_KEYS[Math.floor(this.rng() * ELEMENT_KEYS.length)] : biome.el;
    this.enemy = { aspd: 1, regen: 0, critCut: 1, enrage: 0, reward: 1, traits: [], time: 0, ...b, name, art, color, guest: guest?.id || null, el, boss, elite, hp, maxHp: hp, atk };
    this.bossTime = this.enemy.time; this.rage = 1;
    this.heroTimer = 0; this.enemyTimer = 0;
    this.prepareMatchup();
    this.phase = 'fight';
    this.bus.emit('spawn', this.enemy);
  }

  /* ---------- Friendly duels ---------- */
  /** Fight an applicant or guild member. Length and outcome follow how their grade compares with your class. */
  startDuel(ref, ladder = null) {
    if (this.duel || this.raid || this.trial || this.s.paused) return false;
    const p = person(ref), edge = (ladder ? 1.3 ** ladder.gap : 1.17 ** (ref.score - this.s.cls.score)) * (0.8 + this.rng() * 0.4) * (1 + (ref.train || 0) * 0.02), st = this.st;
    this.heroHp = st.hp;
    // Party and companions sit this one out, so only your own hits and skills count.
    const mine = st.dps.mul((st.aspd * st.critMult + st.skillRate) / (st.aspd * st.critMult + st.skillRate + st.compRate)), hp = mine.mul(8.2 * edge);
    const atk = st.hp.mul(((1 / 9) * edge + st.regen / 100 + st.skillHeal) / COMBAT.enemyAspd);
    this.enemy = { name: p.name, person: ref, duel: true, art: 'skull', color: '#ffffff', el: p.skill.el, aspd: 1, regen: 0, critCut: 1, enrage: 0, reward: 0, traits: [], boss: false, elite: false, hp, maxHp: hp, atk };
    this.duel = { ref, t: 0, skill: 1.5, i: 0, ladder };
    this.bossTime = 0; this.rage = 1; this.heroTimer = 0; this.enemyTimer = 0;
    this.prepareMatchup();
    // Aim for the damage computed above no matter what element or defense is involved.
    this.hit = st.atk.mul(st.elem); this.critHit = this.hit.mul(1 + st.critDmg / 100); this.enemyHit = atk;
    this.skillHits = st.skills.map((k) => ({ ...k, dmg: st.atk.mul(k.hit * st.elem) })); this.compHits = []; this.burstHits = [];
    this.phase = 'fight';
    this.bus.emit('duel', this.enemy);
    this.bus.emit('spawn', this.enemy);
    return true;
  }
  endDuel(won) {
    const { ref, ladder } = this.duel;
    this.duel = null; this.enemy = null;
    const prize = ladder ? arenaResult(this.s, ladder.foe, won) : null; if (!ladder) duelResult(this.s, ref.seed, won);
    this.heroHp = this.st.hp;
    this.log(won ? `You won a friendly duel with ${person(ref).name}` : `${person(ref).name} won a friendly duel`, '#8fd8ff');
    this.bus.emit('duelEnd', { ref, won, prize });
    this.travel(1);
  }
  /** Cache the per-hit numbers for this pairing so steps stay cheap. */
  prepareMatchup() {
    const e = this.enemy, st = this.st, kind = e.boss ? st.boss : 1;
    this.hit = st.atk.mul(st.elem * kind * elementMult(st.weaponEl, e.el));
    this.critHit = this.hit.mul(1 + st.critDmg / 100 * e.critCut);
    this.compHits = st.companions.map((c) => ({ ...c, dmg: st.atk.mul(c.hit * st.elem * kind * elementMult(c.el, e.el)) }));
    this.skillHits = st.skills.map((k) => ({ ...k, dmg: st.atk.mul(k.hit * st.elem * kind * elementMult(k.el, e.el)) }));
    this.burstHits = st.bursts.map((b) => ({ ...b, dmg: st.atk.mul(b.hit * st.elem * kind * elementMult(b.el, e.el)) }));
    this.enemyHit = mitigate(e.atk, st.def);
    if (e.rule) {                                    // a tower rule bends this fight
      const R = RULES[e.rule], off = R.off || [];
      this.compHits = this.compHits.filter((c) => !off.includes(c.hero ? 'squad' : 'comp'));
      if (off.includes('squad')) this.burstHits = []; if (off.includes('skill')) this.skillHits = [];
      if (R.nocrit) this.critHit = this.hit;
      if (R.dealt) { this.hit = this.hit.mul(R.dealt); this.critHit = this.critHit.mul(R.dealt); for (const l of [this.compHits, this.skillHits, this.burstHits]) for (const c of l) c.dmg = c.dmg.mul(R.dealt); this.enemyHit = this.enemyHit.mul(R.taken); }
    }
    if (this.raid && e.raid) {                       // the whole team hits, and shares the blows
      const m = raidMult(this.s);
      for (const c of this.raid.crew) this.compHits.push({ ...c, dmg: st.atk.mul(c.hit * st.elem * kind * elementMult(c.el, e.el)) });
      for (const list of [this.compHits, this.skillHits, this.burstHits]) for (const c of list) c.dmg = c.dmg.mul(m);
      this.hit = this.hit.mul(m); this.critHit = this.critHit.mul(m);
      this.enemyHit = this.enemyHit.div(sharing(this.s, this.raid.crew.length + this.s.party.length));
    }
  }

  /* ---------- Tower and world boss, fought where you can see them ---------- */
  startTrial(kind) {
    if (this.duel || this.raid || this.trial || this.s.paused) return false;
    if (kind === 'world') { worldState(this.s); if (strikesLeft(this.s) < 1 || this.s.world.paid) return false; }
    if (this.s.place) { this.s.place = null; this.bus.emit('place', null); }
    this.trial = { kind, left: kind === 'tower' ? TOWER.time : WORLD.seconds, limit: kind === 'tower' ? TOWER.time : WORLD.seconds, floor: this.s.tower.best + 1, dealt: new Decimal(0) };
    this.heroHp = this.st.hp; this.enemy = null; this.bus.emit('trial', this.trial); this.travel(0.8);
    return true;
  }
  /** A fight brought in from outside: a duel with a real player, the weekly dungeon, a treasure or the boss everyone fights. foe() makes the next opponent. */
  startFight(kind, seconds, foe, extra = {}) {
    if (this.duel || this.raid || this.trial || this.s.paused) return false;
    if (this.s.place) { this.s.place = null; this.s.fishing.on = this.s.mining.on = this.s.farm.on = false; this.bus.emit('place', null); }
    this.trial = { kind, left: seconds, limit: seconds, floor: 1, dealt: new Decimal(0), foe, rooms: 0, ...extra };
    this.heroHp = this.st.hp; this.enemy = null; this.bus.emit('trial', this.trial); this.travel(0.8); return true;
  }
  spawnTrial() {
    const t = this.trial, st = this.st;
    if (t.foe) { this.enemy = t.foe(t); }
    else if (t.kind === 'tower') this.enemy = { ...towerFoe(t.floor), hp: towerFoe(t.floor).hp };
    else { const w = worldFoe(dayOf()), full = st.dps.mul(WORLD.seconds * WORLD.life * st.boss); this.enemy = { ...w, trial: 'world', boss: true, elite: false, traits: [], aspd: 0.8, regen: 0, critCut: 1, enrage: 0, reward: 0, time: t.limit, hp: full.mul(worldState(this.s).left), maxHp: full, atk: st.hp.mul(0.04) }; }
    this.enemy.maxHp ??= this.enemy.hp; this.rage = 1; this.heroTimer = this.enemyTimer = 0; this.bossTime = t.left;
    this.prepareMatchup(); if (this.enemy.flat) { this.enemyHit = this.enemy.atk; this.hit = st.atk.mul(st.elem); this.critHit = this.hit.mul(1 + st.critDmg / 100); } this.phase = 'fight'; this.bus.emit('spawn', this.enemy);
  }
  endTrial(won) {
    if (this.trial.foe) { const t = this.trial, e = this.enemy; if (e) t.part = 1 - Math.max(0, Math.min(1, e.hp.div(e.maxHp).toNumber())); this.trial = null; this.enemy = null; this.heroHp = this.st.hp; this.bus.emit('trialEnd', { kind: t.kind, won, name: e?.name, t }); t.over?.(won, t); return this.travel(1); }
    const t = this.trial, e = this.enemy, out = { kind: t.kind, won, name: e?.name, floor: t.floor };
    if (t.kind === 'tower') { if (won) out.got = clearTower(this.s); }
    else { const full = this.st.dps.mul(WORLD.seconds * this.st.boss), share = Math.min(1.5, t.dealt.div(full).toNumber()); out.result = strike(this.s, share); out.won = true; }
    this.trial = null; this.enemy = null; this.heroHp = this.st.hp;
    this.log(t.kind === 'tower' ? `Tower floor ${t.floor}: ${won ? 'cleared' : 'not yet'}` : `World boss: you took ${(out.result.dealt * 100).toFixed(1)}% of its life`, won || t.kind === 'world' ? '#ffc94d' : '#ff8b8b');
    this.bus.emit('trialEnd', out); this.travel(1);
  }
  /** An extra strike from the player's own finger. Never needed, always welcome. */
  tap() {
    const now = Date.now(); if (this.s.paused || this.s.place || now - this.tapAt < 70 || this.phase === 'down') return false;
    this.tapAt = now; this.s.stats.taps++;
    if (this.phase !== 'fight' || !this.enemy) { this.phaseT -= 0.15; return true; }                 // between enemies, a tap hurries everyone along
    for (const b of this.burstHits) this.burstTimers[b.id] = (this.burstTimers[b.id] || 0) + b.cd * 0.006;
    const crit = this.rng() * 100 < this.st.crit; this.damage((crit ? this.critHit : this.hit).mul(this.st.tap), crit, 'tap');
    return true;
  }
  /** Cards past the limit are sold for gold. */
  cardGold(n) { this.s.gold = this.s.gold.add(curve(CURVE.salvage, Math.max(1, this.s.runBest) - 1).mul(4 * n).ceil()); }

  /* ---------- Guild and dungeon raids ---------- */
  startRaid(kind, tier, team) {
    const s = this.s;
    if (!s.guild || this.raid || this.duel || this.trial || s.paused || !RAIDS[kind] || tier < 1 || tier > topTier(s, kind) || !raidReady(s, kind)) return false;
    this.raid = { kind, tier, team, crew: raiders(s, team), room: 0, rooms: RAIDS[kind].rooms, left: RAIDS[kind].limit, limit: RAIDS[kind].limit, boss: raidFoe(kind, tier, RAIDS[kind].rooms - 1).name };
    for (const c of this.raid.crew) this.compTimers[c.id] = this.rng() * c.every;
    this.heroHp = this.st.hp; this.enemy = null;
    this.bus.emit('raid', this.raid);
    this.travel(1.4);
    return true;
  }
  spawnRaid() {
    const r = this.raid;
    this.enemy = raidFoe(r.kind, r.tier, r.room);
    this.rage = 1; this.heroTimer = 0; this.enemyTimer = 0; this.bossTime = r.left;
    this.prepareMatchup();
    this.phase = 'fight';
    this.bus.emit('spawn', this.enemy);
  }
  raidLoot(raid, won) {
    const result = raidPay(this.s, this.st, raid, won, Date.now(), this.rng), f = RAIDS[raid.kind].floor(raid.tier);
    result.gear = won ? Array.from({ length: raid.kind === 'dungeon' ? 3 : 1 }, () => this.giveGear(f + 6, raid.kind === 'dungeon' ? 3 : 4)) : [];
    return result;
  }
  /** A raid the guild is sure to win, without stopping the climb for it. */
  settleRaid(kind, tier, team) { const r = this.raidLoot({ kind, tier, team, boss: raidFoe(kind, tier, RAIDS[kind].rooms - 1).name }, true); this.recompute(); return r; }
  endRaid(won) {
    const raid = this.raid, result = this.raidLoot(raid, won);
    this.raid = null; this.enemy = null; this.heroHp = this.st.hp;
    this.log(`${RAIDS[raid.kind].name}, tier ${raid.tier}: ${won ? 'won' : 'lost'}`, won ? '#ffc94d' : '#ff8b8b');
    this.bus.emit('raidEnd', result);
    this.recompute();
    this.travel(1);
  }
  /** Hand over one good item; it is worn if better, else goes to the bag. Returns its name. */
  giveGear(floor, minimum) {
    const s = this.s, rar = rollRarity(Math.max(floor, 20), this.st.luck + 150, s.tierUnlock, this.rng, minimum), it = makeItem(s.nextId++, { floor, rar, rng: this.rng }), label = `[${grade(it).text}] ${rarity(rar).name} ${itemName(it)}`;
    s.stats.items++; if (rar >= 4) s.stats.legendaries++; s.stats.bestRarity = Math.max(s.stats.bestRarity, rar);
    if (s.settings.autoEquip && this.isUpgrade(it)) this.equip(it);
    else { it.lock = true; s.inventory.push(it); this.trimInventory(); it.lock = false; }
    this.dirty.inventory = true;
    return label;
  }
  travel(t = COMBAT.travelTime) { this.phase = 'travel'; this.phaseT = t; this.enemy = null; this.bus.emit('travel'); }

  /** Rest wears off and bonds deepen while fighting. */
  passTime(dt) {
    const s = this.s;
    for (const m of s.party) m.bond += dt;
    for (const id of s.heroes.line) s.heroes.own[id].bond += dt;
    gather(s, dt); this.eggTime = (this.eggTime || 0) + dt;
    if (this.eggTime >= 5) {
      for (const p of warm(s, this.eggTime)) { this.log('An egg hatched', '#bfe8c8'); this.bus.emit('hatch', p); this.recompute(); }
      const r = chase(s, this.eggTime); if (r) { this.log(`You passed your rival. +${r.gems} gems`, '#8fd8ff'); this.bus.emit('rival', r); }
      this.eggTime = 0;
    }
    if (s.rested > 0) { s.rested -= dt; if (s.rested <= 0) { s.rested = 0; this.recompute(); } }
  }

  /* ---------- Live simulation ---------- */
  advance(dt) {
    const o = this.s.auto.pilot; if (!(o.left > 0) || this.s.paused) return this.go_(dt);
    if (!this.s.place) { o.left = 0; return this.go_(dt); }                      // came back earlier
    const use = Math.min(dt, o.left), first = this.go_(use); o.left -= use; if (o.left <= 0) pilotOver(this);        // the time it was given is over
    return dt - use > 0.01 ? this.go_(dt - use) || first : first;
  }
  go_(dt) {
    if (!(dt > 0) || this.s.paused) return null;
    if (this.s.fishing.on || this.s.mining.on || this.s.farm.on) return this.work(dt);
    if (this.s.place && !this.duel && !this.raid && !this.trial) {              // on a break: rest instead of fighting
      const used = relax(this.s, dt);
      if (!this.s.place) { this.recompute(); this.heroHp = this.st.hp; this.travel(0.3); this.bus.emit('place', null); }
      dt -= used;
      if (!(dt > 0.01) || this.s.place) return null;
    }
    if (dt > COMBAT.fastForwardThreshold) return this.fastForward(dt);
    this.acc += dt;
    while (this.acc >= COMBAT.step) { this.acc -= COMBAT.step; this.step(COMBAT.step); }
    return null;
  }

  /** Fishing and mining mode: nothing else happens but that, the eggs and the gatherers. */
  work(dt) {
    const mode = this.s.fishing.on ? Fishing : this.s.mining.on ? Mining : null, s = this.s, rest = s.rested, hours = Math.min(dt, COMBAT.maxOffline); s.rested = 0; this.passTime(hours); s.rested = rest;
    if (!mode) return null;                         // the garden has its own clock
    if (dt < 60) { mode.tick(this, dt); return null; }
    this.worked = mode.away(this, dt); this.bus.emit('worked'); return null;
  }

  step(dt) {
    const s = this.s, st = this.st;
    s.stats.playTime += dt; this.passTime(dt);
    if (s.stats.playTime >= this.buffEnd) this.expireBuffs();
    if (this.duel) {
      this.duel.t += dt; this.duel.skill -= dt;
      if (this.duel.skill <= 0 && this.phase === 'fight') { const ks = person(this.duel.ref).cls.skills; this.duel.skill = 2.6; this.bus.emit('foeSkill', ks[this.duel.i++ % ks.length]); }
      if (this.duel.t > 40) return this.endDuel(this.heroHp.div(this.st.hp).gt(this.enemy.hp.div(this.enemy.maxHp)));
    } else if (this.raid) {
      if (!this.cheat.clock) this.raid.left -= dt;
      if (this.raid.left <= 0) return this.endRaid(false);
    } else if (this.trial) {
      const t = this.trial; if (!this.cheat.clock) t.left -= dt; this.bossTime = t.left;
      if (t.left <= 0) return this.endTrial(false);
      if (this.phase === 'fight' && RULES[this.enemy.rule]?.burn && !this.cheat.god) { this.heroHp = this.heroHp.sub(st.hp.mul(RULES[this.enemy.rule].burn * dt)); if (this.heroHp.lte(0)) return this.endTrial(false); }
    } else this.checkRetry();
    if (this.phase !== 'fight') {
      this.phaseT -= dt;
      if (this.phase === 'down' && this.phaseT <= 0) { this.heroHp = this.st.hp; this.bus.emit('revive'); }
      if (this.phase === 'travel') this.heal(st.regen / 100 * dt);
      if (this.phaseT <= 0) this.spawn();
      return;
    }
    this.heal(st.regen / 100 * dt);
    if (!this.duel && !this.raid && !this.trial && !this.enemy.boss) { if (this.enemy !== this.facing) { this.facing = this.enemy; this.faced = 0; } if ((this.faced += dt) > COMBAT.stalemate) return this.fail('timeout'); }
    this.heroTimer += dt;
    const every = 1 / (st.aspd * (RULES[this.enemy.rule]?.slow || 1));
    while (this.heroTimer >= every) {
      this.heroTimer -= every;
      const crit = this.cheat.crit || this.rng() * 100 < st.crit;
      if (this.damage(crit ? this.critHit : this.hit, crit, 'hero')) return;
    }
    for (const c of this.compHits) {
      this.compTimers[c.id] += dt;
      if (this.compTimers[c.id] >= c.every) {
        this.compTimers[c.id] -= c.every;
        if (c.skill) this.bus.emit('ally', c);
        if (this.damage(c.dmg, false, c.id)) return;
      }
    }
    for (const k of this.skillHits) {
      this.skillTimers[k.i] += dt * (this.cheat.quick || 1);
      if (this.skillTimers[k.i] < k.cd) continue;
      this.skillTimers[k.i] = 0;
      if (k.heal) this.heal(k.heal);
      this.bus.emit('skill', { skill: k, amount: k.dmg });
      if (this.damage(k.dmg, false, 'skill')) return;
    }
    for (const b of this.burstHits) {
      this.burstTimers[b.id] = (this.burstTimers[b.id] || 0) + dt * (this.cheat.quick || 1);
      if (this.burstTimers[b.id] < b.cd) continue;
      this.burstTimers[b.id] = 0;
      if (b.heal) this.heal(b.heal);
      this.bus.emit('burst', b);
      if (this.damage(b.dmg, false, 'burst')) return;
    }
    const e = this.enemy, beat = 1 / (COMBAT.enemyAspd * e.aspd);
    if (e.regen) e.hp = Decimal.min(e.maxHp, e.hp.add(e.maxHp.mul(e.regen * dt)));
    if (e.enrage) this.rage += e.enrage * dt;
    this.enemyTimer += dt;
    if (this.enemyTimer >= beat) {
      this.enemyTimer -= beat;
      const hurt = e.enrage ? this.enemyHit.mul(this.rage) : this.enemyHit;
      if (!this.cheat.god) this.heroHp = this.heroHp.sub(hurt);
      this.bus.emit('hurt', hurt);
      if (this.heroHp.lte(0)) return this.fail('death');
    }
    if (this.enemy.boss && !this.raid && !this.trial) {
      if (!this.cheat.clock) this.bossTime -= dt;
      if (this.bossTime <= 0) this.fail('timeout');
    }
  }
  heal(frac) { this.heroHp = Decimal.min(this.st.hp, this.heroHp.add(this.st.hp.mul(frac))); }

  /** Returns true if the enemy died. */
  /** A mate from the online squad hits the boss I am fighting. False when there is none. */
  friendStrike(share) { const e = this.enemy; if (!e?.boss || this.phase !== 'fight' || this.raid || this.duel || this.trial || this.s.place) return false; this.damage(e.maxHp.mul(share), true, 'friend'); return true; }
  damage(amount, crit, source) {
    if (this.trial) this.trial.dealt = this.trial.dealt.add(amount);
    this.enemy.hp = this.cheat.one ? new Decimal(0) : this.enemy.hp.sub(amount);
    if (source !== 'friend' && amount.gt(this.s.stats.bestHit)) this.s.stats.bestHit = amount;
    this.bus.emit('hit', { amount, crit, source });
    if (this.enemy.hp.gt(0)) return false;
    this.kill();
    return true;
  }

  kill() {
    if (this.trial?.kind === 'dung') { this.bus.emit('kill', this.enemy); this.trial.rooms++; this.trial.floor++; this.heal(0.35); return this.travel(0.25); }
    if (this.trial?.kind === 'everyone') { this.enemy.hp = this.enemy.maxHp.mul(0.001); return; }                   // it falls when everybody together has done enough
    if (this.trial) { this.bus.emit('kill', this.enemy); return this.endTrial(true); }
    if (this.duel) { this.bus.emit('kill', this.enemy); return this.endDuel(true); }
    if (this.raid) {
      const e = this.enemy;
      this.s.stats.kills++; this.s.cls.kills++; if (e.boss) this.s.stats.bosses++; else this.s.stats.elites++;
      this.bus.emit('kill', e); this.heal(0.25);
      if (++this.raid.room >= this.raid.rooms) return this.endRaid(true);
      return this.travel(1.2);
    }
    const s = this.s, e = this.enemy, f = s.floor;
    s.stats.kills++; s.kills++; this.losses = 0;
    s.tally.el[e.el] = (s.tally.el[e.el] || 0) + 1;
    if (e.guest) s.met[e.guest] = (s.met[e.guest] || 0) + 1;
    this.bus.emit('kill', e);
    const mult = e.calamity ? CALAMITY.reward * e.reward : e.boss ? COMBAT.bossReward * e.reward : e.elite ? COMBAT.eliteReward : 1;
    this.addGold(curve(CURVE.gold, f - 1).mul(this.st.gold).mul(mult));
    this.addXp(curve(CURVE.xp, f - 1).mul(this.st.xp).mul(mult));
    this.heal(HERO.healOnKill);

    s.cls.kills++; this.keepsakes(e); const rare = Grind.drops(this, e, biomeOf(f).id); if (rare) { this.recompute(); this.log(`Rare find: ${rare.name}, after ${rare.tries} bosses`, '#ff9ad8'); this.bus.emit('rarefind', rare); }
    if (e.elite) {
      s.stats.elites++; s.gems += GEMS.elite * (this.event?.gems || 1);
      if (this.rng() < SHRINE.chance) { const b = randomBuff(this.rng); this.gainBuff(b.k, b.p, SHRINE.minutes, `${e.name} left behind`); }
    }
    const drops = e.calamity ? CALAMITY.drops : e.boss ? LOOT.bossDrops : e.elite ? LOOT.eliteDrop : this.cheat.loot || this.rng() < LOOT.dropChance * (1 + this.st.luck / 200) * (this.event?.loot || 1) ? 1 : 0;
    for (let i = 0; i < drops; i++) this.drop(e.calamity ? CALAMITY.minRarity : e.boss && i === 0 ? 1 : 0);

    if (e.boss) {
      s.stats.bosses++; Mind.learn(this, true);
      const first = f > s.bestBoss;
      const gems = (e.calamity ? (first ? CALAMITY.gems : CALAMITY.repeatGems) : first ? GEMS.firstBoss : GEMS.repeatBoss) * (this.event?.gems || 1);
      if (first) s.bestBoss = f;
      s.gems += gems;
      let extra = '';
      if (this.rng() < (e.guardian ? DROPS.guardianToken : DROPS.bossToken)) { s.wish.comets++; extra = ', 1 Comet Ticket'; }
      if (e.calamity) { const n = first ? DROPS.calamityFirst : DROPS.calamityRepeat; s.gems += n; extra += `, ${n} more for the Calamity`; }
      if (e.calamity && mountReward(s, f > s.bestCalamity ? 'calamity' : 'calamityAgain', this.rng)) extra += ', 12 Comet Tickets';
      this.log(`${e.name} falls on floor ${f}. +${gems} gems${extra}`, '#8fd8ff');
      if (e.calamity && f > s.bestCalamity) {
        s.bestCalamity = f; s.trophies[e.calamity] = (s.trophies[e.calamity] || 0) + 1;
        this.log(`Trophy won: ${e.name}`, '#ffc94d');
        this.bus.emit('trophy', e);
        this.recompute();
      }
    }
    if (this.pushing() && (e.boss || (s.kills >= this.killsNeeded() && !isBossFloor(f)))) this.nextFloor();
    this.travel(e.boss ? 1.2 : undefined);                         // a moment for the view to change maps
  }

  /** Small extras from every enemy: pet experience, cards, eggs and festival tokens. */
  keepsakes(e) {
    const s = this.s, more = (this.cheat.loot ? 40 : 1) * (this.event?.egg || 1), E = this.event;
    if (E?.pearl && this.rng() < E.pearl) s.curios += Math.max(1, Math.round(Fishing.water(s.fishing.open).worth));
    if (E?.quartz && this.rng() < E.quartz) s.curios += Math.max(1, Math.round(Mining.layer(Mining.layerAt(s.mining.best)).worth));
    if (E?.bits && this.rng() < E.bits) s.gems += 3;
    if (E?.comet && this.rng() < E.comet) { s.wish.comets += 2; this.log('Two Comet Tickets fell from the sky', '#e0a8ff'); }
    for (const id of new Set([s.pets.pal, s.pets.ride])) { const p = id && findPet(s, id); if (p) p.xp += e.boss ? 6 : e.elite ? 3 : 1; }
    { const m = s.mounts.own[s.mounts.ride]; if (m) m.xp += e.boss ? 6 : e.elite ? 3 : 1; }
    if (this.rng() < (e.boss ? CARDS.boss : CARDS.drop) * Math.min(2.5, 1 + this.st.luck / 300) * more) {
      const c = findCard(s, e, this.rng), gone = trimCards(s); if (gone) this.cardGold(gone);
      this.log(`${c.name} Card found`, '#ffe9a3'); this.bus.emit('card', c);
    }
    if ((e.boss || e.elite) && this.rng() < (e.boss ? PETS.bossEgg : PETS.eliteEgg) * more) {
      if (addEgg(s, Math.floor((this.rng() * 4 + Math.log2(1 + s.bestFloor / 30)) * 5) / 5, this.rng)) { this.log(`${e.name} was guarding an egg`, '#bfe8c8'); this.bus.emit('egg'); }
    }
    if (this.festive && this.rng() < 0.07) s.fest.tokens += e.boss ? 5 : 1;
  }
  gainBuff(k, p, minutes, from = 'You gained') {
    addBuff(this.s, k, p, minutes);
    this.recompute();
    this.log(`${from} ${buffName({ k, p })} for ${minutes} minutes`, '#ffe9a3');
    this.bus.emit('buff', { k, p });
  }
  expireBuffs() { this.s.buffs = this.s.buffs.filter((b) => b.until > this.s.stats.playTime); this.recompute(); }
  addLevels(n) { this.s.level += n; this.s.stats.levels += n; this.recompute(); this.bus.emit('level', this.s.level); }

  /** Floors we know from before, and could win in our sleep, are leapt over: after a boss the hero goes on at a later one, as far as
      half of what both the attack and the life are good for. Otherwise a stronger hero would walk the old stairs for ever, and a
      run would end before it gets anywhere new. */
  leap() {
    const s = this.s, f = s.floor, room = s.bestFloor - 1 - f; if (room < COMBAT.bossEvery || this.s.grind.hunt) return 0;
    const over = (mine, c) => (mine.log10() - curve(c, f - 1).log10() - 3) / Math.log10(c.growth), safe = Math.min(over(this.st.dps, CURVE.enemyHp), over(this.st.hp, CURVE.enemyAtk)) / 2;
    return Math.max(0, Math.floor(Math.min(safe, room, Math.max(50, s.bestFloor * 0.02)) / COMBAT.bossEvery)) * COMBAT.bossEvery;
  }
  nextFloor() {
    const s = this.s, before = biomeOf(s.floor);
    const far = isBossFloor(s.floor) ? this.leap() : 0; s.floor += 1 + far; s.kills = 0; s.stats.climbed++; if (far) this.bus.emit('leap', far);
    if (!this.bus.quiet && this.rng() < PARTY.meetChance && s.floor > 3) { const p = meet(s, this.rng); if (p) this.bus.emit('meet', p); }
    if (s.floor > s.runBest) s.runBest = s.floor;
    if (s.floor > s.bestFloor) s.bestFloor = s.floor;
    this.heal(0.25);
    this.bus.emit('floor', s.floor);
    const after = biomeOf(s.floor);
    if (before.id !== after.id) this.bus.emit('biome', after);
  }

  /* ---------- Setbacks: step down, farm, then try again ---------- */
  fail(reason) {
    if (this.duel) return this.endDuel(false);
    if (this.raid) return this.endRaid(false);
    if (this.trial?.kind === 'everyone') { this.heroHp = this.st.hp; return; }
    if (this.trial) return this.endTrial(false);
    const s = this.s, f = s.floor, e = this.enemy;
    s.stats.deaths++;
    // Losing while farming means the target was too deep: aim for this floor instead,
    // and drop faster for every loss in a row without a single win.
    const target = f;
    this.losses = (this.losses || 0) + 1;
    const again = this.lastFail && this.lastFail.floor === target;
    const fails = again ? this.lastFail.fails + 1 : 1;
    this.lastFail = { floor: target, fails };
    const wait = Math.min(COMBAT.retry.max, COMBAT.retry.base * COMBAT.retry.growth ** (fails - 1));
    s.retry = { floor: target, at: s.stats.playTime + wait, fails, power: this.rating };
    s.floor = Math.max(1, f - 2 ** Math.min(12, this.losses - 1)); s.kills = 0;
    Mind.learn(this, false);
    this.log(reason === 'timeout' ? `${e.name} outlasted you. Farming floor ${s.floor}` : `${e.name} wins. Farming floor ${s.floor}`, '#ff8b8b');
    this.enemy = null; this.phase = 'down'; this.phaseT = COMBAT.reviveTime;
    this.bus.emit('fail', { reason, wait });
    if (biomeOf(f).id !== biomeOf(s.floor).id) this.bus.emit('biome', biomeOf(s.floor));
  }
  checkRetry() {
    const r = this.s.retry;
    if (!r || !this.s.autoAdvance || this.phase === 'down') return;
    const said = Mind.verdict(this); if (said !== null) { if (said) this.retryNow(); return; }          // Autopilot+ knows when
    const stronger = this.rating >= r.power + Math.log10(COMBAT.retry.powerJump);
    if (this.s.stats.playTime < r.at && !stronger) return;
    this.retryNow();
  }
  retryNow() {
    const s = this.s, r = s.retry;
    if (!r) return;
    s.retry = null;
    this.goTo(r.floor);
  }
  /** Travel to any floor already reached this run. */
  goTo(floor) {
    const s = this.s, from = biomeOf(s.floor);
    s.floor = Math.max(1, Math.min(s.runBest, floor)); s.kills = 0;
    if (s.retry && s.floor >= s.retry.floor) s.retry = null;          // already there: nothing left to go back for
    if (this.phase !== 'down' && !this.duel && !this.raid && !this.trial) this.travel();
    this.bus.emit('floor', s.floor);
    if (biomeOf(s.floor).id !== from.id) this.bus.emit('biome', biomeOf(s.floor));
  }

  /* ---------- Rewards ---------- */
  addGold(g) { g = g.mul((this.cheat.gold || 1) * (this.mates?.gain || 1) * (this.clan || 1) * (this.event?.gold || 1)).ceil(); this.s.gold = this.s.gold.add(g); this.s.stats.goldEarned = this.s.stats.goldEarned.add(g); }
  addXp(x) {
    const s = this.s;
    s.xp = s.xp.add(this.cheat.xp || this.mates || this.clan || this.event ? x.mul((this.cheat.xp || 1) * (this.mates?.gain || 1) * (this.clan || 1) * (this.event?.xp || 1)) : x);
    let ups = 0;
    for (let need = xpNeed(s.level); s.xp.gte(need) && ups < 1000; need = xpNeed(s.level)) { s.xp = s.xp.sub(need); s.level++; s.stats.levels++; ups++; }
    if (ups) { this.recompute(); this.bus.emit('level', s.level); }
  }

  drop(minimum = 0) {
    const s = this.s;
    const rar = rollRarity(s.floor, this.st.luck, s.tierUnlock, this.rng, minimum);
    const it = makeItem(s.nextId++, { floor: s.floor, rar, rng: this.rng });
    s.stats.items++;
    if (rar >= 4) s.stats.legendaries++;
    const gs = gradeScore(it), gl = Math.floor(gs + 1e-6);
    s.stats.bestGrade = Math.max(s.stats.bestGrade, gs);
    s.tally.grade[gl] = (s.tally.grade[gl] || 0) + 1;
    if (rar > s.stats.bestRarity) s.stats.bestRarity = rar;
    let fate;
    if (s.settings.autoEquip && this.isUpgrade(it)) { this.equip(it); fate = 'equipped'; }
    else if (this.shouldSalvage(it)) { this.salvageItem(it); fate = 'salvaged'; }
    else { s.inventory.push(it); this.trimInventory(); fate = 'kept'; this.dirty.inventory = true; }
    if (rar >= 3 || fate === 'equipped') this.log(`[${grade(it).text}] ${rarity(rar).name} ${itemName(it)}${fate === 'kept' ? '' : ` (${fate})`}`, rarity(rar).color);
    if (rar >= 2 || fate === 'equipped') { const H = this.haul ??= []; H.push({ item: { ...it }, fate }); if (H.length > 24) { H.sort((a, b) => b.item.rar - a.item.rar || gradeScore(b.item) - gradeScore(a.item)); H.length = 12; } }
    this.bus.emit('drop', { item: it, fate });
  }

  isUpgrade(it) {
    const cur = this.s.equipped[it.slot];
    if (!cur) return true;
    if (cur.lock) return false;
    const low = this.s.auto.pilot?.want?.floor?.[it.slot];           // the player wants nothing below this grade
    if (low) { const a = gradeScore(it) >= low, b = gradeScore(cur) >= low; if (a !== b) return a; if (!a && gradeScore(it) < gradeScore(cur)) return false; }
    return this.compare(it) > 0.002;
  }
  /** Change in log10 power if this item replaced what is worn. */
  compare(it) { return rating(derive(this.s, { ...this.s.equipped, [it.slot]: it })) - this.rating; }

  shouldSalvage(it) {
    const o = this.s.settings;
    return !it.lock && (it.rar < o.salvageBelow || gradeScore(it) < o.salvageGrade) && !(o.keepSets && it.set);
  }
  salvageItem(it) {
    this.s.gold = this.s.gold.add(salvageValue(it, this.s.runBest).ceil());
    this.s.stats.salvaged++;
  }
  trimInventory() {
    const inv = this.s.inventory;
    while (inv.length > LOOT.inventoryCap) {
      let worst = -1, low = Infinity;
      inv.forEach((it, i) => { const v = it.ilvl + gradeScore(it) * 5 + (it.set ? 4 : 0); if (!it.lock && v < low) { low = v; worst = i; } });
      if (worst < 0) worst = inv.length - 1;      // everything is locked: the newcomer goes
      this.salvageItem(inv.splice(worst, 1)[0]);
    }
  }

  /* ---------- Player actions ---------- */
  buy(shop, offerId, wear = this.s.settings.autoEquip) {
    const r = buy(this.s, shop, offerId);
    if (r?.type === 'gear') {
      const it = r.item;
      if (wear && this.isUpgrade(it)) { this.equip(it); r.equipped = true; this.bus.emit('gear'); }
      else { it.lock = true; this.s.inventory.push(it); this.trimInventory(); it.lock = false; }  // a full bag drops something else
      this.dirty.inventory = true;
    } else if (r?.type === 'buff') this.gainBuff(r.k, r.p, r.min, 'You drank');
    else if (r?.type === 'boost') {
      if (r.k === 'levels') this.addLevels(r.n);
      if (r.k === 'forge') { for (const slot of SLOT_KEYS) this.s.forge[slot] += r.n; this.recompute(); this.dirty.inventory = true; }
      if (r.k === 'warp') r.summary = this.fastForward(r.n * 60);
    }
    return r;
  }
  /** Put it on because the player asked: it also shows on the hero, whatever the wardrobe says. */
  wear(it) { showGear(this.s, it.slot); this.equip(it); }
  equip(it) {
    const s = this.s, old = s.equipped[it.slot];
    s.inventory = s.inventory.filter((x) => x.id !== it.id);
    s.equipped[it.slot] = it;
    unlockLook(s, it);
    if (old) { if (this.shouldSalvage(old)) this.salvageItem(old); else { s.inventory.push(old); this.trimInventory(); } }
    this.dirty.inventory = true;
    this.recompute();
  }
  equipBest() {
    let n = 0;
    for (const it of [...this.s.inventory].sort((a, b) => b.ilvl + b.rar * 6 - a.ilvl - a.rar * 6)) {
      if (this.s.inventory.includes(it) && this.isUpgrade(it)) { this.equip(it); n++; }
    }
    return n;
  }
  salvage(id) {
    const it = this.s.inventory.find((x) => x.id === id);
    if (!it || it.lock) return false;
    this.s.inventory = this.s.inventory.filter((x) => x !== it);
    this.salvageItem(it); this.dirty.inventory = true;
    return true;
  }
  salvageAll(maxRarity) {
    const gone = this.s.inventory.filter((it) => !it.lock && it.rar <= maxRarity && !(this.s.settings.keepSets && it.set));
    gone.forEach((it) => this.salvageItem(it));
    this.s.inventory = this.s.inventory.filter((it) => !gone.includes(it));
    this.dirty.inventory = true;
    return gone.length;
  }
  canForge(slot) { const c = forgeCost(this.s, slot); return this.s.gold.gte(c.gold); }
  forge(slot, times = 1) {
    let n = 0;
    while (n < times && this.canForge(slot)) {
      const c = forgeCost(this.s, slot);
      this.s.gold = this.s.gold.sub(c.gold);
      this.s.forge[slot]++; this.s.stats.forges++; n++;
    }
    if (n) { this.recompute(); this.dirty.inventory = true; this.bus.emit('forge', slot); }
    return n;
  }
  /** Raise the lowest slot repeatedly until something runs out. */
  forgeAll(limit = 500) {
    let n = 0;
    const s = this.s;
    while (n < limit) {
      const slot = SLOT_KEYS.reduce((a, b) => (s.forge[b] < s.forge[a] ? b : a));
      if (!this.canForge(slot)) break;
      const c = forgeCost(s, slot);
      s.gold = s.gold.sub(c.gold);
      s.forge[slot]++; s.stats.forges++; n++;
    }
    if (n) { this.recompute(); this.dirty.inventory = true; this.bus.emit('forge'); }
    return n;
  }
  /** Hands-off chores: runs every couple of seconds live and regularly while offline. */
  chores() {
    Grind.tick(this);
    for (const d of tickGuild(this.s, Date.now(), this.rng)) this.bus.emit('guild', d);
    if (this.s.place) restock(this.s);
    this.festive = !!syncFestival(this.s);
    const war = tickWar(this.s, Date.now(), this.rng); if (war) this.bus.emit('war', war);
    for (const t of autopilot(this)) { this.log(t, '#c9b8ff'); this.bus.emit('auto', t); }
    if (this.afterAscend) { this.afterAscend = false; this.restart(); }
    tickShops(this.s, Date.now(), this.rng);
    if (this.s.settings.autoBuy) for (const o of [...this.s.shops.cart.stock]) if (o.type === 'gear' && canBuy(this.s, 'cart', o) && this.isUpgrade(o.item)) this.buy('cart', o.id, true);
    if (this.s.settings.autoQuest && claimQuests(this.s, this.st).count) this.recompute();
  }

  /** After a prestige or an import, start the scene over. */
  restart(state = this.s) {
    fillBoard(state, this.rng); openAltar(state, this.rng);
    this.duel = this.raid = this.trial = null; this.slowAt = -1e9;
    this.s = state; this.lastFail = null; this.enemy = null; this.st = null; this.heroHp = null;
    this.recompute(); this.heroHp = this.st.hp; this.acc = 0;
    this.dirty.inventory = this.dirty.collection = true;
    this.travel(0.3);
    this.bus.emit('floor', state.floor); this.bus.emit('biome', biomeOf(state.floor));
  }

  log(t, c = '') {
    this.s.log.unshift({ at: Date.now(), t, c });
    if (this.s.log.length > LOG_CAP) this.s.log.length = LOG_CAP;
    this.bus.emit('log', this.s.log[0]);
  }

  /* ---------- Offline and long gaps ---------- */
  fastForward(seconds) {
    if (this.event && seconds > 300) { const e = this.event; this.event = null; this.recompute(); try { return this.fastForward(seconds); } finally { this.event = e; this.recompute(); } }      // hours away do not count as event time
    if (this.trial) { this.trial = null; this.enemy = null; this.bus.emit('trialEnd', null); }
    if (this.duel || this.raid) { this.duel = this.raid = null; this.enemy = null; this.bus.emit('raidEnd', null); }   // slept through it: no result, no cooldown
    if (this.s.fishing.on || this.s.mining.on || this.s.farm.on) { this.work(seconds); return { seconds: 0, floors: 0, floor: this.s.floor, levels: 0, gold: ZERO, kills: 0, bosses: 0, items: 0, legendaries: 0, gems: 0 }; }
    if (this.s.place) {                            // offline in town: rest up, then walk back and fight
      seconds -= relax(this.s, seconds);
      if (!this.s.place) { this.recompute(); this.heroHp = this.st.hp; } else seconds = 0;
    }
    const s = this.s, total = Math.min(seconds, COMBAT.maxOffline);
    const before = this.snapshot(), first = s.level; this.haul = [];
    this.bus.quiet = true;
    let t = 0, n = 0, sinceForge = 0, gap = 25; const clock = () => globalThis.performance?.now?.() ?? 0, from = clock();
    if (this.phase === 'down') { this.heroHp = this.st.hp; this.phase = 'travel'; }
    while (t < total && n < COMBAT.maxEncounters) {
      this.checkRetry();
      this.spawn();
      const used = this.encounter();
      t += used; s.stats.playTime += used; n++; this.passTime(used);
      if (s.stats.playTime >= this.buffEnd) this.expireBuffs();
      if (++sinceForge >= gap) { sinceForge = 0; this.ago = total - t; this.chores(); const ms = clock() - from; if (ms > 4000) break; gap = ms > 2500 ? 400 : ms > 1200 ? 100 : 25;
        const o = s.auto.pilot; while (s.place && o.left > 0 && t < total && (s.fishing.on || s.mining.on || s.farm.on)) { const use = Math.min(o.left, total - t); this.work(use); t += use; o.left -= use; this.ago = total - t; if (o.left <= 0) pilotOver(this); if (!s.place) this.chores(); else if (!(o.left > 0)) break; } }      // nobody should wait long for a page to open: the rest is averaged
    }
    if (t < total) {                              // very long gap: extend at the average rate
      const left = total - t, k = left / t, now = this.snapshot();
      this.addGold(now.gold.sub(before.gold).mul(k));
      this.addXp(curve(CURVE.xp, s.floor - 1).mul(this.st.xp).mul(now.kills - before.kills).mul(k));
      s.stats.kills += Math.floor((now.kills - before.kills) * k);
      s.stats.playTime += left; s.cls.kills += Math.floor((now.kills - before.kills) * k);
      this.expireBuffs(); this.ago = 0; Grind.skipDays(this, left);
      this.chores();
    }
    this.ago = 0; this.bus.quiet = false;
    this.acc = 0; this.heroHp = this.st.hp;
    this.travel(0.3);
    this.dirty.inventory = true;
    this.bus.emit('floor', s.floor); this.bus.emit('biome', biomeOf(s.floor));
    const after = this.snapshot();
    return {
      seconds: total, floors: after.best - before.best, floor: s.floor, levels: s.level - before.level, fromLevel: first, level: s.level, best: after.best, haul: this.takeHaul(),
      gold: after.gold.sub(before.gold), kills: after.kills - before.kills, bosses: after.bosses - before.bosses,
      items: after.items - before.items, legendaries: after.legendaries - before.legendaries,
      gems: s.gems - before.gems,
    };
  }
  /** The finest things found since the last time somebody asked. */
  takeHaul(n = 6) { const H = (this.haul || []).sort((a, b) => b.item.rar - a.item.rar || gradeScore(b.item) - gradeScore(a.item)).slice(0, n); this.haul = []; return H; }
  snapshot() {
    const s = this.s;
    return { gold: s.stats.goldEarned, kills: s.stats.kills, bosses: s.stats.bosses, items: s.stats.items, legendaries: s.stats.legendaries, gems: s.gems, level: s.level, best: s.runBest };
  }

  /** Resolve the current enemy in one go. Returns seconds spent. */
  encounter() {
    const e = this.enemy, st = this.st;
    const avg = this.hit.mul(1 + (st.crit / 100) * (st.critDmg / 100) * e.critCut), rate = COMBAT.enemyAspd * e.aspd;
    let dps = avg.mul(st.aspd);
    for (const c of this.compHits) dps = dps.add(c.dmg.div(c.every));
    for (const k of this.skillHits) dps = dps.add(k.dmg.div(k.cd));
    for (const b of this.burstHits) dps = dps.add(b.dmg.div(b.cd));
    if (e.regen) dps = Decimal.max(dps.sub(e.maxHp.mul(e.regen)), dps.mul(1e-6));
    const interval = 1 / st.aspd;
    const ttk = Math.max(interval, Math.min(1e6, e.hp.div(dps).toNumber() + interval * 0.4));
    const hitsTaken = Math.floor(ttk * rate);
    const limit = e.boss ? e.time : COMBAT.stalemate;
    const net = this.enemyHit.mul(rate * (1 + e.enrage * Math.min(ttk, limit) / 2)).sub(st.hp.mul(st.regen / 100 + st.skillHeal + st.burstHeal));
    const ttd = hitsTaken < 1 || net.lte(0) ? Infinity : Math.max(1 / rate, this.heroHp.div(net).toNumber());
    if (this.critHit.gt(this.s.stats.bestHit)) this.s.stats.bestHit = this.critHit;
    if (ttk <= limit && ttk <= ttd) {
      const lost = hitsTaken < 1 ? ZERO : net.mul(ttk);
      this.heroHp = Decimal.min(st.hp, this.heroHp.sub(lost));
      this.kill();
      this.heal(st.regen / 100 * COMBAT.travelTime);
      return ttk + COMBAT.travelTime;
    }
    this.fail(ttd < limit ? 'death' : 'timeout');
    this.heroHp = this.st.hp; this.phase = 'travel';
    return Math.min(ttd, limit) + COMBAT.reviveTime;
  }
}
