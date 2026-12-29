/* house.js - the guild house: rooms, meetings, and the raids your guild fights with you. */

/* Rooms have no top level. price(lv) is a floor: the upgrade costs `kills` enemies' worth of gold from that floor. */
export const ROOMS = {
  hall:    { name: 'Meeting hall',  step: 0.1,  text: (v) => `+${v}% from meetings` },
  yard:    { name: 'Training yard', step: 0.1,  text: (v) => `+${v}% training from raids and meetings` },
  war:     { name: 'War room',      step: 0.06, text: (v) => `+${v}% guild damage in raids` },
  kitchen: { name: 'Kitchen',       step: 0.06, text: (v) => `The team takes ${v}% more of the blows for you in raids` },
  vault:   { name: 'Vault',         step: 0.08, text: (v) => `+${v}% gold earned by members` },
};
export const ROOM_KEYS = Object.keys(ROOMS);
export const ROOM_PRICE = { floor: (lv) => 6 + lv * 5, kills: 160 };

export const MEETING = { coolMinutes: 20, seats: 8 };
export const TOPICS = {
  plan:   { name: 'Plan the next raid', text: 'Your next raid deals 25% more damage.' },
  train:  { name: 'Drill together',     text: 'Everyone present gains training.' },
  praise: { name: 'Say thank you',      text: 'Bonds grow with everyone present.' },
  feast:  { name: 'Throw a feast',      text: 'Costs gold. Bonds, guild experience and a buff for you.' },
  hear:   { name: 'Hear them out',      text: 'Someone has something to say, and you decide.' },
};
export const FEAST_KILLS = 120, PLAN_BOOST = 1.25;

/* What each mood says when called in, and about each topic. */
export const VOICES = {
  cheerful: { arrive: ['I am here! I brought snacks!', 'Meeting! I love meetings!'], plan: ['I drew a map! That bit is a duck, ignore it.', 'What if we all shout at the same time?'], train: ['One more round! Two more! Ten!', 'I only fell over nicely that time.'], praise: ['Stop, I will cry. Keep going, though.', 'Best guild. Best table. Best everyone.'], feast: ['There are THREE kinds of pie.', 'A toast! To whoever made the pie!'], raid: ['Together! Now!', 'This is what I practised for!'] },
  gloomy:   { arrive: ['You called. It is probably bad news.', 'I was already sitting here. In the dark.'], plan: ['Step one, we go in. Step two is mostly regret.', 'I have marked the exits. All none of them.'], train: ['Pain is just the body\u2019s way of writing poetry.', 'Again, then. It is not as if the sun is out.'], praise: ['I do not know what to do with my face.', 'That was kind. I will think about it at night.'], feast: ['The soup is warm. I suppose I am too.', 'I will have what the shadows are having.'], raid: ['Into the dark, then. My turn to be scary.', 'I hope it has a sad song.'] },
  boastful: { arrive: ['You may begin. I have arrived.', 'I left an admirer waiting for this.'], plan: ['Simple. I hit it. The rest of you clap.', 'I have beaten bigger before breakfast. Late breakfast.'], train: ['Watch closely. I will only be perfect once more.', 'I let you land that one, for morale.'], praise: ['Finally, somebody said it.', 'Would you mind repeating that by the window?'], feast: ['Seat me where the light is good.', 'They should carve this table with my likeness.'], raid: ['Make room for the finale!', 'Remember who struck first!'] },
  sleepy:   { arrive: ['Is there a cushion? I vote for cushions.', 'I came as slowly as I could.'], plan: ['We wait until it naps. Then we also nap.', 'Can the plan have a lie-down in the middle?'], train: ['I can do it with my eyes closed. Watch. Do not wake me.', 'My sword arm is asleep. Lucky arm.'], praise: ['That is nice. I will dream about it.', 'You too. Goodnight. Is it over?'], feast: ['Food, then sleep. The perfect meeting.', 'I will just rest my head by the gravy.'], raid: ['Fine. Quickly, before my nap.', 'Too... many... stairs...'] },
  polite:   { arrive: ['Thank you for having me. I took my boots off.', 'Good evening, all. I have prepared notes.'], plan: ['Might I suggest we knock first?', 'I have written a seating chart for the ambush.'], train: ['After you. No? Then forgive me for this.', 'Splendid form. Mind your elbow.'], praise: ['You are far too generous. We all did our part.', 'I shall write to my mother about this.'], feast: ['The small fork, everyone. The small fork.', 'Do try the tarts. I may have made them.'], raid: ['Terribly sorry about this!', 'Shall we?'] },
  chaotic:  { arrive: ['I came through the window. It was closed.', 'I voted already. I do not know on what.'], plan: ['Counter-plan: bees.', 'We dress as the boss and ask it to leave.'], train: ['I invented a stance! It has no legs!', 'Blindfold! No, on the target! No, on everyone!'], praise: ['I am going to put this feeling in a jar.', 'Same to you, but louder!'], feast: ['Who put a candle in the goose? It was me.', 'I ate the menu. Four stars.'], raid: ['BEES!', 'I am going in through its nose!'] },
};

/* Small decisions. a is whoever speaks, b someone else at the table.
   Effects: bond and train for everyone, xp guild experience, kills gold (can be negative), marks, plan, buff. */
export const MATTERS = [
  { text: '{a} found a stray dragon egg and wants to keep it by the hearth.', pick: [['Keep it warm', 'It hatched into something small and rude. Everyone adores it.', { bond: 1, xp: 12 }], ['Sell it', 'The buyer paid well and left very quickly.', { kills: 150 }]] },
  { text: '{a} and {b} both want the bed by the window.', pick: [['Settle it in the yard', 'They sparred until neither could remember who won.', { train: 2 }], ['Take turns', 'They drew up a schedule. It has diagrams.', { bond: 1.4 }]] },
  { text: '{a} says the town wants guards for the harvest road.', pick: [['Do it for free', 'The town sent bread, and then a letter, and then more bread.', { xp: 26 }], ['Name a price', 'The town grumbled and paid.', { kills: 90, marks: 4 }]] },
  { text: '{a} broke the good table. {b} says it was already broken.', pick: [['Forgive them', 'They built a new one. It has five legs, to be safe.', { bond: 1.2, xp: 8 }], ['Make them fix it before dawn', 'It is the strongest table in the province now.', { train: 1, xp: 8 }]] },
  { text: '{a} has a map with half of it burnt off.', pick: [['Follow the half we have', 'The other half turned out to be mostly sea.', { marks: 6 }], ['Study it all week', 'Now everyone knows how that dungeon breathes.', { plan: 1, xp: 6 }]] },
  { text: '{a} wants to teach everyone a song. {b} has heard the song.', pick: [['Sing it', 'It has forty verses. By the last, you were all singing.', { bond: 1.8 }], ['Hum it while training', 'Surprisingly good for footwork.', { train: 1, bond: 0.6 }]] },
  { text: 'A rival guild left a rude note. {a} has drafted a reply.', pick: [['Send flowers instead', 'They have no idea what to do about the flowers.', { xp: 20 }], ['Send the reply', 'It rhymed. People are quoting it in the tavern.', { xp: 10, buff: 1 }]] },
  { text: '{a} admits to being homesick.', pick: [['Pay for a visit home', 'They came back with six jars of jam and a cousin\u2019s regards.', { kills: -60, bond: 2.4 }], ['Cook their favourite dish', 'It was burnt, and it was perfect.', { bond: 1.3 }]] },
  { text: '{b} thinks the cellar is haunted. {a} thinks the cellar is delicious.', pick: [['Investigate together', 'The ghost was lonely. It now keeps the accounts.', { kills: 70, xp: 8 }], ['Lock the cellar', 'Something slides you a thank-you note every morning.', { buff: 1 }]] },
  { text: '{a} wants the guild to take an apprentice for a day.', pick: [['Let the apprentice lead', 'Chaos, then courage, then cake.', { bond: 1, train: 1 }], ['Give a proper lesson', 'Teaching it made everyone better at it.', { train: 2 }]] },
];

/* ---------- Raids. Tiers never end; tier t is as hard as the floor below. ---------- */
export const RAIDS = {
  guild:   { name: 'Guild raid',   blurb: 'One enormous boss. Everyone hits it at once.', floor: (t) => 10 + (t - 1) * 8, rooms: 1, limit: 90,  cool: 15, bossHp: 46, pays: 'Legendary gear, keys and chimes, gems, Guild Marks' },
  dungeon: { name: 'Dungeon raid', blurb: 'Four rooms of guardians, then the boss at the bottom.', floor: (t) => 8 + (t - 1) * 7, rooms: 5, limit: 150, cool: 10, roomHp: 9, bossHp: 34, pays: 'Three pieces of Epic or better gear, gold, forge dust' },
};
export const RAID = { rate: 0.6, share: 0.3, enrageCap: 0.015, firstGems: 60, gold: { guild: 450, dungeon: 550 }, shown: 10 };
