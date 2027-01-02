/* goals.js - things the player wants to have, as opposed to things to do right now. "Get me five 5-star squad mates" stays on
   the list until it is true. The list is in order of priority. Three things are shared out along it, each to the first goal
   that can use it: tickets (and gems, only where the player said so), gold, and the hero's own time.
   A goal is { id, g: kind, n: how many to go for, to: the count that ends it, t: tier, stars or grade, k: which, gems, free: it
   never ends, rep: it starts again every day or week }. */
import { D, fmt } from '../core/bignum.js';
import { GACHA_TIERS, GACHA, SLOTS, SLOT_KEYS, RARITIES } from '../config/balance.js';
import { info } from '../config/collect.js';
import { classFor, classPrice } from '../config/classes.js';
import { gradeOf, gradeScore, itemName } from '../engine/items.js';
import { pull, slotStrongest, odds } from '../engine/gacha.js';
import { altarFree, rollAltar, takeClass } from '../engine/kit.js';
import { canBuy, price as shopPrice } from '../engine/shops.js';
import { SHOPS, SHOP_KEYS } from '../config/shops.js';
import { heroInfo, starsOf, levelCost, bestLine, isHero } from './heroes.js';
import { wish, bannerOf, chance5, pityOf, WISH, paid } from './wish.js';
import { call, mountInfo, RULES as STABLE } from './mounts.js';
import { int, num, list } from './clean.js';
import * as Grind from './grind.js';
import * as Wishes from './wishes.js';

export const MOST = 12, KINDS = ['hero', 'who', 'relics', 'companions', 'mounts', 'stars', 'pets', 'class', 'item', 'forge', 'squad', 'level', 'tower', 'res', 'week', 'day', 'lean', 'body', 'num'];
const POOL = ['relics', 'companions', 'mounts'], LEAN = { heroes: 'all tickets for heroes', relics: 'all tickets for relics', companions: 'all tickets for companions', mounts: 'all tickets for mounts', squad: 'gold for squad levels first', forge: 'gold for forging first' }, BODY = { climb: 'climbing', gold: 'farming gold', xp: 'farming experience', curios: 'fishing and mining' };
/** The name of a grade. A whole number means the letter with any sign, 8.8 means SSS++. */
export const gradeName = (t) => gradeOf(Number.isInteger(t) ? t + 0.4 : t + 0.01).text;
const RES = { gems: ['Gems', (s) => s.gems], gold: ['gold', (s) => s.gold], comets: ['Comet Tickets', (s) => s.wish.comets], curios: ['Curios', (s) => s.curios], treats: ['Pet Treats', (s) => s.pets.treats], shards: ['Soul Shards', (s) => s.shards], embers: ['Embers', (s) => s.embers] };
export const listOf = (s) => s.auto.pilot.goals;
export function cleanOne(x) {
  if (!x || !KINDS.includes(x.g)) return null; const o = { id: int(x.id, 1, 1), g: x.g, n: num(x.n, 1, 0, 1e300), to: num(x.to, 1, 0, 1e300), t: num(x.t, 0, 0, 200), k: typeof x.k === 'string' ? x.k.slice(0, 40) : '' };
  if ((x.g === 'lean' && !LEAN[o.k]) || (x.g === 'body' && !BODY[o.k]) || (x.g === 'res' && !RES[o.k]) || (x.g === 'stars' && !['relics', 'companions'].includes(o.k)) || (['item', 'forge'].includes(x.g) && o.k && !SLOTS[o.k]) || (x.g === 'who' && !isHero(o.k)) || (x.g === 'num' && !Wishes.isMeter(o.k))) return null;
  for (const k of ['gems', 'free', 'rep', 'rar', 'total', 'each', 'first']) if (x[k]) o[k] = true; return o;
}
export const clean = (raw) => list(raw, cleanOne, MOST);

/* ---------- Reading ---------- */
const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, twenty: 20, fifty: 50, hundred: 100, couple: 2, few: 3, several: 5, dozen: 12, isang: 1, isa: 1, dalawang: 2, dalawa: 2, tatlong: 3, tatlo: 3, apat: 4, limang: 5, lima: 5, sampung: 10, sampu: 10 }, MANY = { k: 1e3, m: 1e6, b: 1e9, t: 1e12 };
const GRADES = []; for (let i = 0; i < 12; i++) GRADES.push(gradeOf(i + 0.4).text.toLowerCase());
const HERO = /\b(?:hero(?:es)?|squad ?mates?|squad ?members?|squads?|team ?mates?|team|characters?|chars?|units?|fighters?|mates?)\b/, KIND = [['relics', /\brelics?\b/], ['companions', /\bcompanions?\b/], ['mounts', /\b(?:mounts?|steeds?|rides?)\b/]];
export const SLOT = [['weapon', /\b(?:weapons?|swords?|blades?|armas|espada)\b/], ['helm', /\b(?:helms?|helmets?|hats?)\b/], ['armor', /\b(?:armou?rs?|coats?|chestplate)\b/], ['gloves', /\b(?:gloves?|gauntlets?)\b/], ['ring', /\brings?\b/], ['amulet', /\b(?:amulets?|necklaces?)\b/], ['boots', /\b(?:boots?|shoes)\b/], ['charm', /\bcharms?\b/]];
const VERB = /\b(?:get|gets|getting|give|want|wants|need|needs|find|summon|pull|roll|wish|call|collect|gather|earn|obtain|unlock|hatch|reach|hit|make|build|complete|fill|raise|level|lvl|forge|upgrade|bring|save up|saving up|save until|stack|kunin|kuha|kumuha|ikuha|bigyan|hanap|hanapan|hanapin|abutin|gusto|goal|aim|target|til|till|until|hanggang|i ?raise|max)\b/;
const ASKS = /^(?:why|what|whats|how|is|are|should|does|did|when|which|who|whos|where|do we|do i|do you|tell me|explain|bakit|paano|ano|sino|saan|ilan|magkano)\b/, NOT = /\b(?:dont|do not|never|stop|wag|huwag|no more|without|not)\b/;
const RESW = [['comets', /\b(?:comet tickets?|comets?|tickets?|keys?)\b/], ['gems', /\b(?:gems?|diamonds?|dias)\b/], ['curios', /\bcurios?\b/], ['treats', /\btreats?\b/], ['shards', /\b(?:soul )?shards?\b/], ['embers', /\bembers?\b/], ['gold', /\b(?:gold|ginto|coins?)\b/]];
/** The same clean-up as the pilot's, but the stars in "5*" and "\u2605\u2605\u2605\u2605\u2605" stay. */
export const plain = (t) => String(t).toLowerCase().replace(/(\d)\s*(thousand|million|billion|trillion|milyon|libo)\b/g, (_, d, w) => `${d}${{ thousand: 'k', libo: 'k', million: 'm', milyon: 'm', billion: 'b', trillion: 't' }[w]}`).replace(/[\u2605\u2b50*]{3,6}/g, (m) => ` ${m.length} star `).replace(/(\d)\s*[\u2605\u2b50*]/g, '$1 star ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2018\u2019'`]/g, '').replace(/(\d),(?=\d{3})/g, '$1').replace(/[^a-z0-9.%+ ]+/g, ' ').replace(/\.(?!\d)/g, ' ').replace(/\s+/g, ' ').trim();
const tierOf = (t) => (/\bmythics?\b/.test(t) ? 3 : /\blegend(?:ary|aries|s)?\b/.test(t) ? 2 : /\bepics?\b/.test(t) ? 1 : -1);
const gradeIn = (t) => { const m = /\b(?:grade|rank|tier) (sss|ss|xxx|xx|x|[sabcdef])(?=\s|\+|$)/.exec(t) || /\b(sss|ss|xxx|xx)\b/.exec(t) || /\b([sabcdefx])(\+*) (?:grade|rank|tier|class|weapons?|swords?|blades?|pets?|helm(?:et)?s?|hats?|armou?rs?|coats?|rings?|gloves|gauntlets|boots|shoes|amulets?|necklaces?|charms?|gear)\b/.exec(t); const i = m ? GRADES.indexOf(m[1]) : -1; return i; };
/** One goal in a clause, or null. It never guesses: every part of it has to be there. */
export function read(text) {
  let t = plain(text); if (!t || ASKS.test(t) || /\b(?:when|whenever|if|once|as soon as|unless|kapag|pagka|pag|kung|before|after)\b/.test(t.replace(/\b(?:if|when) (?:needed|necessary|you (?:have|need) to)\b/, '')) || NOT.test(t.replace(/\b(?:dont|do not) (?:stop|quit)\b/, '')) || /\bfor (?:\d+|an?|one|\w+) (?:min|minute|hour|hr|second)/.test(t) || /\bmeans\b/.test(t)) return null;
  const wish = Wishes.read(t, (x) => { const m = new RegExp(`\\b(${Object.keys(NUM).join('|')})\\b`).exec(x.replace(/\b(?:no|number|rank|top|this|that|which|any|some|the) one\b/g, ' ')); return m ? NUM[m[1]] : 0; });
  const first = /^(?:please |pls )?(?:prioriti[sz]e|priority|focus(?: more)?(?: on)?|unahin|una|concentrate on)\b/.test(t) || /\b(?:first|above all|top priority|as (?:the )?priority|muna)$/.test(t), gems = /\b(?:use|using|with|spend|spending|gamitin)\b(?: \w+){0,3} (?:gems?|diamonds?)\b|\bwhatever it (?:takes|costs)\b|\bat (?:any|all) costs?\b/.test(t) && !/\bspend(?:ing)? .*\bgems?\b.*\b(?:unless|until)\b/.test(t), mark = (o) => ({ ...o, ...(gems ? { gems: true } : {}), ...(first ? { first: true } : {}) });
  t = t.replace(/\b(?:and |by )?(?:use|using|with|spend|spending|gamitin) (?:\w+ ){0,3}(?:gems?|diamonds?)(?: (?:if|when) (?:needed|necessary|you (?:have|need) to))?\b/, ' ').replace(/\s+/g, ' ').trim();
  const rep = /\b(?:every|each|always|tuwing|kada)\b/.test(t); if (/\b(?:weekl(?:y|ies)(?: (?:quests?|tasks?|missions?|stuff|things?|ones|grinds?|chores))?)\b/.test(t) && !/\b(?:dail(?:y|ies)|dungeon|contests?|store|shop)\b/.test(t) && !/\bevery (?:week|monday)\b.*\b(?:fish|mine|pull|summon)/.test(t)) return mark({ g: 'week', n: 6, to: 6, ...(rep ? { rep: true } : {}) });
  /* Stars come out first, so that "5 five star heroes" keeps its other five. */
  const W = Object.keys(NUM).join('|'); let stars = 0; t = t.replace(new RegExp(`\\b(\\d+|${W}) ?(?:stars?|starred)\\b`), (_, x) => { stars = NUM[x] || Number(x); return ' '; }); if (!stars && /\bssr\b/.test(t)) { stars = 5; t = t.replace(/\bssr\b/, ' '); } t = t.replace(/\s+/g, ' ').trim();
  const kind = KIND.find(([, re]) => re.test(t))?.[0], slot = SLOT.find(([, re]) => re.test(t))?.[0], tier = tierOf(t), grade = gradeIn(t), verb = VERB.test(t) || first || /^(?:an?|one|another|some|the best|\d+|two|three|four|five|six|seven|ten|mythic|legendary|epic|sss?|full)\b/.test(t), hero = HERO.test(t);
  const sets = new RegExp(`\\b(\\d+|${W}) sets? of (\\d+|${W})\\b`).exec(t), val = (x) => NUM[x] || Number(x); let m = sets ? null : new RegExp(`(?:^|[^a-z0-9+.])\\+?(\\d+(?:\\.\\d+)?)([kmbt])?(?=\\s|$)|\\b(${W})\\b`).exec(t), n = sets ? val(sets[1]) * val(sets[2]) : m ? (m[3] ? NUM[m[3]] : Number(m[1]) * (MANY[m[2]] || 1)) : 0;
  const full = /\b(?:full|whole|entire|complete|all|buong|puro|lahat)\b/.test(t), total = full || /\b(?:have|has|own|reach|total|at least|in all)\b/.test(t);
  if (wish) return mark(wish); if (/\benhanc|\bcraft\b/.test(t)) return null;
  if (/\btower\b/.test(t) && n > 1 && verb) return mark({ g: 'tower', to: Math.round(n), n });
  if (/\b(?:level|lvl|levels)\b/.test(t) && n > 1) {
    if (hero) return mark(/\b(?:more )?levels? (?:on|for|to|each|in)\b|\bby\b/.test(t) && !/\b(?:to|at) (?:level |lvl )?\+?\d/.test(t) ? { g: 'squad', n, each: true } : { g: 'squad', to: Math.round(n), n });
    if (!kind && !slot && !/\bpets?\b|\bgear\b|\benemy|\bfloor\b/.test(t) && verb && !/\bwhen|\bif\b|\bonce\b/.test(t)) return mark({ g: 'level', to: Math.round(n), n });
  }
  if ((slot || /\b(?:gear|everything|all slots|all gear|equipment)\b/.test(t)) && n > 1 && /\b(?:forge[ds]?|\+?\d+$|to \+?\d|upgrade)\b/.test(t) && verb && grade < 0 && !/\bfloor\b/.test(t) && !/\btimes?\b/.test(t)) return mark({ g: 'forge', k: slot || '', to: Math.round(n), n });
  if (kind && stars && verb) return kind === 'mounts' ? null : mark({ g: 'stars', k: kind, t: Math.min(GACHA.maxStars, stars), n: n || 1, ...(total ? { total: true } : {}) });
  if (/\b(?:featured|banner|limited|this weeks?|current)\b/.test(t) && (hero || stars === 5) && verb) return mark({ g: 'who', k: bannerOf(/\bsecond\b/.test(t) ? 'b' : 'a').five, n: 1, to: 1 });
  if (stars >= 3 && stars <= 5 && !kind && !slot && !/\bpets?\b|\bclass\b/.test(t) && (verb || full) && (hero || !/[a-z]{4,}/.test(t.replace(VERB, '').replace(/\b(?:more|another|please|some|with|just|tickets?|full|first|prioriti[sz]e|focus|sets?)\b/g, '')))) return mark({ g: 'hero', t: stars, n: n || (full || /\b(?:team|squad)\b(?! ?m)/.test(t) ? 5 : /\bheroes|mates\b/.test(t) ? 3 : 1), ...(total || (!n && /\b(?:team|squad)\b(?! ?m)/.test(t)) ? { total: true } : {}) });
  if (/\bclass\b/.test(t) && grade >= 0 && verb && !slot) return mark({ g: 'class', t: grade, n: 1, to: 1 });
  if (/\bpets?\b/.test(t) && !/\btreats?\b|\bgold\b/.test(t) && verb && (n || grade >= 0)) return mark({ g: 'pets', t: Math.max(0, grade), n: n || 1, ...(total ? { total: true } : {}) });
  if (!slot && !kind && !hero && /\b(?:gears?|equipment)\b/.test(t) && verb && (grade >= 0 || tier >= 0)) return mark({ g: 'item', k: '', t: grade >= 0 ? grade : RARITIES.findIndex((r) => r.name.toLowerCase() === ['epic', 'legendary', 'mythic'][tier - 1]), ...(grade >= 0 ? {} : { rar: true }), n: SLOT_KEYS.length, to: SLOT_KEYS.length });
  if (slot && verb && (grade >= 0 || tier >= 0)) return mark(grade >= 0 ? { g: 'item', k: slot, t: grade, n: 1, to: 1 } : { g: 'item', k: slot, t: RARITIES.findIndex((r) => r.name.toLowerCase() === ['epic', 'legendary', 'mythic'][tier - 1]), rar: true, n: 1, to: 1 });
  if (kind && tier >= 0 && verb) return mark({ g: kind, t: tier, n: n || 1, ...(total ? { total: true } : {}) });
  const res = RESW.find(([, re]) => re.test(t))?.[0]; if (res && n >= 1 && !hero && !kind && !/\b(?:pull|summon|call|spend|per|floor|always|when|if|once|keep)\b/.test(t) && /\b(?:get|collect|gather|earn|need|want|save up|saving up|reach|stack|farm|kunin|kuha|goal|target|ipon|mag ?ipon|until|have)\b/.test(t)) return mark({ g: 'res', k: res, n, ...(total || /\b(?:until|till|til|hanggang|save up|saving up|ipon|stack|goal|target)\b/.test(t) ? { total: true } : {}) });
  return null;
}
/* What can come first when no number is given. */
const TOPIC = [[/^(?:the |my |our |all )*week(?:ly|lies)(?: quests?| tasks?| missions?)?$/, { g: 'week', n: 6, to: 6, rep: true }], [/^(?:the |my |our |all )*dail(?:y|ies)(?: quests?| tasks?| missions?)?$/, { g: 'day', n: 6, to: 6, rep: true }], [/^(?:the |my )*(?:(?:summon(?:ing|s)?|pull(?:ing|s)?|get(?:ting)?|new|hero|squad) )*(?:hero(?:es)?|squad ?mates?|hero summons?|summons?|summoning|hero banners?|banners?)$/, { g: 'lean', k: 'heroes' }], [/^(?:the |my |pull(?:ing)? )*relics?$/, { g: 'lean', k: 'relics' }], [/^(?:the |my |pull(?:ing)? )*companions?$/, { g: 'lean', k: 'companions' }], [/^(?:the |my |call(?:ing)? )*mounts?$/, { g: 'lean', k: 'mounts' }],
  [/^(?:the |my |level(?:l?ing)?(?: up)? )*(?:squad|team|squad levels?|hero levels?|heroes levels?)$/, { g: 'lean', k: 'squad' }], [/^(?:the |my |our )*(?:forg(?:e|ing)|gear|weapons?|equipment|upgrades?|upgrading)(?: (?:the |my )?(?:gear|weapons?))?$/, { g: 'lean', k: 'forge' }], [/^(?:the )?(?:climb(?:ing)?|floors?|push(?:ing)?|progress|stairs|deeper|depth|going (?:up|down|deeper)|akyat|pag ?akyat)(?: (?:the |more )?(?:floors?|stairs))?(?: as (?:high|deep|far|fast) as (?:we|you) can)?$/, { g: 'body', k: 'climb' }], [/^(?:farm(?:ing)? )?(?:gold|money|ginto|pera)(?: farm(?:ing)?)?$/, { g: 'body', k: 'gold' }], [/^(?:farm(?:ing)? )?(?:xp|exp|experience|levels?|level(?:l)?ing(?: up)?)$/, { g: 'body', k: 'xp' }], [/^(?:curios|fishing(?: and mining)?|mining(?: and fishing)?|farm(?:ing)? curios)$/, { g: 'body', k: 'curios' }]];
export const topic = (t) => { const x = plain(t).replace(/^(?:on |ang |yung |mga |do(?:ing)? |of all )+/, '').replace(/(?: first| muna| please| pls| always| and stuff| stuff)+$/, '').trim(); const f = TOPIC.find(([re]) => re.test(x)); return f ? { ...f[1], free: true } : null; };
const HEAD = /^(?:(?:please|pls|ok|okay|so|and|can you|could you|i want you to|you should|lets|always|from now on|your|my|the|our) )*(?:prioriti[sz]e|top priority(?: is)?|priority(?: is| should be)?|priorities(?: are)?|focus(?: more)?(?: on)?|concentrate on|unahin(?: mo)?|put first|first priority(?: is)?)\b\s*(?:is |are )?/;
/** "Prioritize weeklies, then gold over relics": a whole sentence about what comes first. [] means they did not say what. */
export function priorities(text) {
  const t = plain(String(text).replace(/\s*(?:>|->|\u2192)\s*/g, ' over ').replace(/[,;&\n]+/g, ' then ')).replace(/ (?:over|above|before|more than) (?:everything|anything|all|the rest)(?: else)?$/, ' first'); let m, rest = null;
  if ((m = HEAD.exec(t))) rest = t.slice(m[0].length); else if ((m = /^(?:put |move |do )?(.+?) (?:is more important than|are more important than|matters? more than|before|over|above) (.+)$/.exec(t)) && topic(m[1]) && m[2].split(/ (?:over|before|above|then) /).every(topic)) rest = t.replace(/^(?:put|move|do) /, ''); else if ((m = /^(?:put |move |make |do )?(?:the |my )?(.+?) (?:first|to the top|at the top|on top|the (?:top |first )?priority|muna|una)$/.exec(t)) && !/\b(?:then|and)\b/.test(m[1])) { const x = topic(m[1]); if (!x) return null; rest = m[1]; } else return null;
  rest = rest.replace(/ (?:first|muna)$/, '').trim(); if (!rest || /^(?:stuff|things?|for me|everything|it|them|yourself|my goals?|the goals?|what matters|properly|better|the (?:important|right) (?:stuff|things?|ones))(?: for me)?$/.test(rest)) return [];
  const l = rest.split(/\s*\b(?:and then|then|over|before|above|and|after that|followed by|tapos|instead of|more than)\b\s*/).map((x) => x.replace(/^(?:first|second|third|lastly|finally|the) /, '').replace(/^(?:the )?(?:is|are|on) /, '').trim()).filter(Boolean).map((x) => read(x) || topic(x)); return l.length && l.every(Boolean) ? l : null;
}

/* ---------- How far we are ---------- */
let live = null; export const look = (sim) => { live = sim; };   // whose power a wish for power looks at
const memo = new WeakMap(), HAVE = {
  hero: (s, o) => Object.keys(s.heroes.own).filter((id) => starsOf(id) >= o.t).length, who: (s, o) => (s.heroes.own[o.k] ? 1 : 0),
  relics: (s, o) => Object.keys(s.relics).filter((id) => info('relics', id).tier >= o.t).length, companions: (s, o) => Object.keys(s.companions).filter((id) => info('companions', id).tier >= o.t).length, mounts: (s, o) => Object.keys(s.mounts.own).filter((id) => mountInfo(id)?.tier >= o.t).length,
  stars: (s, o) => Object.values(s[o.k]).filter((x) => x.stars >= o.t).length, pets: (s, o) => s.pets.own.filter((p) => p.score >= o.t).length, class: (s, o) => ([s.cls, ...s.roster].some((c) => c.score >= o.t) ? 1 : 0),
  item: (s, o) => (!o.k ? SLOT_KEYS.filter((k) => HAVE.item(s, { ...o, k })).length : [s.equipped[o.k], ...s.inventory].some((x) => x?.slot === o.k && (o.rar ? x.rar >= o.t : gradeScore(x) >= o.t)) ? 1 : 0), forge: (s, o) => (o.k ? s.forge[o.k] : Math.min(...SLOT_KEYS.map((k) => s.forge[k]))), squad: (s) => Math.min(...s.heroes.line.map((id) => s.heroes.own[id].lv)), level: (s) => D(s.level).toNumber(), tower: (s) => s.tower.best,
  res: (s, o) => D(RES[o.k][1](s)).min(1e300).toNumber(), week: (s) => Grind.quests(s, true).filter((q) => q.done || q.ready).length, day: (s) => Grind.quests(s, false).filter((q) => q.done || q.ready).length, lean: () => 0, body: () => 0, num: (s, o) => Wishes.value(s, o, live),
};
const HEAVY = new Set(['relics', 'companions', 'mounts', 'hero', 'stars']), sizeOf = (s, o) => `${s.stats.pulls}|${s.mounts.pulls}|${Object.keys(s.relics).length}|${Object.keys(s.companions).length}|${Object.keys(s.mounts.own).length}|${o.t}|${o.k}`;
export function have(s, o) { if (!HEAVY.has(o.g) || !o.id) return HAVE[o.g](s, o); const key = sizeOf(s, o), m = memo.get(o); if (m?.key === key) return m.v; const v = HAVE[o.g](s, o); memo.set(o, { key, v }); return v; }
export const done = (s, o) => (o.free && !o.rep ? false : have(s, o) >= o.to);
/** From 0 to 1, counted from where it began. */
export const share = (s, o) => (o.free && !o.rep ? 0 : Math.max(0, Math.min(1, ['hero', 'relics', 'companions', 'mounts', 'stars', 'pets', 'res', 'num'].includes(o.g) && !o.total ? (have(s, o) - (o.to - o.n)) / o.n : have(s, o) / o.to)));
const tierName = (t) => GACHA_TIERS[t]?.name || 'Rare', one = { relics: 'relic', companions: 'companion', mounts: 'mount' };
export function words(o) {
  const many = o.n > 1, N = many ? fmt(D(o.n)) : o.total ? 'one' : o.g === 'res' ? '1' : /^(?:relics|companions|mounts)$/.test(o.g) && o.t === 1 && o.total ? 'an' : 'a'; switch (o.g) {
    case 'num': return Wishes.words(o); case 'hero': return o.total ? `${N} heroes with ${o.t} stars in all` : `${N} new ${o.t}-star hero${many ? 'es' : ''}`; case 'who': return `${heroInfo(o.k).name}, the featured hero`; case 'relics': case 'companions': case 'mounts': return `${N} ${o.total ? '' : 'new '}${tierName(o.t)} ${many ? o.g : one[o.g]}${o.total ? ' in all' : ''}`; case 'stars': return `${N} ${many ? o.k : one[o.k]} with ${o.t} stars`;
    case 'pets': return `${N} ${o.total ? '' : 'new '}pet${many ? 's' : ''}${o.t ? `, grade ${gradeName(o.t)} or better` : ''}${o.total ? ' in all' : ''}`; case 'class': return `a class of grade ${gradeName(o.t)}`; case 'item': return `${o.k ? SLOTS[o.k].name : 'All gear'}: ${o.rar ? `${RARITIES[o.t].name} or better` : `grade ${gradeName(o.t)}`}`; case 'forge': return `${o.k ? SLOTS[o.k].name : 'all gear'} forged to +${fmt(D(o.to))}`; case 'squad': return `the whole squad at level ${fmt(D(o.to))}`; case 'level': return `level ${fmt(D(o.to))}`; case 'tower': return `Tower floor ${fmt(D(o.to))}`;
    case 'res': return `${N} ${o.total ? '' : 'more '}${RES[o.k][0]}${o.total ? ' in the purse' : ''}`; case 'week': return o.rep ? 'the weeklies, every week' : 'this week\u2019s weeklies'; case 'day': return 'the dailies, every day'; case 'lean': return LEAN[o.k]; case 'body': return BODY[o.k]; } return 'a goal';
}
export const cap = (t) => t[0].toUpperCase() + t.slice(1);
export const count = (s, o) => { if (o.free && !o.rep) return 'Always'; const h = have(s, o), n = (x) => fmt(D(Math.floor(x))); return ['hero', 'relics', 'companions', 'mounts', 'stars', 'pets', 'res', 'num'].includes(o.g) && !o.total ? `${n(Math.max(0, h - (o.to - o.n)))} of ${n(o.n)}` : `${n(h)} of ${n(o.to)}`; };
export const ICON = (o) => (o.g === 'num' ? Wishes.meter(o.k).icon : '') || ({ hero: 'star', who: 'star', relics: 'keys', companions: 'bell', mounts: 'paw', stars: 'star', pets: 'egg', class: 'hat', item: 'sword', forge: 'hammer', squad: 'star', level: 'star', tower: 'tower', week: 'chest', day: 'scroll', res: { gems: 'gems', gold: 'gold', comets: 'comets', curios: 'curios', treats: 'treat', shards: 'shards', embers: 'embers' }[o.k], lean: 'comets', body: 'flag' })[o.g] || 'flag';

/* ---------- What it will take ---------- */
/** How many summons it takes on average until something with a changing chance happens. p(i): the chance of summon i. */
const average = (p) => { let left = 1, n = 0; for (let i = 0; i < 400 && left > 1e-4; i++) { n += left; left *= 1 - Math.min(1, p(i)); } return n; };
/** Tickets this goal still takes, on average. 0 when it is not about tickets. */
export function cost(s, o) {
  const miss = Math.max(0, o.to - have(s, o)); if (!miss) return 0; const round = (x) => (x > 1000 ? Math.round(x / 100) * 100 : x > 100 ? Math.round(x / 10) * 10 : Math.ceil(x));
  if (o.g === 'hero' || o.g === 'who') { if (o.t === 4 && o.g === 'hero') return round(miss * 8.2 / WISH.fresh4 * WISH.tickets * 0.75); if (o.t === 3) return round(miss * 5 * WISH.tickets); const P = pityOf(s, 'a'), f = (from) => average((i) => chance5({ five: from + i })), now = f(P.five), later = f(0); return round((o.g === 'who' ? now + (P.sure ? 0 : later * (1 - WISH.coin)) : now + (miss - 1) * later) * WISH.tickets * (o.g === 'who' ? 1 : 1.08)); }
  if (o.g === 'relics' || o.g === 'companions') { const P = s.pity[o.g], q = (a) => average((i) => { const r = odds({ epic: (a.epic || 0) + i, legend: (a.legend || 0) + i, mythic: (a.mythic || 0) + i }); return r.slice(Math.max(1, o.t)).reduce((x, y) => x + y, 0); }); return round((q(P) + (miss - 1) * q({})) * 1.25); }
  if (o.g === 'mounts') { const P = s.mounts.pity, key = ['epic', 'epic', 'legend', 'mythic'][o.t], p = STABLE.rates.slice(Math.max(1, o.t)).reduce((x, y) => x + y, 0), q = (from) => average((i) => (from + i + 1 >= STABLE[key] ? 1 : p)); return round((q(P[key]) + (miss - 1) * q(0)) * STABLE.tickets * 1.1); } return 0;
}
const TICKETS = new Set(['hero', 'who', 'relics', 'companions', 'mounts', 'stars']), GOLD = new Set(['forge', 'squad']), usesTickets = (o) => TICKETS.has(o.g) || (o.g === 'lean' && ['heroes', 'relics', 'companions', 'mounts'].includes(o.k)), usesGold = (o) => GOLD.has(o.g) || (o.g === 'lean' && ['squad', 'forge'].includes(o.k)), usesTime = (o) => !!Wishes.place(o) || ['week', 'day', 'body'].includes(o.g) || (o.g === 'res' && ['curios', 'gold'].includes(o.k));
/** Is anything on the list waiting for tickets? Then nobody else spends them. */
export const claims = (s, what) => listOf(s).some((o) => !done(s, o) && (what === 'tickets' ? usesTickets(o) || (o.g === 'res' && o.k === 'comets') : what === 'gold' ? usesGold(o) || (o.g === 'res' && o.k === 'gold') : what === 'chores' ? o.g === 'week' || o.g === 'day' : false));
/** Gems nobody may touch: what the player keeps, and what a goal saves up. */
export const keep = (s) => listOf(s).reduce((n, o) => (o.g === 'res' && o.k === 'gems' && !done(s, o) ? 1e15 : n), s.auto.reserve);
/** Counts the tickets that come in, to say how long something takes. */
export function meter(sim, end) {
  const s = sim.s, p = s.auto.pilot, c = s.wish.comets, t = s.stats.playTime; if (end) { sim.lastC = c; return; } if (!p.inc[0] || t < p.inc[0]) p.inc = [t, 0]; if (sim.lastC !== undefined && c > sim.lastC) p.inc[1] += c - sim.lastC; if (t - p.inc[0] > 172800) p.inc = [t - 86400, p.inc[1] * 86400 / (t - p.inc[0])]; }
/** Tickets an hour, or 0 while that is not known yet. */
export const income = (s) => { const [t, n] = s.auto.pilot.inc, h = (s.stats.playTime - t) / 3600; return h >= 1 && n > 0 ? n / h : 0; };
const howLong = (h) => (h < 1.5 ? 'an hour' : h < 36 ? `${Math.round(h)} hours` : h < 720 ? `${Math.round(h / 24)} days` : 'more than a month');
/** In one or two sentences: how this one will go. */
export function outlook(s, o) {
  if (usesTickets(o)) { if (o.g === 'lean') return 'All Comet Tickets go there, ten summons at a time.'; const c = cost(s, o), t = s.wish.comets, e = income(s); return `${c ? `That takes about ${fmt(D(c))} Comet Tickets on average, and we have ${fmt(D(t))}.${e && c > t ? ` At our pace that is about ${howLong((c - t) / e)}.` : ''} ` : ''}${o.gems ? `I also use gems, down to the ${s.auto.reserve >= 1e14 ? 'ones you want to keep, which is all of them' : `${fmt(D(s.auto.reserve))} I keep`}.` : 'I use every ticket we earn for it, and no gems.'}`; }
  if (o.g === 'num') return Wishes.meter(o.k).how;
  switch (o.g) { case 'week': case 'day': { const l = Grind.quests(s, o.g === 'week').filter((q) => !q.done && !q.ready); return l.length ? `Left: ${l.map((q) => `${q.text} (${fmt(D(q.got))})`).join(', ')}.` : 'All six are done already.'; } case 'forge': case 'squad': return 'Gold goes there before anything else.'; case 'pets': return 'Elites and bosses drop the eggs, so I climb and hatch them.'; case 'class': return o.gems ? 'I roll the altar every day for free, and buy the first one that fits.' : 'I roll the altar every day for free. Buying a class takes gems, so I tell you when one is there.'; case 'item': return `I look through every drop and every shop${o.gems ? '' : ', and pay with gold only'}. Better ones come the deeper we get.`; case 'level': return 'Levels come by themselves while we climb.'; case 'tower': return 'I try the next floors whenever we get stronger.'; case 'res': return { gems: 'I spend no gems until then.', comets: 'I keep every ticket until then.', curios: 'I fish and mine for them.', gold: 'I farm it on the floor that pays best, and spend none of it.' }[o.k] || 'They come while we climb.'; case 'lean': return `Gold goes ${o.k === 'squad' ? 'into the squad' : 'into forging'} first, and what is left to the rest.`; case 'body': return o.k === 'climb' ? 'Nothing below it on the list takes me off the stairs.' : 'I keep doing that, so we do not climb meanwhile. Say \u201ccontinue\u201d when it is enough.'; } return '';
}

/* ---------- The list ---------- */
const same = (a, b) => a.g === b.g && a.k === b.k && (['lean', 'body', 'week', 'day', 'level', 'tower', 'squad'].includes(a.g) || a.t === b.t);
/** Puts a goal on the list. Returns { o, was }: was is true when it was there already. */
export function add(s, spec, front = !!spec.first) {
  const L = listOf(s), p = s.auto.pilot, o = cleanOne({ ...Wishes.settle(s, spec), id: p.id }); if (!o) return null; Wishes.begin(s, o); delete o.first; const h = HAVE[o.g](s, o); if (['hero', 'relics', 'companions', 'mounts', 'stars', 'pets', 'res', 'num'].includes(o.g)) o.to = o.total ? o.n : h + o.n; if (o.each) { o.to = h + o.n; delete o.each; } const i = L.findIndex((x) => same(x, o)), was = i >= 0; if (was) { const old = L[i]; if (o.free && !old.free) { L.splice(i, 1); L.unshift(old); return { o: old, was }; } o.id = old.id; L.splice(i, 1); if (!front && !spec.first) { L.splice(i, 0, o); return { o, was }; } } else { if (L.length >= MOST) return { full: true }; p.id++; }
  if (front) L.unshift(o); else { const k = L.findLastIndex((x) => !x.free || x.rep); if (k < 0 || o.free) L.push(o); else L.splice(k + 1, 0, o); } return { o, was };
}
export function move(s, id, by) { const L = listOf(s), i = L.findIndex((o) => o.id === id), j = Math.max(0, Math.min(L.length - 1, i + by)); if (i < 0 || i === j) return false; L.splice(j, 0, ...L.splice(i, 1)); return true; }
export function drop(s, id) { const L = listOf(s), i = L.findIndex((o) => o.id === id); return i < 0 ? null : L.splice(i, 1)[0]; }
/** A sensible order: what runs out first, then what is nearly there, then the cheap ones, and what never ends comes last. */
export function sort(s) { const v = (o) => (o.g === 'day' ? 0 : o.g === 'week' ? 1 : o.free ? 9 : 2 + (1 - share(s, o)) + Math.min(3, cost(s, o) / 800)); listOf(s).sort((a, b) => v(a) - v(b)); }

/* ---------- Doing it ---------- */
/** One step along the whole list. say(text, more): tell the player. Returns true when something was summoned. */
export function step(sim, say) {
  const s = sim.s, L = listOf(s), t = s.stats.playTime; let any = false; if (!L.length) return false;
  let tickets = true, gold = true; for (const o of [...L]) {
    if (done(s, o)) continue;
    if (usesTickets(o) && tickets) { tickets = false; any = tickets_(sim, o, say) || any; } else if (o.g === 'res' && o.k === 'comets') tickets = false;
    else if (usesGold(o) && gold) { gold = false; if (o.g !== 'lean' && gold_(sim, o)) sim.goldAt = t; } else if (o.g === 'res' && o.k === 'gold') gold = false;
    else if (o.g === 'class' && t - (sim.classAt ?? -1e9) > 60) { sim.classAt = t; class_(sim, o, say); } else if (o.g === 'item' && t - (sim.itemAt ?? -1e9) > 20) { sim.itemAt = t; shop_(sim, o); }
  } return any;
}
function tickets_(sim, o, say) {
  const s = sim.s, C = () => s.wish.comets, spare = () => (o.gems ? s.gems - keep(s) : 0); let any = false, news = [];
  const k = o.g === 'lean' ? o.k : ['hero', 'who'].includes(o.g) ? 'heroes' : o.g === 'stars' ? o.k : o.g, unit = { heroes: WISH.tickets, relics: 1, companions: 1, mounts: STABLE.tickets }[k], batch = o.g === 'lean' ? 10 : 1, gem = { heroes: [1, WISH.gems], relics: [10, GACHA.cost10], companions: [10, GACHA.cost10], mounts: [10, STABLE.ten] }[k];
  for (let i = 0; i < 40 && !done(s, o); i++) {
    let n = batch; if (C() >= unit * n) paid(s, k, unit * n); else if (C() < unit && spare() >= gem[1]) n = gem[0]; else break;
    const r = k === 'heroes' ? wish(s, 'a', n, sim.rng) : k === 'mounts' ? call(s, n, sim.rng) : pull(s, k, n, sim.rng); if (!r) break; any = true;
    if (o.g === 'who') { for (const x of r) if (x.id === o.k) news.push(heroInfo(x.id).name); } else if (o.g === 'hero') { for (const x of r) if (x.id && x.stars >= o.t && x.isNew) news.push(heroInfo(x.id).name); } else if (POOL.includes(o.g)) { for (const x of r) if (x.isNew && x.tier >= o.t) news.push(o.g === 'mounts' ? mountInfo(x.id).name : info(o.g, x.id).name); } if (o.g === 'lean' && i >= 9) break;
  }
  if (any) { if (k === 'heroes') { if (s.auto.heroes) bestLine(s); } else if (k !== 'mounts' && s.auto.slots) slotStrongest(s, k); sim.dirty.collection = true; sim.recompute(); if (news.length && !done(s, o)) say(`${news.slice(0, 4).join(', ')}${news.length > 4 ? ` and ${news.length - 4} more` : ''}! That is ${count(s, o)}.`); } return any;
}
function gold_(sim, o) {
  const s = sim.s; if (o.g === 'forge') { let n = 0; while (n < 300 && !done(s, o)) { const k = o.k || SLOT_KEYS.reduce((a, b) => (s.forge[b] < s.forge[a] ? b : a)); if (!sim.forge(k, o.k ? Math.min(25, o.to - s.forge[k]) : 1)) break; n++; } return n; }
  let n = 0; while (n < 600 && !done(s, o)) { const h = s.heroes.line.map((id) => s.heroes.own[id]).reduce((a, b) => (b.lv < a.lv ? b : a)), c = levelCost(h.lv); if (s.gold.lt(c)) break; s.gold = s.gold.sub(c); h.lv++; n++; } if (n) sim.recompute(); return n;
}
function class_(sim, o, say) {
  const s = sim.s; if (altarFree(s)) rollAltar(s, Date.now(), sim.rng); const i = s.altar.offers.findIndex((c) => c.score >= o.t), c = s.altar.offers[i]; if (!c) return; const p = classPrice(c.score), n = classFor(c).name;
  if (o.gems && s.gems - p >= keep(s) && takeClass(s, i)) { sim.recompute(); return; } if (sim.told !== c.seed) { sim.told = c.seed; say(`${n}, grade ${gradeOf(c.score).text}, is at the altar for ${fmt(D(p))} gems. ${o.gems ? `We have ${fmt(D(s.gems))}, and I keep ${fmt(D(keep(s)))}.` : 'I need your word to spend gems on it.'}`, o.gems ? {} : { c: [['Use gems for that', 'goalgems', { n: o.id }]] }); }
}
function shop_(sim, o) {
  const s = sim.s, fits = (x) => x && (o.k ? x.slot === o.k : !HAVE.item(s, { ...o, k: x.slot })) && (o.rar ? x.rar >= o.t : gradeScore(x) >= o.t); for (const id of SHOP_KEYS) for (const x of [...s.shops[id].stock]) { if (x.type !== 'gear' || !fits(x.item) || !canBuy(s, id, x)) continue; const p = shopPrice(s, id, x); if (p.currency !== 'gold' && !(o.gems && s.gems - p.amount.toNumber() >= keep(s))) continue; sim.buy(id, x.id, true); return; }
}
/** What gold is for right now: '' as usual, 'hold' nothing else, or 'squad' / 'forge' first. A goal that has not moved for twenty minutes lets the others have some, so that nobody stands still. */
export function purse(sim) {
  const s = sim.s, o = listOf(s).find((x) => !done(s, x) && (usesGold(x) || (x.g === 'res' && x.k === 'gold'))); if (!o) return ''; if (o.g === 'lean') return o.k; if (o.g === 'res') return 'hold';
  const t = s.stats.playTime; sim.goldAt ??= t; if (t < sim.goldAt) sim.goldAt = t; const w = t - sim.goldAt; if (w > 1500) { sim.goldAt = t; return 'hold'; } return w > 1200 ? '' : 'hold';
}
/** What to say when one is reached. */
export function arrived(s, o) { switch (o.g) { case 'item': { if (!o.k) break; const x = [s.equipped[o.k], ...s.inventory].find((y) => y?.slot === o.k && (o.rar ? y.rar >= o.t : gradeScore(y) >= o.t)); return `We have it: ${itemName(x)}, grade ${gradeOf(gradeScore(x)).text}!${s.equipped[o.k] === x ? ' It is on.' : ''}`; } case 'who': return `${heroInfo(o.k).name} has joined us!`; case 'week': return 'All six weeklies are done!'; case 'day': return 'All six dailies are done!'; } return `Goal reached: ${words(o)}!`; }
/** The goals that want the hero's time, first one first. */
/** Can gems help with it? */
export const buyable = (o) => usesTickets(o) || o.g === 'class' || o.g === 'item';
export const timely = (s) => listOf(s).filter((o) => usesTime(o) && !done(s, o));
