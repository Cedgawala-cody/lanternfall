/* deep.js - what a real language model needs to be the pilot: who it is, what it may do, how things stand, and what the
   wiki says about the question. The model only proposes. It answers in a fixed form, every order in it is checked here
   against the rules of the game, and carried out by the same code as always. Risky ones still ask first.
   Which model runs, and where, is decided in ui/deepmind.js. */
import { fmt } from '../core/bignum.js';
import { SWITCHES } from './auto.js';
import { TYPES } from '../config/grind.js';
import { ENH } from '../config/grind.js';
import { classFor } from '../config/classes.js';
import * as Lore from './lore.js';
import * as Mind from './mind.js';
import * as Grind from './grind.js';
import { carry } from './instruct.js';
import * as Goals from './goals.js';
import * as Buttons from './buttons.js';
import * as Handbook from './handbook.js';
import * as Resets from './resets.js';
import { SLOTS, SLOT_KEYS } from '../config/balance.js';
import { itemName, gradeOf, gradeScore } from '../engine/items.js';
import { heroInfo, starsOf } from './heroes.js';
import { quietly, lost, QUERY, called, answer, cond, itemIn, order, phrase, tidy, inWords } from './pilot.js';

/* The words the model uses for orders, and the pilot's own. */
export const ACTS = { get: 'goal', first: 'goal', climb: 'push', farm: 'farm', stay: 'hold', go_to_floor: 'goto', play_normally: 'resume', ascend: 'ascend', never_ascend: 'noascend', may_ascend: 'yesascend', transcend: 'transcend', save: 'save', may_spend: 'spendfree', summon_heroes: 'summon', stop_summoning: 'nosummon', pull_relics: 'relics', call_mounts: 'mounts', fish: 'fish', mine: 'mine', garden: 'garden', tavern: 'town', rest: 'rest', back_to_stairs: 'stairs', world_boss: 'worldboss', weekly_dungeon: 'dungeon', dailies: 'dailies', make: 'grind', enhance: 'enhance', tower_and_arena: 'trials', raid: 'raids', forge: 'forge', best_setup: 'gear', best_weapon: 'wield', level_squad: 'squad', better_class: 'class', job_on: 'jobon', job_off: 'joboff', brave: 'brave', careful: 'careful', balanced: 'balanced', cancel_all: 'cancel' };
/* Pages, buttons and switches of the game. The words go through the same list as when the player says them. */
export const TELL = 'command', HANDS = { open: 'open', press: 'press', turn_on: 'turn on', turn_off: 'turn off' };
const THINGS = ['gold', 'gems', 'xp', 'comets', 'shards', 'embers', 'curios', 'treats'];
const WHENS = ['floor', 'level', 'have', 'stuck', 'time_of_day', 'every_minutes', 'in_minutes'], LOOK = ['none', 'status', 'helps', 'road', 'plan', 'weapon', 'best', 'boss', 'stuck', 'have', 'rate', 'eta', 'did', 'rules', 'worth', 'strong'];
const when = { type: 'object', properties: { if: { type: 'string', enum: WHENS }, number: { type: 'number' }, thing: { type: 'string' }, daily: { type: 'boolean' } }, required: ['if'], additionalProperties: false };
const step = { type: 'object', properties: { act: { type: 'string', enum: [...Object.keys(ACTS), ...Object.keys(HANDS), TELL] }, floor: { type: 'integer' }, amount: { type: 'number' }, minutes: { type: 'number' }, thing: { type: 'string' }, until: when }, required: ['act'], additionalProperties: false };
export const SCHEMA = { type: 'object', properties: { say: { type: 'string' }, look: { type: 'string', enum: LOOK }, do: { type: 'array', items: step, maxItems: 8 }, rules: { type: 'array', maxItems: 5, items: { type: 'object', properties: { when, do: { type: 'array', items: step, maxItems: 5 } }, required: ['when', 'do'], additionalProperties: false } } }, required: ['say', 'look', 'do', 'rules'], additionalProperties: false };

/** The part that never changes. */
export const system = (name) => `You are ${name}, the pilot in the idle game Lanternfall. You play for the player and talk with them: warm, clear, brief. You understand English, Tagalog and Taglish. Reply only with JSON:
{"say": text, "look": word, "do": [orders for now, in sequence], "rules": [{"when": condition, "do": [orders]}]}

say: your answer in 1 to 4 short sentences, in the player's language. Use only numbers from FACTS or from the player. If FACTS does not have it, say you do not know.
look: a report the game shows under your answer. One of: status, helps (what upgrade helps most), road (bosses ahead), plan (plan for the next hours), weapon, best (best class), boss, stuck (why we do not get further), have (what we own), rate (income), eta (how long), did (what I did lately), rules (standing orders), worth (is ascending worth it), strong (stats). "none" when no report is needed.
do: only what the player really asks for. Empty for questions and small talk. Never add orders of your own.
Orders: ${Object.keys(ACTS).join(', ')}.
For the game itself: open (a page, in "thing"), press (a button), turn_on and turn_off (a setting such as music, weather, notifications).
command: anything about gear, the squad, relics, pets, mounts, titles or cards. Put one short plain English sentence in "thing", such as: equip best gear; get me SSS++ gear; nothing below SSS++ weapon; equip 5 star heroes; equip Oryna; use my best relics; ride the best mount; get me better boots; make me stronger; salvage all; claim all; spend skill points; feed pets; equip best titles; show my gear. Use several commands for several wishes. When the player names a lowest grade or refuses lower ones, always add a "nothing below ..." command.
Never say that you did something unless there is an order for it in do or rules.
Fields of an order: floor (climb, go_to_floor), minutes (how long), amount, thing, until (a condition that ends it).
thing for farm, save, may_spend: ${THINGS.join(', ')}. "save" with amount keeps that much and spends the rest.
get: something the player wants to have; it stays on the list until we have it. thing: five-star heroes, mythic relics, legendary mounts, SSS weapon, pets, curios, weeklies, level, tower; amount: how many.
first: puts a thing before everything else (weeklies, dailies, heroes, relics, mounts, squad, forge, climb, gold, curios).
thing for make: the name of a weapon, class or material. thing for enhance: a slot (${Object.keys(ENH).join(', ')}) and maybe a type (${Object.keys(TYPES).join(', ')}), amount is the level.
thing for job_on, job_off: ${Object.keys(SWITCHES).join(', ')}.
Condition: {"if": ${WHENS.join(' | ')}, "number": n, "thing": what for have}. time_of_day: number is minutes after midnight (8 pm = 1200), "daily": true for every day.

How to read a message:
- It can hold several wishes, limits, reasons and small talk. Give one order for EACH wish and EACH limit. Reasons and small talk need no order.
- "no wait", "actually", "I mean": only the last version counts.
- "don't touch my gems" is save gems. "don't ascend" is never_ascend. "stop summoning" is stop_summoning.
- "when", "if", "once", "pag", "every", "at 9 pm" belong in rules, or in until when they end an order. "for 20 minutes" is minutes.
- Copy every number exactly as the player gave it. 2 hours is 120 minutes.
- A question gets an answer, not an order.
- EXAMPLES in the message show how such sentences become orders. Follow them closely, with the player's own numbers and things.`;

const short = (t, n) => (t.length > n ? `${t.slice(0, n).replace(/\s+\S*$/, '')}\u2026` : t), flat = (o) => (typeof o === 'string' ? o : o?.t || '').replace(/\s*\n\s*/g, ' ');
/** How things stand, and what the wiki knows about what was asked. */
export function facts(sim, text) {
  const s = sim.s, p = s.auto.pilot, l = [], add = (k, t) => { if (t) l.push(`${k}: ${t}`); }, d = new Date(Grind.clock(sim)), t = tidy(text);
  add('Time', `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}, ${d.getHours() * 60 + d.getMinutes()} minutes after midnight`); add('Now', flat(answer(sim, 'status'))); add('We', `level ${fmt(s.level)}, floor ${fmt(s.floor)}, deepest ever ${fmt(s.bestFloor)}, class ${classFor(s.cls).name}, ${fmt(s.stats.ascensions)} ascensions`); add('We have', flat(answer(sim, 'have')).replace(/^We have /, ''));
  add('Next boss', flat(answer(sim, 'boss'))); if (!s.place) add('What holds us back', flat(answer(sim, 'stuck'))); add('Ascending', flat(answer(sim, 'worth')));
  if (/strong|weak|upgrade|help|better|improve|focus|next|advice|lakas|spend|best/.test(t)) add('What helps most, tried on paper', short(flat(answer(sim, 'helps')), 420)); if (/far|deep|ahead|wall|floor/.test(t)) add('Road ahead', short(flat(answer(sim, 'road')), 360));
  if (/gear|weapon|sword|armou?r|helm|ring|gloves?|boots|amulet|rarity|grade|equip|wear|\bs{2,3}\b|suot|item/.test(t)) { add('We wear', SLOT_KEYS.map((k) => `${SLOTS[k].name} ${s.equipped[k] ? `${itemName(s.equipped[k])} (${gradeOf(gradeScore(s.equipped[k])).text})` : 'empty'}`).join(', ')); const F = Object.entries(p.want.floor); if (F.length) add('Lowest grade allowed', F.map(([k, v]) => `${SLOTS[k].name} ${Goals.gradeName(v)}`).join(', ')); }
  if (/hero|squad|team|star|mate|line ?up/.test(t)) add('Squad', s.heroes.line.map((id) => `${heroInfo(id).name} (${starsOf(id)} stars)`).join(', ')); if (/reset|when|kailan|oras/.test(t)) add('Resets', short(flat(Resets.all(s, Grind.clock(sim))), 420));
  if (p.goals.length) add('Goals, first one first', p.goals.map((o) => `${Goals.words(o)} (${Goals.count(s, o)})`).join('; ')); add('Standing orders', p.rules.length ? p.rules.map((r) => `when ${inWords(r.when)}: ${r.todo.map(phrase).join(', then ')}`).join('; ') : 'none'); if (p.queue.length) add('After that', p.queue.map(phrase).join(', then ')); if (p.notes.length) add('The player told me', p.notes.slice(0, 6).join('; ')); if (p.words.length) add('Their words', p.words.slice(0, 8).map(([x, y]) => `"${x}" means "${y}"`).join('; '));
  const own = Lore.named(sim, text); if (own) add('Ours', short(flat(own.say()), 260)); const H = Handbook.near(sim, text, 3); for (const x of H) add('Guide', short(flat(x), 300)); const f = H.length > 1 || !QUERY.test(t) ? null : Lore.find(text); if (f) for (const x of [f.d, ...f.more].slice(0, 3)) add('Wiki', short(Lore.tellOf(x), 330)); return l.join('\n');
}
/** The last few things that were said. */
export function before(sim, n = 4) { const log = sim.s.auto.pilot.log, l = log.slice(0, log.at(-1)?.w === 'me' ? -1 : undefined).slice(-n).filter((x) => Date.now() - x.at < 6 * 36e5); return l.length ? `BEFORE THIS\n${l.map((x) => `${x.w === 'me' ? 'Player' : 'You'}: ${short(x.t.replace(/\s*\n\s*/g, ' '), 150)}`).join('\n')}\n\n` : ''; }
/** Everything to send: [{ role, content }] */
export function messages(sim, text, brief = false) {
  const log = sim.s.auto.pilot.log, past = log.slice(0, log.at(-1)?.w === 'me' ? -1 : undefined).slice(-6).map((x) => `${x.w === 'me' ? 'Player' : 'You'}: ${short(x.t.replace(/\s*\n\s*/g, ' '), 180)}`).join('\n');
  return [{ role: 'system', content: system(called(sim.s)) }, { role: 'user', content: `FACTS\n${short(facts(sim, text), brief ? 1500 : 3400)}${past && !brief ? `\n\nBEFORE THIS\n${past}` : ''}\n\nPlayer: ${short(text, 700)}` }];
}

/* ---------- Reading the reply ---------- */
/* Small mistakes in the form are mended: a missing bracket at the end, a comma too many, words without quotes. */
function mended(x) { let t = x.replace(/,\s*([}\]])/g, '$1').replace(/([{,]\s*)([a-z_]+)\s*:/gi, '$1"$2":').replace(/[\u201c\u201d]/g, '"'), deep = [], str = false; for (let i = 0; i < t.length; i++) { const c = t[i]; if (str) { if (c === '\\') i++; else if (c === '"') str = false; } else if (c === '"') str = true; else if (c === '{' || c === '[') deep.push(c === '{' ? '}' : ']'); else if (c === '}' || c === ']') { deep.pop(); if (!deep.length) { t = t.slice(0, i + 1); break; } } } if (str) t += '"'; return (t + deep.reverse().join('')).replace(/,\s*([}\]])/g, '$1'); }
export const parse = (t) => { if (t && typeof t === 'object') return t; const x = String(t).replace(/<think>[\s\S]*?<\/think>/g, '').replace(/```(?:json)?/g, ''), a = x.indexOf('{'), b = x.lastIndexOf('}'); if (a < 0 || b <= a && !/"say"/.test(x)) return null; try { return JSON.parse(x.slice(a, b + 1)); } catch { /* not quite right */ } try { const y = JSON.parse(mended(x.slice(a))); if (y && typeof y === 'object') return y; } catch { const say = /"say"\s*:\s*"((?:[^"\\]|\\.)*)"/.exec(x); return say ? { say: say[1].replace(/\\n/g, ' ').replace(/\\(.)/g, '$1'), look: 'none', do: [], rules: [] } : null; } };
const thingOf = (t) => { const k = tidy(t || ''); return THINGS.find((x) => x === k) || THINGS.find((x) => k.includes(x.replace(/s$/, ''))) || ({ clovers: 'curios', pearls: 'curios', quartz: 'curios', keys: 'comets', chimes: 'comets', 'vault keys': 'comets', tickets: 'comets', 'comet tickets': 'comets', horseshoes: 'comets', dust: 'gold', experience: 'xp', diamonds: 'gems' })[k]; };
const pos = (n) => (Number.isFinite(Number(n)) && Number(n) > 0 ? Number(n) : 0);
export function when_(w) {
  if (!w || typeof w !== 'object') return null; const n = pos(w.number);
  switch (w.if) { case 'floor': case 'level': return n ? cond({ k: w.if, n: Math.round(n) }) : null; case 'stuck': return cond({ k: 'stuck' }); case 'in_minutes': return n ? cond({ k: 'in', n: n * 60 }) : null; case 'every_minutes': return n ? cond({ k: 'every', n: Math.max(300, n * 60) }) : null; case 'time_of_day': return cond({ k: 'clock', n: Math.min(1439, Math.round(n)), ...(w.daily ? { d: 1 } : {}) });
    case 'have': { const r = thingOf(w.thing); if (r) return n ? cond({ k: 'res', r, n }) : null; const id = itemIn(tidy(w.thing || '')); return id && n ? cond({ k: 'mat', id, n }) : null; } } return null;
}
/** One order of the model, turned into one of the pilot's. null when it makes no sense in the game. */
export function step_(x, sim) {
  const i = Object.hasOwn(ACTS, x?.act || '') && ACTS[x.act]; if (!i) return null; if (i === 'goal') { const what = String(x.thing || '').slice(0, 80), g = Goals.read(`get ${pos(x.amount) || ''} ${what}`) || Goals.topic(what); return g ? order({ i: 'goal', goal: { ...g, ...(x.act === 'first' ? { first: true } : {}) } }) : null; } const a = { i }, n = pos(x.amount), sec = pos(x.minutes) * 60;
  if (['push', 'goto'].includes(i) && pos(x.floor)) a.floor = Math.round(pos(x.floor)); if (i === 'goto' && !a.floor) return null; if (sec && ['farm', 'hold', 'goto', 'fish', 'mine', 'garden', 'town', 'rest', 'resume'].includes(i)) a.sec = sec;
  if (['farm', 'save', 'spendfree'].includes(i)) { const r = thingOf(x.thing); if (r) a.res = r; else if (x.thing && i === 'farm') { const id = itemIn(tidy(x.thing)); if (id) return { i: 'grind', id, n: n || 100 }; } if (i === 'save') { a.res ??= 'gems'; if (n) a.n = n; } }
  if (i === 'summon' && n) a.n = Math.min(100, n); if (i === 'jobon' || i === 'joboff') { const k = tidy(x.thing || ''), j = Object.keys(SWITCHES).find((y) => y === k) || Object.keys(SWITCHES).find((y) => k && tidy(SWITCHES[y][0]).includes(k)); if (!j) return null; a.job = j; }
  if (i === 'grind') { const id = itemIn(tidy(x.thing || '')); if (!id) return null; a.id = id; if (n > 1) a.n = Math.min(1e6, n); }
  if (i === 'enhance' && x.thing) { const k = tidy(x.thing), slot = Object.keys(ENH).find((y) => k.includes(y)) || (/sword|blade/.test(k) && 'weapon'); if (slot) { const y = Object.keys(TYPES).find((z) => k.includes(z)) || sim.s.grind.enh[slot]?.on || Grind.suggest(sim, slot); a.i = 'grind'; a.id = `enh:${slot}:${y}`; const at = Grind.levelOf(sim.s, a.id); a.n = Math.max(1, (n || at + 1) - at); } }
  const c = when_(x.until); if (c) { if (c.k === 'floor' && i === 'push') a.floor = c.n; else if (c.k === 'in') a.sec = c.n; else a.till = c; } return order(a);
}
/* A number that is neither in the facts nor from the player is made up. The sentence with it goes. */
const digits = (t) => (String(t).replace(/(\d)[,\s](?=\d{3}\b)/g, '$1').match(/\d+(?:\.\d+)?/g) || []).map(Number);
export function honest(say, known) { const ok = new Set(digits(known)); return String(say).split(/(?<=[.!?])\s+/).filter((x) => digits(x).every((n) => n < 13 || ok.has(n) || [...ok].some((k) => Math.abs(k - n) <= 0.51))).join(' ').trim(); }
/** Takes the model's reply and does it. Returns what to say, or null when it was no use. */
export function obey(sim, reply, sent, text = '') {
  const o = parse(reply); if (!o) return null; const list = (l) => (Array.isArray(l) ? l.slice(0, 8).map((x) => step_(x, sim)).filter(Boolean) : []), steps = list(o.do), rules = (Array.isArray(o.rules) ? o.rules : []).slice(0, 5).map((r) => ({ when: when_(r?.when), todo: list(r?.do) })).filter((r) => r.when && r.todo.length);
  const lead = honest(o.say || '', sent).slice(0, 700), stop = Array.isArray(o.do) && o.do.some((x) => x?.act === 'cancel_all'); let r = null; if (stop) r = answer(sim, 'cancel', { t: 'all' });
  if (steps.length || rules.length) { const c = carry(sim, steps, rules); r = r ? { ...c, t: `${flat(r)}\n${c.t}` } : c; }
  const hand = (Array.isArray(o.do) ? o.do : []).filter((x) => Object.hasOwn(HANDS, x?.act || '')).slice(0, 4).map((x) => Buttons.hear(sim.s, `${HANDS[x.act]} ${String(x.thing || '').slice(0, 60)}`)).filter((x) => x && !x.c); if (hand.length) { const screens = hand.map((x) => x.screen).filter(Boolean); r = { ...(r && typeof r === 'object' ? r : { t: r || '' }), set: Object.assign({}, ...hand.map((x) => x.set || {})), ...(screens.length ? { screen: screens } : {}) }; r.t = [r.t, ...hand.map((x) => x.t)].filter(Boolean).join('\n'); }
  /* Plain commands go to the quick mind, which knows gear, squad and buttons by heart. */
  const said = []; let did = steps.length + rules.length + hand.length + (stop ? 1 : 0); const obeyed = (t) => { const x = quietly(sim, t); if (!x?.t || lost(x)) return false; did++; if (said.includes(x.t)) return true; said.push(x.t); r = { ...(r && typeof r === 'object' ? r : { t: r || '' }), ...(x.c ? { c: [...(r?.c || []), ...x.c].slice(0, 4) } : {}), ...(x.set ? { set: { ...(r?.set || {}), ...x.set } } : {}), ...(x.screen ? { screen: x.screen } : {}) }; return true; };
  for (const x of (Array.isArray(o.do) ? o.do : []).filter((y) => y?.act === TELL && y.thing).slice(0, 5)) obeyed(String(x.thing).slice(0, 120));
  /* It talked about an order, and gave none. Then the words of the player count. */
  const order_ = text && !QUERY.test(tidy(text)) && /\b(?:get|give|equip|wear|use|put|make|forge|enhance|summon|pull|farm|fish|mine|push|climb|find|open|turn|stop|start|do|upgrade|level|ride|sell|salvage|claim|suot\w*|kuha\w*|bigyan|gawin|dont|nothing|only)\b/i.test(text); let alone = false; if (!did && order_ && o.look !== 'rules') alone = obeyed(text);
  if (said.length) r.t = [r.t, ...said].filter(Boolean).join('\n');
  const look = LOOK.includes(o.look) && o.look !== 'none' && !did ? answer(sim, o.look) : null, tail = r || look; if (!lead && !tail) return null; const t = typeof tail === 'string' ? { t: tail } : tail || {}; return { ...t, t: [alone ? '' : lead, t.t].filter(Boolean).join('\n\n') };
}
/** Is the pilot's own quick mind enough for this? */
export const ready = (sim) => Mind.thinks(sim);
