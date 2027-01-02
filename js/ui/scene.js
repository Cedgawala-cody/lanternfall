/* scene.js - the battle view. Used at full size on the dashboard and small in the strip. */
import { nameTag } from './rank.js';
import { guildLine } from './crest.js';
import { Q } from './quality.js';
import { h, text, bar, toggle, show, replay } from './dom.js';
import { art } from '../engine/art.js';
import { PLACES, person, line } from '../config/people.js';
import { crowd } from '../engine/town.js';
import { heroLook, personLook } from '../config/cosmetics.js';
import { meet } from './chat.js';
import { RAIDS, RAID, VOICES } from '../config/house.js';
import { duration } from '../core/bignum.js';
import { createSign, plates } from './titles.js';
import { createFx } from './fx.js';
import { createPuppets } from './puppets.js';
import { createSparks } from './sparks.js';
import { rgb, css } from '../engine/art.js';
import { info } from '../config/collect.js';
import { BUFFS } from '../config/buffs.js';
import { fmt, ratio } from '../core/bignum.js';
import { mapOf } from '../config/maps.js';
import { biomeOf, isBossFloor } from '../engine/sim.js';
import { TRAITS, bossFor } from '../config/bosses.js';
import { gearScore, gradeOf } from '../engine/items.js';
import { gradeTier, floorTier, setLux } from './fancy.js';
import { ELEMENTS, rarity } from '../config/balance.js';
import { heroInfo } from '../features/heroes.js';
import { find as findPet, petArt, petInfo, stageOf } from '../features/pets.js';
import { seatOf } from '../engine/beast.js';
import { steed } from '../engine/steeds.js';
import { riding as mountOf, mountInfo, mountArt } from '../features/mounts.js';

import { createWeather, weatherNow } from './weather.js';
import { TOWER, RULES } from '../features/trials.js';

const seats = new Map(); export const steedSeat = (id) => { if (!seats.has(id)) seats.set(id, steed(mountArt(mountInfo(id))).seat + 4); return seats.get(id); };

export function createScene(g, root) {
  root.classList.add('scene');
  /* Timers belong to the window the scene is in: a page out of sight is slowed down, the pop-out is not. */
  const home = () => root.ownerDocument.defaultView || window, later = (fn, ms) => home().setTimeout(fn, ms), quit = (id) => home().clearTimeout(id);
  const stage = root.id === 'arena-scene';           // the big stage: one monster in the middle, everyone around it
  const layers = Object.fromEntries(['sky', 'far', 'mid', 'ground'].map((k) => [k, h(`div.layer.${k}`)]));
  const comps = [0, 1, 2].map(() => { const im = h('img', { alt: '' }), el = h('span.actor.comp', { hidden: true }, im); el.im = im; return el; });
  const person_ = (cls) => { const im = h('img', { alt: '' }), say = h('div.bubble', { hidden: true }), tag = h('div.nametag'), el = h(`div.actor.${cls}`, { hidden: true }, im, tag, say); Object.assign(el, { im, say, tag }); return el; };
  const slot = (cls) => (i) => { const el = person_(cls); el.dataset.i = i; return el; };
  const party = [0, 1, 2].map(slot('ally')), locals = [0, 1, 2, 3, 4, 5, 6, 7].map(slot('local')), raidTeam = Array.from({ length: RAID.shown }, (_, i) => slot('raider')(i));
  const mates = [0, 1, 2, 3, 4].map(slot('mate')), pal = person_('pal'), mountImg = h('img.mount', { alt: '', hidden: true }), feel = h('div.emote', { hidden: true });
  const heroImg = h('img.herofig', { alt: 'Your hero' }), motes = h('div.motes', {}, Array.from({ length: 7 }, (_, i) => h('i', { style: { '--n': i } }))), hero = h('div.actor.hero-actor', {}, motes, mountImg, heroImg, feel);
  const sign = createSign(g, heroImg); const post = h('div.signpost', {}, sign.el);   // beside the hero, not in it, so it stays level when they swing
  const foeImg = h('img', { alt: '' }), foeName = h('div.nm'), foeBar = bar('var(--hp)');
  const foeRank = h('div.foerank'), foe = h('div.actor.foe', { hidden: true }, foeImg, h('div.foe-tag', {}, foeRank, foeName, foeBar));
  const floor = h('div.fl'), biomeName = h('div.bi'), pips = h('div.pips');
  const timer = h('span'), traits = h('div.traits'), timerBar = bar('var(--gold)'), bossBar = bar('var(--hp)', true), timerBox = h('div.boss-timer', { hidden: true }, timer, bossBar, timerBar, traits);
  const nums = Array.from({ length: 10 }, () => h('span.dmg')), loot = [0, 1, 2].map(() => { const im = h('img', { alt: '' }), el = h('span.lootpop', {}, im); el.im = im; return el; });
  const towers = ['l', 'r'].map((k) => h(`div.tower.${k}`)), fans = [0, 1, 2, 3].map(slot('fan')), bubbles = [-1, 0, 1].map((d) => { const im = h('img', { alt: '' }), n = h('b'), el = h(`div.stagedot${d ? '' : '.now'}`, {}, h('span', {}, im), n); Object.assign(el, { im, n, d }); return el; });
  const purse = h('div.bigpurse'), gold = h('b'); purse.append(art.apply(h('img', { alt: 'Gold' }), 'icon', 'gold'), gold);
  const retry = h('button.fightboss', { type: 'button', hidden: true, onclick: () => { g.sim.retryNow(); g.changed(); } }, h('span', {}, 'Fight ', h('b', {}, 'boss')), h('img', { alt: '' }));
  root.append(...Object.values(layers), ...towers, ...fans, post, ...raidTeam, ...party, ...locals, ...comps, ...mates, hero, pal, foe, h('div.scene-top', {}, h('div.stagedots', {}, bubbles[0], bubbles[1], bubbles[2]), floor, biomeName, pips), purse, retry, timerBox, h('div.fx', {}, ...loot, ...nums));

  const unit = () => parseFloat(getComputedStyle(root).getPropertyValue('--u')) || 3;
  const sky = createWeather(root, unit, () => (g.s.place || g.sim.raid ? 'clear' : weatherNow(biomeOf(g.s.floor))), () => ({ weather: g.s.settings.weather && Q.weather > 0 && !calm(), light: g.s.settings.daylight && Q.light && !g.s.place }));
  /** A feeling above the hero's head. kind is an icon id or a mote shape. */
  function emote(kind, isMote = false) { if (!g.s.emote || !live()) return; const im = art.apply(h('img', { alt: '' }), isMote ? 'mote' : 'icon', kind, isMote ? { color: '#ff7a9c' } : {}); feel.replaceChildren(im); feel.hidden = false; quit(feel.t); feel.t = later(() => { feel.hidden = true; }, 1800); }
  function arrive() { const e = g.s.entry; if (live() && e.shape !== 'none' && !calm()) { const at = spots(); fx.play(e.shape, e.el, { ...at, fx: at.hx, fy: at.hy, hx: at.hx - 50 }, 1); } }
  /* The stage picks its own scale: as wide as it can be while the monster still fits under its life bar. */
  let fit = () => {};
  if (stage) {
    fit = () => { const W = root.clientWidth, H = root.clientHeight; if (!W || !H) return; const u = Math.max(root.ownerDocument === document ? 1.8 : 0.8, Math.min(6, W / 172, (H - (H < 110 ? 14 : H < 185 ? 34 : H < 330 ? 104 : 158)) / (H < 185 ? 66 : 80))); root.style.setProperty('--u', u.toFixed(3)); root.style.setProperty('--gold-row', H > 560 ? 'flex' : 'none'); };
    new ResizeObserver(fit).observe(root); fit();
  }
  /* The strip and the pop-out window: everything from the tallest boss to the hero has to fit its height. */
  const fitStrip = () => { if (stage || !root.clientHeight) return; const H = root.clientHeight; root.style.setProperty('--u', Math.max(1.3, Math.min(3.4, (H - 12) / 50, root.clientWidth / 128)).toFixed(3)); const tall = Number(foeImg.style.getPropertyValue('--w')) || 32, u = unit(); root.style.setProperty('--foe', Math.min(1.25, (H - 30) / (tall * u)).toFixed(3)); };
  if (!stage) new ResizeObserver(fitStrip).observe(root);
  /* Everyone who can move gets a figure: people have jointed bodies, the rest bend. */
  const calm = () => g.s.settings.reducedMotion || Q.still, pup = createPuppets(root, () => !calm()), sparks = createSparks(root, unit);
  const people_ = [...party, ...locals, ...raidTeam, ...mates, ...fans]; for (const el of people_) el.fig = pup.add(el.im, { person: true });
  const heroFig = pup.add(heroImg, { person: true }), foeFig = pup.add(foeImg), mountFig = pup.add(mountImg), palFig = pup.add(pal.im); for (const c of comps) c.fig = pup.add(c.im);
  mountFig.kind = palFig.kind = 'pet';
  const mid = (el) => { const u = unit(); return { x: (el.offsetLeft + el.offsetWidth / 2) / u, y: (el.offsetTop + el.offsetHeight * 0.55) / u }; };
  const foeAt = () => { const at = spots(); return { x: at.fx + (Math.random() - 0.5) * 10, y: at.fy + (Math.random() - 0.5) * 12 }; };
  /** A blow from the gallery: swing, and what the swing sends across. */
  let busy = 0;
  function strike(el, elem, big = false) {
    const wait = el.fig.attack(); if (calm() || foe.hidden || !el.offsetWidth) return; const t = performance.now(); if (t < busy) return; busy = t + 45;
    const from = mid(el), to = foeAt(), color = ELEMENTS[elem]?.color || '#fff3c4'; sparks.shot(el.fig.magic ? 'orb' : /stab/.test(el.fig.state) ? 'lance' : 'wave', from, to, color, wait, () => { if (big || Math.random() < 0.3) flinch(); });
  }
  let flinched = 0; function flinch() { const t = performance.now(); if (t - flinched < 320 || foe.hidden || foeFig.state === 'land' || foeFig.state === 'attack' || fallen) return; flinched = t; foeFig.play('hurt'); }
  let bornAt = 0, fallen = false;
  function ground() { return (foe.offsetTop + foe.offsetHeight) / unit(); }
  /** The last blow lands, the monster reels, then breaks apart and drops its gold. */
  function fell(e) {
    const t = performance.now(), wait = Math.max(heroFig.attack(), 60); fallen = true; foeFig.play('stagger', Math.max(0, wait - 30)); const u = unit(), at = spots();
    sparks.cut(at.fx, at.fy, '#fff3c4', e.boss ? 74 : 52, wait); if (e.boss) sparks.cut(at.fx, at.fy, ELEMENTS[e.el].color, 80, wait + 110);
    quit(foe.end); foe.end = later(() => {
      if (!fallen) return; const f = foeFig; foe.classList.add('gone'); if (calm() || !f.frame || !f.live) return;
      const px = parseFloat(f.cv.style.width) / f.cv.width / u, left = (foe.offsetLeft + f.cv.offsetLeft) / u - pull() / u, top = (foe.offsetTop + f.cv.offsetTop) / u, g_ = ground();
      sparks.shatter(f.frame, left, top, px, g_); const to = purseAt(); sparks.coins(at.fx, at.fy, e.boss ? 20 : 7, g_, to, () => { if (stage) replay(purse, 'bump'); });
      if (e.boss) { jolt(); for (const x of [heroFig, ...people_.map((p) => p.fig)]) if (x === heroFig || Math.random() < 0.8) x.play('cheer', 120 + Math.random() * 260); } else for (const x of fans) if (Math.random() < 0.35) x.fig.play('cheer', Math.random() * 200);
    }, Math.max(wait + 200, bornAt + 420 - t));
  }
  const purseAt = () => { const u = unit(); return stage && purse.offsetWidth ? { x: (purse.offsetLeft) / u, y: (purse.offsetTop + 16) / u } : { x: 14, y: 4 }; };
  const jolt = () => { if (!calm()) replay(root, 'jolt'); };
  /* The crowd does not stand about: now and then someone shows off a move. */
  const idle = setInterval(() => { if (!live() || calm() || !Q.crowd) return; const near = [...fans, ...locals, ...party].filter((x) => !x.hidden && x.offsetWidth); const x = near[Math.floor(Math.random() * near.length)]; if (x) x.fig.play(Math.random() < 0.3 ? 'cheer' : x.fig.moves[Math.floor(Math.random() * x.fig.moves.length)]); if (!pup.awake) pup.play(); }, 1100);
  const fx = createFx(root, unit), shout = h('div.shout'), iris = h('div.iris'), mapName = h('div.mapname'); root.append(shout, iris, mapName);
  /** The name of a skill stays on the screen, also when whoever shouts it stands at the edge. */
  const keepIn = (x) => { const w = shout.offsetWidth / 2 + 6, W = root.clientWidth; shout.style.left = `${Math.max(w, Math.min(W - w, x))}px`; };
  /** On the big stage the monster is centred with `translate`, which offsetLeft does not know about. */
  const pull = () => (!stage || !(root.classList.contains('in-town') && !root.classList.contains('raiding')) ? foe.offsetWidth / 2 : 0);
  /** Where things stand right now, in design pixels. */
  function spots() {
    const u = unit(), drop = parseFloat(getComputedStyle(root).getPropertyValue('--drop')) || 0, H = root.clientHeight / u, ground = H - 14 + drop / u;
    const hx = (hero.offsetLeft + hero.offsetWidth / 2) / u, w = foe.hidden ? 32 : foe.offsetWidth / u, tall = foe.hidden ? 32 : foeImg.offsetHeight / u;
    if (stage && !foe.hidden) { const mid = (el) => (el.offsetLeft + el.offsetWidth / 2) / u, g_ = (foe.offsetTop + foe.offsetHeight) / u; return { hx, hy: (hero.offsetTop + hero.offsetHeight * 0.62) / u, fx: mid(foe) - pull() / u, fy: (foe.offsetTop + foeImg.offsetHeight * 0.5) / u, g: g_ }; }
    return { hx, hy: ground - 13, fx: foe.hidden ? hx + 62 : foe.offsetLeft / u, fy: ground - Math.min(26, tall * 0.5), g: ground };
  }
  function cast(k, tier) {
    shout.textContent = k.name; shout.style.color = ELEMENTS[k.el].color; keepIn(hero.offsetLeft + hero.offsetWidth / 2); replay(shout, 'float');
    if (!calm()) fx.play(k.shape, k.el, spots(), tier);
  }
  const tapFx = [0, 1, 2, 3].map(() => h('span.tapfx')); root.append(...tapFx); let nextTap = 0;
  let nextNum = 0, nextLoot = 0, lastNum = 0, active = false;
  const live = () => active;

  function paintBiome(animate) {
    const raid = g.sim.raid, b = mapOf(g.s.floor), place = raid ? (raid.kind === 'guild' ? 'lair' : 'dungeon') : g.s.place, gu = g.s.guild;
    root.classList.toggle('in-town', !!place && !raid); root.classList.toggle('in-house', place === 'house'); root.classList.toggle('raiding', !!raid);
    for (const k in layers) { layers[k].hidden = !!place && k !== 'sky'; if (!place) art.layer(layers[k], b, k); }
    if (place) art.placeLayer(layers.sky, place, place === 'house' ? { color: gu.color, emblem: gu.emblem } : raid ? { hue: (raid.tier * 47) % 360 } : {});
    if (!place) { root.style.setProperty('--floor', css(b.ground[1])); root.parentElement?.style.setProperty('--under', css(b.ground[1])); if (stage) towers.forEach((t, i) => { t.style.backgroundImage = `url("${art.procedural('ledge', 'x', { wall: b.mid, top: b.ground[0], seed: i + b.index * 3 })}")`; }); }
    if (stage && !place) paintStages();
    text(biomeName, raid ? raid.boss : place === 'house' ? gu.name : place ? g.s.town.city : b.cycle && !b.grown ? `${b.name} ${['', 'II', 'III', 'IV', 'V'][b.cycle] || '\u00d7' + (b.cycle + 1)}` : b.name);
    seen = place ? -1 : b.map; quit(moving); moving = 0;
    if (animate) { root.classList.remove('shift'); requestAnimationFrame(() => root.classList.add('shift')); }
  }
  /** The world stands still until a boss falls; then the picture closes, and opens on another map. */
  let seen = -1, moving = 0, beaten = 0;
  function goTo() {
    if (!live() || g.s.place || g.sim.raid || mapOf(g.s.floor).map === seen || moving) return;
    if (calm()) return paintBiome(false);
    moving = later(() => { if (!live()) { moving = 0; return; } replay(iris, 'iris'); moving = later(() => { moving = 0; if (g.s.place || g.sim.raid) return; paintBiome(false); if (stage) { text(mapName, mapOf(g.s.floor).name); replay(mapName, 'name'); } }, 260); }, performance.now() - beaten < 500 ? 520 : 0);
  }
  /** The floors before and after this one, each with a face: the boss if there is one, or a local. */
  function paintStages() { for (const b of bubbles) { const f = g.s.floor + b.d; b.style.visibility = f < 1 ? 'hidden' : ''; if (f < 1) continue; text(b.n, f); const boss = isBossFloor(f) && bossFor(f), m = biomeOf(f); toggle(b, 'boss', !!boss); b.style.setProperty('--b', m.accent); if (boss) art.apply(b.im, 'boss', boss.art, { art: boss.art, color: boss.color, deco: boss.deco }); else { const [a, , c] = m.mobs[f % m.mobs.length]; art.apply(b.im, 'enemy', a, { art: a, color: c }); } } }
  const wear = (el, who) => {
    show(el, who);
    if (!who) { el.seed = null; return; }
    const p = person(who); el.seed = who.seed; nameTag(el.tag, null, p.name);
    art.hero(el.im, p.look); pup.wear(el.fig, p.look, 0, rgb(ELEMENTS[p.cls?.el]?.color || '#fff3c4'));
  };
  /** A real player in one of the crowd's places. */
  function real_(el, p) {
    show(el, true); el.seed = `u:${p.uid}`; nameTag(el.tag, p.uid, p.name, p.paint); const gu = p.me?.guild, gk = gu ? gu.name + gu.color + gu.emblem : ''; if (el.gk !== gk) { el.gk = gk; el.gl?.remove(); el.gl = guildLine(gu); if (el.gl) el.append(el.gl); el.classList.toggle('guilded', !!gu); } const look = p.look || personLook(7, 3, { hat: 'hood', arm: 'sword', el: 'light', color: '#5d6b8c' });
    try { const gt = gradeTier(p.gear || 0); art.hero(el.im, look, gt, Math.floor(p.gear || 0)); pup.wear(el.fig, look, gt, rgb(ELEMENTS[p.me?.cls?.el]?.color || '#fff3c4')); return true; } catch (e) { console.warn(e); show(el, false); return false; }
  }
  /** Another player brings a title, a mount and a pet along. */
  function dressReal(el, p) {
    if (!el.own) { const lt = h('div.ltitle'), lr = h('img.lride', { alt: '' }), lp = h('img.lpet', { alt: '' }); el.append(lt, lp); el.prepend(lr); el.own = { lt, lr, lp }; }
    const { lt, lr, lp } = el.own, m = p?.me, up = m && (m.mount || (m.ride && stageOf(m.ride) > 0)); show(lt, m?.title); show(lr, up); show(lp, m?.pal); el.classList.toggle('up', !!up); el.classList.toggle('steedy', !!(up && m.mount));
    if (m?.title) lt.replaceChildren(plates([m.title, ...(m.more || [])])); if (m?.pal) art.pet(lp, petArt(m.pal));
    if (up) { if (m.mount) art.mount(lr, m.mount.id); else art.pet(lr, petArt(m.ride), true); el.style.setProperty('--lift', (m.mount ? (m.mount.sit || steedSeat(m.mount.id)) * 0.86 - 5 : seatOf(petInfo(m.ride).body)).toFixed(1)); } else el.style.setProperty('--lift', '0');
  }
  function people() {
    party.forEach((el, i) => wear(el, g.s.party[i]));
    const mine = new Set(g.s.party.map((m) => m.seed)), known = [...g.s.party.slice(party.length), ...[...(g.s.guild?.members || []), ...g.s.friends].filter((m) => !mine.has(m.seed))]; const friends = stage && !g.sim.raid && !g.s.place && root.ownerDocument === document ? (g.cloud?.squad?.online() || []).slice(0, 3) : [];           // mates from the online squad stand in front
    fans.forEach((el, i) => { const p = friends[i]; toggle(el, 'real', !!p); el.onclick = p ? (e) => { e.stopPropagation(); meet(g, p); } : null; if (p) return real_(el, p); wear(el, stage && !g.sim.raid && !g.s.place ? known[i - friends.length] : null); });
    const team = g.sim.raid ? g.sim.raid.crew : []; raidTeam.forEach((el, i) => wear(el, team[i] && g.s.guild.members.find((m) => m.seed === team[i].seed)));
    const here = g.sim.raid || g.s.place !== 'house' ? [] : crowd(g.s), real = g.sim.raid || root.ownerDocument !== document ? [] : (g.cloud?.talk?.around() || []).slice(0, 8);     // in town only players who are online now; people to recruit are on the Town page
    locals.forEach((el, i) => { const p = real[i]; toggle(el, 'real', !!p); el.onclick = p ? (e) => { e.stopPropagation(); meet(g, p); } : null; if (!p) { if (el.own) dressReal(el, null); return wear(el, here[i - real.length]); } if (real_(el, p)) dressReal(el, p); });
    locals.forEach((el, i) => { const m = real[i]?.me, x = m?.x; if (Number.isFinite(x) && stage) { const was = parseFloat(el.dataset.x || 'NaN'), sec = Number.isFinite(was) && !calm() ? Math.max(0.3, Math.abs(x - was) / 100 * root.clientWidth / (unit() * 34)) : 0; if (was !== x) { el.style.transition = sec ? `left ${sec}s linear, bottom ${sec}s linear` : 'none'; el.dataset.x = x; el.style.left = `calc(${x}% - ${el.offsetWidth / 2}px)`; el.style.translate = `0 ${-(m.y || 0) * unit()}px`; if (sec) { el.classList.toggle('faceleft', x < was); el.fig.rest ??= el.fig.base; el.fig.base = 'walk'; setTimeout(() => { el.fig.base = el.fig.rest; }, sec * 1000 + 200); } } } else if (el.dataset.x) { delete el.dataset.x; el.style.left = el.style.translate = el.style.transition = ''; el.classList.remove('faceleft'); } });
  }
  function bubble(seed, words) {
    const el = [...party, ...locals, ...raidTeam, ...fans].find((x) => x.seed === seed && !x.hidden);
    if (!el) return;
    const fit = () => { el.say.style.marginLeft = '0px'; const R = root.getBoundingClientRect(), b = el.say.getBoundingClientRect(); el.say.style.marginLeft = `${Math.max(0, R.left + 6 - b.left) - Math.max(0, b.right - R.right + 6)}px`; };
    el.say.textContent = words; el.say.hidden = false; el.classList.add('talks'); fit(); later(fit, 700); quit(el.quiet);
    el.quiet = later(() => { el.say.hidden = true; el.classList.remove('talks'); }, 2600 + words.length * 45);
  }
  /** Someone in the party comments, if they are not too busy. */
  let lastChat = 0, folkKey = '', mateKey = '';
  function chatter(what, chance) {
    const now = performance.now();
    if (!live() || !g.s.party.length || now - lastChat < 9000 || Math.random() > chance) return;
    lastChat = now;
    const m = g.s.party[Math.floor(Math.random() * g.s.party.length)];
    bubble(m.seed, line(person(m), what));
  }
  function dress() {
    people();
    const score = gearScore(g.s.equipped), tier = gradeTier(score);
    const look = heroLook(g.s, g.sim.st.cls), aura = look.aura && look.aura.shape !== 'none' ? look.aura : null;
    art.hero(heroImg, look, tier, Math.floor(score)); pup.wear(heroFig, look, tier, rgb(ELEMENTS[g.s.cls.el]?.color || '#ffe28a'));
    hero.dataset.tier = tier; hero.classList.add('grand');
    hero.dataset.aura = aura ? ['leaf', 'flake', 'petal', 'coin'].includes(aura.shape) ? 'fall' : 'rise' : '';
    for (const m of motes.children) m.style.setProperty('background-image', aura ? `url("${art.procedural('mote', aura.shape, { color: aura.c })}")` : '');
    if (tier === 0) hero.style.setProperty('--glow', look.lantern?.c || '#ffd98a');
    mates.forEach((el, i) => { const id = g.s.heroes.line[i]; show(el, id); el.seed = id || null; if (id) { const d = heroInfo(id); art.fighter(el.im, d); pup.wear(el.fig, d.look, d.stars === 5 ? 1 : 0, rgb(ELEMENTS[d.el].color)); el.el = d.el; } });
    const steedy = mountOf(g.s), ride = steedy ? null : findPet(g.s, g.s.pets.ride), up = steedy || (ride && stageOf(ride) > 0); show(mountImg, up); hero.classList.toggle('riding', !!up); post.classList.toggle('riding', !!up);
    mountImg.classList.toggle('steed', !!steedy); mountFig.reel = null;
    if (steedy) { art.mount(mountImg, steedy.id); mountFig.reel = art.mountReel(steedy.id); const high = (steedy.sit || steedSeat(steedy.id)) * 0.86; for (const x of [hero, post]) x.style.setProperty('--seat', (high - 5).toFixed(1)); }
    else if (up) { art.pet(mountImg, petArt(ride), true); for (const x of [hero, post]) x.style.setProperty('--seat', seatOf(petInfo(ride).body)); } else for (const x of [hero, post]) x.style.setProperty('--seat', 0);
    const p = findPet(g.s, g.s.pets.pal), walks = p && !(up && p === ride); show(pal, walks); if (walks) art.pet(pal.im, petArt(p));
    comps.forEach((el, i) => { const c = g.sim.st.companions.filter((x) => !x.skill && !x.hero)[i]; show(el, c); if (c) { art.own(el.im, 'companions', c.id); const w = info('companions', c.id); pup.kind(el.fig, w.pic ? 'skull' : w.art?.[0]); el.el = c.el || w.el; } }); pup.place();
  }
  function paintFoe(e, entering) {
    if (g.s.place && !e?.duel && !e?.raid && !e?.trial) e = null;
    show(foe, e);
    if (!e) return;
    fallen = false; quit(foe.end); pup.kind(foeFig, e.duel ? 'pet' : e.guest ? 'golem' : e.art); foeFig.state = ''; foeFig.pace = e.boss ? 140 : 105;
    if (e.real) { try { art.hero(foeImg, e.real.look || {}, gradeTier(e.real.gear), Math.floor(e.real.gear)); } catch { art.hero(foeImg, {}); } foeImg.style.setProperty('--w', 48); } else if (e.duel) { art.hero(foeImg, person(e.person).look); foeImg.style.setProperty('--w', 48); } else foeImg.style.setProperty('--w', art.enemy(foeImg, e));
    text(foeRank, e.duel ? person(e.person).cls.name : ''); if (e.duel) { foeRank.style.color = gradeOf(e.person.score).color; setLux(foeRank, gradeTier(e.person.score)); }
    text(foeName, e.name); foeName.style.color = ELEMENTS[e.el].color; if (stage) timer.style.color = ELEMENTS[e.el].color; foe.style.setProperty('--c', ELEMENTS[e.el].color);
    if (e.rule) text(traits, `${RULES[e.rule].name}: ${RULES[e.rule].text}`); else text(traits, (e.traits || []).map((t) => TRAITS[t].name).join(', '));
    foe.className = `actor foe${e.duel || e.real ? ' duelist' : ''}${e.boss ? ' boss' : ''}${e.calamity ? ' calamity' : ''}${e.deco?.aura ? ' aura' : ''}${e.elite ? ' elite' : ''}${entering ? ' enter' : ''}`; fitStrip(); pup.place(); if (entering) { bornAt = performance.now(); if (!e.duel) { foeFig.play('land'); if (!calm()) later(() => { if (live() && !foe.hidden) { sparks.dust(spots().fx, ground(), foe.offsetWidth / unit() * 0.8); if (e.boss) jolt(); } }, 115); } }
  }
  function paintPips() {
    const raid = g.sim.raid; if (g.sim.trial) return;
    if (raid) {
      while (pips.children.length < raid.rooms) pips.append(h('i'));
      while (pips.children.length > raid.rooms) pips.lastChild.remove();
      [...pips.children].forEach((el, i) => { toggle(el, 'on', i < raid.room); toggle(el, 'bosspip', i === raid.rooms - 1); });
      return;
    }
    const need = g.sim.killsNeeded(), boss = isBossFloor(g.s.floor), n = need + (boss ? 1 : 0);
    while (pips.children.length < n) pips.append(h('i'));
    while (pips.children.length > n) pips.lastChild.remove();
    [...pips.children].forEach((el, i) => { toggle(el, 'on', i < g.s.kills); toggle(el, 'bosspip', boss && i === need); });
  }
  function number(value, kind, atHero) {
    if (!g.s.settings.damageNumbers) return;
    const now = performance.now();
    if (!kind.startsWith('crit') && now - lastNum < 140) return;
    lastNum = now;
    const el = nums[nextNum++ % nums.length], host = atHero ? hero : foe;
    el.className = `dmg ${kind}`;
    el.textContent = fmt(value);
    el.style.left = `${host.offsetLeft - (atHero ? 0 : pull()) + host.offsetWidth * (0.2 + Math.random() * 0.5)}px`;
    el.style.top = `${Math.max(4, host.offsetTop + host.offsetHeight * (atHero ? 0.1 : 0.25) - Math.random() * 16)}px`;
    replay(el, 'float');
  }

  const off = [
    g.bus.on('kill', (e) => { if (e.boss) beaten = performance.now(); }), g.bus.on('floor', goTo),
    g.bus.on('travel', () => { if (live()) hero.classList.remove('fallen'); }),
    g.bus.on('spawn', (e) => { if (!live()) return; hero.classList.remove('fallen'); paintFoe(e, true); paintPips(); }),
    g.bus.on('hit', ({ amount, crit, source }) => {
      if (!live()) return;
      if (source === 'skill') { number(amount, 'crit skillhit'); replay(foe, 'flash'); return; }
      if (source === 'burst') { number(amount, 'crit bursthit'); replay(foe, 'flash'); return; }
      if (source === 'tap') { number(amount, crit ? 'crit' : 'taphit'); replay(foe, 'flash'); heroFig.attack(); const p = foeAt(); if (!calm()) sparks.cut(p.x, p.y, '#fff3c4', 34); flinch(); return; }
      if (source === 'hero') { const wait = heroFig.attack(crit && Math.random() < 0.6 ? 'whirl' : undefined); if (!calm()) { const p = foeAt(), c = ELEMENTS[g.s.cls.el]?.color || '#ffe28a'; if (heroFig.magic) { const a = mid(hero); sparks.shot('orb', { x: a.x + 8, y: a.y - 8 }, p, c, wait); } else { const a = mid(hero); sparks.shot('wave', { x: a.x + 10, y: a.y - 4 }, p, c, wait, null, crit ? 1.9 : 1.45); sparks.cut(p.x, p.y, crit ? '#ffd257' : c, crit ? 62 : 42, wait); later(() => { if (live()) sparks.spark(p.x, p.y, c, crit ? 12 : 6, crit ? 110 : 70); }, wait + 40); } } later(flinch, wait); }
      else if (source[0] === 'h' && source[2] === '-') { const m = mates.find((x) => x.seed === source); if (m && !m.hidden) strike(m, m.el, crit); }
      else { const i = g.sim.st.companions.findIndex((c) => c.id === source), n = g.sim.st.companions.filter((c) => !c.skill && !c.hero).length; if (i >= 0 && i < n && comps[i]) { const c = comps[i]; if (!c.fig.state) c.fig.play('leap'); if (!calm() && !c.hidden && c.offsetWidth && !foe.hidden) sparks.shot('orb', mid(c), foeAt(), ELEMENTS[c.el]?.color || '#bfe6ff', 150); } }
      replay(foe, 'flash');
      number(amount, crit && g.sim.enemy?.calamity ? 'crit mega' : crit ? 'crit' : source === 'hero' ? 'hit' : 'comp');
    }),
    g.bus.on('burst', (b) => {
      const m = mates.find((x) => x.seed === b.id && !x.hidden); if (!live() || !m) return; m.fig.attack(m.fig.magic ? 'cast' : 'whirl');
      shout.textContent = b.name; shout.style.color = ELEMENTS[b.el].color; keepIn(m.offsetLeft + m.offsetWidth / 2); replay(shout, 'float');
      if (!calm()) { const at = spots(), u = unit(), x = (m.offsetLeft + m.offsetWidth / 2) / u, tier = heroInfo(b.id).stars - 3; if (x < at.fx) fx.play(b.shape, b.el, { ...at, hx: x }, tier); else fx.play(b.shape, b.el, { ...at, hx: at.fx, hy: at.fy, fx: x, fy: at.hy }, tier, null, true); }
    }),
    g.bus.on('trial', () => { if (live()) { fx.stop(); show(foe, false); show(pips, false); } }), g.bus.on('trialEnd', (r) => { if (live()) { show(foe, false); paintBiome(false); dress(); paintPips(); if (r) emote(r.won ? 'star' : 'bolt', r.won); } }),
    g.bus.on('biome', arrive), g.bus.on('revive', arrive), g.bus.on('kill', (e) => { if (e.boss) emote('hearts'); }), g.bus.on('fail', () => emote('bolt')), g.bus.on('level', (n) => { if (n % 10 === 0) emote('star', true); }), g.bus.on('hatch', () => { dress(); emote('egg'); }), g.bus.on('emote', ([k, m]) => emote(k, m)), g.bus.on('arrive', arrive),
    g.bus.on('foeSkill', (k) => { if (!live()) return; foeFig.play('attack'); heroFig.state || heroFig.play('hurt', 180); replay(hero, 'flash'); if (!calm()) fx.play(k.shape, k.el, spots(), 1, null, true); }),
    g.bus.on('duel', () => { if (live()) { root.classList.add('dueling'); fx.stop(); } }),
    g.bus.on('raid', () => { if (live()) { fx.stop(); show(foe, false); paintBiome(true); dress(); paintPips(); } }),
    g.bus.on('raidEnd', () => { if (live()) { show(foe, false); paintBiome(true); dress(); paintPips(); } }),
    g.bus.on('spawn', (e) => {
      const r = g.sim.raid;
      if (!e.raid || !r?.crew.length || !live()) return;
      const c = r.crew[Math.floor(Math.random() * Math.min(r.crew.length, RAID.shown))], v = VOICES[person(g.s.guild.members.find((m) => m.seed === c.seed)).mood].raid;
      bubble(c.seed, v[Math.floor(Math.random() * v.length)]);
    }),
    g.bus.on('duelEnd', () => { root.classList.remove('dueling'); if (live()) paintFoe(null); }),
    g.bus.on('ally', (c) => {
      const el = [...party, ...raidTeam, ...fans].find((x) => x.seed === c.seed && !x.hidden);
      if (!live() || !el) return;
      el.fig.attack();
      if (g.sim.raid && Math.random() < Math.min(0.75, g.sim.raid.crew.length * 0.09)) return;      // a big team would bury the screen
      if (!calm()) { const at = spots(), u = unit(); const x = (el.offsetLeft + el.offsetWidth / 2) / u; if (x < at.fx) fx.play(c.skill.shape, c.el, { ...at, hx: x, hy: at.hy - 7 }, 0); else fx.play(c.skill.shape, c.el, { ...at, hx: at.fx, hy: at.fy, fx: x, fy: at.hy - 7 }, 0, null, true); }
    }),
    g.bus.on('ranks', () => { if (live()) people(); }),
    g.bus.on('here', () => { if (live()) { const k = (g.cloud?.talk?.around() || []).map((p) => `${p.uid}${p.name}${p.at}`).join(); if (k !== folkKey) { folkKey = k; people(); } } }),
    g.bus.on('squad', () => { if (live()) { const k = (g.cloud?.squad?.online() || []).map((p) => `${p.uid}${p.name}${p.at}`).join(); if (k !== mateKey) { mateKey = k; people(); } } }),
    g.bus.on('say', ({ seed, text: t }) => { if (live()) bubble(seed, t); }),
    g.bus.on('place', () => { g.walkTo = null; if (stage) stroll(true); if (!live()) return; paintBiome(true); paintFoe(g.sim.enemy, false); dress(); fx.stop(); }),
    g.bus.on('spawn', (e) => { if (e.boss) chatter('boss', 0.8); else chatter('idle', 0.12); }),
    g.bus.on('kill', (e) => { if (e.boss) chatter('win', 0.8); }),
    g.bus.on('fail', () => chatter('lose', 0.7)),
    g.bus.on('drop', ({ item }) => { if (item.rar >= 3) chatter('loot', 0.5); }),
    g.bus.on('skill', ({ skill }) => { if (live()) { heroFig.attack('cast'); cast(skill, gradeTier(g.s.cls.score)); } }),
    g.bus.on('buff', ({ k }) => { if (live() && !calm()) fx.play('buff', null, spots(), 0, BUFFS[k].color); }),
    g.bus.on('hurt', (d) => { if (!live()) return; if (!fallen && foeFig.state !== 'land') foeFig.play('attack'); if (!heroFig.state) heroFig.play('hurt', 180); replay(hero, 'flash'); if (!calm() && !foe.hidden) { const p = mid(hero); sparks.spark(p.x, p.y, '#ff7a8c', 5, 60); } number(d, 'hurt', true); }),
    g.bus.on('kill', (e) => { if (live()) { foe.classList.remove('enter'); if (calm() || e.duel) foe.classList.add('dying'); else fell(e); } }),
    g.bus.on('fail', () => { if (live()) { heroFig.state = ''; hero.classList.add('fallen'); show(foe, false); } }),
    g.bus.on('drop', ({ item }) => {
      if (!live() || (item.rar < 1 && Math.random() < 0.5)) return;
      const el = loot[nextLoot++ % loot.length];
      art.item(el.im, item); el.style.setProperty('--c', rarity(item.rar).color); replay(el, 'pop');
    }),
    g.bus.on('leap', (n) => { if (!live() || g.s.place || calm()) return; shout.textContent = `Leap! ${n} floors`; shout.style.color = '#ffe08a'; keepIn(root.clientWidth / 2); replay(shout, 'float'); }), g.bus.on('biome', goTo), g.bus.on('floor', () => { if (live() && stage && !g.s.place && !g.sim.raid) paintStages(); }),
    g.bus.on('gear', dress),
  ];

  /* In town the hero goes where you tap. Whoever walks with them follows, and other players see it too. */
  let tell = 0;
  function walk(ev) {
    const r = root.getBoundingClientRect(), u = unit(), x = Math.max(4, Math.min(96, (ev.clientX - r.left) / r.width * 100)), y = Math.max(0, Math.min(6, (r.bottom - ev.clientY) / u - 10)); g.walkTo = { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 }; stroll();
    const el = tapFx[nextTap++ % 4]; el.style.left = `${ev.clientX - r.left}px`; el.style.top = `${ev.clientY - r.top}px`; replay(el, 'pop'); clearTimeout(tell); tell = setTimeout(() => g.cloud?.talk?.be(), 1500);
  }
  let from = 0, stopped = 0;
  function stroll(jump = false) {
    const to = g.s.place && g.walkTo, base = hero.offsetLeft + hero.offsetWidth / 2, dx = to ? to.x / 100 * root.clientWidth - base : 0, dy = to ? -to.y * unit() : 0, sec = jump || calm() ? 0 : Math.max(0.25, Math.abs(dx - from) / (unit() * 34)), back = dx < from; clearTimeout(stopped);
    for (const [el, late] of [[hero, 0], [post, 0], [pal, 0.18], ...party.map((e, i) => [e, 0.12 + i * 0.1]), ...comps.map((e, i) => [e, 0.2 + i * 0.12])]) { el.style.transition = sec ? `translate ${sec}s linear ${late}s` : 'none'; el.style.translate = to ? `${dx}px ${el === post ? dy - 6 * unit() : dy}px` : ''; if (el !== post) el.classList.toggle('faceleft', !!to && back); }
    const all = [heroFig, ...party.map((e) => e.fig)]; for (const f of all) { f.rest ??= f.base; f.base = sec ? 'walk' : f.rest; } if (sec) stopped = setTimeout(() => { for (const f of all) f.base = f.rest; }, sec * 1000 + 250); from = dx;
  }
  root.addEventListener('pointerdown', (ev) => { if (ev.target.closest('button, .local.real') || ev.button) return; if (stage && g.s.place && !g.sim.raid && !g.sim.duel && !g.sim.trial) { walk(ev); return; } if (g.sim.tap()) { const el = tapFx[nextTap++ % 4], r = root.getBoundingClientRect(); el.style.left = `${ev.clientX - r.left}px`; el.style.top = `${ev.clientY - r.top}px`; replay(el, 'pop'); } });
  return {
    el: root,
    /** Measure again, after the scene moved to another window or that window changed size. */
    fit() { fit(); pup.place(); },
    /** The picture quality changed. */
    redraw() { if (!active) return; fx.stop(); sparks.stop(); sky.stop(); sky.play(); pup.play(); pup.place(); },
    /** Only an active scene reacts to events, so hidden views cost nothing. */
    setActive(on) { if (on === active) return; active = on; if (!on) { fx.stop(); sky.stop(); pup.stop(); sparks.stop(); } else { sky.play(); pup.play(); } if (on) { paintBiome(false); dress(); paintFoe(g.sim.enemy, false); paintPips(); } },
    update() {
      const { sim, s } = g, e = sim.enemy; sign.update();
      if (stage) { text(gold, fmt(s.gold)); const r = s.retry && s.retry.floor > s.floor && s.autoAdvance && !sim.trial && !sim.raid && !sim.duel && !s.place; show(retry, r); if (r) { const b = bossFor(isBossFloor(s.retry.floor) ? s.retry.floor : Math.ceil(s.retry.floor / 5) * 5); retry.firstChild.lastChild.textContent = isBossFloor(s.retry.floor) ? 'boss' : `floor ${s.retry.floor}`; art.apply(retry.lastChild, 'boss', b.art, { art: b.art, color: b.color, deco: b.deco }); } toggle(root, 'special', !!(sim.trial || sim.raid || sim.duel || s.place)); }
      if (e) { const f = ratio(e.hp, e.maxHp); bossBar.set(f, fmt(e.hp.max(0))); }
      if (sim.duel) { if (e) foeBar.set(ratio(e.hp, e.maxHp)); text(floor, 'Duel'); setLux(floor, 0); show(pips, false); show(timerBox, stage && e); show(timerBar, false); if (e) text(timer, e.name); return; }
      show(timerBar, sim.raid || sim.trial || e?.boss);
      if (sim.raid) { const r = sim.raid; text(floor, `${RAIDS[r.kind].name}, tier ${r.tier}`); setLux(floor, floorTier(r.tier * 8)); show(pips, r.rooms > 1); if (e) foeBar.set(ratio(e.hp, e.maxHp)); show(timerBox, true); text(timer, e?.boss ? `${e.name}  ${duration(r.left)}` : `Room ${Math.min(r.room + 1, r.rooms)} of ${r.rooms}  ${duration(r.left)}`); if (!e) bossBar.set(0, ''); timerBar.set(r.left / r.limit); return; }
      if (sim.trial) { const t = sim.trial; text(floor, t.kind === 'tower' ? `Tower ${t.floor}` : { pvp: 'Duel', dung: `Room ${t.floor}`, map: 'Treasure', everyone: 'World boss' }[t.kind] || 'Daily boss'); setLux(floor, floorTier(t.kind === 'tower' ? t.floor * 4 : 300)); show(pips, false); if (e) foeBar.set(ratio(e.hp, e.maxHp)); show(timerBox, true); text(timer, `${e?.name || 'Getting ready'}  ${Math.ceil(t.left)}s`); if (!e) bossBar.set(1, ''); timerBar.set(t.left / t.limit); return; }
      if (s.place) { text(floor, PLACES[s.place].name); setLux(floor, 0); show(pips, false); show(timerBox, false); chatter('rest', 0.02); return; }
      show(pips, true);
      text(floor, `Floor ${s.floor}`); setLux(floor, floorTier(s.floor));
      if (e) foeBar.set(ratio(e.hp, e.maxHp));
      show(timerBox, stage || e?.boss);
      if (e?.boss) { text(timer, `${e.name}  ${Math.max(0, sim.bossTime).toFixed(0)}s`); timerBar.set(sim.bossTime / e.time); }
      else if (e) text(timer, e.name); else if (stage) { text(timer, sim.phase === 'down' ? 'Catching your breath' : '\u00a0'); bossBar.set(0, ''); }
    },
    preview: cast,
    /** Play one move. who: 'hero' or 'all'. */
    act(move, who = 'hero') { heroFig.play(move); if (who === 'all') for (const x of people_) if (x.offsetWidth) x.fig.play(move, Math.random() * 180); },
    emote,
    /** Change maps now, if another one is due. */
    remap() { goTo(); },
    refresh() { paintBiome(false); dress(); paintFoe(g.sim.enemy, false); paintPips(); },
    destroy() { clearInterval(idle); off.forEach((f) => f()); },
  };
}
