/* resets.js - when everything in the game starts anew, so that the pilot can say it. The times come from the same functions the
   game itself uses. Quests, banners and gifts follow the player's own midnight; contests and the season follow one clock for
   everybody (UTC); the Store and Vigils follow Manila. All are told in the player's own time. */
import { plain } from './goals.js';
import { dayEnds, weekEnds } from './clean.js';
import * as League from './league.js';
import { strikesLeft, nextStrike, tickets, nextTicket, ARENA } from './trials.js';
import { dailyReady, festivalAt, nextFestival, daysLeft } from './season.js';
import { altarFree } from '../engine/kit.js';
import { fortuneReady } from '../engine/town.js';
import { shopOpen } from '../engine/shops.js';
import { SHOPS } from '../config/shops.js';
import { EVENTS, eventAt, comingUp } from '../config/events.js';
import { dayStop } from './daily.js';
import { shopWeek, weekStop, DAY, ZONE } from '../config/weekly.js';

const H = 36e5, WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], MO = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const left = (ms) => { const m = Math.max(1, Math.ceil(ms / 6e4)), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60), x = m % 60; return d ? `${d} day${d > 1 ? 's' : ''}${h ? ` ${h} h` : ''}` : h ? `${h} h${x ? ` ${x} min` : ''}` : `${x} min`; };
export const clockTime = (t) => { const d = new Date(Math.round(t / 6e4) * 6e4), h = d.getHours(), m = d.getMinutes(); return !m && !h ? 'midnight' : `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
/** "in 3 h 5 min, at midnight", with the day when it is further away. A midnight belongs to the day that begins with it. */
const at = (now, t) => { const d = new Date(Math.round(t / 6e4) * 6e4), far = t - now; return `in ${left(far)}, ${!d.getHours() && !d.getMinutes() && far < DAY ? 'tonight at' : far < 20 * H ? 'at' : !d.getHours() && !d.getMinutes() && far < 6.9 * DAY ? `when ${WD[d.getDay()]} begins, at` : far < 6.9 * DAY ? `${WD[d.getDay()]} at` : `${MO[d.getMonth()]} ${d.getDate()} at`} ${clockTime(t)}`; };
const day = (now) => now + dayEnds(now), week = (now) => now + weekEnds(now), manila = (now) => (Math.floor((now + ZONE) / DAY) + 1) * DAY - ZONE;
const shop = (s, id, now) => (!shopOpen(s, id) ? `${SHOPS[id].name} is not open to us yet. Once it is, it has new stock every ${SHOPS[id].minutes >= 120 ? '2 hours' : `${SHOPS[id].minutes} minutes`}.` : `${SHOPS[id].name}: new stock ${s.shops[id].at > now ? at(now, s.shops[id].at) : 'any moment now'}. It changes every ${SHOPS[id].minutes >= 120 ? '2 hours' : `${SHOPS[id].minutes} minutes`}.`);

/* id: [words, answer(s, now)]. The first one whose words are in the question counts. */
const THINGS = [
  ['event', /\bevents?\b|blood ?moon|coin rain|star ?fall|motherlode/, (s, now) => { const e = eventAt(now), n = comingUp(now, 2); return `${e ? `${EVENTS[e.id].name} is on right now, for ${left(e.until - now)} more. ` : ''}Next event: ${EVENTS[n[0].id].name}, ${at(now, n[0].from)}. After that ${EVENTS[n[1].id].name}, at ${clockTime(n[1].from)}. A new one starts every 20 minutes.`; }],
  ['world', /\bworld ?boss(?:es)?\b/, (s, now) => { const b = League.bossAt(now); let t = b ? b.until : now; for (let i = 0; i < 90 && !(League.bossAt(t)?.from > now); i++) t += 6e4; const n = League.bossAt(t); return `${b ? `A world boss is here right now, for ${left(b.until - now)} more! ` : ''}The next world boss comes ${at(now, n?.from || now + H / 2)}. There is one at 10 and at 40 minutes past every hour, for 8 minutes.`; }],
  ['strike', /\bdaily ?boss\b|\bstrikes?\b|boss of the day/, (s, now) => `The daily boss changes ${at(now, day(now))}. We have ${strikesLeft(s)} of 3 strikes${nextStrike(s) ? `, and one more in ${left(nextStrike(s))}` : ''}. A strike comes back every 2 hours.`],
  ['arena', /\barena\b/, (s, now) => `Arena tries come back one by one, every 30 minutes. We have ${tickets(s)} of ${ARENA.tickets}${nextTicket(s) ? `, and the next one comes in ${left(nextTicket(s))}` : ''}. The league itself never resets.`],
  ['tower', /\btower\b/, () => 'The Tower never resets. Our best floor stays, also when we ascend.'],
  ['class', /\bclass(?:es)?\b.*\b(?:roll|free|altar|again|new)|\b(?:roll|free|altar|new)\b.*\bclass|\baltar\b|\bfree (?:re)?roll\b/, (s, now) => (altarFree(s, now) ? 'The free class roll is ready right now, under Heroes, Class. After that, the next free one comes 24 hours later.' : `The next free class roll comes ${at(now, s.altar.freeAt)}. That is 24 hours after the last one.`)],
  ['bazaar', /\bbazaar\b/, (s, now) => shop(s, 'bazaar', now)], ['guildshop', /\bquartermaster\b|guild shop/, (s, now) => shop(s, 'guild', now)],
  ['offers', /\bdaily (?:shop|store|offers?|deals?|exclusives?|skins?)\b|\bmy offers\b/, (s, now) => `Your four daily offers in the Store change ${at(now, dayStop(now))}.`],
  ['exclusive', /\bexclusives?\b|\bstore\b|weekly items?/, (s, now) => `The Store gets new weekly exclusives ${at(now, weekStop(shopWeek(now)))}. They change every Monday.`],
  ['shop', /\b(?:shops?|cart|stocks?|tindahan)\b/, (s, now) => ['cart', 'guild', 'bazaar'].map((k) => shop(s, k, now)).join('\n')],
  ['vigil', /\bvigils?\b/, (s, now) => `The 30 Vigils a day start over ${at(now, manila(now))}. Between them it is one Vigil for every 10 minutes online.`],
  ['swap', /\b(?:exchange|swaps?)\b/, (s, now) => `Swapping gold for gems starts over ${at(now, day(now))}: 5 times a day, and the first is the cheapest.`],
  ['war', /\bguild war\b|\bwar\b/, (s, now) => `The guild war ends ${at(now, week(now))}, and a new one starts at once.`],
  ['dungeon', /\bdungeon\b/, (s, now) => `The weekly dungeon changes ${at(now, League.weekEnds(now))}. Until then we can try as often as we like, and our best run counts.`],
  ['contest', /\bcontests?\b|\bcompetitions?\b|guild points|guild ranking/, (s, now) => `This week\u2019s contests and guild points end ${at(now, League.weekEnds(now))}. The prizes come right after that.`],
  ['duel', /\bduels?\b/, (s, now) => { const n = League.duelsLeft(s, now), l = s.league.duels; return `We have ${n} of ${League.DUELS} duels left.${l.length ? ` Each one comes back 24 hours after it was used, the next ${at(now, Math.min(...l) + DAY)}.` : ' Each one comes back 24 hours after it was used.'} Duel ratings start over with the season, ${at(now, League.monthEnds(now))}.`; }],
  ['season', /\bseason\b|battle ?pass|\bmonthly\b/, (s, now) => `This season ends ${at(now, League.monthEnds(now))}. A new one starts on the first of every month.`],
  ['banner', /\bbanners?\b|\bstable\b|limited/, (s, now) => `The limited banners change ${at(now, week(now))}.`],
  ['festival', /\bfestival\b/, (s, now) => { const f = festivalAt(now), n = nextFestival(now), d = daysLeft(now); return f ? `${f.name} ends in ${d} day${d > 1 ? 's' : ''}, at midnight.${n ? ` The next festival is ${n.name}, in ${n.days} days.` : ''}` : n ? `The next festival is ${n.name}, in ${n.days} day${n.days > 1 ? 's' : ''}.` : 'No festival is in sight.'; }],
  ['fortune', /\bfortunes?\b|\bshrine\b/, (s, now) => (fortuneReady(s, now) ? 'We can draw a fortune right now, at the Hill Shrine. After that, once every 2 hours.' : `The next fortune can be drawn ${at(now, s.town.fortuneAt)}.`)],
  ['gift', /\bdaily (?:gifts?|rewards?|login|log in)\b|\blog ?in\b|\bfree gifts?\b/, (s, now) => (dailyReady(s, now) ? `Today\u2019s gift is still waiting for us, under Shops, Festival. The next one comes ${at(now, day(now))}.` : `We have today\u2019s gift already. The next one comes ${at(now, day(now))}.`)],
  ['week', /\bweekl(?:y|ies)\b/, (s, now) => `Weekly quests reset ${at(now, week(now))}. Finished ones are collected for us.`],
  ['day', /\b(?:dail(?:y|ies)|day)\b|\bquests?\b/, (s, now) => `Daily quests reset ${at(now, day(now))}. That is midnight on your own clock. Finished ones are collected for us.`],
];
const ASK = /^(?:and |so |hey |wick |but |ok |okay |please |pls |can you tell me |tell me |do you know |alam mo ba (?:kung )?)*(?:when(?:s| is| are| does| do| will| can| did)\b|(?:at )?what(?:s| is)? (?:the )?(?:time|day|hour)\b|what day\b|how (?:long|much time|much longer|many (?:hours|minutes|days))\b|(?:the )?time (?:left|until|till|to|before)\b|kailan\b|kelan\b|anong (?:oras|araw)\b|ilang (?:oras|minuto|araw)\b|gaano (?:ka)?(?:tagal|katagal)\b|matagal pa\b)/;
const TURN = /\b(?:resets?|resetting|reseting|refresh(?:es)?|restocks?|renews?|starts?|ends?|over|changes?|next|new|again|comes?|coming|back|ready|free|arrives?|expires?|left|finish(?:es)?|begins?|available|spawns?|appears?|opens?|get|claim|mag ?re ?reset|nagre ?reset|magre ?restock|matatapos|magsisimula|susunod|bago|ulit|until|till|before)\b/, RESET = /\b(?:resets?|resetting|reseting|refresh(?:es)?|restocks?|rollover|mag ?re ?reset|nagre ?reset)\b/;
const OTHER = /\b(?:ascend\w*|ascen[st]ion\w*|transcend\w*|prestige|constellation|skill ?(?:tree|points?)?|should|floor|enough|have|my points|settings?|password|ability)\b/;
/** A question about when something starts over. null when it is about something else. */
export function ask(sim, text, now) {
  const t = plain(text).replace(/\bre+s+e+t+s?\b|\brest(?=(?: time| timer)\b)|\bresest\b|\breste\b/g, 'reset').trim(), s = sim.s; if (!t || t.split(' ').length > 14 || /[,;]\s*\S/.test(String(text)) && /\b(?:then|if)\b|^when (?:we|i|the|it)\b/.test(t)) return null;
  if (/^(?:what time is it(?: now)?|what(?:s| is) the time(?: now)?|time now|current time|anong oras na(?: ba)?|what day is it(?: today)?)$/.test(t)) { const d = new Date(now); return { t: `It is ${clockTime(now) === 'midnight' ? '12:00 AM' : clockTime(now)}, ${WD[d.getDay()]}, ${MO[d.getMonth()]} ${d.getDate()}. The day in the game ends in ${left(dayEnds(now))}.` }; }
  const asks = ASK.test(t), bare = /\breset(?:s|ting)? ?(?:times?|timers?|schedules?|clock|hours?|countdown|oras)\b|\b(?:times?|timers?|schedules?|countdown|oras) (?:of|for|ng|to|until) (?:the |every |all )?(?:\w+ )?resets?\b|^(?:the |next |server |daily |weekly |quests? |shop |dailies |weeklies |season |arena |tower |bazaar )+resets?$|^(?:kailan|when) reset$/.test(t);
  if (!asks && !bare || OTHER.test(t)) return null; const hit = THINGS.filter(([, re]) => re.test(t)), general = /\b(?:everything|all|server|game|lahat)\b/.test(t);
  if (hit.length && (bare || TURN.test(t))) { const two = /\bdail(?:y|ies)\b/.test(t) && /\bweekl(?:y|ies)\b/.test(t) && hit.every(([k]) => k === 'day' || k === 'week'); const l = two ? ['day', 'week'].map((k) => THINGS.find((x) => x[0] === k)) : hit.slice(0, 1); return { t: l.map(([, , f]) => f(s, now)).join('\n'), c: [['Show every reset time', 'resets', {}]] }; }
  return !hit.length && (bare || RESET.test(t)) || general && RESET.test(t) ? all(s, now) : null;
}
/** The whole list. */
export function all(s, now) {
  const e = comingUp(now, 1)[0], sh = (k) => (s.shops[k].at > now ? `in ${left(s.shops[k].at - now)}` : 'any moment now'), open = ['cart', 'guild', 'bazaar'].filter((k) => shopOpen(s, k));
  return { t: `The daily reset is ${at(now, day(now))}, and the weekly reset ${at(now, week(now))}.\n\u2022 Every day: daily quests, daily gift, daily boss, daily offers, gold swaps\n\u2022 Every week: weekly quests, limited banners, guild war\n\u2022 Store exclusives: ${at(now, weekStop(shopWeek(now)))}\n\u2022 Contests, dungeon and guild points: ${at(now, League.weekEnds(now))}\n\u2022 Season: ${at(now, League.monthEnds(now))}\n\u2022 Free class roll: ${altarFree(s, now) ? 'ready now' : at(now, s.altar.freeAt)}\n\u2022 Shops: ${open.map((k) => `${SHOPS[k].name} ${sh(k)}`).join(', ')}\n\u2022 Next event: ${EVENTS[e.id].name} ${at(now, e.from)}\nAll in your own time.` };
}
