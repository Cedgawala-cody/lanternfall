/* exclusive.js - things that only the Store has. They look special. In strength they stand beside the best things that can
   be found by playing, never above them. Mounts here follow the shape of MOUNTS in features/mounts.js. */
import { weeklyOutfit, weeklyInk, weeklyTitle } from './weekly.js';
export const STORE_MOUNTS = {
  lanterndragon: { name: 'Lantern Dragon', tier: 3, el: 'fire', fx: { gold: 120, atkPct: 60 }, body: 'quad', head: 'dragon', legs: 'paw', tail: 'flame', mane: 'flame', wings: 'flame', horned: 'antlers', mark: 'stars', beard: 1, c: '#8a2f5f', c2: '#ffb42e', c3: '#ff7a3d', fire: '#ffd257', horn: '#ffd257', eye: '#fff6c9', saddle: '#2a1a4a', hoof: '#ffd257', glow: '#ffcf5a', span: 1.12 },
  moonstag: { name: 'Moonlit Stag', tier: 3, el: 'frost', fx: { luck: 60, xp: 80 }, body: 'quad', head: 'stag', legs: 'hoof', tail: 'hair', mane: 'hair', wings: 'crystal', mark: 'stars', c: '#dfe8ff', c2: '#8f9dff', c3: '#b9d6ff', horn: '#ffffff', eye: '#5f7bff', saddle: '#3a3f9a', hoof: '#c9d6ff', cloud: '#cfdcff', glow: '#c9d8ff', span: 1.05 },
  blossomfox: { name: 'Blossom Fox', tier: 3, el: 'light', fx: { luck: 70, elem: 60 }, body: 'quad', head: 'fox', legs: 'paw', tail: 'nine', mark: 'stars', c: '#ff9ac4', c2: '#fff0f7', c3: '#ff6fa8', eye: '#7a2f5f', saddle: '#c2437f', cloud: '#ffd6e8', glow: '#ffc2dd' },
  abyssserpent: { name: 'Abyss Serpent', tier: 3, el: 'venom', fx: { boss: 70, critDmg: 90 }, body: 'serpent', c: '#1f8f8a', c2: '#c4ff5a', eye: '#f2ff9a', glow: '#7dffd0' },
  sunlion: { name: 'Sun Lion', tier: 3, el: 'light', fx: { atkPct: 80, hpPct: 60 }, body: 'quad', head: 'lion', legs: 'paw', tail: 'tuft', wings: 'feather', armour: '#e0b23a', c: '#fff3dc', c2: '#ffb42e', c3: '#ffe9b0', eye: '#ff7a2e', saddle: '#b0303f', glow: '#ffe28a', span: 1.1 },
};
const look = (l) => Object.fromEntries(l.map(([part, s, x]) => [part, { s, r: 7, f: 2, x }]));
/* Whole outfits. A set only changes how you look. */
export const OUTFITS = {
  firstlight: { name: 'First Light', note: 'Gold and lantern light, only for beta testers.', look: look([['hat', 86, 'crystal'], ['outfit', 101, 'plate'], ['weapon', 35, 'greatsword'], ['back', 114, 'angel'], ['aura', 160, 'star'], ['lantern', 13, 'glow'], ['hands', 306, 'gauntlets'], ['boots', 244, 'sabatons']]) },
  dawn: { name: 'Dawnguard', note: 'White gold, wings and a halo.', look: look([['hat', 86, 'halo'], ['outfit', 12, 'plate'], ['weapon', 15, 'greatsword'], ['back', 101, 'angel'], ['aura', 83, 'star'], ['lantern', 13, 'glow'], ['hands', 9, 'gauntlets'], ['boots', 142, 'sabatons']]) },
  moon: { name: 'Moonveil', note: 'Crystal, starlight and quiet wings.', look: look([['hat', 30, 'crystal'], ['outfit', 4, 'stars'], ['weapon', 129, 'staff'], ['back', 59, 'butterfly'], ['aura', 42, 'moon'], ['lantern', 20, 'glow'], ['hands', 25, 'wraps'], ['boots', 6, 'slippers']]) },
  bloom: { name: 'Blossom Festival', note: 'Petals follow wherever you go.', look: look([['hat', 2, 'flowers'], ['outfit', 21, 'robe'], ['weapon', 28, 'umbrella'], ['back', 60, 'fairy'], ['aura', 2, 'petal'], ['lantern', 34, 'glow'], ['hands', 2, 'wraps'], ['boots', 33, 'slippers']]) },
  night: { name: 'Night Reaper', note: 'Horns, bat wings and a crimson scythe.', look: look([['hat', 34, 'horned'], ['outfit', 39, 'scales'], ['weapon', 43, 'scythe'], ['back', 63, 'batwing'], ['aura', 24, 'ember'], ['lantern', 35, 'glow'], ['hands', 1, 'gauntlets'], ['boots', 1, 'sabatons']]) },
};
/* Colours for your name, in place of the ones that floor and gear give. */
export const NAMES = {
  firstlight: { name: 'First Light', list: ['#fffbe0', '#ffe28a', '#6fe6ff', '#ffe28a'], moving: true },
  aurora: { name: 'Aurora', list: ['#7dffd0', '#6fb8ff', '#c98bff', '#ff8ad0'], moving: true }, sunfire: { name: 'Sunfire', list: ['#fff6b0', '#ffb42e', '#ff5a3d', '#ffb42e'], moving: true },
  blossom: { name: 'Blossom', list: ['#ffffff', '#ffb0d6', '#ff6fa8', '#ffb0d6'], moving: true }, venom: { name: 'Toxic', list: ['#eaff5a', '#5fff7a', '#1fd0b0', '#5fff7a'], moving: true },
};
export const HONOURS = {
  beta: { text: 'Beta Tester', s: 3000000101, fx: { xp: 40, gold: 40, luck: 15 } },
  light: { text: 'Keeper of the Last Light', s: 3000000011, fx: { gold: 40, luck: 25 } }, storm: { text: 'Stormborn Sovereign', s: 3000000023, fx: { atkPct: 30, haste: 8 } }, moon: { text: 'Child of the Moon', s: 3000000037, fx: { xp: 50, hpPct: 25 } },
};
/* The fixed ones above, or one of a week (config/weekly.js). null when there is no such thing. */
const own = (o, id) => (typeof id === 'string' && Object.hasOwn(o, id) ? o[id] : null);
export const outfitOf = (id) => own(OUTFITS, id) || weeklyOutfit(id), inkOf = (id) => own(NAMES, id) || weeklyInk(id), honourOf = (id) => own(HONOURS, id) || weeklyTitle(id);
