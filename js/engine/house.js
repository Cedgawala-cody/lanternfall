/* house.js - guild house rooms, meetings, and the numbers behind raids. The fight itself runs in sim.js. */
import { D, curve } from '../core/bignum.js';
import { CURVE, COMBAT, BIOMES } from '../config/balance.js';
import { PARTY, person, bondLevel } from '../config/people.js';
import { GUILD, nameOf } from '../config/guild.js';
import { ROOMS, ROOM_PRICE, MEETING, FEAST_KILLS, PLAN_BOOST, VOICES, MATTERS, RAIDS, RAID } from '../config/house.js';
import { bossFor, seeded } from '../config/bosses.js';
import { busy, note } from './guild.js';
import { addBuff, randomBuff } from './kit.js';

export const newHouse = () => ({ rooms: {}, meetAt: 0, meeting: null, plan: false, raidAt: { guild: 0, dungeon: 0 }, best: { guild: 0, dungeon: 0 } });
export const room = (s, id) => s.guild?.house.rooms[id] || 0;
export const roomBoost = (s, id) => 1 + room(s, id) * ROOMS[id].step;
export const roomPrice = (s, id) => curve(CURVE.gold, ROOM_PRICE.floor(room(s, id)) - 1).mul(ROOM_PRICE.kills).ceil();
export function buildRoom(s, id) {
  const c = roomPrice(s, id);
  if (!s.guild || s.gold.lt(c)) return false;
  s.gold = s.gold.sub(c); s.guild.house.rooms[id] = room(s, id) + 1;
  s.guild.xp += 8;
  note(s.guild, `The ${ROOMS[id].name.toLowerCase()} is now level ${room(s, id)}.`);
  return true;
}
const kills = (s, n) => curve(CURVE.gold, Math.max(1, s.runBest) - 1).mul(n).ceil();
const pick = (l, rng) => l[Math.floor(rng() * l.length)];
/** Give each speaker a line, never the same one twice in a row of speakers. */
function voices(list, key, rng) {
  const said = new Set(), out = [];
  for (const m of list) { const left = VOICES[person(m).mood][key].filter((x) => !said.has(x)); if (!left.length) continue; const text = pick(left, rng); said.add(text); out.push({ seed: m.seed, text }); if (out.length === 3) break; }
  return out;
}
/** Fractions become a chance, so small bonuses to training still count. */
const whole = (v, rng) => Math.floor(v) + (rng() < v % 1 ? 1 : 0);

/* ---------- Who is around ---------- */
export const free = (s) => (s.guild ? s.guild.members.filter((m) => !busy(s.guild, m.seed)) : []);
/** Members standing in the house. A few idle there; a meeting brings in everyone who can come. */
export function atHouse(s) {
  const here = free(s).filter((m) => !s.party.some((x) => x.seed === m.seed));
  return here.slice(0, s.guild?.house.meeting ? MEETING.seats : 3);
}

/* ---------- Meetings ---------- */
export const meetingReady = (s, now = Date.now()) => !s.guild.house.meeting && (now >= s.guild.house.meetAt || s.guild.house.meetAt > now + MEETING.coolMinutes * 60000 + 1000);
/** Call everyone in. Returns who came and what they said on the way. */
export function callMeeting(s, now = Date.now(), rng = Math.random) {
  const who = free(s);
  if (!who.length || !meetingReady(s, now)) return null;
  const a = pick(who, rng), rest = [...who, ...s.party].filter((x) => x.seed !== a.seed), b = rest.length ? pick(rest, rng) : a;
  s.guild.house.meeting = { a: a.seed, b: b.seed, matter: Math.floor(rng() * MATTERS.length) };
  return voices(who, 'arrive', rng);
}
export function matter(s) {
  const m = s.guild.house.meeting; if (!m) return null;
  const all = [...s.guild.members, ...s.party], name = (seed) => { const x = all.find((y) => y.seed === seed); return x ? nameOf(x) : 'Someone'; };
  return { ...MATTERS[m.matter], text: MATTERS[m.matter].text.replaceAll('{a}', name(m.a)).replaceAll('{b}', m.b === m.a ? 'the cat' : name(m.b)) };
}
export const feastPrice = (s) => kills(s, FEAST_KILLS);
/** Settle the meeting on a topic (choice = 0 or 1 for "hear"). Returns { lines, result } or null. */
export function holdMeeting(s, topic, choice = 0, now = Date.now(), rng = Math.random) {
  const g = s.guild, hs = g?.house;
  if (!hs?.meeting) return null;
  const who = free(s), boost = roomBoost(s, 'hall'), gained = [];
  const bond = (n) => { for (const m of who) m.bond += n * 600 * boost; for (const m of s.party) m.bond += n * 600 * boost; gained.push('stronger bonds'); };
  const train = (n) => { for (const m of who) m.train += whole(n * boost * roomBoost(s, 'yard'), rng); gained.push('training for everyone'); };
  const xp = (n) => { n = Math.round(n * boost); g.xp += n; gained.push(`${n} guild experience`); };
  let result;
  if (topic === 'plan') { hs.plan = true; xp(6); result = `Your next raid deals ${Math.round((PLAN_BOOST - 1) * 100)}% more damage.`; }
  else if (topic === 'train') { train(1); xp(6); result = `${who.length} member${who.length > 1 ? 's' : ''} trained together.`; }
  else if (topic === 'praise') { bond(2); xp(6); result = 'It got very quiet, in the good way.'; }
  else if (topic === 'feast') {
    const c = feastPrice(s); if (s.gold.lt(c)) return null;
    s.gold = s.gold.sub(c); bond(1.5); xp(20);
    const b = randomBuff(rng, 1); addBuff(s, b.k, b.p, 30); gained.push('a buff'); result = 'Not one crumb was left.';
  } else if (topic === 'hear') {
    const [, text, fx] = MATTERS[hs.meeting.matter].pick[choice] || MATTERS[hs.meeting.matter].pick[0];
    if (fx.kills < 0 && s.gold.lt(kills(s, -fx.kills))) return null;
    if (fx.bond) bond(fx.bond); if (fx.train) train(fx.train); if (fx.xp) xp(fx.xp);
    if (fx.kills > 0) { s.gold = s.gold.add(kills(s, fx.kills)); gained.push('gold'); } else if (fx.kills) s.gold = s.gold.sub(kills(s, -fx.kills));
    if (fx.marks) { s.marks += fx.marks; gained.push(`${fx.marks} Guild Marks`); }
    if (fx.plan) { hs.plan = true; gained.push('a plan for the next raid'); }
    if (fx.buff) { const b = randomBuff(rng, 1); addBuff(s, b.k, b.p, 30); gained.push('a buff'); }
    result = text;
  } else return null;
  const speak = [...who].sort(() => rng() - 0.5), key = topic === 'hear' ? 'praise' : topic;
  hs.meeting = null; hs.meetAt = now + MEETING.coolMinutes * 60000;
  note(g, `Meeting: ${result}`);
  return { lines: voices(speak, key, rng), result, gained };
}

/* ---------- Raids ---------- */
export const raidReady = (s, kind, now = Date.now()) => now >= s.guild.house.raidAt[kind] || s.guild.house.raidAt[kind] > now + RAIDS[kind].cool * 60000 + 1000;
/** One past your best, or straight to tiers well below floors you have already cleared. */
export function topTier(s, kind) { let t = s.guild.house.best[kind] + 1; while (RAIDS[kind].floor(t + 1) <= s.runBest * 0.7) t++; return t; }
/** Guild members as fighters. They hit three times harder in a raid than on the stairs. */
export function raiders(s, seeds) {
  return s.guild.members.filter((m) => seeds.includes(m.seed) && !s.party.some((x) => x.seed === m.seed)).map((m) => {
    const p = person(m), power = p.strength * (1 + m.train * GUILD.trainBonus) * (1 + bondLevel(m.bond) * PARTY.bondBonus);
    return { id: `raid-${m.seed}`, seed: m.seed, el: p.skill.el, every: p.every, hit: RAID.rate * power * p.every, skill: p.skill };
  });
}
export const raidMult = (s) => roomBoost(s, 'war') * (s.guild.house.plan ? PLAN_BOOST : 1);
export const sharing = (s, crew) => 1 + RAID.share * crew * roomBoost(s, 'kitchen');
/** The enemy in room n (0-based) of a raid. The same tier always has the same boss. */
export function raidFoe(kind, tier, n) {
  const d = RAIDS[kind], f = d.floor(tier), last = n === d.rooms - 1, base = curve(CURVE.enemyHp, f - 1), atk = curve(CURVE.enemyAtk, f - 1), plain = { aspd: 1, regen: 0, critCut: 1, enrage: 0, reward: 1, traits: [], time: d.limit, raid: true, elite: false };
  if (last) {
    const b = bossFor((kind === 'guild' ? 900000 : 700000) + tier * 10), traitHp = b.hp / (COMBAT.bossHp * COMBAT.guardianHp), hp = base.mul(d.bossHp * traitHp);
    return { ...plain, ...b, time: d.limit, regen: b.regen / 4, enrage: Math.min(b.enrage, RAID.enrageCap), deco: { ...b.deco, k: kind === 'guild' ? 1.7 : 1.5, aura: true }, hp, maxHp: hp, atk: atk.mul(b.atk) };
  }
  const r = seeded(tier * 31 + n), mob = BIOMES[(tier + n) % BIOMES.length], [art, name, color] = mob.mobs[Math.floor(r() * mob.mobs.length)], hp = base.mul(d.roomHp);
  return { ...plain, name: `Guardian ${name}`, art, color, el: mob.el, boss: false, elite: true, hp, maxHp: hp, atk: atk.mul(1.2) };
}
/** Seconds the raid should take, against the limit. st = the hero's stats. */
export function outlook(s, st, kind, tier, seeds) {
  const d = RAIDS[kind], crew = raiders(s, seeds), base = st.aspd * st.critMult + st.compRate + st.skillRate;
  const dps = st.atk.mul((base + crew.reduce((n, c) => n + c.hit / c.every, 0)) * st.elem * raidMult(s));
  let hp = D(0); for (let n = 0; n < d.rooms; n++) hp = hp.add(raidFoe(kind, tier, n).hp);
  const need = Math.min(1e6, hp.div(dps).toNumber() + (d.rooms - 1) * 1.2), boss = raidFoe(kind, tier, d.rooms - 1);
  const hurt = boss.atk.mul(boss.atk).div(boss.atk.add(st.def)).div(sharing(s, crew.length + s.party.length)).mul(COMBAT.enemyAspd * boss.aspd).sub(st.hp.mul(st.regen / 100 + st.skillHeal));
  const last = hurt.lte(0) ? 1e6 : Math.min(1e6, st.hp.div(hurt).toNumber());
  const ratio = Math.max(need / d.limit, need * (d.rooms > 1 ? 0.55 : 1) / last);
  return { need, limit: d.limit, word: ratio < 0.45 ? 'Easy' : ratio < 0.8 ? 'Good odds' : ratio < 1.05 ? 'Risky' : ratio < 1.6 ? 'Unlikely' : 'Hopeless for now', ratio };
}
/** Pay out. Gear is added by the simulation. Returns what was won. */
export function raidPay(s, st, raid, won, now = Date.now(), rng = Math.random) {
  const g = s.guild, hs = g.house, { kind, tier } = raid, d = RAIDS[kind], f = d.floor(tier), crew = g.members.filter((m) => raid.team.includes(m.seed)), first = won && tier > hs.best[kind], got = [];
  hs.raidAt[kind] = now + (won ? d.cool : d.cool / 3) * 60000;
  hs.plan = false;
  const xp = Math.round((22 + tier * 5) * (won ? 1 : 0.25)); g.xp += xp; got.push(['xp', xp]);
  for (const m of crew) { m.bond += won ? 600 : 200; m.train += whole((won ? 1 : 0.4) * roomBoost(s, 'yard'), rng); }
  if (won) {
    const gold = curve(CURVE.gold, f - 1).mul(st.gold).mul(RAID.gold[kind]).ceil(); s.gold = s.gold.add(gold); s.stats.goldEarned = s.stats.goldEarned.add(gold); got.push(['gold', gold.toString()]);
    if (kind === 'dungeon') { const dust = curve(CURVE.dust, f - 1).mul(90).ceil(); s.dust = s.dust.add(dust); got.push(['dust', dust.toString()]); }
    const gems = 15 + (first ? RAID.firstGems + tier * 4 : 0), marks = 4 + Math.floor(tier / 2); s.gems += gems; s.marks += marks; got.push(['gems', gems], ['marks', marks]);
    if (kind === 'guild') { s.keys += 1; s.chimes += 1; got.push(['keys', 1], ['chimes', 1]); }
    if (first) hs.best[kind] = tier;
  }
  const star = crew.length ? pick(crew, rng) : null;
  note(g, `${d.name}, tier ${tier}: ${won ? `${raid.boss} was beaten` : `${raid.boss} held out`}.${star ? ` ${nameOf(star)} ${won ? 'landed the last blow, or says so' : 'wants to go again'}.` : ''}`);
  return { won, first, got, tier, kind, boss: raid.boss };
}
