/* admin-more.js - more pages for admin.js: quick actions, the world outside, things to watch, building, raw values. */
import { h, text } from './dom.js';
import { D, fmt } from '../core/bignum.js';
import { pack, unpack } from '../core/storage.js';
import { newState } from '../core/state.js';
import { art, MONSTERS } from '../engine/art.js';
import { MOVES } from '../engine/pose.js';
import { info } from '../config/collect.js';
import { gradeOf } from '../engine/items.js';
import { ELEMENTS, GACHA_TIERS, SLOT_KEYS, rarity } from '../config/balance.js';
import { CURRENCIES } from '../config/shops.js';
import { BUFF_KEYS } from '../config/buffs.js';
import { SHAPES as EFFECTS } from '../config/classes.js';
import { SHAPES as LOOKS, PARTS, PART_KEYS } from '../config/cosmetics.js';
import { nextBossFloor } from '../config/bosses.js';
import { mapOf, FLOORS_PER_MAP, force as mapForce } from '../config/maps.js';
import { WEATHER_NAMES, force as skyForce } from './weather.js';
import { FESTIVALS, force as festForce, sync as syncFest } from '../features/season.js';
import { addBuff } from '../engine/kit.js';
import { heroId, heroInfo, addHero, bestLine, ROLES } from '../features/heroes.js';
import { addEgg, hatch, petInfo, BODIES, find as findPet, xpAt } from '../features/pets.js';
import { pull, slotStrongest } from '../engine/gacha.js';
import { cinema } from './cinema.js';
import * as Mo from '../features/mounts.js';
import { dialog } from './overlay.js';

const RESET = {
  gear: ['Gear, bag and forge', ['equipped', 'inventory', 'forge']], cls: ['Class and altar', ['cls', 'roster', 'altar']], squad: ['Squad heroes and wishes', ['heroes', 'wish']], relics: ['Relics and companions', ['relics', 'companions', 'relicSlots', 'companionSlots', 'pity']],
  pets: ['Pets', ['pets']], mounts: ['Exclusive mounts', ['mounts']], skills: ['Skill tree and cards', ['skills', 'cards']], guild: ['Guild and war', ['guild', 'war']], people: ['Party and friends', ['seats', 'party', 'friends', 'encounter', 'town', 'tales']], looks: ['Wardrobe', ['looks']], title: ['Titles', ['title']],
  home: ['House and workshop', ['home', 'craft']], trials: ['Tower, arena and world boss', ['tower', 'arena', 'world']], quests: ['Quests and milestones', ['quests', 'milestones']], stars: ['Constellation', ['constellation']], climb: ['Floors and level', ['floor', 'kills', 'runBest', 'bestFloor', 'bestBoss', 'bestCalamity', 'level', 'xp', 'retry']],
};
const nice = (x) => x[0].toUpperCase() + x.slice(1), seed = () => 1 + Math.floor(Math.random() * 2147483000), any = (l) => l[Math.floor(Math.random() * l.length)];
/** Keeps the helpful rules going, twice a second. */
export function tend(g) {
  const c = g.cheat, s = g.s;
  if (c.rich) for (const k of Object.keys(CURRENCIES)) { if (k === 'comets') s.wish.comets = Math.max(s.wish.comets, 1e4); else if (k === 'embers') continue; else if (typeof s[k] === 'number') s[k] = Math.max(s[k], 1e6); else if (s[k].lt('1e100')) s[k] = D('1e100'); }
  if (c.rich) s.mounts.bridles = Math.max(s.mounts.bridles, 1000);
  if (c.boosts) for (const b of s.buffs) if (b.until > s.stats.playTime) b.until = Math.max(b.until, s.stats.playTime + 600);
}
export function morePages(g, K) {
  const { btn, pick, field, line, part, say, done, whole, setter, gradePick, rule, busy, jump, fight, keep, undo, wearAll } = K, s = () => g.s, tick = (label, on = false) => { const c = h('input', { type: 'checkbox', checked: on }), el = h('label.check', {}, c, label); el.box = c; return el; };
  const elPick = (label) => pick(label, [['', 'Any'], ...Object.entries(ELEMENTS).map(([k, e]) => [k, e.name])]), scene = () => g.renderer.scene, calmed = () => { if (s().settings.reducedMotion) { say('Reduce motion is on in Settings, so there is nothing to see.', false); return true; } return false; };

  /* ---------- Quick ---------- */
  const deeper = (n) => btn(`+${fmt(D(n))} floors`, () => { if (busy()) return; const to = Math.min(1e7, s().floor + n); jump(to); done(`Welcome to floor ${to}.`); }), hours = (n) => btn(n < 24 ? `${n} hour${n > 1 ? 's' : ''}` : `${n / 24} day${n > 24 ? 's' : ''}`, () => { if (busy()) return; if (s().place) g.travel(null); const r = g.sim.fastForward(n * 3600); done(`${n} hour${n > 1 ? 's' : ''} passed. ${r.floors > 0 ? `+${r.floors} floors.` : ''}`); });
  const quick = h('div', {},
    part('One press', line(btn('Make me unstoppable', () => {
      if (busy()) return; keep('Before unstoppable'); const S = s(); S.level = Math.max(S.level, 1000); for (const k of SLOT_KEYS) S.forge[k] = Math.max(S.forge[k], 300); wearAll(10); for (const k of BUFF_KEYS) addBuff(S, k, 5, 600);
      for (let i = 0; i < 5; i++) addHero(S, heroId(5, seed())); bestLine(S); for (const id of S.heroes.line) { S.heroes.own[id].lv = Math.max(S.heroes.own[id].lv, 1000); S.heroes.own[id].f = Math.max(S.heroes.own[id].f, 6); } g.cheat.rich = true; tend(g); g.cheat.rich = false; done('Level, gear, forge, squad, boosts and money. Undo is right beside this.');
    }, '.go'), btn('Undo to the last checkpoint', undo))),
    part('Go deeper', line(deeper(10), deeper(100), deeper(1000)), line(btn('Next boss', () => fight(nextBossFloor(s().floor + 1))), btn('My deepest floor', () => { if (busy()) return; jump(s().bestFloor); done(`Floor ${s().bestFloor}.`); }), btn('Back to floor 1', () => { if (busy()) return; g.sim.goTo(1); done('Down at the first step.'); }))),
    part('Let time pass', line(hours(1), hours(8), hours(24), hours(72))),
    part('Right now', line(btn('Defeat the enemy', () => { if (!g.sim.enemy) return say('Nobody to fight right now.', false); g.sim.damage(g.sim.enemy.maxHp.mul(2), true, 'hero'); say('Done.'); }), btn('Give me this fight\u2019s loot 20 times', () => { if (busy()) return; const was = g.sim.cheat.loot; g.sim.cheat.loot = true; for (let i = 0; i < 20; i++) { if (!g.sim.enemy) g.sim.spawn(); g.sim.damage(g.sim.enemy.maxHp.mul(2), false, 'hero'); g.sim.enemy = null; } g.sim.cheat.loot = was; g.sim.travel(); done('Twenty fights in one breath.'); }))));

  /* ---------- World ---------- */
  const names = Array.from({ length: 60 }, (_, n) => [n, `${n * FLOORS_PER_MAP + 1}: ${mapOf(n * FLOORS_PER_MAP + 1).name}`]), mapP = pick('Map', [['', 'The floor\u2019s own'], ...names], mapForce.map ?? ''), skyP = pick('Weather', [['', 'By itself'], ...Object.entries(WEATHER_NAMES)], skyForce.sky ?? ''), hourP = pick('Time of day', [['', 'By itself'], [6, 'Dawn'], [12, 'Noon'], [18.5, 'Dusk'], [0, 'Midnight']], skyForce.hour ?? ''), festP = pick('Festival', [['', 'By the calendar'], ...Object.entries(FESTIVALS).map(([k, f]) => [k, f.name])], festForce.id ?? '');
  const mapN = field('Or map number', 200), showMap = () => { scene().remap(); say(mapForce.map === null ? 'Each floor shows its own map again.' : `Now at: ${mapOf(1).name}.`); };
  mapP.addEventListener('change', () => { mapForce.map = mapP.value === '' ? null : Number(mapP.value); showMap(); });
  skyP.addEventListener('change', () => { skyForce.sky = skyP.value || null; if (skyP.value) s().settings.weather = true; say(skyP.value ? `${WEATHER_NAMES[skyP.value]}.` : 'The weather does what it likes.'); });
  hourP.addEventListener('change', () => { skyForce.hour = hourP.value === '' ? null : Number(hourP.value); if (hourP.value) s().settings.daylight = true; say('The light changes.'); });
  festP.addEventListener('change', () => { festForce.id = festP.value || null; syncFest(s()); done(festP.value ? `${FESTIVALS[festP.value].name} has begun. Its shop is under Shops.` : 'Back to the real calendar.'); });
  const world = h('div', {},
    part('Scenery', line(mapP, mapN, btn('Go there', () => { const n = whole(mapN, 0, 2e6); if (n !== null) { mapForce.map = n; mapP.value = n < 60 ? String(n) : ''; showMap(); } }), btn('Surprise me', () => { mapForce.map = Math.floor(Math.random() * 1e5); mapP.value = ''; showMap(); })), h('p.dim.small', {}, 'Only the picture changes. Enemies stay the ones of your floor.')),
    part('Sky', line(skyP, hourP)), part('Festival', line(festP)),
    part('Back to normal', line(btn('Let the world be', () => { mapForce.map = skyForce.sky = skyForce.hour = festForce.id = null; for (const p of [mapP, skyP, hourP, festP]) p.value = ''; scene().remap(); done('Map, sky and calendar are real again.'); }))));

  /* ---------- Watch ---------- */
  const film = pick('Film', [['star', 'Heroes: falling star'], ['vault', 'Relics: the vault'], ['bell', 'Companions: the bell'], ['sky', 'Mounts: the moon']]), filmBest = pick('Best of the ten', [[5, 'Highest'], [4, 'Middle'], [3, 'Plain']], 5), fxP = pick('Effect', Object.keys(EFFECTS).map((k) => [k, nice(k)])), fxE = pick('Element', Object.entries(ELEMENTS).map(([k, e]) => [k, e.name])), fxT = pick('Size', [[0, 'Small'], [1, 'Good'], [2, 'Big'], [3, 'Rainbow'], [4, 'Blinding']], 2), move = pick('Move', Object.keys(MOVES).filter((k) => !['idle', 'walk'].includes(k)).map((k) => [k, nice(k)]));
  const playFilm = () => {
    const k = film.value, top = Number(filmBest.value);
    if (k === 'sky') { const ids = Array.from({ length: 10 }, (_, i) => `wild${i === 0 ? top - 2 : i < 3 && top > 3 ? 1 : 0}~${seed()}`); cinema(g, ids.map((id) => { const d = Mo.mountInfo(id); return { stars: d.tier + 3, color: GACHA_TIERS[d.tier].color, name: d.name, sub: d.kind, note: 'Just a show', big: (im) => { im.classList.add('thing', 'steedpic'); art.mount(im, id); } }; }), { scene: 'sky', shape: art.mountReel(ids[0]) }); return say('Only a show.'); }
    const cards = Array.from({ length: 10 }, (_, i) => {
      const n = i === 0 ? top : i < 3 && top > 3 ? 4 : 3;
      if (k === 'star') { const d = heroInfo(heroId(n, seed())); return { stars: d.stars, name: d.name, sub: d.title, line: d.stars > 3 ? d.line : null, el: ELEMENTS[d.el].color, note: 'Just a show', big: (im) => art.bust(im, d) }; }
      const b = k === 'vault' ? 'relics' : 'companions', tier = i === 0 ? top - 2 : n - 3, id = `g${tier}-${seed()}`; let d; try { d = info(b, id); } catch { d = null; }
      const ids = d ? null : Object.keys(CARDS[b]).filter((x) => info(b, x).tier === tier), use = d ? id : any(ids); d = info(b, use); return { stars: tier + 3, color: GACHA_TIERS[d.tier].color, name: d.name, sub: GACHA_TIERS[d.tier].name, note: 'Just a show', big: (im) => { im.classList.add('thing'); art.own(im, b, use); } };
    });
    cinema(g, cards, { scene: k }); say('Only a show.');
  };
  const CARDS = { relics: K.RELICS, companions: K.COMPANIONS };
  const watch = h('div', {},
    part('Summoning film', line(film, filmBest, btn('Play it', playFilm, '.go')), h('p.dim.small', {}, 'Nothing is spent and nothing is given.')),
    part('Skill effect', line(fxP, fxE, fxT, btn('Show it', () => { if (!calmed()) scene().preview({ name: `${ELEMENTS[fxE.value].name} ${nice(fxP.value)}`, shape: fxP.value, el: fxE.value }, Number(fxT.value)); })), line(btn('One after another', () => { if (calmed()) return; const all = Object.keys(EFFECTS), el = Object.keys(ELEMENTS); all.forEach((x, i) => setTimeout(() => scene().preview({ name: nice(x), shape: x, el: el[i % el.length] }, Number(fxT.value)), i * 1100)); say(`${all.length} effects, a second each.`); }))),
    part('Weapon moves', line(move, btn('My hero', () => { if (!calmed()) scene().act(move.value); }), btn('Everyone', () => { if (!calmed()) scene().act(move.value, 'all'); }))));

  /* ---------- Build ---------- */
  const bName = field('Name', 'The Landlord', '.long'), bArt = pick('Shape', MONSTERS.map((k) => [k, nice(k)]), 'dragon'), bCol = h('input', { type: 'color', value: '#c0405a', 'aria-label': 'Colour' }), bEl = pick('Element', Object.entries(ELEMENTS).map(([k, e]) => [k, e.name])), bSize = pick('Size', [[1, 'Small'], [1.5, 'Boss'], [2, 'Huge'], [2.5, 'Enormous']], 2), bCrown = pick('Crown', [['none', 'None'], ['gold', 'Gold'], ['silver', 'Silver'], ['spikes', 'Spikes'], ['halo', 'Halo']], 'gold'), bLife = pick('Life', [[0.1, 'A tenth'], [1, 'Normal'], [10, '10 times'], [1000, '1,000 times']], 1), wings = tick('Wings', true), horns = tick('Horns'), eyes = tick('Extra eyes'), aura = tick('Glow', true), look = h('img', { alt: 'Preview', style: { width: '150px', height: '130px', 'object-fit': 'contain', 'image-rendering': 'pixelated', background: 'var(--night)' } }); bCol.named = 'Colour';
  const deco = () => ({ k: Number(bSize.value), crown: bCrown.value === 'none' ? null : bCrown.value, wings: wings.box.checked, horns: horns.box.checked, eyes: eyes.box.checked, aura: aura.box.checked }), paint = () => art.apply(look, 'boss', bArt.value, { art: bArt.value, color: bCol.value, deco: deco() });
  for (const x of [bArt, bCol, bSize, bCrown, wings.box, horns.box, eyes.box, aura.box]) x.addEventListener('input', paint); paint();
  const release = () => {
    if (busy()) return; const n = nextBossFloor(s().floor); jump(n); s().autoAdvance = true; s().kills = 1e6; g.sim.spawn(); const e = g.sim.enemy; if (!e?.boss) return say('It could not get in. Is the game paused?', false);
    const m = Number(bLife.value); Object.assign(e, { name: bName.value.trim().slice(0, 32) || 'Nobody', art: bArt.value, color: bCol.value, el: bEl.value, calamity: null, guest: null, deco: deco(), hp: e.maxHp.mul(m), maxHp: e.maxHp.mul(m) }); g.sim.prepareMatchup(); g.bus.emit('spawn', e); done(`${e.name} drops in.`);
  };
  const hStar = pick('Stars', [[5, '5 stars'], [4, '4 stars'], [3, '3 stars']], 5), hEl = elPick('Element'), hRole = pick('Role', [['', 'Any'], ...Object.entries(ROLES).map(([k, r]) => [k, r.name])]), pBody = pick('Animal', BODIES.map((k) => [k, nice(k)]), 'drake'), pEl = elPick('Element'), pGrade = gradePick('Grade', 9.4), wRare = pick('Rarity', Array.from({ length: 16 }, (_, i) => [i, rarity(i).name]), 7), wPart = pick('Part', [['', 'Every part'], ...PART_KEYS.map((k) => [k, PARTS[k].name || nice(k)])]), wMany = field('How many each', 10);
  const mtP = pick('Breed', [...Mo.BREEDS].sort((a, b) => Mo.MOUNTS[b].tier - Mo.MOUNTS[a].tier).map((k) => [k, `${Mo.MOUNTS[k].name} (${GACHA_TIERS[Mo.MOUNTS[k].tier].name})`])), mtT = pick('Rarity', GACHA_TIERS.map((x, i) => [i, x.name]), 3), mtN = field('How many', 5);
  const build = h('div', {},
    part('Your own boss', h('div.row', { style: { 'align-items': 'start', 'flex-wrap': 'nowrap' } }, look, h('div', { style: { display: 'grid', gap: '8px' } }, line(bName, bArt), line(bCol, bEl, bSize), line(bCrown, bLife))), line(wings, horns, eyes, aura), line(btn('Fight it', release, '.go'), btn('Surprise me', () => { bArt.value = any(MONSTERS); bCol.value = `#${Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0')}`; bEl.value = any(Object.keys(ELEMENTS)); bCrown.value = any(['none', 'gold', 'silver', 'spikes', 'halo']); for (const x of [wings, horns, eyes, aura]) x.box.checked = Math.random() < 0.5; paint(); }))),
    part('A squad hero to order', line(hStar, hEl, hRole, btn('Send for them', () => { let id; for (let i = 0; i < 4000; i++) { id = heroId(Number(hStar.value), seed()); const d = heroInfo(id); if ((!hEl.value || d.el === hEl.value) && (!hRole.value || d.role === hRole.value)) break; } addHero(s(), id); bestLine(s()); const d = heroInfo(id); done(`${d.name}, ${ELEMENTS[d.el].name} ${ROLES[d.role].name}, joined you.`); }, '.go'))),
    part('A pet to order', line(pBody, pEl, pGrade, btn('Send for it', () => { const score = Number(pGrade.value); let sd = 0; for (let i = 0; i < 4000; i++) { sd = seed(); const d = petInfo({ seed: sd, score }); if (d.body === pBody.value && (!pEl.value || d.el === pEl.value)) break; } if (s().pets.eggs.length >= 12) hatch(s(), s().pets.eggs[0]); addEgg(s(), score); const e = s().pets.eggs.at(-1); e.seed = sd; e.score = score; const p = hatch(s(), e); p.xp = xpAt(60); if (findPet(s(), p.id)) s().pets.pal = p.id; done(`${petInfo(p).name} walks with you now.`); }, '.go'))),
    part('Exclusive mounts', line(mtP, btn('Give and ride', () => { Mo.give(s(), mtP.value); s().mounts.ride = mtP.value; done(`You ride ${Mo.mountInfo(mtP.value).name}.`); }, '.go'), btn('One of every breed', () => { for (const k of Mo.BREEDS) if (!s().mounts.own[k]) Mo.give(s(), k); done(`${Mo.BREEDS.length} breeds in the stable.`); })),
      line(mtT, mtN, btn('Give wild ones', () => { const n = whole(mtN, 1, 200); if (n === null) return; let id; for (let i = 0; i < n; i++) { id = `wild${mtT.value}~${seed()}`; Mo.give(s(), id); } s().mounts.ride = id; done(`${n} new, and you ride ${Mo.mountInfo(id).name}.`); }), btn('A foal of the breed above', () => { const b = mtP.value, id = Mo.MOUNTS[b].pic ? `wild${Mo.MOUNTS[b].tier}~${seed()}` : `${b}~${seed()}`; Mo.give(s(), id); s().mounts.ride = id; done(`You ride ${Mo.mountInfo(id).name}, ${Mo.mountInfo(id).kind}.`); })),
      line(...setter('Golden Horseshoes', 100, 0, 1e9, 'Set', (n) => { s().mounts.bridles = n; return `${n} Golden Horseshoes.`; })), line(...setter('Mount level', 50, 1, 1e5, 'Set on mine', (n) => { const o = s().mounts.own[s().mounts.ride]; if (!o) return 'You are on foot.'; o.xp = Mo.xpAt(n) + 0.01; return `Level ${n}.`; }), btn('Next Mythic is the featured one', () => { s().mounts.pity.mythic = Mo.RULES.mythic; s().mounts.sure = true; done('Call one at the Sky Stable.'); }))),
    part('Clothes', line(wPart, wRare, wMany, btn('Fill the wardrobe', () => { const n = whole(wMany, 1, 100); if (n === null) return; const parts = wPart.value ? [wPart.value] : PART_KEYS; for (const p of parts) for (let i = 0; i < n; i++) s().looks.own[p].unshift({ s: Math.floor(Math.random() * 4294967295), r: Number(wRare.value), f: Math.floor(Math.random() * LOOKS[p].length), n: 1 }); done(`${n * parts.length} new looks. Menu, then Wardrobe.`); }), btn('Dress me at random', () => { for (const p of PART_KEYS) { const own = s().looks.own[p]; if (own.length) s().looks.worn[p] = any(own); } done('How do I look?'); }), btn('Show my real gear', () => { s().looks.worn = {}; s().looks.dyes = {}; done('What you wear is what you see.'); }))),
    part('Real summons, no cost', line(...['relics', 'companions'].map((b) => btn(`100 ${b}`, () => { const had = [s().gems, s().keys, s().chimes]; let top = 0; for (let i = 0; i < 10; i++) { s().gems = Math.max(s().gems, 1e6); for (const x of pull(s(), b, 10)) top = Math.max(top, info(b, x.id).tier); } [s().gems, s().keys, s().chimes] = had; slotStrongest(s(), b); done(`100 ${b}. Best: ${GACHA_TIERS[top].name}.`); })))));

  /* ---------- Rules that go further ---------- */
  const dial = (label, key, list) => { const d = pick(label, list.map((x) => [x, `${fmt(D(x))}\u00d7`]), g.cheat[key] || 1); d.addEventListener('change', () => { g.cheat[key] = g.sim.cheat[key] = Number(d.value); done('Done.'); }); return d; };
  const extra = [part('Stronger', line(dial('My attack', 'power', [1, 2, 10, 100, 1e4, 1e8, 1e16]), dial('My life', 'life', [1, 2, 10, 100, 1e4, 1e8]), dial('Skills charge', 'quick', [1, 2, 5, 20])), rule('Every hit of mine is critical', 'The big yellow numbers', 'crit')),
    part('Easier', rule('The clock stands still', 'Bosses, raids and trials cannot run out of time', 'clock'), rule('Money never runs out', 'Every currency is topped up twice a second', 'rich'), rule('Boosts never run out', 'Whatever is running keeps running', 'boosts'))];

  /* ---------- Values ---------- */
  const paths = []; (function walk(o, at, deep) { for (const [k, v] of Object.entries(o)) { const p = at ? `${at}.${k}` : k; if (v === null || Array.isArray(v)) continue; if (typeof v !== 'object' || v.mantissa !== undefined) paths.push(p); else if (deep < 2 && Object.keys(v).length < 60) walk(v, p, deep + 1); } })(s(), '', 0);
  const get = (p) => p.split('.').reduce((o, k) => (o === null || o === undefined ? undefined : o[k]), s()), show = (v) => (v?.mantissa !== undefined ? v.toString() : typeof v === 'object' ? JSON.stringify(v)?.slice(0, 80) : String(v)), pathF = field('Name in the save', 'stats.kills', '.long'), valF = field('Value', show(get('stats.kills')), '.long');
  pathF.setAttribute('list', 'admin-paths'); pathF.addEventListener('change', () => { const v = get(pathF.value.trim()); if (v === undefined) return say('There is nothing by that name.', false); valF.value = show(v); say(`${pathF.value.trim()} is ${show(v)}.`); });
  const refresh = () => g.importState(unpack(pack(s())).state);          // the save checker repairs whatever does not fit
  const values = h('div', {},
    part('Change any number', h('p.dim.small', {}, `${paths.length} values. Start typing to find one. Something that makes no sense is put right by the save checker.`), h('datalist', { id: 'admin-paths' }, paths.map((p) => h('option', { value: p }))), line(pathF, valF, btn('Change it', () => {
      const p = pathF.value.trim(), keys = p.split('.'), last = keys.pop(), at = keys.length ? get(keys.join('.')) : s(), old = at?.[last], raw = valF.value.trim(); if (!paths.includes(p) || old === undefined) return say('There is nothing by that name.', false);
      let v; if (old?.mantissa !== undefined) { v = D(raw || 'x'); if (!Number.isFinite(v.mantissa) || v.lt(0)) return say('That is not a number I can use.', false); } else if (typeof old === 'number') { v = Number(raw.replace(/[, ]/g, '')); if (!raw || !Number.isFinite(v)) return say('That is not a number I can use.', false); } else v = typeof old === 'boolean' ? /^(true|yes|on|1)$/i.test(raw) : raw;
      keep(`Before changing ${p}`); at[last] = v; refresh(); const now = show(get(p)); valF.value = now; done(`${p} is now ${now}.`);
    }, '.go'))),
    part('Start one thing over', h('p.dim.small', {}, 'A checkpoint is made first, so Undo on the Quick page brings it back.'), line(...Object.entries(RESET).map(([, [label, keys]]) => btn(label, () => dialog(`Start over: ${label.toLowerCase()}?`, h('p', {}, 'Everything else stays as it is.'), [{ label: 'Keep it' }, { label: 'Start over', kind: 'danger', run: () => { keep(`Before resetting ${label.toLowerCase()}`); const clean = newState(); for (const k of keys) s()[k] = clean[k]; refresh(); done(`${label}: as good as new.`); } }]))))),
    part('What the numbers are', h('dl.kv', {}, Object.entries({ Attack: g.sim.st.atk, Life: g.sim.st.hp, 'Damage per second': g.sim.st.dps, Power: g.sim.power, 'Enemy life here': g.sim.enemy?.maxHp || D(0), 'Total gold earned': s().stats.goldEarned }).flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, `${fmt(v)} (${v.toExponential(2)})`)]))));
  return { quick, world, watch, build, values, extra };
}
