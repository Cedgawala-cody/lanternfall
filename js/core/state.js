/* state.js - the shape of a save, and how raw JSON is turned back into live state. */
import * as Exchange from '../features/exchange.js';
import { inkOf } from '../config/exclusive.js';
import { D, Decimal } from './bignum.js';
import { SLOT_KEYS, SLOTS, AFFIXES, SETS, ELEMENTS, CONSTELLATION, MILESTONES } from '../config/balance.js';
import { CALAMITIES } from '../config/bosses.js';
import { PACKS } from '../config/library.js';
import { BUFFS, BOOSTS } from '../config/buffs.js';
import { OLD_MONEY, SHOPS, SHOP_KEYS } from '../config/shops.js';
import { known } from '../config/collect.js';
import { PARTY, partySize, PLACES, FOODS } from '../config/people.js';
import { PART_KEYS } from '../config/cosmetics.js';
import { EVENTS, QUESTIONS } from '../config/guild.js';
import { okCrest } from '../config/crest.js';
import { ROOM_KEYS, RAIDS, MATTERS } from '../config/house.js';
import { newHouse } from '../engine/house.js';
import { CONTRACTS } from '../config/quests.js';
import { cleanFx } from '../config/titles.js';
import * as Heroes from '../features/heroes.js';
import * as Wish from '../features/wish.js';
import * as Pets from '../features/pets.js';
import * as Mounts from '../features/mounts.js';
import * as Skills from '../features/skills.js';
import * as Trials from '../features/trials.js';
import * as War from '../features/war.js';
import * as Craft from '../features/craft.js';
import * as Grind from '../features/grind.js';
import { CHAPTERS } from '../config/story.js';
const storyIds = (l) => (Array.isArray(l) ? CHAPTERS.map((c) => c.id).filter((id) => l.includes(id)) : []);
import * as Home from '../features/home.js';
import * as Fishing from '../features/fishing.js';
import * as Mining from '../features/mining.js';
import * as Farm from '../features/farm.js';
import * as League from '../features/league.js';
import * as Season from '../features/season.js';
import * as Bonds from '../features/bonds.js';
import * as Presets from '../features/presets.js';
import * as Auto from '../features/auto.js';

const MONSTERS = new Set(PACKS.flatMap((p) => p.monsters.map(([file]) => `mon/${file}`)));
export const SCHEMA_VERSION = 8;
export const LOG_CAP = 40;

export function newState(now = Date.now()) {
  return {
    createdAt: now, lastSeen: now,
    level: 1, xp: D(0),
    gold: D(0), gems: 300, curios: 40,   // curios: points from fishing, mining and the garden
    shards: D(0), embers: 0, emberTotal: 0, tierUnlock: 0,
    floor: 1, kills: 0, runBest: 1, bestFloor: 1, bestBoss: 0, bestCalamity: 0,
    trophies: {},                      // calamity id -> times beaten for the first time at a new depth
    quests: { story: 0, done: 0, board: [] },
    shops: Object.fromEntries(SHOP_KEYS.map((k) => [k, { at: 0, lv: 1, rolls: 0, stock: [] }])),
    cls: { seed: 0, score: 4, kills: 0 }, roster: [], altar: { offers: [], freeAt: 0, paid: 0, started: false },   // see config/classes.js
    place: null, rested: 0,            // where the hero is taking a break (null = on the stairs); rested in seconds
    seats: 0,                          // party places bought beyond the first three
    party: [], friends: [], encounter: null,   // people: { seed, score, bond, liking, talked }
    town: { city: '', at: 0, tavern: [], square: [], food: [], fortuneAt: 0 },
    looks: { own: Object.fromEntries(PART_KEYS.map((k) => [k, []])), worn: {}, dyes: {}, outfits: [] },   // see config/cosmetics.js
    title: { name: 'Lamplighter', pick: 'auto', more: [], places: 0, seen: {}, found: [], bosses: 0 },   // see config/titles.js; seen = ranks already earned
    guild: null,                       // your own guild, see engine/guild.js
    heroes: Heroes.fresh(), wish: Wish.fresh(), pets: Pets.fresh(), mounts: Mounts.fresh(), skills: Skills.fresh(), cards: Skills.freshCards(), ...Trials.fresh(),
    swaps: Exchange.fresh(), story: { intro: 0, seen: [], told: [] }, tour: 0, beta: 0, war: War.fresh(), craft: Craft.fresh(), grind: Grind.fresh(), home: Home.fresh(), fishing: Fishing.fresh(), mining: Mining.fresh(), farm: Farm.fresh(), league: League.fresh(), fest: Season.freshFest(), daily: Season.freshDaily(), pass: { left: 0, day: 0 }, guide: 0,
    squad: '',                         // the online squad I am in
    names: { own: [], on: '' },        // name colours from the Store, and the one that is worn
    post: [],                          // presents already opened, by their number in the online box
    gifts: 1, tales: {}, rival: Bonds.freshRival(), presets: [], auto: Auto.fresh(),
    entry: { shape: 'none', el: 'light' }, emote: true,      // how the hero arrives, and whether they show feelings
    buffs: [],                         // { k, p, until } with until in seconds of play time
    met: {},                           // wanderers defeated, by picture id
    tally: { el: {}, grade: {} },      // kills by element, finds by grade letter
    autoAdvance: true, paused: false,
    retry: null,                       // { floor, at, fails, power }
    ascensions: 0, transcensions: 0,
    constellation: {},
    nextId: 1,
    inventory: [],                     // unequipped items
    equipped: Object.fromEntries(SLOT_KEYS.map((k) => [k, null])),
    forge: Object.fromEntries(SLOT_KEYS.map((k) => [k, 0])),
    relics: {}, companions: {},        // id -> { stars, copies }
    relicSlots: [], companionSlots: [],
    pity: { relics: { epic: 0, legend: 0, mythic: 0, sure: 0 }, companions: { epic: 0, legend: 0, mythic: 0, sure: 0 } },
    milestones: {},
    log: [],                           // newest first, capped at LOG_CAP
    stats: {
      playTime: 0, online: 0, offline: 0, kills: 0, bosses: 0, elites: 0, deaths: 0, items: 0, legendaries: 0,
      forges: 0, pulls: 0, ascensions: 0, salvaged: 0, climbed: 0, levels: 0, allies: 0, fish: 0, crafts: 0, tales: 0, taps: 0, bestRarity: 0, bestGrade: 0, goldEarned: D(0), bestHit: D(0),
    },
    settings: {
      autoEquip: true, salvageBelow: 2, salvageGrade: 0, keepSets: true, autoQuest: false, autoBuy: false, autoReturn: true,
      sound: false, volume: 0.4, notation: 'suffix', reducedMotion: false, quality: 'high', practice: true, blackAfter: 0, blackInfo: true, board: false, boardAsked: false, helpOut: true, paint: '#ff5c7a,#ffd257,#8ee08a,#6fd3ff,#e06bff~',
      stripDock: 'bottom', stripLock: true, stripWide: 1, mini: false, damageNumbers: true, lootPops: 'all', webArt: true, music: false, musicVolume: 0.35, weather: true, daylight: true, quickPull: false, focus: false, popLock: false, popW: 500, popH: 580,
      notices: true, nFight: true, nProgress: true, nPilot: true, nPlayers: true, nWorld: true, nStory: true, toastTime: 'normal', toastMax: 2, toastSpot: 'br', desk: false, awayCard: true, bubbles: true,
      textSize: 'normal', plates: 'all', people: 'all', effects: true, shake: true, awake: false, hotkeys: true, chatShow: true, invites: true, chimeHits: true, chimeLoot: true, chimeAlerts: true, muteHidden: false,
    },
  };
}

const DECIMAL_KEYS = ['xp', 'gold', 'shards'];
const DECIMAL_STATS = ['goldEarned', 'bestHit'];
const num = (v, def, min = 0, max = Number.MAX_SAFE_INTEGER) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
};
const int = (v, def, min = 0, max) => Math.floor(num(v, def, min, max));

/** Fill gaps from a fresh state, drop unknown references, repair bad numbers. */
export function hydrate(raw) {
  const s = newState();
  if (!raw || typeof raw !== 'object') throw new Error('Save data is empty');
  if (!Array.isArray(raw.inventory) || typeof raw.equipped !== 'object' || raw.floor === undefined) {
    throw new Error('Save data is missing required fields');
  }
  for (const k of Object.keys(s)) {
    if (!(k in raw) || raw[k] === undefined) continue;
    if (DECIMAL_KEYS.includes(k)) s[k] = Decimal.max(0, D(raw[k]));
    else if (typeof s[k] === 'number') s[k] = num(raw[k], s[k]);
    else if (typeof s[k] === 'boolean') s[k] = !!raw[k];
  }
  s.curios = num(raw.curios, 40, 0, 1e300); s.swaps = Exchange.clean(raw.swaps);
  s.level = int(s.level, 1, 1); s.floor = int(s.floor, 1, 1); s.kills = int(s.kills, 0);
  s.runBest = Math.max(int(s.runBest, 1, 1), s.floor);
  s.bestFloor = Math.max(int(s.bestFloor, 1, 1), s.runBest);

  for (const k of Object.keys(s.stats)) {
    const v = raw.stats?.[k];
    if (v !== undefined) s.stats[k] = DECIMAL_STATS.includes(k) ? D(v) : num(v, s.stats[k]);
  }
  for (const k of Object.keys(s.settings)) {
    if (typeof raw.settings?.[k] === typeof s.settings[k]) s.settings[k] = raw.settings[k];
  }
  const seen = new Set();
  const item = (it) => {
    const ok = cleanItem(it);
    if (!ok || seen.has(ok.id)) return null;
    seen.add(ok.id);
    return ok;
  };
  for (const k of SLOT_KEYS) {
    const it = item(raw.equipped?.[k]);
    s.equipped[k] = it && it.slot === k ? it : null;
    s.forge[k] = int(raw.forge?.[k], 0);
  }
  s.inventory = raw.inventory.map(item).filter(Boolean);
  s.nextId = Math.max(s.nextId, 1 + Math.max(0, ...seen));

  const owned = (src, banner) => Object.fromEntries(Object.entries(src || {})
    .filter(([id]) => known(banner, id))
    .map(([id, v]) => [id, { stars: int(v?.stars, 0), copies: int(v?.copies, 0) }]));
  s.relics = owned(raw.relics, 'relics');
  s.companions = owned(raw.companions, 'companions');
  s.relicSlots = [...new Set(raw.relicSlots || [])].filter((id) => s.relics[id]);
  s.companionSlots = [...new Set(raw.companionSlots || [])].filter((id) => s.companions[id]);
  for (const [own, slots] of [[s.relics, s.relicSlots], [s.companions, s.companionSlots]]) { const ids = Object.keys(own); if (ids.length > 1200) for (const id of ids.filter((x) => !slots.includes(x)).sort((a, b) => own[b].stars - own[a].stars || own[b].copies - own[a].copies).slice(1000)) delete own[id]; }      // a collection has to stay small enough to work with
  for (const b of Object.keys(s.pity)) for (const k of Object.keys(s.pity[b])) s.pity[b][k] = int(raw.pity?.[b]?.[k], 0);
  for (const k of Object.keys(CONSTELLATION)) if (raw.constellation?.[k]) s.constellation[k] = int(raw.constellation[k], 0, 0, CONSTELLATION[k].cap || undefined);
  for (const k of Object.keys(MILESTONES)) if (raw.milestones?.[k]) s.milestones[k] = int(raw.milestones[k], 0);
  if (raw.retry && Number.isFinite(raw.retry.floor)) {
    s.retry = { floor: int(raw.retry.floor, 1, 1), at: num(raw.retry.at, 0), fails: int(raw.retry.fails, 1), power: num(raw.retry.power, 0, -1e9) };
  }
  const counts = (src, ok) => Object.fromEntries(Object.entries(src || {}).filter(([k]) => ok(k)).map(([k, v]) => [k, int(v, 0)]));
  s.tally = { el: counts(raw.tally?.el, (k) => ELEMENTS[k]), grade: counts(raw.tally?.grade, (k) => /^\d+$/.test(k)) };
  s.trophies = counts(raw.trophies, (k) => CALAMITIES[k]);
  for (const k of SHOP_KEYS) {
    const r = raw.shops?.[k];
    if (!r || !Array.isArray(r.stock)) continue;
    const stock = r.stock.slice(0, 16).map((o) => {
      if (!o || !Number.isFinite(o.id)) return null;
      if (o.type === 'gear') { const it = cleanItem(o.item); return it && { id: int(o.id, 1, 1), type: 'gear', item: it, lucky: !!o.lucky, sold: !!o.sold }; }
      if (o.type === 'buff') return BUFFS[o.k] && o.p > 0 ? { id: int(o.id, 1, 1), type: 'buff', k: o.k, p: num(o.p, 1, 0.1, 100), min: num(o.min, 10, 1, 600), lucky: !!o.lucky, sold: !!o.sold } : null;
      if (o.type === 'boost') return BOOSTS[o.k] ? { id: int(o.id, 1, 1), type: 'boost', k: o.k, n: int(o.n, 1, 1, 240), tier: int(o.tier, 0, 0, 2), lucky: true, sold: !!o.sold } : null;
      return SHOPS[k].goods[o.good]?.type === o.type ? { id: int(o.id, 1, 1), type: o.type, good: o.good, sold: !!o.sold } : null;
    }).filter(Boolean);
    s.shops[k] = { at: num(r.at, 0), lv: int(r.lv, 1, 1), rolls: int(r.rolls, 0), stock };
    s.nextId = Math.max(s.nextId, 1 + Math.max(0, ...stock.flatMap((o) => [o.id, o.item?.id || 0])));
  }
  const cls = (c) => (c && Number.isFinite(c.seed) ? { seed: int(c.seed, 0), score: num(c.score, 4, 0, 1e6), kills: int(c.kills, 0) } : null);
  s.cls = cls(raw.cls) || s.cls;
  s.roster = (Array.isArray(raw.roster) ? raw.roster : []).map(cls).filter(Boolean).slice(0, 20);
  s.altar = { offers: (Array.isArray(raw.altar?.offers) ? raw.altar.offers : []).map(cls).filter(Boolean).slice(0, 3), freeAt: num(raw.altar?.freeAt, 0), paid: int(raw.altar?.paid, 0, 0, 200), started: !!raw.altar };
  const who = (p) => (p && Number.isFinite(p.seed) ? { seed: int(p.seed, 1, 1), score: num(p.score, 4, 0, 1e6), bond: num(p.bond, 0), liking: int(p.liking, 0), talked: int(p.talked, 0) } : null);
  s.seats = int(s.seats, 0, 0, 1000);
  const folk = (l, n) => (Array.isArray(l) ? l : []).map(who).filter(Boolean).slice(0, n);
  s.party = folk(raw.party, partySize(s)); s.friends = folk(raw.friends, PARTY.friends);
  s.place = PLACES[raw.place] && (raw.place !== 'house' || raw.guild) ? raw.place : null;
  const enc = who(raw.encounter); s.encounter = enc ? { ...enc, until: num(raw.encounter.until, 0) } : null;
  const tn = raw.town || {};
  s.town = { city: typeof tn.city === 'string' ? tn.city.slice(0, 40) : '', at: num(tn.at, 0), tavern: folk(tn.tavern, 6), square: folk(tn.square, 6), fortuneAt: num(tn.fortuneAt, 0),
    food: (Array.isArray(tn.food) ? tn.food : []).filter((f) => f && FOODS[f.dish]).slice(0, 3).map((f) => ({ dish: f.dish, p: num(f.p, 1, 0.1, 10), eaten: !!f.eaten })) };
  const lk = (l) => (l && typeof l === 'object' && Number.isFinite(l.s) ? { s: int(l.s, 0, 0, 4294967295), r: int(l.r, 0), f: int(l.f, 0, 0, 2), ...(l.n ? { n: 1 } : {}), ...(/^[a-z]{3,12}$/.test(l.x || '') ? { x: l.x } : {}), ...(ELEMENTS[l.e] ? { e: l.e } : {}) } : null);
  const wear = (src) => { const out = {}; for (const k of PART_KEYS) { const v = src?.[k]; if (v === 'class' || v === 'none') out[k] = v; else if (lk(v)) out[k] = lk(v); } return out; };
  const dye = (src) => Object.fromEntries(PART_KEYS.filter((k) => /^#[0-9a-f]{6}$/i.test(src?.[k])).map((k) => [k, src[k]]));
  for (const k of PART_KEYS) s.looks.own[k] = (Array.isArray(raw.looks?.own?.[k]) ? raw.looks.own[k] : []).map(lk).filter((l, i) => l && (i < 500 || l.x || l.s === raw.looks?.worn?.[k]?.s));
  s.looks.worn = wear(raw.looks?.worn); s.looks.dyes = dye(raw.looks?.dyes);
  s.looks.outfits = (Array.isArray(raw.looks?.outfits) ? raw.looks.outfits : []).filter((o) => o && typeof o.name === 'string').map((o) => ({ name: o.name.slice(0, 30), worn: wear(o.worn), dyes: dye(o.dyes) }));
  const tt = raw.title || {};
  const got = new Set();
  s.title = { found: (Array.isArray(tt.found) ? tt.found : []).filter((f) => f && Number.isFinite(f.s) && !got.has(f.s) && got.add(f.s)).slice(0, 300).map((f) => ({ s: int(f.s, 1, 1, 4294967295), r: num(f.r, 0, 0, 1e6), ...(typeof f.t === 'string' && f.t.trim() ? { t: f.t.trim().slice(0, 32) } : {}), ...(cleanFx(f.b) ? { b: cleanFx(f.b) } : {}) })), places: int(tt.places, 0, 0, 200), more: (Array.isArray(tt.more) ? tt.more : []).filter((p) => typeof p === 'string' && /^[a-z]+:\d+$/.test(p)).slice(0, 220), bosses: num(tt.bosses, s.stats.bosses), name: (typeof tt.name === 'string' && tt.name.trim().slice(0, 20)) || 'Lamplighter', pick: typeof tt.pick === 'string' && /^(auto|none|[a-z]+:\d+)$/.test(tt.pick) ? tt.pick : 'auto',
    seen: Object.fromEntries(Object.entries(tt.seen || {}).filter(([k, v]) => /^[a-z]+$/.test(k) && Number.isFinite(v)).map(([k, v]) => [k, int(v, 0, 0, 1e6)])) };
  const gd = raw.guild;
  if (gd && typeof gd.name === 'string') {
    const asked = (l) => [...new Set(Array.isArray(l) ? l : [])].filter((i) => QUESTIONS[i]).slice(0, 3), time = (v) => num(v, 0), list = (l) => (Array.isArray(l) ? l : []);
    s.guild = {
      name: gd.name.slice(0, 32), motto: String(gd.motto || '').slice(0, 80), color: /^#[0-9a-f]{6}$/i.test(gd.color) ? gd.color : '#b5483f', emblem: okCrest(gd.emblem), xp: num(gd.xp, 0), founded: time(gd.founded), nextWalkIn: time(gd.nextWalkIn), paidAt: time(gd.paidAt) || Date.now(),
      applicants: list(gd.applicants).filter(who).slice(0, 20).map((a) => ({ seed: who(a).seed, score: who(a).score, bond: num(a.bond, 0), from: String(a.from || 'town').slice(0, 40), asked: asked(a.asked), tested: a.tested === 'won' || a.tested === 'lost' ? a.tested : null })),
      members: list(gd.members).filter(who).map((m) => ({ seed: who(m).seed, score: who(m).score, bond: num(m.bond, 0), train: int(m.train, 0), wins: int(m.wins, 0), asked: asked(m.asked), sparAt: time(m.sparAt) })),
      events: list(gd.events).filter((e) => e && EVENTS[e.kind] && Array.isArray(e.team)).slice(0, 200).map((e) => ({ id: int(e.id, 1, 1), kind: e.kind, name: String(e.name || EVENTS[e.kind].name).slice(0, 48), minutes: num(e.minutes, 10, 1, 1440), team: e.team.filter(Number.isFinite), repeat: !!e.repeat, start: time(e.start), end: time(e.end),
        result: e.result ? { ok: !!e.result.ok, text: String(e.result.text || '').slice(0, 200), got: list(e.result.got).filter((x) => Array.isArray(x) && (x[0] === 'buff' ? BUFFS[x[1]] : ['gold', 'gems', 'comets'].includes(x[0]))) } : null })),
      house: (() => {
        const o = gd.house || {}, n = newHouse(), mt = o.meeting;
        for (const k of ROOM_KEYS) if (o.rooms?.[k]) n.rooms[k] = int(o.rooms[k], 0);
        for (const k of Object.keys(RAIDS)) { n.raidAt[k] = time(o.raidAt?.[k]); n.best[k] = int(o.best?.[k], 0); }
        n.meetAt = time(o.meetAt); n.plan = !!o.plan;
        if (mt && Number.isFinite(mt.a) && MATTERS[mt.matter]) n.meeting = { a: mt.a, b: Number.isFinite(mt.b) ? mt.b : mt.a, matter: mt.matter };
        return n;
      })(),
      log: list(gd.log).filter((l) => l && typeof l.t === 'string').slice(0, 40).map((l) => ({ at: time(l.at), t: l.t.slice(0, 200) })),
    };
  }
  s.heroes = Heroes.clean(raw.heroes); s.wish = Wish.clean(raw.wish); s.pets = Pets.clean(raw.pets); s.mounts = Mounts.clean(raw.mounts); s.skills = Skills.clean(raw.skills); s.cards = Skills.cleanCards(raw.cards);
  Object.assign(s, Trials.clean(raw)); s.war = War.clean(raw.war); s.craft = Craft.clean(raw.craft); s.grind = Grind.clean(raw.grind); s.home = Home.clean(raw.home); s.fishing = Fishing.clean(raw.fishing); s.mining = Mining.clean(raw.mining); if (s.place !== 'harbor') s.fishing.on = false; if (s.place !== 'mine') s.mining.on = false; s.farm = Farm.clean(raw.farm); s.league = League.clean(raw.league); if (s.place !== 'farm') s.farm.on = false;
  s.fest = Season.cleanFest(raw.fest); s.daily = Season.cleanDaily(raw.daily); { const own = (Array.isArray(raw.names?.own) ? raw.names.own : []).filter((k) => typeof k === 'string' && inkOf(k)); s.names = { own: [...new Set(own)], on: own.includes(raw.names?.on) ? raw.names.on : '' }; } s.story = { intro: int(raw.story?.intro, s.stats.playTime > 900 ? 1 : 0, 0, 1), seen: storyIds(raw.story?.seen), told: storyIds(raw.story?.told) }; s.tour = int(raw.tour, raw.tour === undefined && s.stats.playTime > 900 ? 1 : 0, 0, 1); s.beta = int(raw.beta); s.guide = int(raw.guide, raw.guide === undefined && s.bestFloor > 12 ? 99 : 0, 0, 99); s.pass = { left: int(raw.pass?.left, 0, 0, 3650), day: int(raw.pass?.day, 0) }; s.gifts = int(raw.gifts, 1); s.squad = /^[-\w]{10,40}$/.test(raw.squad || '') ? raw.squad : ''; s.post = (Array.isArray(raw.post) ? raw.post : []).filter((k) => typeof k === 'string' && k.length < 60).slice(0, 200); s.tales = Bonds.cleanTales(raw.tales); s.rival = Bonds.cleanRival(raw.rival, s.bestFloor);
  s.presets = Presets.clean(raw.presets, wear, dye); s.auto = Auto.clean(raw.auto);
  s.entry = { shape: /^[a-z]+$/.test(raw.entry?.shape || '') ? raw.entry.shape : 'none', el: ELEMENTS[raw.entry?.el] ? raw.entry.el : 'light' };
  s.nextId = Math.max(s.nextId, 1 + Math.max(0, ...s.cards.own.map((c) => c.id)));
  s.buffs = (Array.isArray(raw.buffs) ? raw.buffs : []).filter((b) => b && BUFFS[b.k]).map((b) => ({ k: b.k, p: num(b.p, 1, 0.1, 100), until: num(b.until, 0) }));
  s.met = counts(raw.met, (k) => MONSTERS.has(k));
  s.quests.story = int(raw.quests?.story, 0); s.quests.done = int(raw.quests?.done, 0);
  s.quests.board = (Array.isArray(raw.quests?.board) ? raw.quests.board : []).filter((q) => q && CONTRACTS.some((c) => c.kind === q.kind) && (q.kind !== 'el' || ELEMENTS[q.arg]) && (q.kind !== 'grade' || Number.isFinite(q.arg)))
    .slice(0, 3).map((q) => ({ id: int(q.id, 1, 1), kind: q.kind, name: int(q.name, 0), arg: q.kind === 'el' ? q.arg : q.kind === 'grade' ? int(q.arg, 0) : null, goal: int(q.goal, 1, 1), from: int(q.from, 0), rank: int(q.rank, 0) }));
  s.nextId = Math.max(s.nextId, 1 + Math.max(0, ...s.quests.board.map((q) => q.id)));
  s.log = Array.isArray(raw.log) ? raw.log.filter((l) => l && typeof l.t === 'string').slice(0, LOG_CAP).map((l) => ({ at: num(l.at, 0), t: l.t.slice(0, 200), c: typeof l.c === 'string' ? l.c.slice(0, 12) : '' })) : [];
  return s;
}

export function cleanItem(it) {
  if (!it || !SLOTS[it.slot] || !Number.isFinite(it.id)) return null;
  return {
    id: int(it.id, 1, 1), slot: it.slot, base: int(it.base, 0, 0, SLOTS[it.slot].bases.length - 1),
    ilvl: int(it.ilvl, 1, 1), rar: int(it.rar, 0), q: num(it.q, 1, 0.1, 2),
    affixes: (it.affixes || []).filter((a) => AFFIXES[a.k]).map((a) => ({ k: a.k, v: num(a.v, 0) })),
    set: SETS[it.set] ? it.set : null, el: ELEMENTS[it.el] ? it.el : null, lock: !!it.lock,
  };
}

/* ---------- Migrations: each entry upgrades FROM that version to the next ----------
   When you change the save shape: bump SCHEMA_VERSION, add one function here. */
export const MIGRATIONS = {
  // v1 stored +N on each item. v2 moved it to the slot so swapping gear keeps it.
  1: (raw) => {
    raw.forge = raw.forge || {};
    for (const [slot, it] of Object.entries(raw.equipped || {})) {
      if (it?.plus) { raw.forge[slot] = Math.max(raw.forge[slot] || 0, it.plus); delete it.plus; }
    }
    return raw;
  },
  // v2 kept the automation switches at the top level. v3 groups them under settings.
  2: (raw) => {
    raw.settings = raw.settings || {};
    for (const k of ['autoEquip', 'salvageBelow', 'keepSets', 'autoForge']) {
      if (k in raw) { raw.settings[k] = raw[k]; delete raw[k]; }
    }
    return raw;
  },
  // v4 added quests and trophies. Credit floors and levels already earned.
  3: (raw) => {
    raw.stats = raw.stats || {};
    raw.stats.climbed ??= Math.max(0, (raw.bestFloor || 1) - 1);
    raw.stats.levels ??= Math.max(0, (raw.level || 1) - 1);
    return raw;
  },
  // v5 added classes and buffs; new fields start from their defaults. Old shop stock is
  // cleared so every shop rolls again with its two lucky slots.
  4: (raw) => { delete raw.shops; return raw; },
  // v6 added the guild house; hydrate() gives every existing guild an empty one.
  5: (raw) => raw,
  // v7 added the squad, banners, pets, cards, trials, wars, crafting and the house. Every
  // feature fills in its own fresh start, so nothing older has to change.
  6: (raw) => raw,
  // v8 went from eighteen kinds of money to five. Everything somebody had is worth the same as before; see OLD_MONEY.
  7: (raw) => {
    const n = (v) => Math.max(0, Number(v) || 0), w = raw.wish ||= {}, to = { comets: n(w.comets) * 3, gems: n(raw.gems), curios: 0 };
    const had = { keys: raw.keys, chimes: raw.chimes, bridles: raw.mounts?.bridles, glimmer: w.glimmer, marks: raw.marks, scales: raw.scales, pearls: raw.fishing?.pearls, quartz: raw.mining?.quartz, clover: raw.farm?.clover };
    for (const [k, [into, each]] of Object.entries(OLD_MONEY)) to[into] += n(had[k]) * each;
    w.comets = Math.ceil(to.comets); raw.gems = Math.ceil(to.gems); raw.curios = Math.min(1e300, to.curios);
    raw.oldMoney = Object.fromEntries(Object.entries({ ...had, comets: w.comets }).filter(([, v]) => n(v) > 0)); delete raw.shops; return raw;
  },
};

export function migrate(raw, version) {
  if (!Number.isInteger(version) || version < 1) throw new Error('Unknown save version');
  if (version > SCHEMA_VERSION) {
    const e = new Error(`This save was made by a newer version of the game (v${version})`);
    e.newer = true;
    throw e;
  }
  for (let v = version; v < SCHEMA_VERSION; v++) raw = MIGRATIONS[v](raw);
  return raw;
}
