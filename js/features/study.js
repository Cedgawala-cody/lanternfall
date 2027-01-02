/* study.js - how the bigger mind works on a message, slowly and with care. It writes down what it understood, makes a plan with the
   nearest worked examples in front of it, and then the plan is rehearsed in a copy of the game. What is missing, wrong or was never
   asked for goes back to it, up to three times. Only the best plan is carried out in the real game.
   ask(messages, { max, label }) gives the model's words. This file has no screen and no clock, so tests can run it. */
import { Sim } from '../engine/sim.js';
import { Bus } from '../core/events.js';
import { hydrate } from '../core/state.js';
import * as Pilot from './pilot.js';
import * as Deep from './deep.js';
import * as Goals from './goals.js';
import { make, phrases, TALK, luck } from './deepgen.js';

const { tidy, aside, vector, QUERY, phrase } = Pilot, { parse, step_, when_, obey, TELL, HANDS, ACTS } = Deep;

/* ---------- Worked examples ---------- */
let bank = null;
const near = (a, b) => { let s = 0; const [x, y] = a.size < b.size ? [a, b] : [b, a]; for (const [k, v] of x) s += v * (y.get(k) || 0); return s; };
function books() {
  if (bank) return bank; const r = luck(20270102), whole = []; for (let i = 0; i < 420; i++) { const m = make(r, 1 + (i % 4)); whole.push({ text: m.text, plan: m.plan }); } for (const [text, plan] of TALK) whole.push({ text, plan, talk: true });
  bank = { whole: whole.map((x) => ({ ...x, v: vector(tidy(x.text)) })), short: phrases(r).map((x) => ({ ...x, v: vector(tidy(x.text)) })) }; return bank;
}
const clauses = (t) => String(t).split(/[,.!?;\n]+|\b(?:and then|and also|then|and|also|plus|tapos|saka|but|pero|after that)\b/i).map((x) => x.trim()).filter((x) => x.split(' ').length > 1);
/** The examples nearest to a message: whole ones, and single sentences for every part of it. */
export function examples(text, own = [], most = 4) {
  const B = books(), v = vector(tidy(text)), mine = own.map(([t, plan]) => ({ text: t, plan, v: vector(tidy(t)), own: true })), q = QUERY.test(tidy(text)) || /\?\s*$/.test(text), all = [...mine, ...B.whole].map((x) => ({ x, s: near(v, x.v) + (x.own ? 0.08 : 0) + (q && x.talk ? 0.15 : 0) })).sort((a, b) => b.s - a.s), whole = [];
  for (const { x } of all) { if (whole.length >= most) break; if (!whole.some((y) => near(y.v, x.v) > 0.8)) whole.push(x); } const parts = new Map(); for (const c of clauses(text).slice(0, 7)) { const w = vector(tidy(c)), best = B.short.map((x) => ({ x, s: near(w, x.v) })).sort((a, b) => b.s - a.s).slice(0, 2).filter((y) => y.s > 0.3); for (const { x } of best) parts.set(x.text, x); }
  return { whole, parts: [...parts.values()].slice(0, 9) };
}
const show = (e) => `${e.parts.length ? `EXAMPLES, one sentence each\n${e.parts.map((x) => `"${x.text}" => ${JSON.stringify(x.rules.length ? { rules: x.rules } : { do: x.do })}`).join('\n')}\n\n` : ''}EXAMPLES, whole messages\n${e.whole.map((x) => `Player: ${x.text}\n${JSON.stringify(x.plan)}`).join('\n')}`;

/* ---------- Rehearsal ---------- */
/** A copy of the game where nothing is real. */
export function copy(sim) { const s = hydrate(JSON.parse(JSON.stringify(sim.s))), bus = new Bus(); bus.quiet = true; const c = new Sim(s, bus); c.plus = true; c.ago = sim.ago; return c; }
const state = (s) => { const p = s.auto.pilot; return { goals: p.goals.map(({ id, ...o }) => JSON.stringify(o)), now: [p.now, ...p.queue].filter(Boolean).map((x) => JSON.stringify({ i: x.i, floor: x.floor, sec: x.sec, n: x.n, res: x.res, job: x.job, id: x.id, till: x.till })), rules: p.rules.map((r) => JSON.stringify({ w: r.when, d: r.todo.map((x) => ({ i: x.i, sec: x.sec, res: x.res, floor: x.floor })) })), set: JSON.stringify([s.auto.reserve, p.want.floor, p.hold, p.farm > 0 ? 'f' : p.farm, s.place, Object.entries(s.auto).filter(([, v]) => typeof v === 'boolean'), s.auto.style, p.style]), worn: JSON.stringify(Object.values(s.equipped).map((x) => x?.id)), first: p.goals[0] ? `${p.goals[0].g}${p.goals[0].k}` : '' }; };
const diff = (a, b) => ({ goals: b.goals.filter((x) => !a.goals.includes(x)).sort(), now: b.now.filter((x) => !a.now.includes(x)), rules: b.rules.filter((x) => !a.rules.includes(x)).sort(), set: a.set === b.set ? '' : b.set, first: a.first === b.first ? '' : b.first });
/** What a plan would change. Two plans with the same answer mean the same. */
export function outcome(sim, plan, text = '') { const c = copy(sim), a = state(c.s); let r = null; try { r = aside(() => obey(c, plan, JSON.stringify(plan), '')); } catch { return null; } return { did: diff(a, state(c.s)), asks: r?.q ? r.list.map((x) => x.i).sort() : [], t: r?.t || '' }; }

/** Is it a question, wherever in the message that shows? */
export const asks = (text) => { const t = tidy(text); return (QUERY.test(t) || /\?\s*$/.test(text.trim()) || /\b(?:who is right|what do you think|which is better|why)\b/.test(t)) && !/^(?:(?:hey|hi|wick|ok|please|bro) )*(?:can|could|will|would) (?:you|u)\b/.test(t); };
/** Would the quick mind change anything because of these words? */
export const acts = (sim, text) => { const c = copy(sim), a = state(c.s), lv = (s) => JSON.stringify([s.cls, s.heroes.line, s.gems]), x = lv(c.s); aside(() => Pilot.quietly(c, text)); return x !== lv(c.s) || JSON.stringify(a) !== JSON.stringify(state(c.s)); };

/* ---------- What the message asks for ---------- */
const NUMW = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, twenty: 20, thirty: 30, fifty: 50, hundred: 100 };
/* Things that are named, and how they look in a plan. */
const NAMED = [['fishing', /\b(?:fish(?:ing)?|isda|mangisda)\b/, /fish|curios/], ['mining', /\b(?:min(?:e|ing)|dig|magmina)\b/, /mine|stones|curios/], ['the garden', /\bgarden\b/, /garden|crop/], ['the weeklies', /\bweekl(?:y|ies)\b(?! dungeon)/, /weekl/], ['the dailies', /\bdail(?:y|ies)\b(?! boss)/, /dail/], ['the weekly dungeon', /\bdungeon\b/, /dungeon/], ['heroes', /\b(?:heroes|hero|squad)\b/, /hero|squad|summon|line/], ['relics', /\brelics?\b/, /relic/], ['companions', /\bcompanions?\b/, /companion/], ['mounts', /\bmounts?\b/, /mount/], ['pets', /\bpets?\b/, /pet|feed/], ['gear', /\b(?:gear|weapon|armou?r|boots|helmet|ring|gloves|amulet)\b/, /gear|weapon|armou?r|boots|helm|ring|gloves|amulet|forge|enhance|equip|wear/], ['the tower', /\btower\b/, /tower/], ['the arena', /\barena\b/, /arena/], ['gold', /\bgold\b/, /gold|forge|squad/], ['gems', /\b(?:gems?|diamonds?)\b/, /gems/], ['tickets', /\btickets?\b/, /comet|ticket|hero|relic|mount|summon/], ['curios', /\bcurios?\b/, /curio|fish|mine/], ['ascending', /\bascend\b/, /ascend/], ['the shops', /\bshop(?:s|ping)?\b/, /shop/]];
const WANTED = { ascend: /ascen/, transcend: /transcen/, cancel_all: /\b(?:forget|cancel|clear|all orders|everything i|start over|clean)\b/, may_spend: /gem|spend|use/, stop_summoning: /summon|pull|ticket/, never_ascend: /ascen/, summon_heroes: /summon|hero|pull|ticket|banner|wish/, pull_relics: /relic|companion|vault|pull|ticket/, call_mounts: /mount|stable|ride/, save: /gem|gold|ticket|curio|save|keep|spend|touch|below|ipon|gastos|gast/, job_off: /stop|dont|no more|off|quit|wag|huwag|never/, job_on: /start|on|let|do|again|help/, tavern: /town|tavern|party|friend/, rest: /rest|spring|sleep|heal|pahinga/, brave: /brave|risk|bold|tapang/, careful: /careful|safe|risk|ingat/, weekly_dungeon: /dungeon/, tower_and_arena: /tower|arena|trial|boss/, raid: /raid/, world_boss: /boss/, fish: /fish|isda|curio|pearl/, mine: /min(?:e|ing)|dig|stone|curio|quartz|mina/, garden: /garden|plant|crop|curio|clover|tanim/ };
/** Sentences as they count: what comes before "no wait, make that" is taken back. */
const settled = (t) => t.replace(/\b[\w' ]*?\b(\d+)([\w' ]*?),? ?(?:no wait|wait no|actually|scratch that|ay mali)[, ]*(?:make (?:that|it) |i mean )?(\d+)/gi, (_, a, mid, b) => _.replace(a, '').replace(/(?:no wait|wait no|actually|scratch that|ay mali)/i, ''));
function numbers(text) {
  const t = settled(text.toLowerCase().replace(/(\d),(?=\d{3})/g, '$1')), out = []; for (const m of t.matchAll(/(\d+(?:\.\d+)?)\s*(k|m|b)?\b\s*(hours?|hrs?|oras|pm|am)?/g)) { const n = Number(m[1]) * ({ k: 1e3, m: 1e6, b: 1e9 }[m[2]] || 1); out.push({ n, any: /^h|^o/.test(m[3] || '') ? [n * 60, n] : m[3] === 'pm' ? [(n % 12 + 12) * 60, n] : m[3] === 'am' ? [(n % 12) * 60, n] : [n, (n % 12 + 12) * 60, n * 60] }); }
  return out;
}
/** Everything that speaks against a plan, in words the model can use. Empty when it holds up. */
export function examine(sim, text, reply) {
  const o = parse(reply), bad = []; if (!o || typeof o !== 'object') return { plan: null, bad: ['That was not the JSON form. Reply with the JSON object only.'], score: 0 };
  text = text.replace(/[, ]*\b(?:ok|okay|k|alright|right|deal|ha|please)\?\s*$/i, ''); const plan = { say: typeof o.say === 'string' ? o.say : '', look: typeof o.look === 'string' ? o.look : 'none', do: (Array.isArray(o.do) ? o.do : o.do ? [o.do] : []).filter((x) => x && typeof x === 'object'), rules: (Array.isArray(o.rules) ? o.rules : []).filter((x) => x && typeof x === 'object') }, t = tidy(text), q = asks(text), acts = [...plan.do, ...plan.rules.flatMap((r) => (Array.isArray(r.do) ? r.do : []))], all = JSON.stringify([plan.do, plan.rules]).toLowerCase();
  /* Orders the game cannot follow. */
  const fits = (x) => { if (x.act === TELL) { if (!x.thing) return false; const c = copy(sim), r = aside(() => Pilot.quietly(c, String(x.thing))); return !!r?.t && !Pilot.lost(r); } if (Object.hasOwn(HANDS, x.act || '')) return !!x.thing; return !!aside(() => step_(x, sim)); };
  for (const x of acts) if (!fits(x)) bad.push(`The order ${JSON.stringify(x)} does not exist in the game. Use one of the listed orders, or "command" with a plain sentence.`);
  for (const r of plan.rules) if (!when_(r.when)) bad.push(`The condition ${JSON.stringify(r.when)} is not one the game knows.`);
  /* Orders nobody asked for. */
  const extra = []; for (const x of acts) if (WANTED[x.act] && !WANTED[x.act].test(t)) { extra.push(x); bad.push(`The player never asked for ${x.act}. Leave it out.`); }
  if (q && acts.length) bad.push('This is a question. Answer it in "say", with "look" if a report helps, and give no orders.');
  if (!q) {
    const told = acts.length > 0 || clauses(text).some((c) => /\b(?:get|find|do|farm|fish|mine|climb|push|stop|dont|keep|save|put|wear|equip|use|play|level|forge|enhance|kill|catch|when|every|first|never|always)\b/i.test(c)); if (told && !acts.length) bad.push('The player asked for something, but there is no order in do or rules.');
    if (told) { for (const { n, any } of numbers(text)) if (!any.some((x) => new RegExp(`(?<![\\d.])${String(x).replace('.', '\\.')}(?![\\d.])`).test(all))) bad.push(`The number ${n} from the message is missing in the orders.`); for (const [name, re, is] of NAMED) if (re.test(t) && !is.test(all)) bad.push(`The message talks about ${name}, but no order is about that. If the player wants something there, add it. If it is only a remark, leave it.`); }
    for (const g of text.match(/\bS{2,3}\b/gi) || []) if (!new RegExp(`\\b${g}\\b`, 'i').test(all)) bad.push(`The grade ${g.toUpperCase()} is missing in the orders.`);
    if (/\b(?:dont|do not|never|wag|huwag|leave|keep|stop|no more)\b[^.,]*\b(?:gems?|diamonds?)\b/.test(t) && !/"save"/.test(all)) bad.push('The player protects the gems. Add {"act":"save","thing":"gems"}, with the amount if there is one.'); if (/\b(?:dont|do not|never|wag|huwag)\b[^.,]{0,20}\bascend\b/.test(t) && !/never_ascend/.test(all)) bad.push('The player does not want to ascend. Add {"act":"never_ascend"}.');
    if (/\b(?:when|once|whenever|if|pag|kapag|every|tuwing)\b/.test(t) && !plan.rules.length && !/"until"/.test(all)) bad.push('There is a condition in the message (when, if, every). It belongs in rules.');
  }
  const soft = bad.filter((b) => /only a remark/.test(b)).length, seen = acts.length && bad.length <= 4 ? outcome(sim, plan) : null; return { plan, bad: bad.slice(0, 7), extra, score: Math.max(0, 1 - (bad.length - soft) * 0.2 - soft * 0.07), seen };
}
/** Takes out what nobody asked for. */
const prune = (r) => { const out = (l) => l.filter((x) => !r.extra?.includes(x)); return { ...r.plan, do: out(r.plan.do), rules: r.plan.rules.map((x) => ({ ...x, do: out(Array.isArray(x.do) ? x.do : []) })).filter((x) => x.do.length) }; };

/* ---------- The work ---------- */
const READ = (name) => `You are ${name}, the pilot in the idle game Lanternfall. Before acting, you make sure you understand the player. Messages come in English, Tagalog or Taglish, with typing mistakes, slang, reasons and small talk.
Write a short list in plain English, one line each:
WANTS: every single thing the player wants done, with its exact number, grade or time
LIMITS: everything the player forbids or protects
LATER: everything that should happen only when something else happens, or at a time
QUESTION: what the player asks, if anything
Leave out a line that has nothing in it. Take back what the player takes back ("no wait, make that 3"). Do not add ideas of your own. No greeting, no advice.`;
/** Works on one message. say(text): what it is doing right now. Returns { plan, tries, score, notes }. */
export async function study(sim, text, ask, say = () => {}, deadline = () => false) {
  const own = sim.s.auto.mind.deep?.own || [], name = Pilot.called(sim.s), tries = []; let notes = '';
  say('Reading your message'); try { notes = clean(await ask([{ role: 'system', content: READ(name) }, { role: 'user', content: `${Deep.before(sim)}Player: ${text}` }], { max: 260, label: 'read' })); } catch (e) { if (fatal(e)) throw e; }
  const e = examples(text, own), facts = Deep.facts(sim, text), base = (brief) => [{ role: 'system', content: Deep.system(name) }, { role: 'user', content: `${show(brief ? { whole: e.whole.slice(0, 2), parts: e.parts.slice(0, 5) } : e)}\n\nFACTS\n${facts.slice(0, brief ? 1100 : 2400)}\n\n${Deep.before(sim, brief ? 2 : 4)}Player: ${text}${notes ? `\n\nWhat you understood:\n${notes}` : ''}\n\nNow the JSON.` }];
  say('Making a plan'); let best = null, msgs = base(false), out = ''; for (const brief of [false, true]) { msgs = base(brief); try { out = await ask(msgs, { max: 640, json: true, label: 'plan' }); break; } catch (x) { if (brief || fatal(x)) throw x; } }
  for (let i = 0; i < 3; i++) {
    const r = examine(sim, text, out); tries.push({ out, bad: r.bad, score: r.score }); if (r.plan && (!best || r.score > best.score)) best = r; if (!r.bad.length || deadline() || i === 2) break;
    say(i ? 'Checking it once more' : 'Trying it out, and correcting it'); msgs = [...msgs.slice(0, 2), { role: 'assistant', content: String(out).slice(0, 1400) }, { role: 'user', content: `I tried this plan in a copy of the game. Problems:\n- ${r.bad.join('\n- ')}\nRead the message again: "${text}"\nWrite the whole corrected JSON.` }]; try { out = await ask(msgs, { max: 640, json: true, label: 'fix' }); } catch (x) { if (fatal(x) && !best) throw x; break; }
  }
  return best && { plan: prune(best), score: best.score, bad: best.bad, tries, notes };
}
const fatal = (e) => /lost|stopped|device|too slow|not start/i.test(e?.message || ''), clean = (t) => String(t || '').replace(/<think>[\s\S]*?(?:<\/think>|$)/g, '').trim().slice(0, 900);

/* ---------- Training and exams ---------- */
/** A new message with its right answer, harder the higher the level. */
export const exam = (rng, level = 2) => make(rng, level);
/** How much of the right answer a plan gets, 0 to 1. */
export function mark(sim, plan, right) {
  const a = outcome(sim, plan), b = outcome(sim, right); if (!a || !b) return 0; const list = (o) => [...o.did.goals, ...o.did.now, ...o.did.rules, ...(o.did.set ? [o.did.set] : []), ...o.asks], x = list(a), y = list(b); if (!y.length) return x.length ? 0 : 1; const hit = y.filter((k) => x.includes(k)).length; return Math.max(0, (hit - 0.5 * x.filter((k) => !y.includes(k)).length) / y.length);
}
/** Keeps a message and its right answer as an example for later. */
export function keep(s, text, plan) { const k = s.auto.mind.deep; k.own = [[String(text).slice(0, 300), { say: String(plan.say || '').slice(0, 200), look: plan.look || 'none', do: plan.do.slice(0, 8), rules: plan.rules.slice(0, 5) }], ...k.own.filter(([t]) => t !== text)].slice(0, 30); }
