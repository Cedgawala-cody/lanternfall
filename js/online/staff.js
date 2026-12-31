/* staff.js - who speaks for the game: Admin, Moderator or Support. It is a sign in the chat, apart from the titles players
   earn. Nobody can give it to themselves: the list is in the database, only the owner may write it, and a sign is looked up
   by account and never taken from a message. */
import { OWNERS } from '../config/online.js';
export const ROLES = { admin: ['Admin', 'Runs the game'], mod: ['Moderator', 'Keeps the chat friendly'], support: ['Support', 'Helps with questions and problems'] };
const list = {};
/** 'admin', 'mod', 'support' or ''. */
export const roleOf = (uid) => (OWNERS.includes(uid) ? 'admin' : Object.hasOwn(list, uid) ? list[uid] : '');
export function watchStaff(g, live) { live.on('staff', (v) => { for (const k in list) delete list[k]; for (const [id, r] of Object.entries(v || {})) if (r === 'mod' || r === 'support') list[id] = r; g.bus.emit('chat'); g.bus.emit('here'); g.bus.emit('staff'); }); }
/** Owner only; the database refuses everybody else. '' takes the sign away. */
export const setRole = (live, uid, role) => live.patch({ [`staff/${uid}`]: role === 'mod' || role === 'support' ? role : null });
export const staffOf = (role) => Object.keys(list).filter((id) => list[id] === role);
