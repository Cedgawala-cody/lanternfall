/* instruct.js - long and tangled instructions for the pilot. It cuts what was typed into clauses, works out which belong
   together ("until", "unless", "before", "when", "but never"), and turns them into orders in hand, things for later and standing rules.
   Also short replies that only make sense after what was said before: "again", "why?", "what about floor 500?". */
import { read, rule, split, condition, slim, sure, phrase, keepRule, start, risk, tidy, DO, WHEN, LEAD } from './pilot.js';
import { answerWhy } from './pilot.js';

/* Orders that hold from now on, as opposed to things that take time. */
const STANDING = new Set(['save', 'spendfree', 'noascend', 'yesascend', 'nosummon', 'brave', 'careful', 'balanced', 'jobon', 'joboff', 'everything', 'piloton', 'pilotoff']);
const NEXT = /\s*(?:,?\s*\b(?:and then|then|after that|afterwards|after which|tapos|pagkatapos(?: nun)?|saka)\b,?)\s*/i;
const HEDGE = /\b(?:while|since|because|kasi|dahil|habang|so that|para)\b(?! (?:we|you) (?:are )?(?:stuck|fish|mine|mining|fishing)).*$/i, FRONT = /^(?:(?:so|well|okay|ok|hey|listen|alright|first(?: of all)?|firstly|second(?:ly)?|third(?:ly)?|finally|lastly|basically|i (?:want|need|would like|d like) (?:you to|it to|to)|(?:can|could|would) you(?: please)?|please|pls|make sure(?: that)?(?: you| we)?|try to|you (?:should|must|have to|need to|can)|we (?:should|must|need to|can)|lets|let us|and|also|but|though|instead|just|for now|after that|and then|then|muna|paki)[ ,]+)+/i;
const low = (t) => t.toLowerCase().replace(/[\u2018\u2019]/g, "'");
const TAIL = /(?:\s+(?:again|ulit|uli|already|na lang|nalang|please|pls|okay|ok|thanks|tayo|ka|too|as well))+$/i, SO = /^.*?\b(?:so|kaya)\b[, ]+(?=\w+ )/i, end = (t) => t.replace(TAIL, '').trim();
/* "I am going to sleep for 8 hours, so farm gold": only what comes after the "so" is an order. */
const core = (t) => { const x = SO.test(t) ? t.replace(SO, '') : ''; return x && order_(x) ? x : t; };
const good = (a) => DO.has(a.i) && a.p > 0.5;
const order_ = (t) => { const x = end(t.replace(HEDGE, '').replace(FRONT, '').replace(/\binstead of\b.*$/i, '').replace(/^keep doing\b/, 'do').trim()); if (!x) return null; const a = read(x); return good(a) ? a : null; }, order = (t) => order_(core(t));
/** The orders in a clause without a condition, or null when a part of it makes no sense. */
function orders(t_) { const t = core(t_), x = t.replace(HEDGE, '').replace(FRONT, '').trim(); if (!x) return null; const l = split(x).map((y) => order(y)); return l.length && l.every(Boolean) ? l : (order(x) ? [order(x)] : null); }
const slims = (l) => l.map(slim);

/** One clause after another ("... then ..."): orders in the sequence they were said. */
function steps(t) {
  const out = []; for (const part of core(t).split(NEXT)) {
    if (!part?.trim()) continue; const p = low(part); let m;
    if ((m = /^(.*?)\b(?:until|till|til|hanggang(?: sa)?|up until)\b\s*(.+)$/.exec(p))) {
      const c = condition(tidy(m[2])); if (c) { const l = m[1].trim() ? orders(m[1]) : null; if (!l) return null; const a = l.at(-1); if (a.i === 'push' && c.c.k === 'floor') a.floor = c.c.n; else if (c.c.k === 'in') a.sec = c.c.n; else a.till = c.c; if (a.i === 'hold' && c.c.k === 'floor') { a.i = 'push'; a.floor = c.c.n; delete a.till; } out.push(...slims(l)); const more = c.rest.replace(LEAD, '').replace(/^(?:tayo|ako|na|already|total|or so|or more|kahit)\b\s*/, '').trim(); if (a.i === 'farm' && c.c.k === 'mat') { out.pop(); out.push({ i: 'grind', id: c.c.id, n: c.c.n, total: 1 }); } else if (a.i === 'farm' && c.c.k === 'res' && !a.res) out.at(-1).res = c.c.r; if (more) { const x = orders(more); if (!x) return null; out.push(...slims(x)); } continue; }
    }
    if ((m = /^(?:before|bago) (?:you |we |i |ka )?(.+?), ?(.+)$/.exec(p)) || ((m = /^(.+?)\s+(?:before|bago)\s+(?:we |you |i |ka )?(.+)$/.exec(p)) && (m = [m[0], m[2], m[1]]))) { const b = orders(m[1].replace(/ing\b/, '')) || orders(m[1]), a = orders(m[2]); if (a && b) { out.push(...slims(a), ...slims(b)); continue; } }
    if ((m = /^(?:after|pagkatapos) (?:you |we )?(.+?), ?(.+)$/.exec(p)) && !condition(tidy(m[1]))) { const a = orders(m[1]), b = orders(m[2]); if (a && b) { out.push(...slims(a), ...slims(b)); continue; } }
    if ((m = /^(.+?)\s+(?:after|once|when|pagkatapos)\s+(?:you |we |i |are |have )*(?:finish(?:ed|ing)?|done(?: with)?|complete[d]?)?\s*(.+?)(?: (?:is|are) (?:done|finished|over))?$/.exec(p)) && !condition(tidy(m[2]))) { const b = orders(m[1]), a = orders(m[2]) || orders(`do ${m[2]}`); if (a && b) { out.push(...slims(a), ...slims(b)); continue; } }
    const l = orders(part); if (!l) return null; out.push(...slims(l));
  } return out.length ? out : null;
}
/** "unless": only where it really means something the pilot can keep to. */
function unless(p) {
  const til = /^(.*?)\b(?:until|till|til|hanggang(?: sa)?)\b(.+)$/.exec(p); if (til) { const a = orders(til[1]); if (a?.length === 1 && ['noascend', 'nosummon', 'joboff', 'save'].includes(a[0].i)) p = `${til[1]} unless ${til[2]}`; }
  const m = /^(.*?),?\s*\b(?:unless|maliban(?: na lang)?(?: kung)?|except (?:when|if))\b\s*(.+)$/.exec(p); if (!m) return null; const a = orders(m[1]), c = condition(tidy(m[2])); if (!a || !c) return null; const f = a[0];
  if (c.c.k === 'res' && c.c.r === 'gems' && ['save', 'nosummon', 'spendfree', 'summon'].includes(f.i)) return { now: [{ i: 'save', res: 'gems', n: c.c.n }] };
  const BACK = { noascend: 'yesascend', nosummon: 'summon', hold: 'push' }[f.i]; if (BACK) return { now: slims(a), rules: [{ when: c.c, todo: [{ i: BACK }] }] };
  if (f.i === 'joboff' && f.job) return { now: slims(a), rules: [{ when: c.c, todo: [{ i: 'jobon', job: f.job }] }] }; return { now: slims(a), rules: [{ when: c.c, todo: [{ i: 'resume' }] }] };
}
/* Where one thought ends and the next begins. A comma counts only before words that start a new order or condition. */
const ENDS = /[;\n]+|[!?]+(?=\s|$)|\.(?=\s|$)/, INNER = /,?\s+(?:and\s+)?(?:otherwise|or else|kung hindi|but|pero|however|also|plus|meanwhile|though)\s+(?!not\b)|,\s*(?:and\s+|or\s+)?(?=(?:when|whenever|if|once|as soon as|kapag|pagka|pag|kung|every|dont|don't|do not|never|always|keep|save|wag|huwag|before|after(?! that))\b)|\s+and\s+(?=(?:when|whenever|if|once|as soon as|every|dont|don't|do not|never|always)\b)/i;
const bare = (t) => { const w = WHEN.exec(tidy(t)); if (!w || w.index) return null; const c = condition(tidy(t).slice(w[0].length).trim()); return c && !c.rest.replace(LEAD, '') ? c.c : null; };      // only a condition, nothing to do
const MANY = /\b(?:when|whenever|if|once|as soon as|kapag|pag|kung)\b/gi;
function clauses(text) {
  const out = []; for (const line of text.split(ENDS)) {
    const l = line.split(INNER).flatMap((x) => (x && (x.match(MANY) || []).length > 1 ? x.split(/\s*,\s*(?:and\s+)?/) : [x])).map((x) => x?.trim()).filter(Boolean), one = []; for (let i = 0; i < l.length; i++) { const c = bare(l[i]); if (c && i + 1 < l.length) { one.push(`${l[i]}, ${l[i + 1]}`); i++; } else if (c && one.length) one[one.length - 1] += `, ${l[i]}`; else one.push(l[i]); } out.push(...one);
  } return out;
}
const ASK = /^(?:why|what|whats|how|is|are|should|does|did|which|who|where|tell me|explain|bakit|paano|ano|sino|saan|can we|will we|do we|do i)\b/;
/** Understands a longer instruction as a whole. null: leave it to the simple way. */
export function compile(sim, text, deeper) {
  const T = low(text).replace(/\b(?:bumalik|balik)(?: ka| tayo)?(?: na)? (?:sa )?(?:pag ?)?akyat\b/g, 'push'); if (ASK.test(tidy(T).replace(FRONT, '')) || /\b(?:means|remember)\b/.test(T)) return null;
  const l = clauses(T), tangled = l.length > 1 || /\b(?:until|till|til|hanggang|unless|before|bago|maliban|after|once)\b/.test(T) || (WHEN.test(T) && NEXT.test(T)) || (tidy(T).split(' ').length > 9); if (!tangled) return null;
  const now = [], later = [], rules = [], lost = [];
  for (const c of l) {
    const p = c.replace(FRONT, '').trim(); if (!p) continue; const u = unless(p); if (u) { now.push(...u.now); rules.push(...(u.rules || [])); continue; }
    const s = !/^until\b/.test(p) && steps(p); const R = rule(p); if (R && !/\b(?:until|till|til|hanggang)\b/.test(p.split(NEXT)[0])) { const todo = steps(R.rest.replace(FRONT, '')); if (todo) { rules.push({ when: R.when, todo }); continue; } }
    if (s) { const st = s.filter((a) => STANDING.has(a.i)), go = s.filter((a) => !STANDING.has(a.i)); now.push(...st); if (/\bfirst\b|\buna\b/.test(p) && later.length) later.unshift(...go); else later.push(...go); continue; }
    if (tidy(p).split(' ').length > 2) lost.push(c.trim());
  }
  if (lost.length && deeper) return { deep: true };
  if (!now.length && !later.length && !rules.length) return null; if (lost.length && now.length + later.length + rules.length < 1 + (l.length > 2 ? 1 : 0) && l.length === 1) return null;
  if (l.length === 1 && !lost.length && !rules.length && now.length + later.length === 1 && !later[0]?.till && !/\b(?:until|before|unless)\b/.test(T)) return null;      // one plain order: the usual way says it better
  if (rules.length === 1 && !now.length && !later.length && !lost.length) return { t: `Noted. ${keepRule(sim, rules[0].when, rules[0].todo)}` };
  return carry(sim, [...now, ...later], rules, lost[0]);
}

/** Does a whole instruction at once: what holds from now on, what is done in turn, and what waits for a moment. */
export function carry(sim, list, rules, lost) {
  const now = list.filter((a) => STANDING.has(a.i)), later = list.filter((a) => !STANDING.has(a.i)), said = [];
  for (const r of rules) said.push(keepRule(sim, r.when, r.todo));
  const ask = risk(sim, [...now, ...later]); if (!ask) { for (const a of now) said.unshift(start(sim, [{ ...a }]).t); if (later.length) said.unshift(start(sim, later.map((a) => ({ ...a }))).t); }
  if (list.length) sim.s.auto.pilot.last = list.map((a) => ({ ...a })); if (lost) said.push(`I did not understand \u201c${lost}\u201d. Say that part in other words, please.`);
  const t = said.length > 1 ? `${ask ? '' : 'Understood:\n'}${said.map((x) => `\u2022 ${x}`).join('\n')}` : said[0] || ''; return ask ? { t: `${t ? `${t}\n` : ''}${ask}`, q: true, list, c: [['Yes', 'yes', {}], ['No', 'no', {}]] } : { t };
}

/* ---------- Questions it can work out ---------- */
export function quick(a) {
  const t = a.t, q = (i) => ({ ...a, i });
  if (/^(?:and |so )?(?:what (?:if|happens (?:if|when)|would happen)|paano kung|how much would)\b/.test(t) && /ascen|prestige|reset|forg|upgrade|hero|squad|level|enhanc|might|fortune|arcane|tempest|guardian|mender/.test(t)) return q('whatif');
  if (/\b(?:what|which|whats|ano)\b.*\b(?:helps?|matters?|boosts?|improves?|gives?|should (?:i|we) (?:upgrade|improve|focus))\b.*\b(?:most|best|first|power|now)\b|\bbottleneck|\b(?:fastest|quickest|best) way to (?:get|be|become|grow) (?:stronger|strong|powerful|deeper)|\bmost (?:important|useful) (?:upgrade|thing)|\bwhat (?:should|do) (?:i|we) (?:need to )?(?:upgrade|improve)\b/.test(t)) return q('helps');
  if (/\bwhat would you (?:do|choose|pick|suggest)\b|\bif you were (?:me|i)\b/.test(t)) return q('next');
  if (/\bfocus on (?:getting|becoming|being) (?:stronger|strong|powerful)\b/.test(t)) return q('helps');
  if (/\bhow (?:far|deep|high) (?:can|could|will|would) (?:we|i|you)\b|\b(?:next|bosses|floors|whats|what is|look) ahead\b|\bnext (?:few|#|five|ten) bosses\b|\bwhere (?:is|will) .*\b(?:wall|stuck|stop)\b|\bour limit\b|\bhanggang saan\b/.test(t)) return q('road');
  if (/\b(?:make|give|show|build|write|need|whats|what is|gawa|gumawa)\b.*\bplan\b|\bplan (?:my|the|our|for|this) \b|\bschedule for\b|\bwhat should we do (?:today|tonight|for the next|this)\b/.test(t) && !/\byour plan\b/.test(t)) return q('plan');
  if (/\b(?:which|what|best|better|strongest|anong)\b.*\b(?:weapon|sword|blade|staff|bow)\b/.test(t) && !/\benhanc|\bmake|\bcraft|\bupgrade/.test(t)) return q('weapon');
  if (/\b(?:which|what|whats|anong)\b.*\bclass(?:es)?\b.*\b(?:best|better|use|stronger|strongest|against|be)\b|\bbest class\b/.test(t) && !/^(?:find|get|roll|use|change|switch)/.test(t)) return q('best'); return null;
}

/* ---------- Replies that lean on what was said before ---------- */
export function follow(sim, text, first) {
  const p = sim.s.auto.pilot, t = tidy(text); let m;
  if ((m = /^(?:please |pls )?(?:repeat|do|gawin mo)(?: this| that| it| these| the same| ito| yan)+ (.+)$/.exec(t)) && p.last.length) { const R = rule(`push ${m[1]}`); if (R) return { t: `Noted. ${keepRule(sim, R.when, p.last.map((a) => { const { until, made, at, ...x } = a; return x; }))}` }; }
  if (/^(?:please |ok |okay )?(?:(?:do|try) (?:that|it|this|the same(?: thing)?) again|again|repeat(?: that| it)?|once more|one more time|same again|ulit|ulitin mo(?: yan| yun)?|isa pa)(?: please| pls)?$/.test(t)) return p.last.length ? { list: p.last.map((a) => { const { until, made, at, ...x } = a; return x; }) } : { t: 'There is nothing to repeat yet. Give me an order first.' };
  if ((m = /^(?:(?:for )?another|(?:add|extend(?: (?:it|that))?(?: by)?|stay|continue)(?: for)?(?: another)?) (?:# )?(.+)$/.exec(t) || /^()(?:\d+ (?:more )?\w+ (?:more|longer|pa)|longer|keep going a bit longer)$/.exec(t)) && p.now) { const n = /(\d+) (?:more )?(min|hour|hr|oras)/.exec(t), sec = n ? Number(n[1]) * (n[2] === 'min' ? 60 : 3600) : first.sec || (m[1] ? 0 : 600); if (sec) { if (p.left > 0) p.left += sec; if (p.farm > 0) p.farm += sec; if (p.now.until) p.now.until += sec; if (p.left > 0 || p.now.until) return { t: `All right, ${Math.round(sec / 60)} minutes longer: I ${phrase({ ...p.now, sec: undefined })}.` }; } }
  if (/^(?:(?:but |and )?why|why (?:is that|not|so|that)|how come|bakit(?: naman| hindi)?|reason)$/.test(t)) return { t: answerWhy(sim) };
  if ((m = /^(?:and |or |so )?(?:(?:how|what) about|what of|and|e (?:yung|ang)|paano (?:naman )?(?:ang|yung|sa)) (.+)$/.exec(t)) && p.asked) {
    const a = first, was = p.asked; if (DO.has(a.i) && a.p > 0.8 && !a.floor) return null;
    if (a.floor || a.res || a.n || a.id) { const word = a.floor ? { eta: `how long until floor ${a.floor}`, boss: `who is the boss on floor ${a.floor}` }[was.i] || `who is the boss on floor ${a.floor}` : a.res ? { have: `how much ${m[1]} do we have`, rate: `how much ${m[1]} do we make per hour`, explain: `how do i get ${m[1]}` }[was.i] : was.i === 'whatif' ? `what if ${m[1]}` : ''; if (word) return { say: word }; }
    if (['whatif', 'weapon', 'best'].includes(was.i)) return { say: `what if ${m[1]}` };
  }
  return null;
}
