/* deepgen.js - worked examples for the bigger mind, and exams for it. A part is one thing a player may ask for, in many wordings,
   with the exact orders it means. make() joins parts into messages as people really write them: with small talk, reasons, second
   thoughts and limits. So every message comes with its right answer, and hardly any comes twice. */
import { luck } from './wishgen.js';
export { luck };
const W = (t) => t.split('|');
/* [id, wordings, orders, rules, what the pilot says]. {n} numbers are drawn by NUM and filled in everywhere. */
const PART = [
  ['fishmin', W('fish for {m} minutes|go fishing for {m} mins|spend {m} minutes fishing|mangisda ka muna ng {m} minutes'), [{ act: 'fish', minutes: '{m}' }], [], 'I fish for {m} minutes'],
  ['minemin', W('mine for {m} minutes|dig for {m} mins|go mining for {m} minutes|magmina ka ng {m} minutes'), [{ act: 'mine', minutes: '{m}' }], [], 'I dig for {m} minutes'],
  ['fishhour', W('fish for {h} hours|go fishing for {h} hours'), [{ act: 'fish', minutes: '{h60}' }], [], 'I fish for {h} hours'],
  ['goldmin', W('farm gold for {m} minutes|grind gold for {m} mins|mag farm ka ng gold ng {m} minutes'), [{ act: 'farm', thing: 'gold', minutes: '{m}' }], [], 'I farm gold for {m} minutes'],
  ['climbto', W('climb to floor {f}|push to floor {f}|get us to floor {f}|take us up to floor {f}|akyat tayo hanggang floor {f}'), [{ act: 'climb', floor: '{f}' }], [], 'I climb to floor {f}'],
  ['curios', W('get {c} curios|fish until we have {c} curios|collect {c} curios'), [{ act: 'fish', until: { if: 'have', thing: 'curios', number: '{c}' } }], [], 'I fish until we have {c} Curios'],
  ['getfish', W('catch {n} fish|i want {n} fish|hulihan mo ako ng {n} isda'), [{ act: 'get', thing: 'fish', amount: '{n}' }], [], '{n} fish go on the list'],
  ['bosses', W('kill {n} bosses|beat {n} bosses|take down {n} bosses'), [{ act: 'get', thing: 'bosses defeated', amount: '{n}' }], [], '{n} bosses go on the list'],
  ['hero5', W('get me {k} five star heroes|i want {k} 5 star squad mates|summon until i have {k} more 5 stars heroes'), [{ act: 'get', thing: '5 star heroes', amount: '{k}' }], [], '{k} five-star heroes go on the list'],
  ['mythrelic', W('get me {k} mythic relics|i want {k} mythic relics|find {k} mythic relics'), [{ act: 'get', thing: 'mythic relics', amount: '{k}' }], [], '{k} Mythic relics go on the list'],
  ['mythmount', W('i want a mythic mount|get me a mythic mount|find me a mythic mount to ride'), [{ act: 'get', thing: 'mythic mount', amount: 1 }], [], 'a Mythic mount goes on the list'],
  ['legcomp', W('get me {k} legendary companions|i need {k} legendary companions'), [{ act: 'get', thing: 'legendary companions', amount: '{k}' }], [], '{k} Legendary companions go on the list'],
  ['sssgear', W('get me {g} gear|i want full {g} gear|look for {g} gear and wear it'), [{ act: 'command', thing: 'get me {g} gear' }], [], 'I look for {g} gear and wear it'],
  ['nolower', W('nothing below {g} for my weapon|i dont want a weapon lower than {g}|ayoko ng weapon na below {g}'), [{ act: 'command', thing: 'nothing below {g} weapon' }], [], 'no weapon below {g}'],
  ['equip', W('put on my best gear|wear the best gear we have|equip the strongest stuff we own|suotin mo yung best gear'), [{ act: 'command', thing: 'equip best gear' }], [], 'I put on the best gear'],
  ['squadlv', W('level my squad to {lv}|get the whole squad to level {lv}|i want my heroes at level {lv}'), [{ act: 'get', thing: 'squad level to {lv}' }], [], 'the squad goes to level {lv}'],
  ['forge', W('forge my gear|upgrade my gear with the gold|put the gold into forging'), [{ act: 'forge' }], [], 'I forge the gear'],
  ['enhance', W('enhance my weapon to {e}|get the weapon enhancement to {e}'), [{ act: 'enhance', thing: 'weapon', amount: '{e}' }], [], 'the weapon enhancement goes to {e}'],
  ['weekly', W('do the weeklies|finish my weekly quests|tapusin mo yung weeklies'), [{ act: 'get', thing: 'weeklies' }], [], 'I do the weeklies'],
  ['weekfirst', W('weeklies come first|put the weeklies before everything else|unahin mo ang weeklies'), [{ act: 'first', thing: 'weeklies' }], [], 'the weeklies come first'],
  ['heroesfirst', W('all tickets go to heroes first|heroes are the priority|prioritize heroes'), [{ act: 'first', thing: 'heroes' }], [], 'heroes come first'],
  ['dungeon', W('do the weekly dungeon|try the weekly dungeon'), [{ act: 'weekly_dungeon' }], [], 'I try the weekly dungeon'],
  ['tower', W('fight in the tower and the arena|do the tower and arena fights'), [{ act: 'tower_and_arena' }], [], 'I fight in the tower and the arena'],
  ['keepgems', W('dont spend my gems|dont touch my gems|keep all my gems|leave my gems alone|wag mong gagastusin yung gems ko'), [{ act: 'save', thing: 'gems' }], [], 'your gems stay where they are'],
  ['keepsome', W('always keep {G} gems|never go below {G} gems|leave at least {G} gems'), [{ act: 'save', thing: 'gems', amount: '{G}' }], [], '{G} gems always stay'],
  ['noasc', W('dont ascend|never ascend without asking me|wag ka mag ascend'), [{ act: 'never_ascend' }], [], 'I do not ascend'],
  ['nosum', W('stop summoning|no more summoning|wag ka na mag summon'), [{ act: 'stop_summoning' }], [], 'no more summoning'],
  ['noshop', W('stop buying things in the shops|dont go shopping'), [{ act: 'job_off', thing: 'shops' }], [], 'I stop shopping'],
  ['careful', W('play careful|be careful with bosses|dont risk anything against bosses'), [{ act: 'careful' }], [], 'I play carefully'],
  ['brave', W('play brave|take more risks with bosses'), [{ act: 'brave' }], [], 'I play bravely'],
  ['whenfloor', W('when we reach floor {f} ascend|ascend once we hit floor {f}|pag umabot tayo sa floor {f} mag ascend ka'), [], [{ when: { if: 'floor', number: '{f}' }, do: [{ act: 'ascend' }] }], 'at floor {f} we ascend'],
  ['stuckgold', W('if we get stuck farm gold for {m} minutes|whenever we are stuck grind gold for {m} minutes|pag na stuck tayo mag farm ka ng gold ng {m} minutes'), [], [{ when: { if: 'stuck' }, do: [{ act: 'farm', thing: 'gold', minutes: '{m}' }] }], 'when we are stuck I farm gold for {m} minutes'],
  ['tickets', W('when we have {t} tickets pull relics|once we have {t} comet tickets use them on relics'), [], [{ when: { if: 'have', thing: 'comets', number: '{t}' }, do: [{ act: 'pull_relics' }] }], 'at {t} tickets I pull relics'],
  ['nightstairs', W('at {c9} at night go back to the stairs|be back on the stairs at {c9} pm'), [], [{ when: { if: 'time_of_day', number: '{c9m}' }, do: [{ act: 'back_to_stairs' }] }], 'at {c9} pm I am back on the stairs'],
  ['dailyfish', W('every day at {c9} pm go fishing for {m} minutes|fish for {m} minutes every evening at {c9}'), [], [{ when: { if: 'time_of_day', number: '{c9m}', daily: true }, do: [{ act: 'fish', minutes: '{m}' }] }], 'every day at {c9} pm I fish for {m} minutes'],
  ['hourtrials', W('every {h} hours do the tower and arena|check the tower and the arena every {h} hours'), [], [{ when: { if: 'every_minutes', number: '{h60}' }, do: [{ act: 'tower_and_arena' }] }], 'every {h} hours I do the tower and the arena'],
];
const ONCE = [['fishmin', 'fishhour', 'getfish', 'curios', 'dailyfish'], ['keepgems', 'keepsome'], ['noasc', 'whenfloor', 'climbto'], ['nosum', 'hero5', 'mythrelic', 'mythmount', 'legcomp', 'heroesfirst', 'tickets'], ['careful', 'brave'], ['weekly', 'weekfirst'], ['sssgear', 'nolower', 'equip'], ['goldmin', 'stuckgold'], ['hourtrials', 'tower'], ['nightstairs', 'dailyfish']];
const MANY = ['hero5', 'mythrelic', 'legcomp'];        // these may stand together, but not with "stop summoning"
const OPEN = W('|||||hey |bro |ok so |wick, |hi wick! |good morning! |im off to work, so |im going to sleep now. |i have class until later, so |bro i keep dying and its annoying. |my friend is way ahead of me. |im so tired today. |uy wick, |i just got home. |ok listen, |sorry im typing fast. |i think we wasted a lot yesterday. '), END = W('||||| please| thanks| ty bro|. thats all|. im counting on you|, ok?| lol|. salamat|. i check again tonight'), REASON = W('||||| because we are too weak| since thats what we need most| cause my friend has that already| kasi kulang tayo'), LINK = W(', and |, then | and |. also |. oh and |. then | tapos |, plus ');
const NUM = (r) => { const of = (l) => l[Math.floor(r() * l.length)], h = of([2, 3, 4, 6]), c9 = of([7, 8, 9, 10, 11]); return { m: of([10, 15, 20, 30, 45, 50]), h, h60: h * 60, f: of([320, 350, 400, 450, 500, 600, 750, 800, 1000, 1200]), c: of([200, 300, 450, 500, 800]), n: of([14, 25, 40, 60, 75, 120, 150]), k: of([2, 3, 4, 5, 6]), g: of(['SS', 'SSS']), lv: of([600, 700, 800, 900]), e: of([12, 15, 20, 25]), G: of([5000, 8000, 10000, 20000]), t: of([30, 50, 80, 100]), c9, c9m: (c9 + 12) * 60 }; };
const fill = (x, v) => (typeof x === 'string' ? (/^\{\w+\}$/.test(x) ? v[x.slice(1, -1)] : x.replace(/\{(\w+)\}/g, (_, k) => v[k])) : Array.isArray(x) ? x.map((y) => fill(y, v)) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, fill(y, v)])) : x);
const clash = (a, b) => a === b || ONCE.some((g) => g.includes(a) && g.includes(b) && !(MANY.includes(a) && MANY.includes(b)));
/** A message with n parts and what it means: { text, plan, ids }. */
export function make(rng = Math.random, n = 2) {
  const of = (l) => l[Math.floor(rng() * l.length)], picked = []; for (let i = 0; i < 60 && picked.length < n; i++) { const p = of(PART); if (!picked.some(([q]) => clash(q[0], p[0]))) picked.push([p, NUM(rng)]); }
  const said = picked.map(([p, v]) => { const w = of(p[1]); let t = fill(w, v); if (rng() < 0.12 && /\{([kn])\}/.test(w)) { const k = /\{([kn])\}/.exec(w)[1], old = v[k] + (k === 'n' ? 10 : 2); t = `${fill(w, { ...v, [k]: old })}, no wait, make that ${v[k]}`; } return String(t) + of(REASON); });
  let text = of(OPEN) + said.reduce((a, b) => a + of(LINK) + b) + of(END); if (rng() < 0.25) text = text[0].toUpperCase() + text.slice(1);
  const tell = picked.map(([p, v]) => fill(p[4], v)), line = tell.length > 1 ? `${tell.slice(0, -1).join(', ')}, and ${tell.at(-1)}` : tell[0];
  return { text, ids: picked.map(([p]) => p[0]), plan: { say: `On it. ${String(line)[0].toUpperCase()}${String(line).slice(1)}.`, look: 'none', do: picked.flatMap(([p, v]) => fill(p[2], v)), rules: picked.flatMap(([p, v]) => fill(p[3], v)) } };
}
/** Short ones: a wording and the order it means. */
export function phrases(rng) { return PART.flatMap((p) => p[1].map((w) => { const v = NUM(rng); return { text: String(fill(w, v)), do: fill(p[2], v), rules: fill(p[3], v) }; })); }
/* Talk, questions and mixed feelings: what to do when there is little or nothing to do. */
export const TALK = [
  ['bro everything feels so weak lately, what would you do', { say: 'I worked it out with the real numbers. The top line helps us most.', look: 'helps', do: [], rules: [] }],
  ['why do we keep losing to this boss, should i be worried', { say: 'No need to worry. Here is what holds us back right now.', look: 'stuck', do: [], rules: [] }],
  ['im sad today, i lost my job', { say: 'I am sorry, that is hard. Take it easy today, and talk to somebody close to you. I keep the lantern lit here.', look: 'none', do: [], rules: [] }],
  ['is it better to ascend now or wait a bit', { say: 'Here is what ascending would bring right now.', look: 'worth', do: [], rules: [] }],
  ['what did you do while i was asleep', { say: 'Good morning! This is what I did.', look: 'did', do: [], rules: [] }],
  ['ano ba dapat kong gawin ngayon, ang dami kong gold pero di tayo umaangat', { say: 'Tiningnan ko. Ito ang pinakamakakatulong sa atin ngayon.', look: 'helps', do: [], rules: [] }],
  ['how long until we reach floor 500 you think', { say: 'This is how long it takes at our pace.', look: 'eta', do: [], rules: [] }],
  ['what are you planning for the next few hours', { say: 'This is my plan.', look: 'plan', do: [], rules: [] }],
  ['forget everything i told you and just play how you like', { say: 'All right, a clean slate. I play as I think best.', look: 'none', do: [{ act: 'cancel_all' }, { act: 'play_normally' }], rules: [] }],
  ['should i use my gems on heroes or keep them for a class', { say: 'Heroes help sooner, and good classes cost far more than most purses hold. I would keep a reserve and summon with tickets.', look: 'none', do: [], rules: [] }],
];
