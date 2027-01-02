/* equip.js - "equip my 5-star squad mates", "wear the best armor", "ride the griffin", "take Rana out of the squad". Reads such a
   sentence, does it at once, and keeps it that way: what the player asked for stays in when the autopilot looks for better things. */
import { SLOTS, SLOT_KEYS, GACHA_TIERS } from '../config/balance.js';
import { itemName, gradeOf, gradeScore } from '../engine/items.js';
import { slotStrongest } from '../engine/gacha.js';
import { switchClass } from '../engine/kit.js';
import { classFor } from '../config/classes.js';
import { heroInfo, starsOf, bestLine, chosen, HERO_RULES } from './heroes.js';
import { info } from '../config/collect.js';
import { mountInfo, ranked as mounts } from './mounts.js';
import { petInfo, worth as petWorth } from './pets.js';
import { plain, SLOT } from './goals.js';
import { list, int } from './clean.js';
import * as Lore from './lore.js';

export const fresh = () => ({ stars: 0, pin: [], out: [], relics: 0, companions: 0, floor: {} });
const ids = (l) => list(l, (x) => (typeof x === 'string' && /^h[345]-\d+$/.test(x) ? x : null), 5);
export const clean = (r) => ({ stars: int(r?.stars, 0, 0, 5), pin: ids(r?.pin), out: ids(r?.out), relics: int(r?.relics, 0, 0, 3), companions: int(r?.companions, 0, 0, 3), floor: Object.fromEntries(SLOT_KEYS.map((k) => [k, Number(r?.floor?.[k])]).filter(([, v]) => v > 0 && v < 200)) });
const WHAT = ['heroes', 'relics', 'companions', 'mounts', 'pets', 'gear', 'class', 'all', 'name'];
export const cleanOrder = (x) => (x && WHAT.includes(x.k) ? { k: x.k, n: int(x.n, 0, 0, 5), ...(x.slot && SLOTS[x.slot] ? { slot: x.slot } : {}), ...(x.off ? { off: true } : {}), ...(x.lift ? { lift: true } : {}), ...(typeof x.name === 'string' ? { name: x.name.slice(0, 80) } : {}) } : null);

const W = { three: 3, four: 4, five: 5 }, HERO = /\b(?:hero(?:es)?|squad ?(?:mates?|members?)?s?|team ?(?:mates?)?|line ?up|characters?|chars?|units?|fighters?|mates?)\b/;
const ON = /^(?:(?:please|pls|ok|okay|can you|could you|i want (?:you )?to|lets|now|just|then|and|always|only) )*(?:(?:i ?)?equip(?:ped)?|re ?equip|put (?:on|in)|put|wear|use|swap(?: in| to)?|switch(?: in| to)?|change(?: to)?|ride|field|deploy|line ?up|slot(?: in)?|bring(?: in)?|play with|fight with|isuot|suotin|suot|gamitin|gamit|ilagay|ipasok|isali)\b(?: (?:only|mo|yung|ang|mga|my|the|all|our|to|in|on))*/, OFF = /^(?:(?:please|pls|can you|could you) )*(?:un ?equip|take (?:out|off)|remove|bench|kick(?: out)?|drop|tanggalin|alisin)\b/, LIFT = /^(?:(?:please|pls|can you) )*(?:level(?: up)?|lvl(?: up)?|upgrade|raise|train|power up|max)\b/;
/** An order to put something on, or null. */
export function read(text) {
  const t = plain(text), off = OFF.test(t), lift = LIFT.test(t); if (!(off || lift || ON.test(t)) || /\b(?:gems?|diamonds?|tickets?|keys?|gold|curios?|when|if|once|until|unless|before|after|every|goal|enhanc\w*|forge|floors?|autopilot|title|spell|skill)\b/.test(t)) return null;
  let n = 0; const u = t.replace(/\b([345]|three|four|five) ?(?:stars?|starred)\b/, (_, x) => { n = W[x] || Number(x); return ' '; }).replace(/\bssr\b/, () => { n = 5; return ' '; }), tier = /\bmythics?\b/.test(u) ? 3 : /\blegend(?:ary|aries)\b/.test(u) ? 2 : /\bepics?\b/.test(u) ? 1 : 0, o = (x) => ({ ...x, ...(off ? { off: true } : {}) });
  if (lift) return n && !/\d/.test(u) && (HERO.test(u) || !/\b(?:relics?|companions?|mounts?|pets?|weapon|gear)\b/.test(u)) ? { k: 'heroes', n, lift: true } : null;
  if (/\brelics?\b/.test(u)) return o({ k: 'relics', n: tier }); if (/\bcompanions?\b/.test(u)) return o({ k: 'companions', n: tier }); if (/\b(?:mounts?|steeds?)\b/.test(u)) return o({ k: 'mounts', n: tier }); if (/\bpets?\b/.test(u)) return o({ k: 'pets', n: 0 });
  if (n || (HERO.test(u) && /\b(?:best|strongest|squad|team|line ?up|heroes|mates)\b/.test(u) && !/\b(?:in|into|to|from|of) (?:the |my |our )?(?:squad|team|line ?up)\b/.test(u))) return o({ k: 'heroes', n });
  if (/\bclass\b/.test(u) && /\b(?:best|strongest|highest)\b/.test(u)) return { k: 'class', n: 0 };
  const slot = SLOT.find(([, re]) => re.test(u))?.[0]; if (slot && /\b(?:best|strongest|highest|better|good)\b/.test(u)) return o({ k: 'gear', n: 0, slot }); if (/\b(?:gear|equipment|items?|armou?rs?)\b/.test(u) && !off) return { k: 'gear', n: 0 };
  if (/\b(?:everything|all|best|strongest|lahat)\b/.test(u) && !off && u.split(' ').length <= 6 && !/\bjobs?\b/.test(u)) return { k: 'all', n: 0 };
  const name = u.replace(off ? OFF : ON, '').replace(/\b(?:in|into|to|from|out of|of|for|on)\b (?:the |my |our )?(?:squad|team|line ?up|battle|party)\b/, '').replace(/^(?: ?(?:my|the|our|hero|named|si|kay))+ /, '').trim(); return name.length > 2 ? o({ k: 'name', n: 0, name }) : null;
}
/** Is there really something of ours with that name? Otherwise the sentence is about something else. */
export const known = (sim, o) => o.k !== 'name' || !!thing(sim, o.name);
function thing(sim, raw) { const name = plain(raw), x = Lore.named(sim, name); if (x && ['hero', 'pet', 'mount', 'relic', 'companion', 'class'].includes(x.kind)) return x; const it = sim.s.inventory.find((i) => { const k = plain(itemName(i)); return k === name || (name.length > 5 && k.includes(name)); }); return it ? { kind: 'item', id: it.id, name: itemName(it), it } : null; }
export function words(o) { const on = o.off ? 'take out' : 'equip'; switch (o.k) { case 'heroes': return `${o.lift ? 'level' : on} ${o.n ? `our ${o.n}-star heroes` : 'the best squad'}`; case 'relics': case 'companions': return `${on} ${o.n ? GACHA_TIERS[o.n].name : 'the best'} ${o.k}`; case 'mounts': return 'ride the best mount'; case 'pets': return 'take the best pet along'; case 'class': return 'use our best class'; case 'gear': return o.slot ? `wear the best ${SLOTS[o.slot].name.toLowerCase()}` : 'wear the best gear'; case 'name': return `${on} ${o.name}`; } return 'equip the best of everything'; }

const names = (s) => s.heroes.line.map((id) => `${heroInfo(id).name} (${starsOf(id)}\u2605)`).join(', ');
export const wear = (sim, slots) => { const s = sim.s, on = []; for (const k of slots) { const top = s.inventory.filter((x) => x.slot === k && sim.isUpgrade(x)).sort((a, b) => gradeScore(b) - gradeScore(a)); for (const x of top) if (s.inventory.includes(x) && sim.isUpgrade(x)) { sim.wear(x); if (!on.includes(k)) on.push(k); } } return on.map((k) => `${itemName(s.equipped[k])}, grade ${gradeOf(gradeScore(s.equipped[k])).text}`); };
/** Does it. Returns { t, c } for the player. */
export function act(sim, o) {
  const s = sim.s, w = s.auto.pilot.want, done = (t, c) => { sim.dirty.collection = true; sim.recompute(); return { t, ...(c ? { c } : {}) }; };
  switch (o.k) {
    case 'heroes': {
      if (o.off) { w.stars = 0; w.pin = []; bestLine(s); return done(`All right, I choose the five strongest again: ${names(s)}.`); }
      const have = Object.keys(s.heroes.own).filter((id) => starsOf(id) >= o.n), ask = [[`Get me ${HERO_RULES.size} five-star heroes`, 'goal', { goal: { g: 'hero', t: 5, n: 5, total: true } }]]; if (o.n && !have.length) return done(`We do not have a ${o.n}-star hero yet.`, ask);
      w.stars = o.n > 3 ? o.n : 0; w.out = o.n ? w.out.filter((id) => starsOf(id) < o.n) : []; if (!o.n) w.pin = []; else w.pin = w.pin.filter((id) => starsOf(id) >= o.n); bestLine(s); const k = s.heroes.line.filter((id) => starsOf(id) >= o.n).length;
      return done(`${o.n ? `Our ${o.n}-star heroes are in: ` : 'The five strongest are in: '}${names(s)}.${o.n && k < s.heroes.line.length ? ` We have only ${have.length} of them, so the best others fill up the rest.` : ''}${o.n > 3 ? ' I keep it that way, and new ones come in by themselves.' : ''}`, o.n === 5 && have.length < HERO_RULES.size ? ask : undefined);
    }
    case 'relics': case 'companions': { const all = Object.keys(s[o.k]); if (o.off) { w[o.k] = 0; slotStrongest(s, o.k); return done(`All right, I choose the strongest ${o.k} again.`); } if (o.n && !all.some((id) => info(o.k, id).tier >= o.n)) return done(`We do not have a ${GACHA_TIERS[o.n].name} one yet.`, [[`Get me one`, 'goal', { goal: { g: o.k, t: o.n, n: 1 } }]]); w[o.k] = o.n; slotStrongest(s, o.k); const on = s[o.k === 'relics' ? 'relicSlots' : 'companionSlots']; return done(!on.length ? `We own no ${o.k} yet. Comet Tickets bring them.` : `In use now: ${on.map((id) => `${info(o.k, id).name} (${GACHA_TIERS[info(o.k, id).tier].name})`).join(', ')}.`); }
    case 'mounts': { if (o.off) return done('You are better off with one than without, so I leave it. Tell me the name of another one to ride.'); const l = mounts(s).filter((id) => !o.n || mountInfo(id).tier >= o.n); if (!l.length) return done('We do not have one like that yet.'); s.mounts.ride = l[0]; return done(`You ride ${mountInfo(l[0]).name} now, ${GACHA_TIERS[mountInfo(l[0]).tier].name}.`); }
    case 'pets': { const p = [...s.pets.own].sort((a, b) => petWorth(b) - petWorth(a))[0]; if (!p) return done('We have no pet yet. Elites and bosses drop eggs.'); s.pets.pal = p.id; return done(`${petInfo(p).name} walks with us now. It is the best we have.`); }
    case 'gear': { const l = wear(sim, o.slot ? [o.slot] : SLOT_KEYS); return done(l.length ? `Put on: ${l.join('; ')}.` : o.slot && s.equipped[o.slot] ? `You already wear the best one: ${itemName(s.equipped[o.slot])}, grade ${gradeOf(gradeScore(s.equipped[o.slot])).text}.` : 'You already wear the best gear from the bag.'); }
    case 'class': { let pick = -1, top = s.cls.score; s.roster.forEach((c, i) => { if (c.score > top) { top = c.score; pick = i; } }); if (pick >= 0) switchClass(s, pick); return done(`${pick >= 0 ? 'We are' : 'We already are'} a ${classFor(s.cls).name}, grade ${gradeOf(s.cls.score).text}. That is the best class we own.`); }
    case 'all': { Object.assign(w, fresh()); const l = wear(sim, SLOT_KEYS); bestLine(s); for (const b of ['relics', 'companions']) slotStrongest(s, b); const m = mounts(s)[0]; if (m) s.mounts.ride = m; act(sim, { k: 'pets' }); return done(`The best of everything is on: ${l.length ? `${l.length} better piece${l.length > 1 ? 's' : ''} of gear` : 'the gear was right already'}, squad, relics, companions${m ? ', mount' : ''} and pet.`); }
  }
  const x = thing(sim, o.name); if (!x) return { t: `I do not find \u201c${o.name}\u201d among our things.` };
  if (x.kind === 'hero') { w.pin = w.pin.filter((id) => id !== x.id); w.out = w.out.filter((id) => id !== x.id); if (o.off) { if (Object.keys(s.heroes.own).length <= HERO_RULES.size) return done('We have nobody to take that place.'); w.out = [x.id, ...w.out].slice(0, 5); } else w.pin = [x.id, ...w.pin].slice(0, 5); bestLine(s); return done(`${x.name} is ${o.off ? 'out' : 'in'}. The squad now: ${names(s)}.`); }
  if (x.kind === 'mount') { s.mounts.ride = x.id; return done(`You ride ${x.name} now.`); } if (x.kind === 'pet') { s.pets.pal = x.id; return done(`${x.name} walks with us now.${s.auto.pets ? ' I may pick a stronger one later. Say \u201cstop looking after pets\u201d if this one should stay.' : ''}`); }
  if (x.kind === 'item') { if (o.off) return done('That one is in the bag already.'); { const weaker = !sim.isUpgrade(x.it); sim.wear(x.it); if (weaker) x.it.lock = true; return done(`Put on: ${x.name}.${weaker ? ' It is weaker than what you wore, so I locked it. Otherwise it would be swapped out again. Unlock it under Heroes, Loadout.' : ''}`); } }
  if (x.kind === 'class') { if (x.id < 0) return done(`We are a ${x.name} already.`); const was = s.auto.cls; s.auto.cls = false; switchClass(s, x.id); return done(`We are a ${x.name} now.${was ? ' I switched off \u201cFind better classes\u201d, so it stays that way.' : ''}`); }
  const b = x.kind === 'relic' ? 'relics' : 'companions', key = b === 'relics' ? 'relicSlots' : 'companionSlots', size = s[key].length || 1; s[key] = o.off ? s[key].filter((id) => id !== x.id) : [x.id, ...s[key].filter((id) => id !== x.id)].slice(0, size); s.auto.slots = false; return done(`${x.name} is ${o.off ? 'out' : 'in'}. I switched off \u201cSlot relics and companions\u201d, so it stays that way.`);
}
/** "Show my 5-star heroes", "who is in my squad": looks, and touches nothing. */
export function show(sim, text) {
  const s = sim.s, t = plain(text); if (!/^(?:(?:can you |please |pls )?(?:show|list|see|view|check|tell)(?: me)?|who|which|what|how many|do (?:we|i) have|sino|ilan|patingin)\b/.test(t) || /\b(?:how (?:do|can|to)|chance|cost|get|best|should|better)\b/.test(t)) return null;
  const m = /\b([345]|three|four|five) ?stars?\b/.exec(t), n = m ? W[m[1]] || Number(m[1]) : 0; if (!n && /\b(?:in|my|our|the)\b.*\b(?:squad|team|line ?up)\b/.test(t)) return { t: `Fighting beside us: ${names(s)}.` }; if (!n || /\b(?:relics?|companions?)\b/.test(t)) return null;
  const l = chosen(s).filter((id) => starsOf(id) === n); return l.length ? { t: `We have ${l.length} hero${l.length > 1 ? 'es' : ''} with ${n} stars: ${l.slice(0, 12).map((id) => `${heroInfo(id).name}${s.heroes.line.includes(id) ? ' (in the squad)' : ''}`).join(', ')}${l.length > 12 ? ` and ${l.length - 12} more` : ''}.`, c: [[`Equip our ${n}-star heroes`, 'equip', { eq: { k: 'heroes', n } }]] } : { t: `We have no ${n}-star hero yet.`, c: [['Get me 5 five-star heroes', 'goal', { goal: { g: 'hero', t: 5, n: 5, total: true } }]] };
}
