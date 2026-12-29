/* quests.js - the story line and the contract board. Both continue forever. */
import { GRADES, ELEMENTS, ELEMENT_KEYS } from './balance.js';
import { CALAMITY_EVERY, bossFor } from './bosses.js';

/* Every goal reads a number that only ever goes up. Contracts count from where that
   number stood when you took them, so progress also counts offline and across resets. */
export const COUNTERS = {
  kills:   (s) => s.stats.kills,
  bosses:  (s) => s.stats.bosses,
  elites:  (s) => s.stats.elites,
  items:   (s) => s.stats.items,
  salvage: (s) => s.stats.salvaged,
  forges:  (s) => s.stats.forges,
  pulls:   (s) => s.stats.pulls,
  climbed: (s) => s.stats.climbed,
  levels:  (s) => s.stats.levels,
  el:      (s, arg) => s.tally.el[arg] || 0,
  grade:   (s, arg) => Object.entries(s.tally.grade).reduce((n, [k, v]) => n + (Number(k) >= arg ? v : 0), 0),
  best:    (s) => s.bestFloor,
  ascend:  (s) => s.stats.ascensions,
  transcend: (s) => s.transcensions,
  trophies: (s) => Object.values(s.trophies).reduce((a, b) => a + b, 0),
};
export const letter = (i) => (i < GRADES.length ? GRADES[i][0] : `ZZZ${i - GRADES.length + 2}`);

/* ---------- Story. kind, goal, reward gems ---------- */
export const STORY = [
  { title: 'A Light on the Stairs',   text: 'The old lamplighter left you the lantern, the coat, and no instructions. Something is moving below.', goal: ['best', 3], gems: 40 },
  { title: 'Sharper Than It Looks',   text: 'The anvil at the first landing still works. It only wants gold and a little dust.',                   goal: ['forges', 5], gems: 40 },
  { title: 'Rootjaw\u2019s Doorway',  text: 'A slime the size of a cart sits on the way down. It is not going to move by itself.',                   goal: ['bosses', 1], gems: 60 },
  { title: 'Ring for Company',        text: 'There is a bell by the well. The Wayfarers say it is rude not to ring it.',                            goal: ['pulls', 1], gems: 120 },
  { title: 'Out of the Moss',         text: 'The trees thin out. You can hear water, and it does not sound like water.',                            goal: ['best', 11], gems: 80 },
  { title: 'Glass Underfoot',         text: 'The shore is made of old windows. Something with claws has been collecting them.',                     goal: ['best', 21], gems: 100 },
  { title: 'A Discerning Eye',        text: 'The quarry foreman only bargains with people wearing something decent.',                                goal: ['grade', 3, 4], gems: 100 },
  { title: 'The Kiln Still Burns',    text: 'Nobody has worked the quarry in ninety years. The shift bell rings anyway.',                           goal: ['best', 31], gems: 120 },
  { title: 'Weather, Indoors',        text: 'You are far underground and it is raining. The storm has noticed your light.',                         goal: ['best', 41], gems: 150 },
  { title: 'Rekindled',               text: 'The flame burns low this deep. Climb back, begin again, and carry what you learned.',                  goal: ['ascend', 1], gems: 200 },
  { title: 'Late Fees',               text: 'The library keeps a book on you. Several pages are already filled in.',                                 goal: ['best', 51], gems: 180 },
  { title: 'Bells Under Water',       text: 'The basilica sank with its choir still singing. They have not reached the end of the hymn.',          goal: ['best', 61], gems: 200 },
  { title: 'Not on Any Map',          text: 'The stairs should have ended here. The lamplighter\u2019s notes end here. The stairs do not.',          goal: ['best', 70], gems: 220 },
  { title: 'The First Calamity',      text: 'A dragon has made its bed across the whole of the seventy-fifth floor.',                               goal: ['trophies', 1], gems: 400 },
  { title: 'Something Superb',        text: 'The smiths have started asking where you find these things.',                                           goal: ['grade', 6, 5], gems: 300 },
  { title: 'A Wider Dark',            text: 'You have passed one hundred floors. Below you, someone else\u2019s lantern goes out.',                  goal: ['best', 101], gems: 300 },
  { title: 'What the Moon Wants',     text: 'Two trophies on the wall now, and room for more. There is always room for more.',                      goal: ['trophies', 2], gems: 450 },
  { title: 'Past the Flame',          text: 'Put the lantern down. All the way down. Now see what is left lit.',                                     goal: ['transcend', 1], gems: 800 },
];
const ENDLESS_TITLES = ['Further Down', 'The Stair Goes On', 'Another Lantern\u2019s Ashes', 'No Bottom Yet', 'Familiar Strangers', 'The Echo Answers', 'Deeper Than Maps', 'A Door You Drew Once'];
/** Story step n. After the written chapters, new ones always chase the next depth or Calamity. */
export function storyStep(n, bestFloor = 1) {
  if (n < STORY.length) return STORY[n];
  const k = n - STORY.length, title = `${ENDLESS_TITLES[k % ENDLESS_TITLES.length]}`;
  if (k % 3 === 2) {
    const t = 3 + Math.floor(k / 3), boss = bossFor(t * CALAMITY_EVERY);
    return { title, text: `${boss.name} holds floor ${t * CALAMITY_EVERY}. Your light is the only one still coming closer.`, goal: ['trophies', t], gems: 400 + k * 20 };
  }
  const floor = 120 + k * 25;
  return { title, text: `The next landing is at floor ${floor}. ${bestFloor < floor ? 'Nobody has written down what lives there.' : 'You have already seen it, and it has seen you.'}`, goal: ['best', floor], gems: 250 + k * 15 };
}

/* ---------- Contracts. amount(rank) is the goal at guild rank `rank` ---------- */
const soft = (base, per) => (rank) => Math.round(base * (1 + rank * per));
export const CONTRACTS = [
  { kind: 'kills',   amount: soft(120, 0.18), text: (n) => `Defeat ${n.toLocaleString()} enemies`,           names: ['Pest Problem', 'Clear the Landing', 'Long Shift'] },
  { kind: 'el',      amount: soft(60, 0.15),  text: (n, a) => `Defeat ${n.toLocaleString()} ${ELEMENTS[a].name} enemies`, names: ['Elemental Survey', 'Opposites Attract', 'Sample Collection'], arg: (s, r) => ELEMENT_KEYS[Math.floor(r() * 6)] },
  { kind: 'bosses',  amount: soft(3, 0.12),   text: (n) => `Defeat ${n} bosses`,                              names: ['Heads of State', 'Big Game', 'Management Issue'] },
  { kind: 'elites',  amount: soft(6, 0.15),   text: (n) => `Defeat ${n} elites`,                              names: ['Golden Targets', 'The Better Sort', 'Marked Prey'] },
  { kind: 'climbed', amount: soft(12, 0.08),  text: (n) => `Clear ${n} floors`,                               names: ['Mind the Step', 'Down and Down', 'Stairwell Duty'] },
  { kind: 'items',   amount: soft(25, 0.15),  text: (n) => `Find ${n.toLocaleString()} items`,                names: ['Lost Property', 'Finders Keepers', 'Inventory Day'] },
  { kind: 'salvage', amount: soft(20, 0.15),  text: (n) => `Salvage ${n.toLocaleString()} items`,             names: ['Scrap Run', 'Waste Not', 'Melt It Down'] },
  { kind: 'forges',  amount: soft(16, 0.12),  text: (n) => `Forge ${n.toLocaleString()} times`,               names: ['Hot Iron', 'Anvil Rental', 'Loud Neighbour'] },
  { kind: 'grade',   amount: soft(3, 0.06),   text: (n, a) => `Find ${n} items graded ${letter(a)} or better`, names: ['Curator\u2019s Wish', 'Only the Best', 'Fine Taste'], arg: (s) => Math.max(2, Math.floor(s.stats.bestGrade) - 2) },
];
export const QUESTS = {
  board: 3, swapGems: 15,
  gems: (rank) => 35 + Math.min(200, rank * 3),
  lootKills: 60,             // gold and dust are worth about this many kills at your current floor
  perRank: 0.02,             // permanent gold and experience per guild rank
  ranksPerLetter: 5,         // guild rank is shown with the same letters as gear: F-- ... XXX++ ... ZZZ2
  contractsPerRank: 3,
};
