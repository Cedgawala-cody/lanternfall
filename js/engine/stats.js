/* stats.js - turns state into final combat numbers. Pure functions only. */
import { D, Decimal, curve } from '../core/bignum.js';
import {
  CURVE, HERO, COMBAT, SLOT_KEYS, SLOTS, AFFIX_KEYS, SETS, GACHA, CONSTELLATION,
  ASCEND, TRANSCEND, RELIC_SLOTS, COMPANION_SLOTS, ELEMENTS,
} from '../config/balance.js';
import { classFor, masteryLevel, CLASS } from '../config/classes.js';
import { BUFFS } from '../config/buffs.js';
import { guildBoost } from './guild.js';
import { allies } from './town.js';
import { REST } from '../config/people.js';
import { info } from '../config/collect.js';
import { CALAMITIES } from '../config/bosses.js';
import { QUESTS } from '../config/quests.js';
import { mainStat } from './items.js';
import { squad } from '../features/heroes.js';
import { petFx } from '../features/pets.js';
import { mountFx } from '../features/mounts.js';
import { treeFx, cardsFx, skillsInUse, rankOf } from '../features/skills.js';
import { homeBoost } from '../features/home.js';
import { titlesFx } from '../config/titles.js';
import { grindFx } from '../config/grind.js';

export const rank = (s, node) => s.constellation[node] || 0;
export const relicSlotCount = (s) => RELIC_SLOTS + rank(s, 'keyring');
export const companionSlotCount = (s) => COMPANION_SLOTS + rank(s, 'leash');

/** equipped lets callers ask "what if I wore this instead?" */
export function derive(s, equipped = s.equipped) {
  const p = {};                                   // additive percentage pools
  for (const k of AFFIX_KEYS) p[k] = 0;
  const add = (fx, mul = 1) => { for (const k in fx) p[k] += fx[k] * mul; };

  let atk = D(HERO.atk), hp = D(HERO.hp), def = D(HERO.def);
  const sets = {};
  for (const slot of SLOT_KEYS) {
    const it = equipped[slot];
    if (!it) continue;
    const v = mainStat(it, s.forge[slot]);
    if (SLOTS[slot].stat === 'atk') atk = atk.add(v);
    else if (SLOTS[slot].stat === 'hp') hp = hp.add(v);
    else def = def.add(v);
    for (const a of it.affixes) p[a.k] += a.v;
    if (it.set) sets[it.set] = (sets[it.set] || 0) + 1;
  }
  for (const k in sets) {
    if (sets[k] >= 2) add(SETS[k].two);
    if (sets[k] >= 4) add(SETS[k].four);
  }
  for (const id of s.relicSlots.slice(0, relicSlotCount(s))) add(info('relics', id).fx, GACHA.starPower(s.relics[id].stars));
  const comps = s.companionSlots.slice(0, companionSlotCount(s));
  for (const id of comps) add(info('companions', id).fx, GACHA.starPower(s.companions[id].stars));

  const friends = allies(s);
  for (const f of friends) add(f.fx, f.b);
  const team = squad(s, 1 + rankOf(s, 'squad') * 0.06, 1 - rankOf(s, 'spark') * 0.02);
  for (const [fx, n] of [...team.fx, ...petFx(s, 1 + rankOf(s, 'beast') * 0.05), ...mountFx(s), ...cardsFx(s, 1 + rankOf(s, 'cards') * 0.05), ...treeFx(s)]) add(fx, n);
  add(titlesFx(s));
  const mult = { atk: D(1), hp: D(1), def: D(1), gold: D(1), xp: D(1) }, grind = grindFx(s);
  for (const [fx, n] of grind.fx) add(fx, n); for (const m in grind.mult) mult[m] = mult[m].mul(grind.mult[m]);
  for (const k in s.constellation) {
    const node = CONSTELLATION[k], lv = s.constellation[k];
    if (node.add) add(node.add, lv);
    if (node.mult) for (const m in node.mult) mult[m] = mult[m].mul(Decimal.pow(node.mult[m], lv));
  }
  for (const id in s.trophies) {
    const c = CALAMITIES[id], n = s.trophies[id];
    if (c.add) add(c.add, n);
    if (c.mult) for (const m in c.mult) mult[m] = mult[m].mul(Decimal.pow(c.mult[m], n));
  }
  const cls = classFor(s.cls), mastery = 1 + masteryLevel(s.cls.kills) * CLASS.masteryBonus;
  add(cls.fx);
  mult.atk = mult.atk.mul(cls.atk * mastery); mult.hp = mult.hp.mul(cls.hp * mastery); mult.def = mult.def.mul(cls.hp * mastery);
  let skillMult = 1;
  for (const b of s.buffs) {
    if (b.until <= s.stats.playTime) continue;
    const d = BUFFS[b.k];
    if (d.add) add(d.add, b.p);
    if (d.mult) for (const m in d.mult) mult[m] = mult[m].mul(1 + d.mult[m] * b.p);
    if (d.skill) skillMult *= 1 + d.skill * b.p;
  }
  for (const k of ['haste', 'gold', 'xp', 'luck', 'comp', 'boss', 'elem', 'defPct', 'hpPct', 'atkPct']) p[k] = Math.max(-90, p[k]);   // a bane can never zero a stat
  if (s.rested > 0) { mult.gold = mult.gold.mul(REST.bonus); mult.xp = mult.xp.mul(REST.bonus); }
  const guild = 1 + Math.floor(s.quests.done / QUESTS.contractsPerRank) * QUESTS.perRank;
  const own = guildBoost(s); mult.gold = mult.gold.mul(own); mult.xp = mult.xp.mul(own);
  mult.atk = mult.atk.mul(team.lift);
  const cosy = homeBoost(s); mult.gold = mult.gold.mul(cosy); mult.xp = mult.xp.mul(cosy);
  mult.gold = mult.gold.mul(guild); mult.xp = mult.xp.mul(guild);
  const global = Decimal.pow(TRANSCEND.powerPerEmber, s.emberTotal).mul(1 + ASCEND.perAscension * s.stats.ascensions);
  const level = Decimal.pow(CURVE.heroLevel.growth, s.level - 1);

  atk = atk.mul(level).mul(1 + p.atkPct / 100).mul(mult.atk).mul(global);
  hp = hp.mul(level).mul(1 + p.hpPct / 100).mul(mult.hp).mul(global);
  def = def.mul(level).mul(1 + p.defPct / 100).mul(mult.def).mul(global);

  // Anything past a cap converts instead of being wasted.
  let crit = Math.max(0, HERO.crit + p.crit), critDmg = Math.max(0, HERO.critDmg + p.critDmg);
  if (crit > 100) { critDmg += (crit - 100) * 2; crit = 100; }
  let aspd = HERO.aspd * (1 + p.haste / 100);
  if (aspd > HERO.maxAspd) { atk = atk.mul(aspd / HERO.maxAspd); aspd = HERO.maxAspd; }

  const critMult = 1 + (crit / 100) * (critDmg / 100);
  const compMult = 1 + p.comp / 100;
  let compRate = 0;                               // companion damage per second as a share of attack
  const companions = comps.map((id) => {
    const c = info('companions', id), hit = c.dmg * GACHA.starPower(s.companions[id].stars) * compMult;
    compRate += hit / c.every;
    return { id, el: c.el, every: c.every, hit };
  });
  let skillRate = 0, skillHeal = 0;
  skillMult *= 1 + rankOf(s, 'edge') * 0.08; const quick = 1 - rankOf(s, 'quick') * 0.02;
  const skills = skillsInUse(s).map((k, i) => { const cd = k.cd * quick; skillRate += k.power * skillMult / cd; skillHeal += k.heal / cd; return { ...k, cd, i, hit: k.power * skillMult }; });
  for (const f of friends) { compRate += f.hit / f.every; companions.push(f); }
  for (const c of team.fighters) { compRate += c.hit / c.every; companions.push(c); }
  let burstHeal = 0; for (const b of team.bursts) { compRate += b.hit / b.cd; burstHeal += b.heal / b.cd; }
  const elem = 1 + p.elem / 100;
  const dps = atk.mul((aspd * critMult + compRate + skillRate) * elem);
  return {
    atk, hp, def, crit, critDmg, aspd, critMult, elem, companions, compRate, dps, skills, skillRate, skillHeal, burstHeal, bursts: team.bursts, tap: 0.35 * (1 + rankOf(s, 'tap') * 0.25), cls,
    regen: Math.max(0, HERO.regen + p.regen), boss: 1 + p.boss / 100, luck: p.luck,
    gold: mult.gold.mul(1 + p.gold / 100), xp: mult.xp.mul(1 + p.xp / 100),
    weaponEl: equipped.weapon?.el || null, sets, pools: p, global,
  };
}

/** Log-scale rating used by auto-equip, the power number and boss retries. */
export function rating(st) {
  const tough = st.hp.mul(1 + st.regen / 8).add(st.def.mul(6));
  return st.dps.log10() * 0.62 + tough.log10() * 0.38
    + Math.log10(Math.max(0.1, st.boss)) * 0.15 + Math.log10(1 + st.pools.gold / 100) * 0.06 + Math.log10(1 + st.pools.xp / 100) * 0.05 + Math.log10(1 + st.luck / 100) * 0.12;
}
export const power = (st) => Decimal.pow(10, rating(st)).mul(5);

export function elementMult(attacker, defender) {
  if (!attacker || !defender) return 1;
  if (ELEMENTS[attacker].beats === defender) return COMBAT.elemStrong;
  if (ELEMENTS[defender].beats === attacker) return COMBAT.elemWeak;
  return 1;
}
/** Damage after defense. Works at any magnitude. */
export const mitigate = (dmg, def) => (dmg.lte(0) ? D(0) : dmg.mul(dmg).div(dmg.add(def)));

export const forgeCost = (s, slot, n = s.forge[slot]) => {
  const cut = 0.92 ** rank(s, 'bellows') * (rank(s, 'anvil') ? 0.75 : 1);
  return { gold: curve(CURVE.forgeGold, n).mul(cut).ceil(), dust: curve(CURVE.forgeDust, n).mul(cut).ceil() };
};
export const xpNeed = (level) => curve(CURVE.xpNeed, level - 1).floor();
