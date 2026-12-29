/* maps.js - the scenery. Every five floors, right after a boss, the fight moves to another map.
   The first one in each region is the region's own; all the others are grown from their number, so they never run out.
   Only the looks change here: enemies and elements still come from the region (BIOMES in balance.js). */
import { BIOMES, FLOORS_PER_BIOME, COMBAT } from './balance.js';
import { hash, picker } from '../features/clean.js';

/* light: how bright the sky is. hue: sky, land. */
const TIMES = [
  { id: 'dawn', sky: [[-30, 34, 30], [-14, 48, 52], [10, 78, 76]], light: 1 }, { id: 'day', sky: [[0, 46, 42], [0, 52, 60], [-8, 60, 82]], light: 1.12 },
  { id: 'dusk', sky: [[-30, 40, 19], [30, 44, 38], [100, 80, 64]], light: 0.92 }, { id: 'night', sky: [[0, 44, 11], [8, 42, 20], [16, 40, 36]], light: 0.72 },
];
const SCENES = [
  ['pines', ['Pinefall', 'Snowline', 'Needlewood'], [150, 200, 120]], ['caps', ['Glowcap Hollow', 'Toadstool Vale', 'Spore Garden'], [280, 320, 170]], ['palms', ['Parrot Bay', 'Palmshade Coast', 'Driftwood Cove'], [90, 45, 170]],
  ['pagodas', ['Lantern Terraces', 'Paper Crane Hill', 'Redroof Steps'], [355, 20, 330]], ['mills', ['Windmill Downs', 'Miller\u2019s Rise', 'Barley Reach'], [80, 50, 110]], ['ruins', ['Fallen Colonnade', 'Old Kings\u2019 Court', 'Broken Forum'], [40, 210, 25]],
  ['coral', ['Coral Shelf', 'Pearl Gardens', 'Reefdeep'], [340, 185, 300]], ['posts', ['Lamplit Road', 'Ferryman\u2019s Walk', 'Vigil Street'], [240, 260, 215]], ['tents', ['Traveller\u2019s Camp', 'Banner Field', 'Merchant Rest'], [30, 100, 0]],
  ['gears', ['Clockwork Yard', 'Brass Foundry', 'Pendulum Works'], [28, 195, 15]], ['cactus', ['Cactus Flats', 'Sunbaked Mesa', 'Thirst Canyon'], [25, 40, 10]], ['graves', ['Quiet Graves', 'Raven\u2019s Rest', 'Mourner\u2019s Hill'], [230, 270, 140]],
  ['blossoms', ['Blossom Avenue', 'Petalfall', 'Springgate'], [330, 345, 310]], ['houses', ['Chimney Row', 'Rooftop Quarter', 'Market Cross'], [15, 220, 260]],
];
const FAR = ['hills', 'peaks', 'towers', 'mesas', 'isles'], ORB = ['moon', 'sun', 'crescent', 'ringed', 'twins'];
export const FLOORS_PER_MAP = COMBAT.bossEvery;
const hsl = (h, s, l) => `hsl(${(Math.round(h) % 360 + 360) % 360} ${Math.round(Math.max(0, Math.min(100, s)))}% ${Math.round(Math.max(3, Math.min(94, l)))}%)`;
const kept = new Map();
export const force = { map: null };                   // set by hand from outside; null means the map that belongs to the floor
/** The map for a floor: everything a region has, with its own colours, scenery, sky and name. */
export function mapOf(floor) {
  if (force.map !== null) floor = force.map * FLOORS_PER_MAP + 1;
  const n = Math.floor((floor - 1) / FLOORS_PER_MAP); if (kept.has(n)) return kept.get(n);
  const r = Math.floor((floor - 1) / FLOORS_PER_BIOME), base = BIOMES[r % BIOMES.length], per = FLOORS_PER_BIOME / FLOORS_PER_MAP, m = { ...base, index: r % BIOMES.length, cycle: Math.floor(r / BIOMES.length), map: n };
  if (n % per !== 0 || m.cycle > 0) {
    const { r: rnd, pick } = picker(hash(71, n)), [prop, names, hues] = SCENES[(n * 5 + Math.floor(n / SCENES.length)) % SCENES.length], T = TIMES[(n * 3 + Math.floor(n / 4)) % 4], land = pick(hues) + (rnd() - 0.5) * 24, air = T.id === 'dusk' ? 290 : pick([215, 200, 232, 185]), k = T.light, soft = 26 + rnd() * 26;
    Object.assign(m, { id: `map${n}`, name: pick(names), prop, sky: T.sky.map(([h, s, l]) => hsl(air + h, s, l)), far: hsl(land * 0.4 + air * 0.6, soft * 0.75, 38 * k), mid: hsl(land, soft, 23 * k), ground: [hsl(land + 14, soft + 8, 47 * k), hsl(land + 4, soft, 27 * k)], accent: hsl(land + pick([40, 160, 180]), 88, 72),
      skyline: pick(FAR), orb: T.id === 'day' ? 'sun' : pick(ORB.filter((o) => T.id !== 'night' || o !== 'sun')), stars: T.id === 'night' || T.id === 'dusk', grown: true });
  }
  if (kept.size > 60) kept.clear(); kept.set(n, m); return m;
}
