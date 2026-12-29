/* fancy.js - how ornate something looks, from its grade or from how deep you are.
   0 plain, 1 gilded (S, SS), 2 molten (SSS to SXX), 3 prismatic (XXX to EXX), 4 celestial (Z and beyond). */
export const gradeTier = (score) => { const l = Math.floor(score + 1e-6); return l >= 14 ? 4 : l >= 11 ? 3 : l >= 8 ? 2 : l >= 6 ? 1 : 0; };
export const rarityTier = (r) => (r >= 10 ? 4 : r >= 8 ? 3 : r >= 6 ? 2 : r >= 5 ? 1 : 0);
export const floorTier = (f) => (f >= 1000 ? 4 : f >= 500 ? 3 : f >= 250 ? 2 : f >= 100 ? 1 : 0);
/** Class suffixes for h(): '.lux.lux2' or ''. */
export const luxClass = (tier) => (tier ? `.lux.lux${tier}` : '');
export const gradeClass = (score) => luxClass(gradeTier(score));

/** Set or change the ornament tier on an existing element. */
export function setLux(el, tier) {
  if (el._lux === tier) return;
  el._lux = tier;
  el.classList.remove('lux', 'lux1', 'lux2', 'lux3', 'lux4');
  if (tier) el.classList.add('lux', `lux${tier}`);
}
