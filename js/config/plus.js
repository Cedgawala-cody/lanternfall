/* plus.js - Autopilot+ and its keys. Its price is in packs.js. */
export const PLUS = { name: 'Autopilot+' };
/** Keys look like LP-ABCD-EFGH-JKLM. No letters that are easily mixed up. */
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newKey = () => `LP${[...crypto.getRandomValues(new Uint8Array(12))].map((b) => LETTERS[b % 32]).join('')}`;
export const isKey = (t) => /^LP[A-HJ-NP-Z2-9]{12}$/.test(t);
export const showKey = (k) => `LP-${k.slice(2, 6)}-${k.slice(6, 10)}-${k.slice(10)}`;
