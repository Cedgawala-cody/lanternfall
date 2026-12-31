/* story.js - what happened here, and what happens higher up. Every shot is one picture with one line of text.
   set    where it is: 'town', 'stair', or the id of an area
   lit    how many of the town's lanterns burn, from -> to, 0 to 1
   act    who is there: [who, from x, to x, size, options]. who: 'you', 'folk:N', or 'mob:shape:colour'
   sky    'night', 'dark', 'gold' (a line of dawn), or nothing for the colours of the area */
const you = (a, b, k = 3, o) => ['you', a, b, k, o], folk = (n, a, b, k = 2, o) => [`folk:${n}`, a, b, k, o], mob = (shape, colour, a, b, k = 3, o) => [`mob:${shape}:${colour}`, a, b, k, o];
export const INTRO = { id: 'intro', name: 'The Long Night', shots: [
  { t: 'Once there was a town that never feared the night. It hung a lantern at every door.', set: 'town', sky: 'night', lit: [1, 1], act: [folk(3, 0.1, 0.32), folk(8, 0.86, 0.66, 2, { flip: 1 }), folk(21, 0.44, 0.5)], sec: 6 },
  { t: 'Then came an evening that did not end. One by one, the lanterns went out.', set: 'town', sky: 'dark', lit: [1, 0], act: [folk(3, 0.32, 0.3), folk(8, 0.66, 0.69), folk(21, 0.5, 0.47)], sec: 6.5 },
  { t: 'When morning should have come, a stair stood in the square. Nobody had built it. Nobody could see its end.', set: 'town', sky: 'dark', lit: [0.08, 0.08], rise: 1, act: [folk(3, 0.18, 0.2), folk(8, 0.82, 0.8, 2, { flip: 1 }), folk(33, 0.28, 0.29)], sec: 7 },
  { t: 'The brave went up to look for the dawn. Their lights grew small, and then there were none.', set: 'stair', sky: 'dark', climbers: 1, sec: 6.5 },
  { t: 'The dark keeps what it takes, and gives it other shapes.', set: 'stair', sky: 'dark', eyes: 1, act: [mob('bat', '#6d5a9c', 0.3, 0.38, 3, { up: 0.36 }), mob('eye', '#cdb8f0', 0.74, 0.7, 3, { up: 0.32 }), mob('skull', '#e6cdb0', 0.2, 0.24)], sec: 6 },
  { t: 'One lantern was left burning. It was yours.', set: 'town', sky: 'dark', lit: [0, 0], tall: 1, glow: 1, act: [you(0.16, 0.42, 3)], sec: 6 },
  { t: 'Climb.', set: 'stair', sky: 'gold', title: 1, scroll: 1, glow: 1, act: [you(0.5, 0.5, 3, { walk: 1 })], sec: 9 },
] };
/** when: a floor to reach, or 'ascend' / 'transcend' for the first time. */
export const CHAPTERS = [
  { id: 'moss', name: 'The Gardener', when: 10, shots: [
    { t: 'The first floors are a wood. It grew where the town had its gardens, and it kept growing.', set: 'mosswood', act: [you(0.08, 0.3)] },
    { t: 'Old Rootjaw used to be the gardener. He still does not like it when people walk on the beds.', set: 'mosswood', act: [you(0.24, 0.26), mob('mushroom', '#b5483f', 0.78, 0.7, 5)] },
    { t: 'Behind him, a lantern hook in the wall, and a name scratched under it. You do not know the name. You remember it anyway.', set: 'mosswood', glow: 1, act: [you(0.4, 0.55)] }] },
  { id: 'tide', name: 'What the Tide Returned', when: 20, shots: [
    { t: 'There is a sea up here. It lies quite still, as if it were waiting to be told what a sea does.', set: 'saltglass', act: [you(0.1, 0.34)] },
    { t: 'The Pale Pincer gathers every lantern that washes ashore. It has hundreds. None of them burn.', set: 'saltglass', lights: 1, act: [mob('crab', '#e8f6ff', 0.7, 0.66, 5), you(0.2, 0.24)] },
    { t: 'You light one from your own. Far below, in the town, a window turns yellow.', set: 'town', sky: 'dark', lit: [0, 0.14], tall: 1, act: [folk(8, 0.7, 0.66)] }] },
  { id: 'kiln', name: 'Nobody Told Him', when: 30, shots: [
    { t: 'All the lantern glass in the world was blown in this quarry.', set: 'cinder', act: [you(0.1, 0.3)] },
    { t: 'When the night came, everyone went home. Foreman Ash kept the fires going. Nobody had told him he could stop.', set: 'cinder', act: [mob('golem', '#d9542f', 0.7, 0.7, 5), you(0.24, 0.28)] },
    { t: 'You tell him.', set: 'cinder', glow: 1, act: [mob('golem', '#7a5a58', 0.7, 0.72, 5, { fade: 1 }), you(0.36, 0.38)] }] },
  { id: 'storm', name: 'The Regent of Weather', when: 40, shots: [
    { t: 'She was sent up to ask the sky for rain. The sky offered her a throne instead.', set: 'stormreach', bolt: 1, act: [mob('eye', '#ffe066', 0.68, 0.64, 5, { up: 0.12 })] },
    { t: 'Above the last cloud it is quiet, and you can see the stair in both directions.', set: 'stair', sky: 'night', act: [you(0.5, 0.5)] },
    { t: 'Down there, small lights are moving. People are following you.', set: 'stair', sky: 'night', climbers: 1 }] },
  { id: 'book', name: 'Overdue', when: 50, shots: [
    { t: 'Every book in the Drowned Library is about one person who climbed. They all end in the middle of a sentence.', set: 'library', act: [you(0.1, 0.34)] },
    { t: 'The Overdue guards the only one that was never brought back.', set: 'library', act: [mob('book', '#4f3aa8', 0.7, 0.67, 5, { up: 0.08 }), you(0.22, 0.25)] },
    { t: 'It is about you. The last page is empty, and the ink on the one before is still wet.', set: 'library', glow: 1, act: [you(0.5, 0.5, 4)] }] },
  { id: 'bell', name: 'The Rope', when: 60, shots: [
    { t: 'Somebody built a basilica to keep the dawn in. It sank under the weight.', set: 'basilica', act: [you(0.1, 0.32)] },
    { t: 'The Saint of Rust rang the bell for the morning, every day, until the rope broke. Then he used his hands.', set: 'basilica', act: [mob('skull', '#ffd36b', 0.7, 0.68, 5), you(0.22, 0.25)] },
    { t: 'You ring it once for him. For a single breath, the whole sky is gold.', set: 'basilica', sky: 'gold', glow: 1, act: [you(0.46, 0.5)] }] },
  { id: 'fall', name: 'Lanternfall', when: 'ascend', shots: [
    { t: 'Every lantern falls once. So does everyone who carries one.', set: 'stair', sky: 'dark', fall: 1, glow: 1, act: [you(0.5, 0.5, 3, { up: 0.35 })] },
    { t: 'You wake in the square. Your weapon is still in your hand.', set: 'town', sky: 'dark', lit: [0.2, 0.2], tall: 1, act: [you(0.4, 0.4), folk(3, 0.8, 0.62, 2, { flip: 1 })] },
    { t: 'And the flame is brighter than it was. So that is what the stair is for.', set: 'town', sky: 'dark', lit: [0.2, 0.45], tall: 1, glow: 1, act: [you(0.4, 0.46, 4)] }] },
  { id: 'nameless', name: 'Places Without Names', when: 100, shots: [
    { t: 'Past the basilica, the stair runs out of places. So it begins to make new ones.', set: 'stormreach', act: [you(0.1, 0.36)] },
    { t: 'Something is building it, always one step ahead of you.', set: 'stair', sky: 'dark', eyes: 1, scroll: 1, act: [you(0.5, 0.5, 3, { walk: 1 })] },
    { t: 'It is not running away. It is showing you the way.', set: 'stair', sky: 'night', glow: 1, scroll: 1, act: [you(0.5, 0.5, 3, { walk: 1 })] }] },
  { id: 'other', name: 'Someone Coming Down', when: 'transcend', shots: [
    { t: 'At the edge of your strength you meet someone on the way down. She carries your lantern. She is much older than you.', set: 'stair', sky: 'dark', act: [you(0.3, 0.36), folk(144, 0.9, 0.66, 3, { flip: 1 })] },
    { t: '\u201cIt does get light,\u201d she says. \u201cBut never for anyone who stops.\u201d', set: 'stair', sky: 'gold', act: [you(0.36, 0.36), folk(144, 0.66, 0.66, 3, { flip: 1 })] },
    { t: 'You put down everything except the flame, and what you hold it with.', set: 'stair', sky: 'night', glow: 1, act: [you(0.5, 0.5, 4)] }] },
  { id: 'builder', name: 'The One Who Builds', when: 500, shots: [
    { t: 'The first keeper of the lanterns went up on the first night. She never came down, because she was busy.', set: 'stair', sky: 'night', act: [folk(77, 0.66, 0.66, 3, { flip: 1 })] },
    { t: '\u201cAs long as there is a next step,\u201d she says, \u201csomebody will carry a light up here.\u201d', set: 'stair', sky: 'night', glow: 1, act: [you(0.14, 0.36), folk(77, 0.66, 0.66, 3, { flip: 1 })] },
    { t: 'She hands you a stone. It fits.', set: 'stair', sky: 'gold', act: [you(0.42, 0.5), folk(77, 0.7, 0.7, 3, { flip: 1 })] }] },
  { id: 'dawn', name: 'Nearly Dawn', when: 1000, shots: [
    { t: 'There is a line of gold at the edge of the world now. It never gets wider. It never goes away.', set: 'stair', sky: 'gold', act: [you(0.5, 0.5)] },
    { t: 'In the town they have stopped asking when it will be morning. They hang up their lanterns, and watch yours move.', set: 'town', sky: 'night', lit: [0.6, 1], tall: 1, act: [folk(3, 0.24, 0.28), folk(8, 0.74, 0.7, 2, { flip: 1 }), folk(21, 0.5, 0.5)] },
    { t: 'Climb.', set: 'stair', sky: 'gold', title: 1, scroll: 1, glow: 1, act: [you(0.5, 0.5, 3, { walk: 1 })] }] },
];
export const CHAPTER_PAY = 100;
export const whenText = (w) => (w === 'ascend' ? 'Your first ascension' : w === 'transcend' ? 'Your first transcension' : `Reach floor ${w.toLocaleString('en-US')}`);
export const isOpen = (s, c) => (c.when === 'ascend' ? s.stats.ascensions > 0 : c.when === 'transcend' ? s.transcensions > 0 : s.bestFloor >= c.when);
