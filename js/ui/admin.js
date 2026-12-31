/* admin.js - the owner's workshop. Nothing in the game mentions it.
   Open: press Insert, click the Lanternfall title seven times quickly, or type the word below. */
import { ranksPage } from './rank.js';
import { h, text, icon } from './dom.js';
import { morePages, tend as tendRules } from './admin-more.js';
import { consolePage } from './console.js';
import { ordersPage } from './orders.js';
import { subnav } from './subnav.js';
import { serverPage } from './server.js';
import { D, fmt } from '../core/bignum.js';
import { pack, unpack, parseImport } from '../core/storage.js';
import { giveFile } from './phone.js';
import { CURRENCIES, SHOPS } from '../config/shops.js';
import { SLOTS, SLOT_KEYS, SETS, ELEMENTS, AFFIXES, affixStrength, rarity, CONSTELLATION, GACHA, GACHA_TIERS, RELICS, COMPANIONS } from '../config/balance.js';
import { BUFFS, BUFF_KEYS, BUFF_SIZES } from '../config/buffs.js';
import { PARTS, PART_KEYS, SHAPES, KINDS, gearLook, lookOf, shapeName } from '../config/cosmetics.js';
import { classFor, masteryNeed } from '../config/classes.js';
import { CALAMITY_KEYS, bossFor, nextBossFloor } from '../config/bosses.js';
import { makeId } from '../config/collect.js';
import { TITLES, titleOf, foundTitle, addFound, wearTitle, cleanFx, fxText } from '../config/titles.js';
import { fxEditor } from './titles.js';
import { PARTY, partySize, PLACES, person } from '../config/people.js';
import { GUILD, guildName } from '../config/guild.js';
import { ROOM_KEYS, RAIDS } from '../config/house.js';
import { QUESTS, COUNTERS } from '../config/quests.js';
import { makeItem, itemName, gradeOf } from '../engine/items.js';
import { found } from '../engine/guild.js';
import { addBuff } from '../engine/kit.js';
import { grant, slotStrongest } from '../engine/gacha.js';
import { claimQuests } from '../engine/quests.js';
import { claimAll } from '../engine/progress.js';
import { rollShop } from '../engine/shops.js';
import { heroId, addHero, heroInfo, bestLine } from '../features/heroes.js';
import { bannerOf } from '../features/wish.js';
import { addEgg, hatch, tend, find as findPet, xpAt } from '../features/pets.js';
import { findCard, sortCards } from '../features/skills.js';
import { newFurniture, decorate } from '../features/home.js';
import { festivalAt, sync as syncFest, festLook } from '../features/season.js';
import { JOB_KEYS } from '../features/craft.js';

export const WORD = 'kindle', CLICKS = 7;
const SPEEDS = [1, 2, 5, 10, 50], TIMES = [1, 2, 10, 100, 1000, 1e6], SAFE = 1e15, FRESH = { speed: 1, god: false, one: false, loot: false, wait: false, gold: 1, xp: 1, power: 1, life: 1, quick: 1, crit: false, clock: false, rich: false, boosts: false };
let box = null, points = [], page = 'server';             // points = checkpoints, kept until the game is closed

/** Watch for the way in. */
export function listen(g) {
  let typed = '', taps = [];
  Object.assign(g.cheat, FRESH);
  addEventListener('keydown', (e) => {
    if (e.key === 'Insert' && !e.ctrlKey && !e.shiftKey && !e.altKey) { e.preventDefault(); if (!e.repeat) toggle(g); return; }      // also from inside one of its own boxes
    if (e.key === 'Escape' && box && !document.querySelector('dialog[open]')) { toggle(g); return; }
    if (e.target.closest?.('input, textarea, select') || e.key.length !== 1) return;
    if (e.key === '/' && !e.ctrlKey && !e.metaKey && !document.querySelector('dialog[open]')) { e.preventDefault(); page = 'console'; if (box) toggle(g); toggle(g); box.console.focus(); return; }
    typed = (typed + e.key.toLowerCase()).slice(-WORD.length);
    if (typed === WORD) { typed = ''; toggle(g); }
  });
  for (const way of document.querySelectorAll('.brand, .levelrow .lv')) way.addEventListener('click', () => {      // the title, or the level on a phone
    const now = Date.now();
    taps = [...taps.filter((t) => now - t < 4000), now];
    if (taps.length >= CLICKS) { taps = []; toggle(g); }
  });
  setInterval(() => { if (g.cheat.wait) endWaits(g.s); }, 2000); setInterval(() => tendRules(g), 500);
}
export function toggle(g) {
  if (box) { box.remove(); box = null; return; }
  checkpoint(g, 'Panel opened'); box = build(g); popUp(box);
}
/* ---------- A window you can move and resize. It stays where you left it until the game is reloaded. ---------- */
let spot = null;
function popUp(el) {
  document.body.append(el); if (innerWidth < 700) return;                       // on a phone it fills the screen
  const put = (x, y) => { spot = { ...spot, x: Math.max(80 - el.offsetWidth, Math.min(innerWidth - 80, x)), y: Math.max(0, Math.min(innerHeight - 50, y)) }; el.style.left = `${spot.x}px`; el.style.top = `${spot.y}px`; };
  if (spot?.w) { el.style.width = `${Math.min(spot.w, innerWidth)}px`; el.style.height = `${Math.min(spot.h, innerHeight)}px`; }
  put(spot?.x ?? (innerWidth - el.offsetWidth) / 2, spot?.y ?? (innerHeight - el.offsetHeight) / 2);
  const bar = el.querySelector('.grip');
  bar.addEventListener('pointerdown', (e) => {
    if (e.button || e.target.closest('button')) return; const dx = e.clientX - el.offsetLeft, dy = e.clientY - el.offsetTop, move = (m) => put(m.clientX - dx, m.clientY - dy);
    bar.setPointerCapture(e.pointerId); bar.addEventListener('pointermove', move); bar.addEventListener('lostpointercapture', () => bar.removeEventListener('pointermove', move), { once: true });
  });
  new ResizeObserver(() => { if (el.isConnected) spot = { ...spot, w: el.offsetWidth, h: el.offsetHeight }; }).observe(el);
}
function checkpoint(g, why) { points.unshift({ at: new Date(), why, floor: g.s.floor, level: g.s.level, data: pack(g.s) }); points = points.slice(0, 8); }

/** Roll until a piece of the wanted kind turns up; shape null takes the first. */
export function forgeItem(s, { slot, shape = null, rar, floor, set = null, el = null, perfect = false }, rng = Math.random) {
  const part = PART_KEYS.find((k) => PARTS[k].from === slot);
  let it;
  for (let i = 0; i < 4000; i++) {
    it = makeItem(s.nextId++, { floor, rar, slot, rng });
    if (perfect) { it.q = 1.15; for (const a of it.affixes) a.v = Math.round(AFFIXES[a.k].base * affixStrength(rar) * 13) / 10; }
    if (el && it.el) it.el = el;
    if (set) it.set = set;
    if (!shape || lookOf(part, gearLook(it)).shape === shape) break;
  }
  return it;
}
/** Every timer in the game is over. */
function endWaits(s) {
  const gu = s.guild, now = Date.now();
  s.altar.freeAt = 0; s.altar.paid = 0; s.town.fortuneAt = 0;
  if (gu) { gu.house.meetAt = 0; gu.house.raidAt = { guild: 0, dungeon: 0 }; for (const m of gu.members) m.sparAt = 0; for (const e of gu.events) if (!e.result) e.end = now; }
}

function build(g) {
  /* ---------- Small parts ---------- */
  const btn = (label, run, kind = '') => h('button.btn.slim' + kind, { type: 'button', onclick: run }, label);
  const pick = (label, options, value) => { const s = h('select', { 'aria-label': label }, options.map(([v, t]) => h('option', { value: String(v) }, t))); if (value !== undefined) s.value = String(value); s.named = label; return s; };
  const field = (label, value, cls = '') => { const f = h('input' + cls, { type: 'text', 'aria-label': label, value: String(value), spellcheck: 'false' }); f.named = label; return f; };
  const line = (...kids) => h('div.line', {}, kids.map((k) => (k.named ? h('label', {}, k.named, k) : k)));
  const part = (title, ...kids) => h('section', {}, h('h3', {}, title), ...kids);
  const said = h('p.small.good.said', { role: 'status' }), say = (t, ok = true) => { text(said, t); said.className = `small said ${ok ? 'good' : 'bad'}`; };
  const done = (msg) => { g.sim.recompute(); g.bus.emit('gear'); g.sim.dirty.inventory = true; g.changed(true); g.renderer.open(g.renderer.current, true); say(msg); };
  /** Read a whole number from a box, or complain and return null. */
  const whole = (el, low, high) => { const n = Math.floor(Number(el.value.replace(/[, ]/g, ''))); if (!el.value.trim() || !Number.isFinite(n)) { say(`${el.named} needs a number.`, false); return null; } return Math.min(high, Math.max(low, n)); };
  /** A box, a button, and what to do with the number. */
  const setter = (label, value, low, high, action, run) => { const f = field(label, value); return [f, btn(action, () => { const n = whole(f, low, high); if (n !== null) done(run(n)); })]; };
  const seed = () => 1 + Math.floor(Math.random() * 2147483000), grades = Array.from({ length: 25 }, (_, i) => [i + 0.4, gradeOf(i + 0.4).text]), gradePick = (label, v = 6.4) => pick(label, grades, v);
  const s = () => g.s, busy = () => { if (g.sim.raid || g.sim.duel) { say('Finish the raid or duel first.', false); return true; } return false; };
  const someone = (score, more = {}) => ({ seed: seed(), score, bond: 0, ...more });
  const guild = () => { if (!s().guild) { found(s(), { name: guildName(), motto: '', color: '#b5483f', emblem: 'lantern' }); g.toast(`${s().guild.name} was founded for you`); } return s().guild; };

  /* ---------- Hero ---------- */
  const coin = pick('Currency', Object.entries(CURRENCIES).map(([k, c]) => [k, c.name])), sum = field('Amount', '1e6');
  const put = (k, n, set) => { if (k === 'comets') { s().wish.comets = Math.min(SAFE, (set ? 0 : s().wish.comets) + Math.floor(Math.min(SAFE, n.toNumber()))); return; } const small = typeof s()[k] === 'number'; if (small) s()[k] = Math.min(SAFE, (set ? 0 : s()[k]) + Math.floor(Math.min(SAFE, n.toNumber()))); else s()[k] = set ? n : s()[k].add(n); };
  const give = (set) => () => {
    let n; try { n = D(sum.value.trim().replace(/[, ]/g, '')); } catch { n = null; }
    if (!n || !sum.value.trim() || !Number.isFinite(n.mantissa) || !Number.isFinite(n.exponent) || n.lt(0)) return say('That is not a number I can use.', false);
    put(coin.value, n, set); done(`${CURRENCIES[coin.value].name} ${set ? 'set' : 'added'}.`);
  };
  const jump = (n) => { if (g.s.place) g.travel(null); s().runBest = Math.max(n, s().runBest); s().bestFloor = Math.max(n, s().bestFloor); s().retry = null; g.sim.goTo(n); };
  const floorBox = field('Floor', s().floor), clsGrade = gradePick('Class grade'), clsEl = pick('Element', [['', 'Any'], ...Object.entries(ELEMENTS).map(([k, e]) => [k, e.name])]);
  const become = () => {
    let ref; for (let i = 0; i < 500; i++) { ref = { seed: seed(), score: Number(clsGrade.value), kills: 0 }; if (!clsEl.value || classFor(ref).el === clsEl.value) break; }
    s().roster.unshift(s().cls); s().roster.length = Math.min(s().roster.length, 20); s().cls = ref; done(`You are now a ${classFor(ref).name}.`);
  };
  const buffK = pick('Buff', BUFF_KEYS.map((k) => [k, BUFFS[k].name])), buffP = pick('Size', BUFF_SIZES.map((b) => [b.p, b.name || 'Normal']), 5), buffM = field('Minutes', 60);
  const hero = h('div', {},
    part('Currency', line(coin, sum, btn('Add', give(false), '.go'), btn('Set to this', give(true))), line(btn('Fill every currency', () => { for (const k of Object.keys(CURRENCIES)) if (k !== 'embers') put(k, D(typeof s()[k] === 'number' ? 1e6 : 1e30), false); done('Your pockets are full.'); }))),
    part('Level and floor', line(...setter('Level', s().level, 1, 1e7, 'Set level', (n) => { s().level = n; s().xp = D(0); return `You are level ${n}.`; })),
      line(floorBox, btn('Go to floor', () => { if (busy()) return; const n = whole(floorBox, 1, 1e7); if (n !== null) { jump(n); done(`Welcome to floor ${n}.`); } }))),
    part('Class', line(clsGrade, clsEl, btn('Become a new class', become)), line(...setter('Mastery', 10, 0, 1e6, 'Set mastery', (n) => { s().cls.kills = masteryNeed(n); return `Mastery ${n}.`; }))),
    part('Buffs', line(buffK, buffP, buffM, btn('Give', () => { const m = whole(buffM, 1, 1e5); if (m !== null) { addBuff(s(), buffK.value, Number(buffP.value), m); done(`${BUFFS[buffK.value].name} for ${m} minutes.`); } })),
      line(btn('All buffs, 1 hour', () => { for (const k of BUFF_KEYS) addBuff(s(), k, 2, 60); done('All buffs are on.'); }), btn('Fully rested', () => { s().rested = 7200; done('You feel wonderful.'); }), btn('Remove all buffs', () => { s().buffs = []; s().rested = 0; done('Buffs removed.'); }, '.quiet'))));

  /* ---------- Items ---------- */
  const slot = pick('Slot', SLOT_KEYS.map((k) => [k, SLOTS[k].name]), 'charm'), shape = pick('Look', []);
  const shapes = () => { const p = PART_KEYS.find((k) => PARTS[k].from === slot.value); shape.replaceChildren(h('option', { value: '' }, 'Any look'), ...[...new Set([...(KINDS[p] || []), ...SHAPES[p]].flat())].filter((x) => x !== 'none').map((x) => h('option', { value: x }, shapeName(x)))); };
  slot.addEventListener('change', shapes); shapes();
  const rare = pick('Rarity', Array.from({ length: 21 }, (_, i) => [i, rarity(i).name]), 5), ilvl = field('Item level', Math.max(1, s().bestFloor)), setK = pick('Set', [['', 'By chance'], ...Object.entries(SETS).map(([k, x]) => [k, x.name])]), itemEl = pick('Weapon element', [['', 'Any'], ...Object.entries(ELEMENTS).map(([k, e]) => [k, e.name])]);
  const perfect = h('input', { type: 'checkbox', checked: true }), spec = (more) => ({ rar: Number(rare.value), set: setK.value || null, el: itemEl.value || null, perfect: perfect.checked, ...more });
  const stash = (it) => { it.lock = true; s().inventory.push(it); g.sim.trimInventory(); it.lock = false; };
  const make = (wear) => () => { const n = whole(ilvl, 1, 1e7); if (n === null) return; const it = forgeItem(s(), spec({ slot: slot.value, shape: shape.value || null, floor: n })); if (wear) g.sim.wear(it); else stash(it); done(`${wear ? 'Now wearing' : 'In your bag'}: ${itemName(it)}.`); };
  const items = h('div', {},
    part('Make an item', line(slot, shape, rare), line(ilvl, setK, itemEl), h('label.check', {}, perfect, h('span', {}, 'Perfect rolls')),
      line(btn('Make and wear', make(true), '.go'), btn('Put in bag', make(false)), btn('Dress me in all 8 slots', () => { const n = whole(ilvl, 1, 1e7); if (n === null) return; for (const k of SLOT_KEYS) g.sim.wear(forgeItem(s(), spec({ slot: k, floor: n }))); done(`Eight pieces of ${rarity(Number(rare.value)).name} gear, all on.`); }))),
    part('Forge', line(...setter('Forge level', 50, 0, 1e5, 'Set on every slot', (n) => { for (const k of SLOT_KEYS) s().forge[k] = n; return `Every slot is +${n}.`; }))),
    part('Bag', line(btn('Lock all', () => { for (const it of s().inventory) it.lock = true; done('Everything in the bag is locked.'); }), btn('Salvage all unlocked', () => { const n = g.sim.salvageAll(1e6); done(`Salvaged ${n} items.`); }), btn('Empty the bag', () => { const n = s().inventory.length; s().inventory = []; done(`${n} items gone.`); }, '.danger'))));

  /* ---------- Collection and titles ---------- */
  const what = pick('Kind', [['relics', 'Relics'], ['companions', 'Companions']]), tier = pick('Rarity', GACHA_TIERS.map((t, i) => [i, t.name]), 3), colGrade = gradePick('Grade', 8.4), many = field('How many', 5);
  const after = (b) => slotStrongest(s(), b);
  const ownFx = fxEditor(), own = field('Title', 'Queen of the Stairs', '.long'), ownGrade = gradePick('How ornate', 9.4), fam = pick('Family', Object.entries(TITLES).map(([k, t]) => [k, t.feat])), famRank = field('Rank', 5), titleN = field('How many', 10);
  const collect = h('div', {},
    part('Relics and companions', line(what, tier, colGrade), line(many, btn('Give', () => { const n = whole(many, 1, 200); if (n === null) return; for (let i = 0; i < n; i++) grant(s(), what.value, makeId(Number(tier.value), Number(colGrade.value), Math.random)); after(what.value); done(`${n} new ${what.value}. The strongest are slotted.`); }, '.go')),
      line(btn('One of every named one', () => { for (const [b, all] of [['relics', RELICS], ['companions', COMPANIONS]]) { for (const id of Object.keys(all)) if (!s()[b][id]) grant(s(), b, id); after(b); } done('Every named relic and companion is yours.'); }), btn(`${GACHA.maxStars} stars on everything`, () => { for (const b of ['relics', 'companions']) { for (const x of Object.values(s()[b])) { x.stars = GACHA.maxStars; x.copies = 0; } after(b); } done('Everything shines.'); }))),
    part('Write your own title', line(own, ownGrade), h('p.dim.small', {}, 'Fill in any attributes you like, in percent. Leave all of them empty for random ones.'), ownFx.el, line(btn('Wear it', () => { const t = own.value.trim().slice(0, 32); if (!t) return say('Write some words first.', false); const b = cleanFx(ownFx.read()), f = { s: seed(), r: Number(ownGrade.value), t, ...(b ? { b } : {}) }; addFound(s(), f); wearTitle(s(), `f:${f.s}`, true); g.sim.recompute(); done(`You now wear \u201c${t}\u201d: ${fxText(foundTitle(f).fx)}. Press again for another frame.`); }, '.go'))),
    part('Other titles', line(titleN, btn('Give one-of-a-kind titles', () => { const n = whole(titleN, 1, 100); if (n === null) return; for (let i = 0; i < n; i++) s().title.found.unshift({ s: seed(), r: Number(ownGrade.value) }); s().title.found.length = Math.min(300, s().title.found.length); done(`${n} titles, as ornate as chosen above.`); })),
      line(fam, famRank, btn('Unlock and wear', () => { const n = whole(famRank, 1, 1e4); if (n === null) return; s().title.seen[fam.value] = Math.max(n, s().title.seen[fam.value] || 0); wearTitle(s(), `${fam.value}:${n}`, true); g.sim.recompute(); done(`You are now ${titleOf(s(), fam.value, n).text}.`); }))),
    part('Monster book', line(btn('Mark every wanderer as beaten', () => { for (const id of g.library.names.keys()) s().met[id] = s().met[id] || 1; done('The book is complete.'); }))));

  /* ---------- Fights ---------- */
  const bossF = field('Boss floor', nextBossFloor(s().floor)), raidK = pick('Raid', Object.entries(RAIDS).map(([k, d]) => [k, d.name])), raidT = field('Tier', 5);
  const fight = (n) => { if (busy()) return; jump(n); s().autoAdvance = true; s().kills = 1e6; g.sim.spawn(); done(`${bossFor(n).name} is waiting.`); scrollTo({ top: 0, behavior: 'smooth' }); };
  const fights = h('div', {},
    part('Boss', line(bossF, btn('Fight this boss now', () => { const n = whole(bossF, 1, 1e7); if (n !== null) fight(nextBossFloor(n)); }, '.go')), line(btn('Next Calamity', () => fight(Math.ceil((s().floor + 1) / 75) * 75)))),
    part('This fight', line(btn('Defeat the enemy', () => { if (!g.sim.enemy) return say('Nobody to fight right now.', false); g.sim.damage(g.sim.enemy.maxHp.mul(2), true, 'hero'); say('Done.'); }), btn('Heal me', () => { g.sim.heroHp = g.sim.st.hp; say('Full health.'); }), btn('Turn it into an elite', () => { const e = g.sim.enemy; if (!e || e.boss || e.duel || e.raid) return say('That only works on an ordinary enemy.', false); e.elite = true; g.bus.emit('spawn', e); say('It is golden now.'); }))),
    part('Raids', line(raidK, raidT, btn('Raid this tier now', () => {
      const n = whole(raidT, 1, 1e6); if (n === null || busy()) return;
      const gu = guild(), k = raidK.value, best = gu.house.best[k]; gu.house.raidAt[k] = 0; gu.house.best[k] = Math.max(best, n - 1);
      if (!g.sim.startRaid(k, n, gu.members.map((m) => m.seed))) return say('The raid could not start. Is the game paused?', false);
      say(`${RAIDS[k].name}, tier ${n}. Everyone in!`); scrollTo({ top: 0, behavior: 'smooth' });
    }, '.go')), line(btn('Unlock every tier up to this', () => { const n = whole(raidT, 1, 1e6); if (n === null) return; const b = guild().house.best; for (const k of Object.keys(b)) b[k] = Math.max(b[k], n); done(`Raid tiers up to ${n + 1} are open.`); }))));

  /* ---------- People ---------- */
  const folk = gradePick('Grade', 8.4), crowd = field('How many', 5);
  const people = h('div', {},
    part('Bring people', line(folk, crowd), line(
      btn('Guild members', () => { const n = whole(crowd, 1, 50); if (n === null) return; const gu = guild(); for (let i = 0; i < n; i++) gu.members.push(someone(Number(folk.value), { train: 0, wins: 0, asked: [], sparAt: 0 })); done(`${n} new members walked in.`); }, '.go'),
      btn('Applicants', () => { const n = whole(crowd, 1, 20); if (n === null) return; const gu = guild(); for (let i = 0; i < n; i++) gu.applicants.push(someone(Number(folk.value), { from: 'the stairs', asked: [], tested: null })); gu.applicants = gu.applicants.slice(-20); done('They are waiting to be interviewed.'); }),
      btn('Tavern guests', () => { s().town.tavern = Array.from({ length: PARTY.tavern }, () => someone(Number(folk.value), { liking: 9, talked: 0 })); done('The tavern is full of people who already like you.'); })),
      line(btn('Fill my party', () => { s().party = Array.from({ length: Math.min(60, partySize(s())) }, () => someone(Number(folk.value), { liking: 9, talked: 0 })); done(`${s().party.map((m) => person(m).name).join(', ')} joined you.`); }), btn('Meet someone on the stairs', () => { s().encounter = { ...someone(Number(folk.value), { liking: 9, talked: 0 }), until: s().stats.playTime + 600 }; done('Someone is going your way.'); }))),
    part('Party places', line(...setter('Extra places', 5, 0, 1000, 'Set', (n) => { s().seats = n; return `Your party has room for ${partySize(s())}.`; }))),
    part('Friendship and training', line(...setter('Bond level', 10, 0, 1e4, 'Set for everyone', (n) => { for (const m of [...s().party, ...s().friends, ...(s().guild?.members || [])]) m.bond = PARTY.bondSeconds * n * n; return `Everyone is at bond ${n}.`; })), line(...setter('Training', 20, 0, 1e5, 'Set for all members', (n) => { for (const m of guild().members) m.train = n; return `Every member has training ${n}.`; }))),
    part('Guild', line(...setter('Guild level', 10, 1, 1e5, 'Set level', (n) => { guild().xp = GUILD.need(n) + 0.01; return `Guild level ${n}.`; })), line(...setter('Room level', 10, 0, 1e5, 'Set every room', (n) => { for (const k of ROOM_KEYS) guild().house.rooms[k] = n; return `Every room is level ${n}.`; })), line(btn('Plan the next raid', () => { guild().house.plan = true; done('The next raid deals 25% more damage.'); }))),
    part('Travel', line(...Object.entries(PLACES).map(([k, p]) => btn(p.name, () => { if (busy()) return; if (k === 'house') guild(); g.travel(k); done(`Welcome to: ${p.name}.`); })), btn('Back to the stairs', () => { if (busy()) return; g.travel(null); done('Down you go.'); })), line(btn('New faces and food', () => { s().town.at = 0; s().town.city = ''; if (s().place) g.travel(s().place); done('New people are in town next time you visit.'); }))));

  /* ---------- Progress ---------- */
  const progress = h('div', {},
    part('Quests', line(btn('Finish and claim all contracts', () => { for (const q of s().quests.board) q.from = COUNTERS[q.kind](s(), q.arg) - q.goal; const r = claimQuests(s(), g.sim.st); done(`${r.count} claimed, +${fmt(r.gems)} gems.`); }), btn('Claim all milestones', () => done(`+${fmt(claimAll(s()))} gems.`))),
      line(...setter('Story chapter', s().quests.story + 1, 1, 1e6, 'Go to chapter', (n) => { s().quests.story = n - 1; return `The story is at chapter ${n}.`; })), line(...setter('Adventurer rank', 25, 0, 1e6, 'Set rank', (n) => { s().quests.done = n * QUESTS.contractsPerRank; return `Rank ${gradeOf(n / QUESTS.ranksPerLetter).text}.`; }))),
    part('Trophies', line(...setter('Of each Calamity', 1, 0, 1e4, 'Set trophies', (n) => { s().trophies = n ? Object.fromEntries(CALAMITY_KEYS.map((k) => [k, n])) : {}; if (n) s().bestCalamity = Math.max(75, s().bestCalamity); return n ? `${n} of each trophy on the wall.` : 'The wall is empty.'; }))),
    part('Ascension', line(...setter('Ascensions', 5, 0, 1e6, 'Set', (n) => { s().stats.ascensions = Math.max(n, 0); s().ascensions = n; return `${n} Ascensions.`; })), line(...setter('Star rank', 10, 0, 5000, 'Light the whole constellation', (n) => { s().constellation = n ? Object.fromEntries(Object.entries(CONSTELLATION).map(([k, c]) => [k, c.cap ? Math.min(c.cap, n) : n])) : {}; return `Every star is at rank ${n}, or its limit.`; }))),
    part('Transcendence', line(...setter('Embers', 5, 0, 1e5, 'Set embers', (n) => { s().embers = n; s().emberTotal = n; return `${n} Embers, each \u00d71.5 power.`; })), line(...setter('Rarities past Mythic', 3, 0, 500, 'Open', (n) => { s().tierUnlock = n; return n ? `Gear up to ${rarity(5 + n).name} can drop, once you are deep enough.` : 'Gear stops at Mythic again.'; }))));

  /* ---------- Rules ---------- */
  const rule = (label, note, key) => { const c = h('input', { type: 'checkbox', checked: !!g.cheat[key], 'data-rule': key, onchange: () => { g.cheat[key] = g.sim.cheat[key] = c.checked; tendRules(g); } }); return h('label.check', {}, c, h('span', {}, label, h('br'), h('span.dim.small', {}, note))); };
  const dial = (label, key, list) => { const d = pick(label, list.map((x) => [x, `${fmt(D(x))}\u00d7`]), g.cheat[key]); d.addEventListener('change', () => { g.cheat[key] = g.sim.cheat[key] = Number(d.value); }); return d; };
  const skipH = field('Hours', 8);
  const rules = h('div', {},
    part('Always on', rule('I cannot be hurt', 'Works in duels and raids too', 'god'), rule('One hit defeats anything', 'Mine, my party\u2019s or a companion\u2019s', 'one'), rule('Every enemy drops an item', 'Instead of about one in six', 'loot'), rule('Nothing makes me wait', 'Altar, meetings, raids, events and spars are always ready', 'wait')),
    part('Faster', line(dial('Game speed', 'speed', SPEEDS), dial('Gold', 'gold', TIMES), dial('Experience', 'xp', TIMES)), h('p.dim.small', {}, 'Rules stay on after you close the panel, and switch off when you reload the game.')),
    part('Time', line(skipH, btn('Skip ahead', () => { if (busy()) return; const n = whole(skipH, 1, 168); if (n === null) return; if (g.s.place) g.travel(null); const r = g.sim.fastForward(n * 3600); done(`${n} hour${n > 1 ? 's' : ''} passed.`); g.welcome(r); }, '.go')), line(btn('End every wait once', () => { endWaits(s()); done('Every wait is over.'); }), btn('Restock shops', () => { for (const id of Object.keys(SHOPS)) rollShop(s(), id); done('Shops restocked.'); }), btn('Open the Umbral Bazaar', () => { s().bestCalamity = Math.max(75, s().bestCalamity); rollShop(s(), 'bazaar'); done('The Bazaar is open.'); }))));

  /* ---------- Squad, pets and the rest of the revamp ---------- */
  const starsP = pick('Stars', [[5, '5 stars'], [4, '4 stars'], [3, '3 stars']], 5), heroN = field('How many', 1), petG = gradePick('Pet grade', 8.4), cardG = gradePick('Card grade', 8.4), furnG = gradePick('Furniture grade', 8.4);
  const squadP = h('div', {},
    part('Squad heroes', line(starsP, heroN, btn('Give', () => { const n = whole(heroN, 1, 100); if (n === null) return; let last; for (let i = 0; i < n; i++) last = addHero(s(), heroId(Number(starsP.value), seed())).id; bestLine(s()); done(`${n > 1 ? `${n} heroes, the last is ` : ''}${heroInfo(last).name} joined you.`); }, '.go')),
      line(btn('Give this week\u2019s featured heroes', () => { for (const k of ['a', 'b']) addHero(s(), bannerOf(k).five); bestLine(s()); done('Both featured heroes are yours.'); })), line(...setter('Flame', 6, 0, 1e5, 'Set on my line-up', (n) => { for (const id of s().heroes.line) s().heroes.own[id].f = n; return `Flame ${n} for the whole line-up.`; })), line(...setter('Level', 200, 1, 1e5, 'Set on my line-up', (n) => { for (const id of s().heroes.line) s().heroes.own[id].lv = n; return `Level ${n} for the whole line-up.`; })), line(btn('Next summon is a 5-star', () => { for (const k of ['limited', 'home']) s().wish[k].five = 89; s().wish.limited.sure = true; done('Guaranteed, and it will be the featured hero.'); }))),
    part('Pets', line(petG, btn('Give a grown pet', () => { addEgg(s(), Number(petG.value)); const e = s().pets.eggs.at(-1), p = hatch(s(), e); p.xp = xpAt(60); tend(s()); done('A pet with wings is in the stable.'); }), btn('Give an egg', () => { addEgg(s(), Number(petG.value)); done('An egg is in the nest.'); }), btn('Hatch every egg', () => { for (const e of [...s().pets.eggs]) hatch(s(), e); done('All hatched.'); })), line(...setter('Pet level', 100, 1, 1e4, 'Set on who walks and carries', (n) => { for (const id of [s().pets.pal, s().pets.ride]) { const p = findPet(s(), id); if (p) p.xp = xpAt(n) + 1; } return `Level ${n}.`; }))),
    part('Cards and furniture', line(cardG, btn('Give a boss card', () => { const c = findCard(s(), { ...bossFor(65 + Math.floor(Math.random() * 4000) * 5), boss: true }); c.score = Number(cardG.value); sortCards(s()); done(`${c.name} Card.`); })), line(furnG, btn('Give furniture', () => { const d = newFurniture(s(), Number(furnG.value)); decorate(s()); done(`${d.name}.`); }))),
    part('Trials', line(...setter('Tower floor', 50, 0, 1e6, 'Set cleared', (n) => { s().tower.best = n; return `Tower cleared up to floor ${n}.`; })), line(...setter('Arena league', 5, 1, 1e5, 'Set league', (n) => { s().arena.league = n; s().arena.rank = 100; return `League ${n}.`; })), line(btn('Refill strikes and duels', () => { s().world.at = 0; s().arena.at = 0; s().world.paid = false; done('Everything is ready.'); }))),
    part('Everything else', line(btn('Fill materials, gifts and treats', () => { for (const k of JOB_KEYS) s().craft.mat[k] += 1e4; s().gifts += 50; s().pets.treats += 500; done('Stocked up.'); }), btn('Festival tokens and clothes', () => { const f = syncFest(s()); if (!f) return say('There is no festival today.', false); s().fest.tokens += 1e4; f.looks.forEach(([part_], i) => { if (!s().fest.got[`look${i}`]) { s().fest.got[`look${i}`] = 1; s().looks.own[part_].push(festLook(f, i)); } }); done(`All of ${f.name} is yours.`); }), btn('Tomorrow\u2019s gift now', () => { s().daily.day = 0; done('Today\u2019s gift is ready again.'); }), btn('Win every land', () => { if (!s().guild || !s().war.land.length) return say('Open the Guild war page with a guild first.', false); s().war.land = s().war.land.map(() => 0); done('The map is yours.'); }))));

  /* ---------- Saves ---------- */
  const list = h('div', { style: { display: 'grid', gap: '8px' } });
  const back = (p) => { checkpoint(g, 'Before going back'); Object.assign(g.cheat, FRESH); g.sim.cheat = {}; g.importState(unpack(p.data).state); box.remove(); box = build(g); popUp(box); g.toast(`Back to ${p.at.toLocaleTimeString()}`); };
  const drawPoints = () => list.replaceChildren(...points.map((p) => h('div.row.spread', {}, h('span', {}, h('b', {}, p.at.toLocaleTimeString()), h('span.dim.small', {}, ` ${p.why}. Floor ${p.floor}, level ${p.level}`)), btn('Go back', () => back(p)))));
  drawPoints();
  const pickFile = h('input', { type: 'file', accept: '.txt,text/plain', hidden: true, onchange: async () => { const f = pickFile.files[0]; pickFile.value = ''; if (!f || busy()) return; try { const got = parseImport(await f.text()); checkpoint(g, 'Before loading a file'); g.importState(got.state); drawPoints(); say(`Loaded: floor ${got.state.bestFloor}, level ${got.state.level}.`); } catch (e) { say(e.message || 'That is not a save file.', false); } } });
  const saves = h('div', {}, part('Checkpoints', h('p.dim.small', {}, 'One is made each time you open this panel. The newest 8 are kept until you close or reload the game.'), line(btn('Make a checkpoint', () => { checkpoint(g, 'Made by you'); drawPoints(); say('Checkpoint made.'); }, '.go')), list),
    part('Keep a copy', h('p.dim.small', {}, 'For something that lasts, download your save. Loading one makes a checkpoint first.'), line(btn('Download save', () => { giveFile(`lanternfall-save-floor-${s().bestFloor}.txt`, g.save.exportText()); say('Save downloaded.'); }), btn('Load a save file', () => pickFile.click())), pickFile));

  const more = morePages(g, { btn, pick, field, line, part, say, done, whole, setter, gradePick, rule, busy, jump, fight, RELICS, COMPANIONS,
    keep: (why) => { checkpoint(g, why); drawPoints(); }, undo: () => { if (busy()) return; back(points[0]); }, wearAll: (rar) => { for (const k of SLOT_KEYS) g.sim.wear(forgeItem(s(), { slot: k, rar, floor: Math.max(100, s().bestFloor), perfect: true })); } });
  rules.prepend(...more.extra);
  const cons = consolePage(g, { btn, field, line, part, say, done, busy, jump, keep: (why) => { checkpoint(g, why); drawPoints(); }, undo: () => back(points[0]) });
  const pages = [['console', 'Console', [cons.el]], ['orders', 'Orders', [ordersPage(g, { btn, field, line, part }).el]], ['quick', 'Quick', [more.quick]], ['hero', 'Hero', [hero]], ['items', 'Items', [items]], ['collect', 'Collect', [collect]], ['squad', 'Squad and more', [squadP]], ['build', 'Build', [more.build]], ['fights', 'Fights', [fights]], ['people', 'People', [people]], ['ranks', 'Ranks', [ranksPage(g)]], ['world', 'World', [more.world]], ['watch', 'Watch', [more.watch]], ['progress', 'Progress', [progress]], ['rules', 'Rules', [rules]], ['values', 'Values', [more.values]], ['saves', 'Saves', [saves]]];
  const server = serverPage(g, { btn, go: (id) => nav.pick(id) }); pages.unshift(['server', 'Dashboard', [server.el]]);
  const start = page, parts = h('div.parts', {}, pages.map(([, , [el]]) => el)), nav = subnav(pages, (id) => { page = id; parts.scrollTop = 0; if (id === 'server') server.read(); });
  const PIC = { server: 'tower', console: 'scroll', orders: 'shop', quick: 'bolt', hero: 'sword', items: 'bag', collect: 'bell', squad: 'shirt', build: 'hammer', fights: 'tower', people: 'party', ranks: 'crown', world: 'flag', watch: 'window', progress: 'star', rules: 'gear', values: 'gold', saves: 'chest' }; for (const b of nav.el.children) b.prepend(icon(PIC[b.dataset.sub] || 'star', 22));
  nav.pick(pages.some(([k]) => k === start) ? start : 'server');
  /* Find: shows every part, from any page, whose words match. */
  const find = h('input.find', { type: 'search', placeholder: 'Find\u2026', 'aria-label': 'Find something in this panel', oninput: () => { const q = find.value.trim().toLowerCase(), on = !!q; parts.classList.toggle('finding', on); let n = 0; for (const x of parts.querySelectorAll('section')) { const hit = !on || x.textContent.toLowerCase().includes(q) || [...x.querySelectorAll('input[placeholder], select')].some((e) => (e.getAttribute('aria-label') || '').toLowerCase().includes(q)); x.hidden = !hit; n += hit; } nav.el.hidden = on; if (on) say(n ? `${n} part${n > 1 ? 's' : ''} with \u201c${find.value.trim()}\u201d` : 'Nothing like that here.', n > 0); else text(said, ''); } });
  const all = h('aside', { id: 'admin', 'aria-label': 'Admin' }, h('header', {}, h('div.row.spread.grip', {}, h('h2', {}, 'Admin'), find, btn('Close', () => toggle(g))), nav.el, said), parts);
  all.console = cons; return all;
}
