/* quality.js - how much is drawn. One live object, Q, that the scene, effects and panels read as they go. */
export const LEVELS = {
  ultra: { name: 'Ultra', note: 'Smoothest movement, more sparks and weather, and glowing skills. For a strong computer.', gap: 12, bits: 1.8, weather: 1.8, light: true, fx: true, crowd: true, still: false, frame: 60 },
  high:  { name: 'High', note: 'The normal look.', gap: 30, bits: 1, weather: 1, light: true, fx: true, crowd: true, still: false, frame: 90 },
  low:   { name: 'Low end', note: 'Everyone still fights, but without weather, glow, sparks and skill effects.', gap: 95, bits: 0, weather: 0, light: false, fx: false, crowd: false, still: false, frame: 250 },
  bare:  { name: 'Pure performance', note: 'No movement at all. Still pictures, and numbers once a second.', gap: 1000, bits: 0, weather: 0, light: false, fx: false, crowd: false, still: true, frame: 1000 },
};
export const Q = { id: 'high', ...LEVELS.high };
export function setQuality(id) { if (!LEVELS[id]) id = 'high'; Object.assign(Q, LEVELS[id], { id }); return Q; }
/** Put the matching classes on a page: the main one, and the pop-out window. */
const LOOKS = { textSize: ['normal', 'small', 'large', 'huge'], plates: ['all', 'mine', 'off'], people: ['all', 'squad', 'me'], toastSpot: ['br', 'bl', 'tr', 'tl'] };
export function dressPage(body, settings) {
  for (const k in LOOKS) for (const v of LOOKS[k].slice(1)) body.classList.toggle(`${k}-${v}`, settings[k] === v);
  body.classList.toggle('noshake', !settings.shake); body.classList.toggle('nobubbles', !settings.bubbles); body.classList.toggle('nochat', !settings.chatShow); for (const k in LEVELS) body.classList.toggle(`q-${k}`, Q.id === k); body.classList.toggle('calm', settings.reducedMotion || Q.still); }
