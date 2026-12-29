/* people.js - imaginary fellow adventurers, what they say, and the places to meet them.
   Everyone is grown from a seed, so there is no end to who you can run into. */
import { ELEMENT_KEYS } from './balance.js';
import { seeded } from './bosses.js';
import { classFor } from './classes.js';
import { personLook } from './cosmetics.js';

export const PARTY = {
  size: 3, seat: 3000, seatGrowth: 2, rate: 0.2, perLetter: 1.2, neutral: 4,   // damage per second as a share of your attack, scaled by grade
  bondSeconds: 300, bondBonus: 0.04,                // bond n needs 300 * n^2 seconds together; +4% each
  meetChance: 0.07, meetMinutes: 10, friends: 60,
  refreshMinutes: 20, tavern: 4, square: 3,
  drinkKills: 25, hireMarks: 15,
};
export const REST = { per: 3, spring: 6, cap: 120, bonus: 1.5 };   // minutes of "rested" per minute in town; gold and experience x1.5

/** Three to begin with, and as many more as you buy. Each extra place costs twice the last one. */
export const partySize = (s) => PARTY.size + (s.seats || 0);
export const seatPrice = (s) => PARTY.seat * PARTY.seatGrowth ** (s.seats || 0);

/* ---------- Places ---------- */
export const PLACES = {
  tavern: { name: 'Tavern',       blurb: 'Fire, stew and strangers. The best place to find party members.' },
  square: { name: 'Town Square',  blurb: 'Adventurers pass through all day. The guild desk can hire one for you.' },
  market: { name: 'Night Market', blurb: 'Street food that works better than it should.' },
  spring: { name: 'Hot Spring',   blurb: 'You rest twice as fast, and party bonds grow quicker.' },
  shrine: { name: 'Hill Shrine',  blurb: 'Draw a fortune. Good ones come true for a while.' },
  house:  { name: 'Guild House',  blurb: 'Your own hall. Call meetings and plan raids from the Guild tab.' },
  harbor: { name: 'Harbor',       blurb: 'Fishing mode: just you, the water and what bites.' },
  farm:   { name: 'Garden',       blurb: 'Farming mode: plant, wait, and let world events mutate your crops.' },
  mine:   { name: 'Old Mine',     blurb: 'Mining mode: one shaft, and it never ends.' },
};
export const PLACE_KEYS = Object.keys(PLACES);
const C1 = ['Low', 'Amber', 'Fennel', 'Hollow', 'Bell', 'Thistle', 'Copper', 'Sable', 'Mist', 'Harrow', 'Quince', 'Ever', 'Salt', 'Dusk', 'Wren', 'Marrow'];
const C2 = ['lantern', 'ford', 'haven', 'wick', 'mere', 'gate', 'hollow', 'stead', 'barrow', 'port', 'reach', 'mill'];
/** Every ten floors has its own town. */
export const cityOf = (floor) => { const n = Math.floor((floor - 1) / 10), r = seeded(n + 77001); return C1[Math.floor(r() * C1.length)] + C2[Math.floor(r() * C2.length)]; };

export const FOODS = [
  ['Grilled squid skewer', 'might'], ['Honey dumplings', 'fortune'], ['Pepper noodles', 'quick'], ['Stone-oven bun', 'stone'], ['Clover ice', 'clover'],
  ['Scholar\u2019s tea', 'insight'], ['Bone broth for pets', 'pack'], ['Glass-chili crisps', 'keen'], ['Giant\u2019s toe pie', 'bane'], ['Blue-flame marshmallow', 'wild'],
];
export const FORTUNES = [
  [0.08, 'Great misfortune', 'Tie the paper to the pine and try not to think about it.', null], [0.27, 'Small blessing', 'A door you forgot will open.', 0.5],
  [0.4, 'Blessing', 'What you carry is lighter than it was.', 1], [0.19, 'Great blessing', 'Walk first. The road will hurry to catch up.', 2], [0.06, 'Impossible blessing', 'The bell rang before anyone touched it.', 5],
];
export const CATCHES = [
  [30, 'a silver minnow', 'gold', 15], [22, 'a fat river perch', 'gold', 40], [14, 'an old boot full of dust', 'dust', 20], [10, 'a bottle with gems in it', 'gems', 6], [8, 'a very offended crab', 'gold', 60],
  [7, 'a barnacled key', 'keys', 1], [5, 'a small brass bell', 'chimes', 1], [3, 'a chest that was not locked', 'gems', 60], [1, 'the moon\u2019s reflection. You put it back, and it paid you', 'gems', 250],
];

/* ---------- People ---------- */
const NAMES = ['Kaede', 'Rin', 'Aldric', 'Mirelle', 'Tovan', 'Yuzu', 'Sable', 'Ikar', 'Noemi', 'Haru', 'Petra', 'Lysand', 'Oriel', 'Bram', 'Suzu', 'Caspian', 'Fenna', 'Joss', 'Ayame', 'Dorrin', 'Elke', 'Taro', 'Vesper', 'Wystan', 'Maren', 'Kojiro', 'Isolde', 'Renzo', 'Hana', 'Garrick', 'Liora', 'Shiro', 'Odette', 'Pim', 'Rook', 'Tamsin', 'Akio', 'Bellamy', 'Nerys', 'Souta', 'Ingrid', 'Quill', 'Mio', 'Corin', 'Thea', 'Jun', 'Saffron', 'Ulric', 'Emi', 'Dacre'];
const H1 = ['noodle', 'sleepy', 'moon', 'soup', 'critical', 'tiny', 'grumpy', 'velvet', 'lost', 'spicy', 'pixel', 'cloud', 'rusty', 'extra', 'quiet', 'mango'];
const H2 = ['knight', 'mage', 'goblin', 'hero', 'cat', 'healer', 'wizard', 'bandit', 'potato', 'ronin', 'duck', 'paladin', 'ghost', 'main', 'archer', 'witch'];
export const ROLES = {
  vanguard: { name: 'Vanguard', text: 'life and defense', fx: { hpPct: 14, defPct: 18 } },
  striker:  { name: 'Striker',  text: 'attack',           fx: { atkPct: 14 } },
  healer:   { name: 'Healer',   text: 'life per second',  fx: { regen: 1 } },
  scout:    { name: 'Scout',    text: 'gold and luck',    fx: { gold: 25, luck: 14 } },
  sage:     { name: 'Sage',     text: 'experience and elemental damage', fx: { xp: 20, elem: 12 } },
};
export const MOODS = {
  cheerful: {
    greet: ['Hey! You look like someone who picks fights with staircases.', 'Sit, sit! I ordered too much stew. Again.'], talk: ['My sword has a name. It is Gerald. Do not laugh, Gerald can tell.', 'I came for the treasure. I stayed because nobody told me I could leave.'],
    refuse: ['Aw, I barely know you! Buy me a drink first?', 'Maybe! Ask me again when we are friends.'], join: ['Yes! Party! Let me get my boots!', 'I thought you would never ask!'],
    idle: ['Are we nearly at the bottom?', 'I counted the stairs. Then I lost count. Then I made one up.', 'This is the best part of my week.'], boss: ['Big one! Big one!', 'I call the left half!'], win: ['We did it! High five! No? Later?', 'That was so cool. Did you see me?'], lose: ['Ow. Again?', 'We almost had it!'], loot: ['Ooh, shiny!', 'Finders keepers! You found it, so, you keep.'], rest: ['Best. Break. Ever.', 'If anyone needs me, I am a puddle.'],
  },
  gloomy: {
    greet: ['Oh. A person.', 'That seat is taken. By dread. But you can share.'], talk: ['I had a dream about stairs. They were going up. Horrible.', 'My last party is fine. They just like each other more than me.'],
    refuse: ['You would only be disappointed.', 'We have spoken for a minute. I need at least a season.'], join: ['Fine. But I am bringing my own shadows.', 'All right. It was going to rain here anyway.'],
    idle: ['Something is following us. Probably consequences.', 'It is quiet. I hate that I like it.', 'Do not mind me. I am brooding.'], boss: ['Of course it is huge.', 'This is how the song ends, isn\u2019t it.'], win: ['We lived. Unexpected.', 'I had a speech ready for losing.'], lose: ['There it is.', 'I would say I told you so, but I am lying down.'], loot: ['Things. How nice. We will die with things.', 'That is actually... quite good.'], rest: ['This is pleasant. I do not trust it.', 'Wake me when it is dark. Darker.'],
  },
  boastful: {
    greet: ['You may have heard of me. No? You will.', 'Ah, a fan. Do not be shy.'], talk: ['I once beat a dragon at cards. It sulked for a century.', 'They named a sandwich after me here. It is mostly crust, but bold.'],
    refuse: ['My calendar is full of legend. Impress me first.', 'I do not join parties. Parties audition.'], join: ['Finally, you have made one good decision.', 'Very well. Try to keep up, and take notes.'],
    idle: ['I could do this blindfolded. I have. I fell down a lot.', 'That last hit? All wrist.', 'Someone should be painting this.'], boss: ['Stand back. Actually, stand where you can see.', 'Is that all? They usually send two.'], win: ['Flawless. Mostly mine.', 'You helped! Slightly!'], lose: ['A tactical nap.', 'I was testing the floor. It holds.'], loot: ['It will match my statue.', 'Beneath me. You take it.'], rest: ['Even the steam is admiring me.', 'Heroes must marinate.'],
  },
  sleepy: {
    greet: ['Mm? Oh. Hello. Is it Thursday?', 'Five more minutes. Then introductions.'], talk: ['I fight best when nobody wakes me up for it.', 'I know nine kinds of blanket.'],
    refuse: ['Ask me after my nap. And the nap after that.', 'That sounds like walking.'], join: ['Okay. But someone has to carry my pillow.', 'Sure. I can sleep on stairs.'],
    idle: ['Zzz... left foot... zzz... right foot...', 'Is this a dream? It has a lot of stairs.', 'Wake me if it bites.'], boss: ['Too loud. Make it stop.', 'I will hit it if it lets me lie down.'], win: ['Good. Bedtime.', 'Did we win? I closed my eyes for the hard part.'], lose: ['Finally, lying down.', 'The floor is surprisingly comfy.'], loot: ['Is it soft?', 'Put it with the others. Quietly.'], rest: ['I have never been so awake. Goodnight.', 'This is my home now.'],
  },
  polite: {
    greet: ['Good evening. May I say, that is a splendid lantern.', 'Pardon me. Is this your stool? Please, I insist.'], talk: ['I always apologise before the second swing. Never the first.', 'My mother believes I am an accountant. Do keep it between us.'],
    refuse: ['You are very kind, but we have only just met.', 'Might we share a drink first? One has standards.'], join: ['It would be an honour. Shall I bring biscuits?', 'Delighted. I shall fetch my good gloves.'],
    idle: ['Do mind the third step.', 'Lovely weather, for a cavern.', 'After you. No, truly, after you.'], boss: ['Excuse us! We need to come through!', 'Goodness. Terribly sorry about this.'], win: ['Well struck, everyone.', 'A most civil victory.'], lose: ['Oh dear. How embarrassing.', 'I believe that point was theirs.'], loot: ['How generous of them.', 'Do take it. It suits you.'], rest: ['Simply restorative.', 'Would anyone care for tea?'],
  },
  chaotic: {
    greet: ['Quick, hold this. Do not ask what it is.', 'You smell like quests.'], talk: ['I am banned from three taverns and one of them I own.', 'A goose taught me magic. We no longer speak.'],
    refuse: ['No! Unless? No! ...Ask louder.', 'The voices voted. Two to one against. Buy the third one a drink.'], join: ['YES. I have already packed your bag.', 'Party! I brought snacks and a wanted poster!'],
    idle: ['What if we ate one?', 'I licked the wall. It is not a library wall.', 'I have a plan. It is mostly noises.'], boss: ['I am going to ride it.', 'Dibs on its hat!'], win: ['AGAIN! AGAIN!', 'I named it before it fell. Rest well, Susan.'], lose: ['Worth it!', 'I saw a tunnel. There was a goose in it.'], loot: ['Can it explode?', 'Trade you for a spoon.'], rest: ['I put a fish in the hot spring. We are friends.', 'Nobody check the kitchen.'],
  },
};
const MOOD_KEYS = Object.keys(MOODS), ROLE_KEYS = Object.keys(ROLES);

const cache = new Map();
/** The fixed part of someone: name, mood, role and class. ref = { seed, score } */
export function person(ref) {
  const key = `${ref.seed}|${ref.score}`;
  if (cache.has(key)) return cache.get(key);
  const r = seeded(ref.seed ^ 0x51f15e), pick = (l) => l[Math.floor(r() * l.length)];
  const handle = r() < 0.35 ? `${pick(H1)}_${pick(H2)}${r() < 0.4 ? Math.floor(r() * 90 + 10) : ''}` : pick(NAMES);
  const cls = classFor({ seed: 1 + (ref.seed % 2147483645), score: ref.score }), strength = PARTY.perLetter ** (ref.score - PARTY.neutral);
  const role = pick(ROLE_KEYS), fx = {};
  for (const k in ROLES[role].fx) fx[k] = Math.round(ROLES[role].fx[k] * strength * 10) / 10;
  const p = { look: personLook(ref.seed, ref.score, cls), name: handle, mood: pick(MOOD_KEYS), role, cls, strength, fx, skill: cls.skills[0], every: Math.round((2.2 + r() * 1.4) * 10) / 10, el: cls.el || pick(ELEMENT_KEYS), needs: Math.max(2, Math.round(2 + (ref.score - 2) * 0.45)) };
  if (cache.size > 300) cache.clear();
  cache.set(key, p);
  return p;
}
export const line = (p, what, rng = Math.random) => { const l = MOODS[p.mood][what]; return l[Math.floor(rng() * l.length)]; };
export const bondLevel = (sec) => Math.floor(Math.sqrt(sec / PARTY.bondSeconds));
