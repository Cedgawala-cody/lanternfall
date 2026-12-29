/* guild.js - your own guild: applicants, interviews, duels and events.
   Everyone in it is an imaginary person you met in town or on the stairs. */
import { seeded } from './bosses.js';
import { person } from './people.js';

export const GUILD = {
  room: (lv) => 4 + lv, need: (lv) => 60 * (lv - 1) ** 1.6, bonus: 0.02,          // room and level never stop growing
  waiting: 12, applyChance: 0.35, likedChance: 0.35, walkInMinutes: 12,
  wageKills: 0.5,                         // gold each member brings per minute, in kills at your floor, before strength and diligence
  trainBonus: 0.03, sparMinutes: 3, eventSlots: (lv) => 1 + Math.floor(lv / 4),
  questions: 3,
};
export const TRAITS = { courage: 'Courage', loyalty: 'Loyalty', teamwork: 'Teamwork', diligence: 'Diligence', honesty: 'Honesty' };
export const TRAIT_KEYS = Object.keys(TRAITS);

const cache = new Map();
/** Hidden side of a person: traits 1-5 and how much they exaggerate their grade. */
export function character(ref) {
  if (!cache.has(ref.seed)) {
    const r = seeded(ref.seed ^ 0x3c6ef35f), t = {};
    for (const k of TRAIT_KEYS) t[k] = 1 + Math.floor(r() * 5);
    if (cache.size > 500) cache.clear();
    cache.set(ref.seed, { traits: t, bluff: t.honesty <= 1 ? 3 : t.honesty === 2 ? 1.6 : 0 });
  }
  return cache.get(ref.seed);
}
export const claimed = (ref) => ref.score + character(ref).bluff;

/* Each question tells you about one trait. Answers go from low (1-2) through middle (3) to high (4-5). */
export const QUESTIONS = [
  { ask: 'A boss twice your size blocks the stairs. What do you do?', trait: 'courage', say: ['I hold the door. For everyone. From the outside.', 'I wait for a signal, then go with the group.', 'I am already swinging. Were we supposed to talk first?'] },
  { ask: 'Tell me about your last guild.', trait: 'loyalty', say: ['Which one? This month?', 'It was fine. We drifted apart.', 'It closed. I stayed until we had swept the floor.'] },
  { ask: 'Two members both want the same sword. What now?', trait: 'teamwork', say: ['Three members. I also want it.', 'Flip a coin and move on.', 'Whoever it helps most. I will sharpen it for them.'] },
  { ask: 'What does a normal day look like for you?', trait: 'diligence', say: ['I wake up. That is most of it.', 'A few jobs, then the tavern.', 'Up before the bakers. The list is done by noon, so I write a second list.'] },
  { ask: 'Be honest: how strong are you really?', trait: 'honesty', say: ['Stronger than you would believe. Do not check.', 'About what I wrote down. Roughly.', 'Exactly what I wrote down. You are welcome to test me.'] },
  { ask: 'Something in the dark says your name. Then?', trait: 'courage', say: ['Then it can have my bag.', 'I ask it to come into the light.', 'I ask for its name. Fair is fair.'] },
  { ask: 'Someone offers you double to leave us. Well?', trait: 'loyalty', say: ['Double, you say?', 'I would think about it. Then probably stay.', 'I would bring you their business card and we would laugh.'] },
  { ask: 'Who cooks at camp?', trait: 'teamwork', say: ['Not me. Is it ready?', 'We take turns, I suppose.', 'I do. Everyone tells me what they like on the first night.'] },
  { ask: 'What was the last thing you finished?', trait: 'diligence', say: ['A sandwich.', 'A cloak. Most of a cloak.', 'A map of nine floors. I am checking it twice.'] },
  { ask: 'What is your worst habit?', trait: 'honesty', say: ['I am simply too talented.', 'I hum. People mind.', 'I once told a client the treasure was gone. I had tripped on it.'] },
];
export const answer = (ref, q) => { const v = character(ref).traits[q.trait]; return q.say[v <= 2 ? 0 : v === 3 ? 1 : 2]; };

/* ---------- Events you can hold ---------- */
export const EVENTS = {
  raid:       { name: 'Expedition',      trait: 'courage',   text: 'Gold and forge dust',       pays: { gold: 5, dust: 5 }, win: ['{a} kicked the door in. It was open.', '{a} carried {b} out on one shoulder and the chest on the other.'], lose: ['The expedition ended at the first staircase. {b} blames the staircase.', '{a} woke up everything at once.'] },
  tournament: { name: 'Tournament',        trait: 'honesty',   text: 'Guild Marks and training',  pays: { marks: 5, train: 1 }, win: ['{a} won the final against {b} by half a step.', 'The crowd sang {a}\u2019s name, mostly in tune.'], lose: ['The rules were lost, so everyone won and nobody did.', 'Rain. {b} fought a puddle and lost.'] },
  festival:   { name: 'Festival',          trait: 'teamwork',  text: 'Guild experience and bonds', pays: { xp: 2.2, bond: 1 }, win: ['{a} ran the lantern stall and sold out twice.', '{a} and {b} danced on a table. The table survived.'], lose: ['The fireworks were delivered to another town.', '{b} ate the raffle prize.'] },
  hunt:       { name: 'Treasure hunt',     trait: 'diligence', text: 'Gems, keys and chimes',     pays: { gems: 5, token: 1 }, win: ['{a} dug in the wrong place and found something better.', '{b} read the map upside down, which turned out to be correct.'], lose: ['The X marked a cabbage field.', '{a} found the chest. The chest had legs.'] },
  escort:     { name: 'Merchant escort',   trait: 'loyalty',   text: 'Gold and Guild Marks',      pays: { gold: 4, marks: 3 }, win: ['The merchant arrived with all wheels and most hats.', '{a} talked the bandits into carrying the boxes.'], lose: ['The cart left without the escort.', '{b} escorted the wrong merchant, very well.'] },
  bakeoff:    { name: 'Bake-off',          trait: 'teamwork',  text: 'A buff for you',            pays: { buff: 1 }, win: ['{a}\u2019s pie made a judge cry, in the good way.', '{b} invented a bun by accident.'], lose: ['Someone used forge dust instead of flour.', 'The oven won.'] },
  watch:      { name: 'Night watch',       trait: 'diligence', text: 'Guild experience and dust', pays: { xp: 1.4, dust: 4 }, win: ['{a} caught three thieves and a very guilty raccoon.', 'Nothing happened, which is the whole point.'], lose: ['{b} guarded the wrong gate, bravely.', 'Everyone watched the moon instead.'] },
};
export const EVENT_KEYS = Object.keys(EVENTS);
export const LENGTHS = [[10, '10 minutes'], [30, '30 minutes'], [120, '2 hours'], [480, '8 hours']];
const E1 = ['Grand', 'Midnight', 'Annual', 'Unofficial', 'Emergency', 'Royal', 'Muddy', 'Lantern', 'Second-Best', 'Secret', 'Autumn', 'Loud'];
export const eventName = (kind, rng = Math.random) => `The ${E1[Math.floor(rng() * E1.length)]} ${EVENTS[kind].name}`;

const G1 = ['Lantern', 'Last', 'Copper', 'Wandering', 'Moonlit', 'Stubborn', 'Ninth', 'Ember', 'Crooked', 'Velvet', 'Hollow', 'Golden'];
const G2 = ['Bearers', 'Table', 'Owls', 'Stairwell', 'Company', 'Kettle', 'Oath', 'Foxes', 'Hearth', 'Vanguard', 'Spoons', 'Wardens'];
export const guildName = (rng = Math.random) => `${G1[Math.floor(rng() * G1.length)]} ${G2[Math.floor(rng() * G2.length)]}`;
export const EMBLEMS = ['lantern', 'crown', 'key', 'eye', 'book', 'cup', 'bell', 'feather', 'compass', 'hourglass', 'mask', 'candle', 'seed', 'coin'];
export const nameOf = (ref) => person(ref).name;
