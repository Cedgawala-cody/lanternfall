/* lore.js - what Autopilot+ knows about the game: the whole wiki (config/lore.js), and every name in the player's own world.
   find()   looks something up in the wiki, by name or by what a question is about. Small typing mistakes are fine.
   names()  the heroes, pets, mounts, relics, classes and places around the player at this moment. */
import { LORE, PAGES } from '../config/lore.js';
import { ELEMENTS, AFFIXES, GACHA_TIERS } from '../config/balance.js';
import { classFor } from '../config/classes.js';
import { gradeOf } from '../engine/items.js';
import { info } from '../config/collect.js';
import { heroInfo, ROLES } from './heroes.js';
import { petInfo, levelOf } from './pets.js';
import { mountInfo } from './mounts.js';
import { dungName } from './league.js';
import { worldFoe } from './trials.js';
import { weekOf, dayOf } from './clean.js';

const plain = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2018\u2019'`]/g, '').replace(/[^a-z0-9+ ]+/g, ' ').replace(/\s+/g, ' ').trim();
const NOISE = new Set('a an the of to in on at is are was be do does did i me my we our us you your it its this that there and or for with from by as can could would should will how what who whom where when why which much many get got have has had about tell explain show please pls give know mean means game lanternfall ano sino saan paano kailan bakit ang ng sa mga yung yon ba po naman na si ni kay any some all best good need want find work works'.split(' '));
const stem = (w) => (w.length > 5 ? w.replace(/(?:ing|ed|er|es|s)$/, '') : w.length > 3 ? w.replace(/s$/, '') : w), terms = (t) => plain(t).split(' ').filter((w) => w && !NOISE.has(w)).map(stem);
/** How many letters are wrong, up to max. */
export function off(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1; let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const q = [i]; let low = i; for (let j = 1; j <= b.length; j++) { q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); low = Math.min(low, q[j]); } if (low > max) return max + 1; p = q; }
  return p[b.length];
}
const slack = (n) => (n >= 12 ? 2 : n >= 6 ? 1 : 0);
/** Is this name in the sentence? Returns how many letters of it were found, 0 if it is not there. */
export function inside(words, name) {
  const n = name.split(' '), k = n.length; if (k > words.length) return 0; const max = slack(name.length);
  for (let i = 0; i + k <= words.length; i++) { const w = words.slice(i, i + k).join(' '); if (w === name || w === `${name}s` || `${w}s` === name) return name.length + 0.5; if (max && w[0] === name[0] && off(w, name, max) <= max) return name.length; } return 0;
}

/* ---------- The wiki ---------- */
let book = null;
function open() {
  if (book) return book; const docs = LORE.map(([p, sec, name, text]) => { const key = plain(name || sec).replace(/^the /, ''), W = new Map(), put = (l, v) => { for (const w of l) W.set(w, Math.max(v, W.get(w) || 0)); }; put(terms(text), 1); put(terms(PAGES[p][1]), 1.5); put(terms(sec), 1.8); put(terms(name), 2.4); return { p, sec, name: name || sec, own: !!name, text, key, W, size: W.size }; });
  const df = new Map(); for (const d of docs) for (const w of d.W.keys()) df.set(w, (df.get(w) || 0) + 1); const idf = new Map([...df].map(([w, n]) => [w, Math.log(1 + docs.length / n)])); return book = { docs, idf, top: Math.log(1 + docs.length) };
}
const COMMON = new Set(['attack', 'life', 'defense', 'gold', 'gems', 'what it does', 'level', 'how it works', 'keys', 'result', 'common', 'rare', 'epic', 'world', 'far away', 'm', 'chances', 'riding', 'paying', 'levels']);
/** { d, named, more } or null. named: the thing itself was named, so this is certainly what is meant. */
export function find(text) {
  const B = open(), words = plain(text).split(' '), q = [...new Set(terms(text))]; if (!q.length) return null; const fixed = q.map((w) => { if (B.idf.has(w) || w.length < 5) return w; let best = w, n = slack(w.length) + 1; for (const x of B.idf.keys()) { if (x[0] !== w[0]) continue; const o = off(w, x, 1); if (o < n) { n = o; best = x; } } return best; });
  let all = 0; for (const w of fixed) all += B.idf.get(w) ?? B.top; const hits = [];
  for (const d of B.docs) {
    const named = d.key.length > 2 && !COMMON.has(d.key) ? inside(words, d.key) : 0; let v = 0, seen = 0; for (const w of fixed) { const x = d.W.get(w); if (x) { v += x * B.idf.get(w); seen += B.idf.get(w); } } if (!v && !named) continue;
    hits.push({ d, named, share: seen / all, v: v / (1 + d.size / 160) * (seen / all) ** 2 + named * 3 });
  }
  hits.sort((a, b) => b.v - a.v); const top = hits[0]; if (!top || (!top.named && top.share < 0.6)) return null;
  const more = []; for (const x of hits.slice(1, 30)) if (more.length < 2 && x.v > top.v * 0.45 && x.d.name !== top.d.name && !more.some((m) => m.name === x.d.name)) more.push(x.d); return { ...top, more };
}
const dot = (t) => (/[.!?]$/.test(t) ? t : `${t}.`);
/** What to say about it. */
export const tellOf = (d) => `${d.name}${d.own && d.name !== PAGES[d.p][1] ? ` (${PAGES[d.p][1]})` : ''}: ${dot(d.text)}`;
export const texts = () => LORE.flatMap((d) => [d[1], d[2], d[3]].filter((x) => typeof x === 'string'));
export const size = () => LORE.length, pageCount = () => PAGES.length;

/* ---------- Names around the player ---------- */
const fx = (o, k = 3) => Object.entries(o || {}).slice(0, k).map(([a, v]) => `${v > 0 ? '+' : '\u2212'}${Math.abs(Math.round(v * 10) / 10)}% ${AFFIXES[a]?.name.toLowerCase() || a}`).join(', '), el = (k) => ELEMENTS[k]?.name || '';
let list = { at: -1 };
export function names(sim) {
  const s = sim.s, now = Date.now(); if (list.s === s && Math.abs(now - list.at) < 30000) return list.l; const l = [], add = (name, kind, say, id) => { const key = plain(name || '').replace(/^the /, ''); if (key.length > 2) l.push({ key, name, kind, say, id }); };
  for (const id in s.heroes.own) { const d = heroInfo(id); add(d.name, 'hero', () => { const o = s.heroes.own[id]; return `${d.name}, ${d.title}: a ${d.stars}-star ${el(d.el)} ${ROLES[d.role].name.toLowerCase()} of ours${s.heroes.line.includes(id) ? ', fighting beside us right now' : ''}. Flame ${o?.f || 0}, burst \u201c${d.burst.name}\u201d. Brings ${fx(d.fx)}.`; }, id); }
  for (const p of s.pets.own) { const d = petInfo(p); add(d.name, 'pet', () => `${d.name} is our ${el(d.el)} ${d.kind}, level ${levelOf(p)}. Gives ${fx(d.fx)}.${s.pets.pal === p.id ? ' Walking with us now.' : ''}`, p.id); }
  for (const id in s.mounts.own) { const d = mountInfo(id); if (d) add(d.name, 'mount', () => `${d.name}, ${d.kind}: a ${GACHA_TIERS[d.tier].name} ${el(d.el)} mount of ours. Gives ${fx(d.fx)}.${s.mounts.ride === id ? ' You are riding it.' : ''}`, id); }
  for (const b of ['relics', 'companions']) for (const id in s[b]) { const d = info(b, id); if (d) add(d.name, b === 'relics' ? 'relic' : 'companion', () => `${d.name} is a ${GACHA_TIERS[d.tier].name} ${b === 'relics' ? 'relic' : 'companion'} of ours, ${s[b][id]?.stars || 0} stars. Gives ${fx(d.fx)}.${s[b === 'relics' ? 'relicSlots' : 'companionSlots'].includes(id) ? ' It is in use.' : ''}`, id); }
  const cls = (c, i) => { const d = classFor(c); add(d.name, 'class', () => `${d.name} is ${i < 0 ? 'our class right now' : 'a class we own'}, grade ${gradeOf(c.score).text}.`, i); }; cls(s.cls, -1); s.roster.forEach(cls);
  add(dungName(weekOf(now)), 'dungeon', () => `${dungName(weekOf(now))} is this week\u2019s dungeon: as many rooms as we can clear in three minutes, the same for every player. Say \u201cdo the dungeon\u201d and I go in.`); const w = worldFoe(dayOf(now)); add(w.name, 'daily', () => `${w.name} is today\u2019s boss in the Trials, seen near ${w.where}. ${el(w.el)} is its element.`);
  if (s.guild?.name) add(s.guild.name, 'guild', () => `${s.guild.name} is your own guild, with ${s.guild.members.length} members.`);
  l.sort((a, b) => b.key.length - a.key.length); list = { s, at: now, l }; return l;
}
/** The thing of ours that is named in a sentence. */
export function named(sim, text, kind) { const words = plain(text).split(' '); let best = null, top = 0; for (const x of names(sim)) { if (kind && x.kind !== kind) continue; const n = inside(words, x.key); if (n > top) { top = n; best = x; } } return best; }
