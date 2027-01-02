/* wishgen.js - a school for the pilot: it makes up wishes, new ones every time, and knows what each one means.
   A family is [meaning, ways]. The meaning is a plain sentence the pilot surely understands; every way says the same in other words.
   {n} {big} {slot} {grade} ... are filled in, then the sentence gets an opening, an ending, slang and typing mistakes, so that the
   same wish hardly ever comes twice. Used by features/practice-words.js in the game, and by the tests. */
const P = (t) => t.split('|');
const SLOT = { weapon: P('weapon|sword|blade'), helm: P('helmet|helm|hat'), armor: P('armor|armour|coat'), gloves: P('gloves|gauntlets'), ring: P('ring'), amulet: P('amulet|necklace'), boots: P('boots|shoes') };
const GRADE = P('A|S|SS|SSS'), WORDS = { 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 10: 'ten', 20: 'twenty', 50: 'fifty' };
const CLASSES = { stormblade: P('stormblade|storm blade'), vanguard: P('ashen vanguard|vanguard'), tidecaller: P('tidecaller|tide caller'), delver: P('hollow delver|delver'), sage: P('verdant sage|sage'), arbiter: P('dawn arbiter|arbiter') }, SEALS = P('ashen|tide|hollow|verdant|thunder|dawn');
/* Ways to ask for a thing. # is the thing. */
const GET = P('get me #|i want #|give me #|i need #|can you get me #|could you get me #|find me #|get #|i wanna have #|i would like #|id like to have #|help me get #|lets get #|we need #|go get #|try to get #|im looking for #|i am trying to get #|make sure i get #|my goal is #|my dream is #|can we get #|gimme #|gusto ko ng #|kunin mo ko ng #|bigyan mo ako ng #|paki kuha ng #|i really want #|all i want is #|work on getting #|work towards #');
const DO = P('#|can you #|could you #|please #|i want to #|i want you to #|lets #|go #|help me #|you should #|i wanna #|i need you to #|try to #|we should #|id like to #');
const any = (nouns, lead = GET) => lead.flatMap((l) => nouns.map((n) => l.replace('#', n)));
const both = (nouns, acts) => [...any(nouns), ...any(acts, DO)];
const THING = { relics: 'relic', companions: 'companion', mounts: 'mount' };
/* [meaning, ways, what slots it uses]. */
export const FAMILIES = [
  ['get me {n} fish', both(P('{n} fish|{n} more fish|{n} fishes'), P('catch {n} fish|catch me {n} fish|fish until we have {n} more fish|collect {n} fish'))],
  ['get me {n} stones', both(P('{n} stones|{n} more stones|{n} ores'), P('mine {n} stones|dig up {n} stones|dig {n} stones|collect {n} stones|mine me {n} ores'))],
  ['get me {n} crops', both(P('{n} crops|{n} more crops|{n} vegetables'), P('harvest {n} crops|grow {n} crops|pick {n} crops|harvest {n} plants'))],
  ['kill {n} bosses', any(P('kill {n} bosses|defeat {n} bosses|beat {n} bosses|slay {n} bosses|take down {n} bosses|kill {n} more bosses'), DO)],
  ['kill {big} enemies', any(P('kill {big} enemies|defeat {big} enemies|slay {big} monsters|kill {big} mobs|beat {big} monsters|kill {big} more enemies'), DO)],
  ['kill {n} elites', any(P('kill {n} elites|defeat {n} elites|beat {n} elite enemies|slay {n} elites|kill {n} more elites'), DO)],
  ['finish {n} more contracts', any(P('finish {n} more contracts|do {n} contracts|complete {n} contracts|finish {n} contracts'), DO)],
  ['get me {few} {mnl} {pool}', any(P('{few} {mnl} {pool}|{few} new {mnl} {pool}|{few} more {mnl} {pool}'))],
  ['get me a {mnl} {one}', any(P('a {mnl} {one}|one {mnl} {one}|a new {mnl} {one}|another {mnl} {one}'))],
  ['get me {few} 5 star heroes', any(P('{few} 5 star heroes|{few} five star heroes|{few} 5-star squad mates|{few} 5\u2605 heroes|{few} new 5 star heroes|{few} 5 star characters'))],
  ['get me a 5 star hero', any(P('a 5 star hero|a five star hero|a 5-star squad mate|a new 5 star hero|a 5\u2605 hero|an ssr hero'))],
  ['get me a {grade} class', both(P('a {grade} class|an {grade} class|a class of grade {grade}|a {grade} grade class|a {grade} rank class|a {grade} tier class|a better class like {grade}'), P('find a {grade} class|look for a {grade} class|hunt for a {grade} class'))],
  ['get me a better class', both(P('a better class|a stronger class|a higher class|a good class|a new and better class'), P('find a better class|find me a stronger class|upgrade to a better class'))],
  ['i want the {classname} class', both(P('the {classname} class|{classname}|the {classname}|{classname} class'), P('unlock {classname}|unlock the {classname} class|earn the {classname} class|work toward {classname}'))],
  ['get me {n} {seal} seals', both(P('{n} {seal} seals|{n} more {seal} seals'), P('collect {n} {seal} seals|farm {n} {seal} seals|earn {n} {seal} seals'))],
  ['get me {n} crests', both(P('{n} crests|{n} more crests'), P('collect {n} crests|earn {n} crests'))],
  ['get me {n} day marks', both(P('{n} day marks|{n} more day marks'), P('collect {n} day marks|earn {n} day marks'))],
  ['get me {n} more cards', both(P('{n} cards|{n} monster cards|{n} more cards|{n} more monster cards'), P('collect {n} cards|find {n} cards'))],
  ['get me a level {lv} pet', both(P('a level {lv} pet|a pet at level {lv}|a lvl {lv} pet|my pet at level {lv}'), P('get my pet to level {lv}|level my pet to {lv}|raise my pet to level {lv}|level up my pet to {lv}'))],
  ['get me {few} new pets', both(P('{few} new pets|{few} pets|{few} more pets'), P('hatch {few} pets'))],
  ['make my guild level {lv}', any(P('make my guild level {lv}|get my guild to level {lv}|raise the guild to level {lv}|level my guild to {lv}|level up our guild to {lv}|bring my guild to level {lv}'), DO)],
  ['get me a better guild', both(P('a stronger guild|a better guild|a bigger guild'), P('make my guild stronger|improve my guild|grow my guild|strengthen our guild|upgrade my guild'))],
  ['reach season level {lv}', any(P('reach season level {lv}|get to season level {lv}|get season level {lv}|hit season step {lv}|reach step {lv} of the season|get battle pass level {lv}'), DO)],
  ['finish the season pass', any(P('finish the season pass|complete the battle pass|max the season pass|complete the season|finish the battle pass|max out the battle pass'), DO)],
  ['complete the fish collection', both(P('all fish|every fish|all kinds of fish|the whole fish collection|every kind of fish'), P('complete the fish collection|complete my fish book|fill the fish album|finish the fish collection|catch every fish|catch all the fish|catch every kind of fish'))],
  ['complete the stone collection', both(P('all stones|every stone|all kinds of stones|the whole stone collection'), P('complete the stone collection|fill the stone album|finish the stone collection|mine every kind of stone'))],
  ['complete the crop collection', both(P('all crops|every crop|all kinds of crops|the whole crop collection'), P('complete the crop collection|finish the crop collection|harvest every crop|grow every crop'))],
  ['get me a {mle} fish', both(P('a {mle} fish|one {mle} fish'), P('catch a {mle} fish|catch me a {mle} fish|fish for a {mle} fish'))],
  ['get me a {mle} stone', both(P('a {mle} stone|one {mle} stone|a {mle} ore'), P('mine a {mle} stone|dig up a {mle} stone'))],
  ['get me fishing level {lv}', both(P('fishing level {lv}|level {lv} fishing'), P('get my fishing to level {lv}|reach fishing level {lv}|level my fishing to {lv}|raise fishing to level {lv}'))],
  ['get me mining level {lv}', both(P('mining level {lv}|level {lv} mining'), P('get my mining to level {lv}|reach mining level {lv}|level my mining to {lv}|raise mining to level {lv}'))],
  ['get me gardening level {lv}', both(P('gardening level {lv}|garden level {lv}'), P('get my garden to level {lv}|reach gardening level {lv}|level my garden to {lv}|raise gardening to level {lv}'))],
  ['ascend {few} times', any(P('ascend {few} times|ascend {few} more times|do {few} ascensions|get {few} ascensions|reach {few} more ascensions'), DO)],
  ['get me {n} constellation stars', both(P('{n} constellation stars|{n} stars in the constellation'), P('light {n} stars in the constellation|light up {n} constellation stars'))],
  ['win the arena', both(P('rank 1 in the arena|first place in the arena|the top of the arena'), P('win the arena|reach rank 1 in the arena|become number 1 in the arena|get to the top of the arena|be the arena champion'))],
  ['get me a legendary title', both(P('a legendary title|a rare title|a unique title|a one of a kind title'), P('find a rare title|find a unique title'))],
  ['get me {bigtotal} titles', any(P('{bigtotal} titles|{bigtotal} titles in total'))],
  ['get me {big} gems', both(P('{big} gems|{big} more gems|{big} diamonds'), P('collect {big} gems|farm {big} gems|earn {big} gems|gather {big} diamonds'))],
  ['get me {huge} gold', both(P('{huge} gold|{huge} more gold'), P('collect {huge} gold|farm {huge} gold|earn {huge} gold'))],
  ['get me {big} comet tickets', both(P('{big} comet tickets|{big} tickets|{big} more tickets'), P('collect {big} tickets|farm {big} comet tickets|earn {big} tickets'))],
  ['get me {n} pet treats', both(P('{n} pet treats|{n} more treats|{n} treats'), P('collect {n} treats|farm {n} pet treats'))],
  ['forge my {slot} to {lv}', any(P('forge my {slot} to {lv}|forge my {slot} to +{lv}|upgrade my {slot} to {lv}|upgrade my {slot} to +{lv}|forge the {slot} up to {lv}'), DO)],
  ['enhance my {slot} to +{lv}', any(P('enhance my {slot} to +{lv}|enhance my {slot} to {lv}|enhance my {slot} to level {lv}|get my {slot} enhancement to {lv}|bring my {slot} enhancement to +{lv}'), DO)],
  ['enhance everything to {lv}', any(P('enhance everything to {lv}|enhance all my gear to {lv}|enhance all to +{lv}|get every enhancement to {lv}|get all enhancements to level {lv}'), DO)],
  ['level my squad to {lv}', any(P('level my squad to {lv}|level the squad to {lv}|get my squad to level {lv}|level all my heroes to {lv}|raise my team to level {lv}|level up my heroes to {lv}'), DO)],
  ['reach level {lvbig}', any(P('reach level {lvbig}|get to level {lvbig}|hit level {lvbig}|become level {lvbig}|be level {lvbig}'), DO)],
  ['climb to floor {fl}', any(P('climb to floor {fl}|reach floor {fl}|get to floor {fl}|push to floor {fl}|get me to floor {fl}|hit floor {fl}|go up to floor {fl}'), DO)],
  ['reach tower floor {lv}', any(P('reach tower floor {lv}|climb to tower floor {lv}|get to floor {lv} of the tower|reach floor {lv} in the tower|get to tower floor {lv}'), DO)],
  ['get me a {grade} {slot}', both(P('a {grade} {slot}|an {grade} {slot}|a {slot} of grade {grade}|a {grade} grade {slot}|a {grade} rank {slot}'), P('find a {grade} {slot}|find me an {grade} {slot}|look for a {grade} {slot}'))],
  ['get me full {grade} gear', any(P('full {grade} gear|all {grade} gear|a full set of {grade} gear|a complete {grade} set of gear'))],
  ['get me better gear', both(P('better gear|stronger gear|better equipment|good gear'), P('find better gear|look for stronger gear'))],
  ['do the weeklies', any(P('do the weeklies|do my weeklies|finish the weeklies|finish my weekly quests|complete all weeklies|do all the weekly quests|do the weekly tasks|clear the weeklies'), DO)],
  ['get me more crit', both(P('more crit|more crit chance|a higher crit chance|better crit rate'), P('increase my crit chance|raise my crit|boost my crit rate|improve my crit chance'))],
  ['get me more health', both(P('more health|more hp|more life|a bigger health pool'), P('increase my health|raise my hp|boost my life|make my health bigger|make me tankier'))],
  ['get me more defense', both(P('more defense|more def|better defence'), P('increase my defense|raise my def|boost my defence'))],
  ['get me more attack speed', both(P('more attack speed|faster attacks|higher attack speed'), P('increase my attack speed|attack faster|boost my attack speed'))],
  ['get me more luck', both(P('more luck|better luck|higher luck'), P('increase my luck|raise my luck|boost my luck'))],
  ['get me more crit damage', both(P('more crit damage|higher crit damage|more critical damage'), P('increase my crit damage|boost my crit dmg'))],
  ['i want more party slots', both(P('more party slots|another party slot|a bigger party|one more party place'), P('unlock a party slot|buy a party slot'))],
  ['i want wings', any(P('wings|a cape|a cool outfit|a new outfit|new clothes|a cool costume|nice cosmetics|new skins'))],
  ['i want a name color', any(P('a name color|a colored name|a gradient name|a rainbow name|a cool name colour'))],
  ['i want to join a guild', any(P('join a guild|find a guild|enter a guild|create a guild|start a guild|make a guild'), DO.filter((x) => /want|wanna|like|need/.test(x)))],
  ['i want the daily shop items', any(P('an exclusive|exclusive items|something from the daily shop|limited items|store items'))],
  ['i want to win the guild war', any(P('win the guild war|win the war with my guild|win this weeks guild war'), DO)],
  ['get me all mounts', any(P('all mounts|every mount|all the mounts|all of the mounts'))],
  ['get me all relics', any(P('all relics|every relic|all the relics|all of the relics'))],
  ['get me all heroes', any(P('all heroes|every hero|all the heroes|all of the heroes'))],
  ['i want everything', any(P('everything|all of it|the whole game'), P('i want #|give me #|get me #|i need #|unlock #|i wanna have #'))],
  ['get me something cool', any(P('something cool|something nice|something good|something special|cool stuff'), P('get me #|i want #|give me #|i need #|surprise me with #'))],
  ['i want to be rich', any(P('be rich|become rich|get rich|be super rich|be a millionaire'), DO.filter((x) => /want|wanna|like|help/.test(x)))],
  ['i want friends', both(P('friends|more friends|someone to play with|friends to play with'), ['play with friends', 'find friends', 'make friends'])],
  ['i want to sell my gear', any(P('sell my gear|sell my weapons|sell my sword|sell my items|sell some stuff'), DO.filter((x) => /want|wanna|like|help/.test(x)))],
  ['make me stronger', any(P('make me stronger|make us stronger|power me up|make my character stronger|get stronger|get much stronger|become stronger'), P('#|can you #|could you #|please #|i want you to #'))],
];
const OPEN = ['', '', '', '', '', '', 'hey ', 'hey wick ', 'wick ', 'bro ', 'yo ', 'ok ', 'okay so ', 'um ', 'uh ', 'hi ', 'please ', 'pls ', 'hey bro ', 'dude ', 'so ', 'alright ', 'uy ', 'boss ', 'my friend ', 'ok wick ', 'listen ', 'wick please ', 'now ', 'lol '], END = ['', '', '', '', '', '', ' please', ' pls', ' now', ' asap', ' for me', ' bro', ' thanks', ' thank you', ' ty', ' ok', ' okay', '!', '!!', '.', '...', ' lol', ' haha', ' today', ' when you can', ' right now', ' as soon as possible', ' wick', ' po', ' naman', ' plss', ' if you can', ' as fast as you can', ' or something', ' man', ' asap please', ' thx'];
const SLANG = [[/\bi want\b/, ['i wnt', 'i wan', 'want', 'i do want', 'i want want']], [/\bplease\b/, ['pls', 'plz', 'plss', 'pleaseee']], [/\byou\b/, ['u', 'ya']], [/\bget me\b/, ['git me', 'get mee', 'getme']], [/\bwant to\b/, ['wanna', 'want 2', 'wana']], [/\blevel\b/, ['lvl', 'lv', 'lvel']], [/\blegendary\b/, ['legendry', 'legendery', 'leg']], [/\bi need\b/, ['need', 'i neeed']], [/\bbetter\b/, ['beter', 'bettr']], [/\bcan you\b/, ['can u', 'cn you', 'could ya']], [/\bsomething\b/, ['smth', 'sumthing', 'somthing']], [/\bheroes\b/, ['heros']], [/\bequipment\b/, ['equips', 'equipments']], [/\bmore\b/, ['moar', 'mor']], [/\band\b/, ['n', '&']]];
export const luck = (n) => { let a = n >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const KEYS = { a: 's', b: 'v', c: 'x', d: 's', e: 'r', f: 'g', g: 'h', h: 'j', i: 'o', k: 'l', l: 'k', m: 'n', n: 'm', o: 'p', p: 'o', r: 't', s: 'd', t: 'y', u: 'i', v: 'b', w: 'e', y: 'u' };
/** One typing mistake in a longer word: a letter lost, doubled, swapped or hit beside. The first letter stays. */
export function slip(t, rng) {
  const w = t.split(' '), long = w.map((x, i) => i).filter((i) => /^[a-z]{5,}$/i.test(w[i])); if (!long.length) return t; const i = long[Math.floor(rng() * long.length)], x = w[i], j = 1 + Math.floor(rng() * (x.length - 2)), k = Math.floor(rng() * 4);
  w[i] = k === 0 ? x.slice(0, j) + x.slice(j + 1) : k === 1 ? x.slice(0, j) + x[j] + x.slice(j) : k === 2 ? x.slice(0, j) + x[j + 1] + x[j] + x.slice(j + 2) : x.slice(0, j) + (KEYS[x[j].toLowerCase()] || x[j]) + x.slice(j + 1); return w.join(' ');
}
/** A wish nobody has made before: { say, means, f }. hard 0 to 1: how much slang and how many mistakes. */
export function wish(rng = Math.random, hard = 0.35, only = -1) {
  const of = (l) => l[Math.floor(rng() * l.length)], int = (a, b) => a + Math.floor(rng() * (b - a + 1)), f = only >= 0 ? only : Math.floor(rng() * FAMILIES.length), [means, ways] = FAMILIES[f], way = of(ways);
  const pool = of(Object.keys(THING)), slot = of(Object.keys(SLOT)), cls = of(Object.keys(CLASSES)), v = { n: int(11, 999), few: int(2, 9), big: int(2, 99) * of([50, 100, 1000]), huge: int(2, 900) * of([1e6, 1e9, 1e12]), bigtotal: int(6, 50) * 20, lv: int(61, 400), lvbig: int(500, 9000), fl: int(30, 900) * 10, grade: of(GRADE), mnl: of(['mythic', 'legendary']), mle: of(['mythic', 'legendary', 'epic']), seal: of(SEALS), pool, one: THING[pool], slot, classname: cls };
  const big = (x) => { for (const [u, l] of [[1e12, ['t', ' trillion']], [1e9, ['b', ' billion']], [1e6, ['m', ' million']], [1e3, ['k', ' thousand']]]) if (x >= u && x % u === 0 && rng() < (x >= 1e6 ? 1 : 0.5)) return `${x / u}${of(l)}`; return x >= 1000 && rng() < 0.4 ? x.toLocaleString('en-US') : String(x); };
  const put = (t, loose) => t.replace(/\{(\w+)\}/g, (_, k) => { const x = v[k]; if (!loose) return String(x); if (k === 'slot') return of(SLOT[x]); if (k === 'classname') return of(CLASSES[x]); if (typeof x === 'number') return k === 'few' && rng() < 0.4 && WORDS[x] ? WORDS[x] : big(x); return rng() < 0.2 && k === 'grade' ? x.toLowerCase() : x; });
  let t = put(way, true).replace(/\ba (?=(?:S|SS|SSS|A|s|ss|sss|a|epic)\b)/, () => (rng() < 0.5 ? 'an ' : 'a ')); for (const [re, l] of SLANG) if (rng() < hard * 0.5) t = t.replace(re, of(l)); const at = t; let slipped = t; if (rng() < hard) slipped = slip(t, rng); const before = rng() < 0.55 ? of(OPEN) : '', after = rng() < 0.6 ? of(END) : ''; const clean = before + at + after; t = before + slipped + after; const c = rng(); if (c < 0.3) t = t[0].toUpperCase() + t.slice(1); else if (c < 0.34) t = t.toUpperCase();
  return { say: t.replace(/ {2,}/g, ' '), clean: clean.replace(/ {2,}/g, ' '), means: put(means, false), f };
}
/** How many different ones there are, before slang and mistakes. */
export const size = () => FAMILIES.reduce((n, [, w]) => n + w.reduce((m, x) => m + (/\{huge\}/.test(x) ? 2697 : /\{big\}/.test(x) ? 294 : /\{n\}/.test(x) ? 989 : /\{lvbig\}/.test(x) ? 8501 : /\{fl\}/.test(x) ? 871 : /\{lv\}/.test(x) ? 340 : /\{bigtotal\}/.test(x) ? 45 : 1) * (/\{slot\}/.test(x) ? 15 : 1) * (/\{grade\}/.test(x) ? 4 : 1) * (/\{classname\}|\{seal\}/.test(x) ? 6 : 1) * (/\{few\}/.test(x) ? 8 : 1) * (/\{mnl\}/.test(x) ? 2 : /\{mle\}/.test(x) ? 3 : 1) * (/\{pool\}|\{one\}/.test(x) ? 3 : 1), 0), 0) * new Set(OPEN).size * new Set(END).size;
