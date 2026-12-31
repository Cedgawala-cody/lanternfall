/* nametier.js - the colours of a player's name. The first half tells how deep they have been, the second how good
   their gear is. Both keep going for ever. A tier pair travels inside the hero's look, as look.tier = [floor, gear]. */
import { GRADES } from './balance.js';
import { NAMES } from './exclusive.js';
import { gearScore } from '../engine/items.js';

const STEPS = [1, 25, 50, 100, 200, 350, 550, 800, 1200, 2000], COLOURS = ['#c9d0e6', '#8ee08a', '#5fd3c0', '#6fb8ff', '#b08bff', '#ff8ad0', '#ffd257', '#ff8a3d', '#ff4d6a', '#7ff5ff'], GROW = 1.5;
const hue = (n) => { const h = (n * 47) % 360, f = (k) => { const x = (k + h / 30) % 12; return Math.round(255 * (0.74 - 0.26 * Math.max(-1, Math.min(x - 3, 9 - x, 1)))).toString(16).padStart(2, '0'); }; return `#${f(0)}${f(8)}${f(4)}`; };
/** 0 at the start, then one more at floor 25, 50, 100 ... and past 2,000 at every half as deep again. */
export function floorTier(floor) { let t = 0; while (t + 1 < STEPS.length && floor >= STEPS[t + 1]) t++; return t < STEPS.length - 1 ? t : t + Math.floor(Math.log(Math.max(1, floor / STEPS.at(-1))) / Math.log(GROW) + 1e-9); }
export const gearTier = (equipped) => Math.floor(gearScore(equipped));          // the letter: 0 = F, 6 = S, 11 = XXX
export const tierOf = (s) => [floorTier(s.bestFloor), gearTier(s.equipped), ...(s.names?.on ? [s.names.on] : [])];      // a bought colour goes along as a third word
const F = (t) => COLOURS[t] || hue(t), G = (t) => GRADES[t]?.[1] || hue(t + 3);
/** { list, moving } for paintName(), or null while everything is still plain. */
export function tierPaint(tier) {
  if (!Array.isArray(tier)) return null; if (typeof tier[2] === 'string' && Object.hasOwn(NAMES, tier[2])) return { list: NAMES[tier[2]].list, moving: NAMES[tier[2]].moving }; const [f, g] = tier.map((v) => (Number.isFinite(v) ? Math.max(0, Math.min(9999, Math.floor(v))) : 0));
  if (f < 1 && g < 3) return null;
  return { list: f + g >= 12 ? [F(Math.max(0, f - 1)), F(f), G(g), G(Math.max(0, g - 1))] : [F(f), G(g)], moving: f >= 6 || g >= 9 };
}
