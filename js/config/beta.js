/* beta.js - the thank-you for everyone who plays while the game is still being finished.
   It can be claimed once per account until the last moment of 28 February 2027, Philippine time. What was claimed is kept for good. */
export const BETA_END = Date.parse('2027-03-01T00:00:00+08:00');
/** [kind, id, amount], in the words of features/give.js. The class comes last, because it opens a window of its own. */
export const BETA_PACK = [['set', '5', 1], ['outfit', 'firstlight', 1], ['names', 'firstlight', 1], ['honour', 'beta', 1], ['coin', 'gems', 3000], ['coin', 'comets', 20], ['class', 'beta', 1]];
export const BETA_WEAPON = 'firstlight';                    // an heirloom, see grind.js: always on, and it can be raised without an end
export const betaOpen = (now = Date.now()) => now < BETA_END;
