/* ranks.js - the ranks around a name: <before> name <after>. They are not titles: nobody earns, buys or picks one. The list
   and who has what are in the database, only the owner may write there, and a rank is always looked up by account and
   never taken from a message, so nobody can fake one. */
import { OWNERS } from '../config/online.js';
import { cleanName } from './board.js';
export const BUILT_IN = { admin: { n: 'ADMIN', a: '#ff3f6c', b: '#ff9a2e' }, mod: { n: 'MODERATOR', a: '#0f9d58', b: '#35c46a' }, support: { n: 'SUPPORT', a: '#2467e0', b: '#29a8f0' } }, LONGEST = 16;
let list = {}, held = {}, turn = 0, best = [];
const hex = (v, or) => (/^#[0-9a-f]{6}$/i.test(v) ? v : or), tidy = (r) => { const n = cleanName(r?.n).slice(0, LONGEST); return n ? { n, a: hex(r.a, '#6a5acd'), b: hex(r.b, hex(r.a, '#6a5acd')) } : null; };
const sort = (v) => { const out = { ...BUILT_IN }; for (const [id, r] of Object.entries(v || {})) { const t = tidy(r); if (t && /^[\w-]{1,24}$/.test(id)) out[id] = t; } return out; }; list = sort();
/** Every rank there is: [id, { n, a, b }]. */
export const allRanks = () => Object.entries(list);
export const rankBy = (id) => (Object.hasOwn(list, id) ? list[id] : null);
/** Grows with every change, for lists that keep their rows. */
export const ranksTurn = () => turn;
/** The ten who climbed deepest carry their place after the name, by themselves. Gold, silver, bronze, then violet. */
const METAL = [['#ffe27a', '#ffb52e'], ['#f2f6ff', '#b9c4dd'], ['#ffc08a', '#d9803f']], VIOLET = ['#7c4dff', '#b04dff'];
export const topRank = (place) => { if (!(place >= 1 && place <= 10)) return null; const [a, b] = METAL[place - 1] || VIOLET; return { n: `TOP ${place}`, a, b }; };
export const placeOf = (uid) => best.indexOf(uid) + 1;
/** uids, deepest first. True when something changed. */
export function setBest(l) { const next = l.slice(0, 10).map(String); if (next.join() === best.join()) return false; best = next; turn++; return true; }
/** The ids somebody has: { p: before the name, s: after it }. The owner is an admin until told otherwise. */
export const idsOf = (uid) => { const x = Object.hasOwn(held, uid) ? held[uid] : null; return { p: x?.p || (OWNERS.includes(uid) ? 'admin' : ''), s: x?.s || '' }; };
export const ranksOf = (uid) => { if (!uid) return { p: null, s: null, t: null }; const x = idsOf(uid); return { p: rankBy(x.p), s: rankBy(x.s), t: topRank(placeOf(uid)) }; };
/** Everybody with a rank: [uid, { n, p, s }]. */
export const holders = () => Object.entries(held).filter(([, x]) => rankBy(x?.p) || rankBy(x?.s));
export function watchRanks(g, live) { live.on('ranks', (v) => { list = sort(v?.list); held = v?.of || {}; turn++; for (const e of ['ranks', 'chat', 'here']) g.bus.emit(e); }); }

/* Owner only: the database refuses everybody else. */
export const saveRank = (live, id, r) => { const t = tidy(r); return t ? live.patch({ [`ranks/list/${id || `r${Date.now().toString(36)}`}`]: t }) : Promise.reject(new Error('A rank needs a name')); };
export const dropRank = (live, id) => { const p = { [`ranks/list/${id}`]: null }; for (const [uid, x] of Object.entries(held)) for (const k of ['p', 's']) if (x?.[k] === id) p[`ranks/of/${uid}/${k}`] = null; return live.patch(p); };
/** side: 'p' before the name, 's' after it. '' takes it away; '-' keeps the owner without one. */
export const giveRank = (live, uid, name, side, id) => { const next = { ...(held[uid] || {}), [side]: id || (side === 'p' && OWNERS.includes(uid) ? '-' : null) }; return live.patch({ [`ranks/of/${uid}`]: next.p || next.s ? { n: cleanName(name), p: next.p || null, s: next.s || null } : null }); };
