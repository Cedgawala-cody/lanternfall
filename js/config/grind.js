/* grind.js - the long game: materials from every area, parts, heirlooms, rare finds, great works, legends, and classes that are
   earned with daily and weekly quests. Only data and sums here; what happens is in features/grind.js.
   Everything made can be made again: heirlooms, legends and earned classes have no highest level. */
import { BIOMES } from './balance.js';

/* Two materials per area: one from everything that lives there, one from its elites and bosses. */
const two = (a, b) => ({ a, b });
const AREA = { mosswood: two('Moss Resin', 'Heartwood Splinter'), saltglass: two('Sea Glass', 'Black Pearl Shard'), cinder: two('Kiln Slag', 'Everhot Coal'), stormreach: two('Charged Feather', 'Bottled Thunder'), library: two('Drowned Page', 'Forbidden Ink'), basilica: two('Bell Bronze', 'Gilded Prayer') };
const FORM = { mosswood: ['nugget', 'cluster', 95], saltglass: ['crystal', 'gem', 190], cinder: ['rock', 'geode', 18], stormreach: ['cluster', 'crystal', 48], library: ['geode', 'cluster', 275], basilica: ['nugget', 'gem', 38] };
export const AREAS = BIOMES.map((b) => b.id), areaOf = (id) => BIOMES.find((b) => b.id === id);
export const MATS = {}; BIOMES.forEach((b, i) => { for (const k of ['a', 'b']) { const n = `${b.id}_${k}`; MATS[n] = { name: AREA[b.id][k], area: b.id, rare: k === 'b', pic: { key: n, seed: 77 + i * 13 + (k === 'b' ? 5 : 0), hue: FORM[b.id][2], sat: k === 'b' ? 78 : 46, tier: k === 'b' ? 3 : 0, form: FORM[b.id][k === 'b' ? 1 : 0] } }; } });
/* Chances for every enemy. Hunting in an area is three times as good. */
export const DROP = { a: 0.12, bAny: 0.012, bElite: 0.22, bBoss: 0.4, hunt: 3, find: 1 / 500, pity: 1500 };

const part = (name, area, wood, hue, form) => ({ name, area, pic: { key: `p_${area}`, seed: 400 + hue, hue, sat: 62, tier: 4, form }, cost: { [`${area}_a`]: 60, [`${area}_b`]: 6, ...wood } });
export const PARTS = {
  grip:  part('Rootbound Grip', 'mosswood', { '#wood': 30 }, 110, 'cluster'), lens: part('Tideglass Lens', 'saltglass', { '#fish': 25 }, 200, 'gem'), core: part('Everhot Core', 'cinder', { '#ore': 30 }, 8, 'geode'),
  coil:  part('Thunder Coil', 'stormreach', { '#ore': 30 }, 55, 'crystal'), sigil: part('Inked Sigil', 'library', { '#herb': 30 }, 262, 'geode'), bell: part('Choir Bell', 'basilica', { '#ore': 30 }, 42, 'gem'),
};
/* Rare finds. Every boss of an area may drop its own: one in 500, and after 1,500 bosses without it, for certain. */
const FIND = [['Rootjaw\u2019s Last Tooth', 'atkPct'], ['Heart of the Elder Slime', 'hpPct'], ['The Pale Claw', 'critDmg'], ['Undertow\u2019s Eye', 'luck'], ['Foreman\u2019s Whistle', 'defPct'], ['A Coal That Never Cools', 'elem'], ['The Regent\u2019s Monocle', 'xp'], ['Skybreaker\u2019s Pinion', 'comp'], ['The Overdue Book', 'xp'], ['The Archivist\u2019s Key', 'gold'], ['A Saint\u2019s Rusted Ring', 'boss'], ['The Keystone Itself', 'hpPct']];
export const FINDS = {}; BIOMES.forEach((b, i) => { for (const j of [0, 1]) { const [name, fx] = FIND[i * 2 + j]; FINDS[`${b.id}${j}`] = { name, area: b.id, half: j, fx: { [fx]: 12 }, pic: { key: `f_${b.id}${j}`, seed: 900 + i * 7 + j, hue: FORM[b.id][2] + 25 + j * 90, sat: 88, tier: 5, form: j ? 'gem' : 'crystal' } }; } });
/** Which boss of its area stands on this floor: 0 for the one at the end of the area, 1 for the one in the middle. */
export const halfOf = (floor) => (floor % 10 === 0 ? 0 : 1);

const look = (s, x, r = 8) => ({ s, r, f: 2, x });
export const HEIRLOOMS = {
  blade:   { name: 'Kilnheart Greatblade',   slot: 'weapon',  look: look(15, 'greatsword'), fx: { atkPct: 25 },  cost: { core: 2, grip: 2, coil: 1 },  text: 'Still warm from a kiln that went out ninety years ago.' },
  boots:   { name: 'Mossrunner Boots',       slot: 'boots',   look: look(142, 'sabatons'),  fx: { luck: 15 },    cost: { grip: 2, lens: 2, core: 1 },  text: 'They know the way. They do not always share it.' },
  gloves:  { name: 'Slagbound Gauntlets',    slot: 'hands',   look: look(9, 'gauntlets'),   fx: { critDmg: 30 }, cost: { core: 3, coil: 2 },           text: 'Made to hold things nobody should.' },
  lamp:    { name: 'Tideglass Lantern',      slot: 'lantern', look: look(20, 'glow'),       fx: { gold: 30 },    cost: { lens: 3, bell: 2 },           text: 'Its light moves like something seen from under water.' },
  coat:    { name: 'Coat of the Last Choir', slot: 'outfit',  look: look(21, 'robe'),       fx: { hpPct: 25 },   cost: { bell: 2, sigil: 2, lens: 1 }, text: 'It hums. You will get used to it.' },
  crown:   { name: 'Crown of Nine Bells',    slot: 'hat',     look: look(30, 'crystal'),    fx: { xp: 25 },      cost: { bell: 3, sigil: 2 },          text: 'Only eight of them ring.' },
  wings:   { name: 'Stormreach Wings',       slot: 'back',    look: look(101, 'angel'),     fx: { comp: 30 },    cost: { coil: 3, grip: 2 },           text: 'The storm wants them back.' },
  halo:    { name: 'Halo of the Unread',     slot: 'aura',    look: look(42, 'moon'),       fx: { elem: 25 },    cost: { sigil: 3, coil: 1, core: 1 }, text: 'Every letter ever crossed out, still glowing.' },
};
/* Only for beta testers: it cannot be made, but whoever has it can raise its level like any other. */
HEIRLOOMS.firstlight = { name: 'First Light Blade', gift: true, slot: 'weapon', look: look(35, 'greatsword'), fx: { atkPct: 25, xp: 25 }, cost: { core: 1, lens: 1, coil: 1, bell: 1, grip: 1 }, text: 'Forged on the first day, for those who came before the doors were open.' };
/* Great works need a Weekly Crest each. */
export const WORKS = {
  alloy: { name: 'Ninefold Alloy',  cost: { grip: 3, core: 3, coil: 3, '@crest': 1 }, pic: { key: 'w_alloy', seed: 31, hue: 22, sat: 90, tier: 5, form: 'geode' } },
  cloth: { name: 'Moonless Cloth',  cost: { lens: 3, sigil: 3, grip: 3, '@crest': 1 }, pic: { key: 'w_cloth', seed: 32, hue: 285, sat: 80, tier: 5, form: 'crystal' } },
  wick:  { name: 'Everburning Wick', cost: { bell: 3, core: 3, sigil: 3, '@crest': 1 }, pic: { key: 'w_wick', seed: 33, hue: 50, sat: 96, tier: 5, form: 'gem' } },
};
const all = (n) => Object.fromEntries(Object.keys(MATS).filter((k) => !MATS[k].rare).map((k) => [k, n]));
export const LEGENDS = {
  worldsplitter: { name: 'Worldsplitter',               slot: 'weapon',  look: look(43, 'scythe', 12),  mult: { atk: 0.25 }, need: { blade: 5, gloves: 5 },  finds: ['cinder1', 'mosswood0', 'stormreach0'], cost: { alloy: 25, cloth: 5, wick: 5, ...all(500) }, text: 'It has only ever been swung once. That is why there is a stair.' },
  mantle:        { name: 'Mantle of the Long Night',    slot: 'back',    look: look(63, 'batwing', 12), mult: { hp: 0.25, def: 0.25 }, need: { coat: 5, wings: 5 }, finds: ['library0', 'saltglass1', 'stormreach1'], cost: { cloth: 25, alloy: 5, wick: 5, ...all(500) }, text: 'Cut from the hour before dawn. The hour has not come back since.' },
  lastlantern:   { name: 'The Last Lantern',            slot: 'lantern', look: look(35, 'glow', 12),    mult: { gold: 0.4, xp: 0.4 }, need: { lamp: 5, crown: 5 }, finds: ['basilica0', 'basilica1', 'cinder0'], cost: { wick: 25, alloy: 5, cloth: 5, ...all(500) }, text: 'When every other light is out, this one is yours.' },
};
/* Earned classes. Each has its own daily and weekly quest, and both give its Seals. The key is also its key in classes.js. */
export const LINES = {
  vanguard:  { seal: 'Ashen Seal',    area: 'cinder',     cost: { core: 5, grip: 2 },  day: ['el:fire', 200],   week: ['bosses', 40],     dayName: 'Put It Out',          weekName: 'Heads on the Kiln' },
  tidecaller:{ seal: 'Tide Seal',     area: 'saltglass',  cost: { lens: 5, bell: 2 },  day: ['fish', 60],       week: ['fish', 400],      dayName: 'Catch of the Day',    weekName: 'Empty Nets, Full Boats' },
  delver:    { seal: 'Hollow Seal',   area: 'library',    cost: { sigil: 5, core: 2 }, day: ['mined', 60],      week: ['mined', 400],     dayName: 'Sixty Swings',        weekName: 'The Long Shift' },
  sage:      { seal: 'Verdant Seal',  area: 'mosswood',   cost: { grip: 5, sigil: 2 }, day: ['el:venom', 200],  week: ['el:venom', 1200], dayName: 'Weeding',             weekName: 'Overgrown' },
  stormblade:{ seal: 'Thunder Seal',  area: 'stormreach', cost: { coil: 5, lens: 2 },  day: ['elites', 20],     week: ['elites', 140],    dayName: 'The Golden Ones',     weekName: 'Storm Season' },
  arbiter:   { seal: 'Dawn Seal',     area: 'basilica',   cost: { bell: 5, coil: 2 },  day: ['contracts', 3],   week: ['contracts', 20],  dayName: 'Three Good Deeds',    weekName: 'A Reputation' },
};
export const PAY = { daySeals: 2, weekSeals: 8, crest: 1, common: 20, rare: 3, gems: 40, weekGems: 150 };
export const CLASS_SEALS = 40, FINAL = { key: 'nightkeeper', marks: 100, rank: 2 };       // a Day Mark is given for a day with all six dailies done
export const QUEST_TEXT = { bosses: 'Defeat # bosses', fish: 'Catch # fish', mined: 'Dig up # stones', elites: 'Defeat # elites', contracts: 'Finish # contracts', 'el:fire': 'Defeat # Fire enemies', 'el:venom': 'Defeat # Venom enemies' };

/* Enhancements. The weapon, the class and every piece of armour have their own, in six types. Each type keeps its own level per slot,
   for good, and changing between types is free. */
export const TYPES = {
  might:    { name: 'Might',    area: 'cinder',     part: 'core',  hue: 8,   color: '#ff7a4a', fx: { atkPct: 6, boss: 4 },              text: 'Hits harder, bosses most of all.' },
  fortune:  { name: 'Fortune',  area: 'saltglass',  part: 'lens',  hue: 195, color: '#5fd0f0', fx: { gold: 6, luck: 3, xp: 4 },         text: 'More gold, better finds, faster levels.' },
  arcane:   { name: 'Arcane',   area: 'library',    part: 'sigil', hue: 270, color: '#b48cff', fx: { elem: 5, critDmg: 5 },             text: 'Stronger elements and harder critical hits.' },
  mender:   { name: 'Mender',   area: 'mosswood',   part: 'grip',  hue: 105, color: '#8be36a', fx: { hpPct: 5, regen: 0.15, comp: 4 },  text: 'Keeps you standing, and your companions fighting.' },
  tempest:  { name: 'Tempest',  area: 'stormreach', part: 'coil',  hue: 52,  color: '#ffe066', fx: { haste: 1, crit: 0.6, critDmg: 3 }, text: 'Faster strikes, more of them critical.' },
  guardian: { name: 'Guardian', area: 'basilica',   part: 'bell',  hue: 40,  color: '#ffd9a0', fx: { defPct: 6, hpPct: 4 },             text: 'Thicker armour and a longer life.' },
};
export const ENH = { weapon: ['Weapon', 1], class: ['Class', 1], helm: ['Helm', 0.5], armor: ['Armor', 0.5], gloves: ['Gloves', 0.5], ring: ['Ring', 0.5], amulet: ['Amulet', 0.5], boots: ['Boots', 0.5], charm: ['Back', 0.5] };
export const enhId = (slot, type) => `enh:${slot}:${type}`, enhOf = (id) => { const [k, slot, type] = String(id).split(':'); return k === 'enh' && ENH[slot] && TYPES[type] ? { slot, type } : null; };
/** How many times the bonuses of its type an enhancement gives. Every tenth level is an awakening, worth 15% more. */
export const enhPower = (slot, lv) => lv * ENH[slot][1] * (1 + Math.floor(lv / 10) * 0.15);
export const enhCost = (slot, type, lv) => { const T = TYPES[type], k = 0.4 + ENH[slot][1] * 0.6; return { [`${T.area}_a`]: Math.ceil(12 * k * growth(lv, 0.35)), ...(lv >= 3 ? { [`${T.area}_b`]: Math.ceil(1.5 * k * growth(lv, 0.25)) } : {}), ...(lv % 10 === 9 ? { [T.part]: Math.ceil((lv + 1) / 10) } : {}) }; };

/* ---------- Sums ---------- */
export const timesCost = (cost, k) => Object.fromEntries(Object.entries(cost).map(([m, n]) => [m, Math.ceil(n * k)]));
/** What the next level costs. Level 0 is not made yet. */
export const growth = (lv, step = 0.5) => (1 + lv * step) * 1.06 ** lv;
/** What all of it gives: [[bonuses, times]], and factors for whole stats. */
export function grindFx(s) {
  const G = s.grind, fx = [], mult = {}; if (!G) return { fx, mult };
  for (const k in G.own) if (HEIRLOOMS[k]) fx.push([HEIRLOOMS[k].fx, 1 + (G.own[k] - 1) * 0.4]); else if (LEGENDS[k]) for (const m in LEGENDS[k].mult) mult[m] = (mult[m] || 1) * (1 + LEGENDS[k].mult[m] + (G.own[k] - 1) * 0.05);
  for (const k in G.enh) { const e = G.enh[k], lv = e.lv[e.on]; if (lv) fx.push([TYPES[e.on].fx, enhPower(k, lv)]); }
  for (const k in G.finds) if (FINDS[k]) fx.push([FINDS[k].fx, Math.sqrt(G.finds[k])]); return { fx, mult };
}
