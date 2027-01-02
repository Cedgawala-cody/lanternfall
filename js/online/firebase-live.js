/* firebase-live.js - the lines that stay open: chat, who is here, announcements and presents. Firebase Realtime Database. */
import { getDatabase, ref, onChildAdded, onChildRemoved, onValue, push, update, set, remove, onDisconnect, serverTimestamp, query, limitToLast, limitToFirst, orderByChild, equalTo, endAt, get, increment, goOffline, goOnline, forceWebSockets } from '../vendor/firebase/firebase-database.js';

const DAY = 864e5;
export function live(app, url) {
  if (window.LanternPC) forceWebSockets();                  // the other way in needs a real browser, and would be tried after any short session
  const db = getDatabase(app, url), at = (p) => ref(db, p), now = serverTimestamp; let skew = 0;
  const oops = (what) => (e) => console.warn(`${what} cannot be read`, e.code || e);
  onValue(at('.info/serverTimeOffset'), (s) => { skew = s.val() || 0; });
  return {
    time: () => Date.now() + skew,
    /** fn(true) every time the line opens, fn(false) when it drops. */
    line: (fn) => onValue(at('.info/connected'), (s) => fn(!!s.val())),
    open: () => goOnline(db), close: () => goOffline(db),
    chat(add, gone) { const q = query(at('chat'), limitToLast(50)); onChildAdded(q, (s) => add({ ...s.val(), key: s.key }), oops('Chat')); onChildRemoved(q, (s) => gone(s.key)); },
    say(uid, msg, news = null) { const key = push(at('chat')).key; return update(ref(db), { [`chat/${key}`]: { ...msg, uid, at: now() }, [`talk/${uid}`]: now(), ...(news ? { news: { ...news, uid, at: now() } } : {}) }); },
    unsay: (key) => remove(at(`chat/${key}`)),
    /** Yesterday's talk is thrown away, a little at a time, by whoever comes by. */
    async sweep() { const old = await get(query(at('chat'), orderByChild('at'), endAt(Date.now() + skew - DAY - 60e3), limitToFirst(25))), jobs = []; old.forEach((s) => { jobs.push(remove(s.ref)); }); await Promise.all(jobs); },
    news: (fn) => onValue(at('news'), (s) => s.val() && fn(s.val()), oops('Announcements')),
    /** Everyone who is here now. Returns a function that stops listening. */
    here: (fn) => onValue(at('here'), (s) => fn(s.val() || {}), oops('Players')),
    async be(uid, card) { const me = at(`here/${uid}`); await onDisconnect(me).remove(); await set(me, { ...card, at: now() }); },
    away: (uid) => remove(at(`here/${uid}`)),
    gifts: (uid, fn) => onValue(at(`gifts/${uid}`), (s) => fn(Object.entries(s.val() || {}).map(([key, v]) => ({ ...v, key }))), oops('Presents')),
    give: (uid, present) => set(push(at(`gifts/${uid}`)), { ...present, at: now() }),
    taken: (uid, key) => remove(at(`gifts/${uid}/${key}`)),
    /* Squads. patch() changes several places at once; null removes. */
    now, add: (n) => increment(n), key: (p) => push(at(p)).key, patch: (o) => update(ref(db), o),
    squad: (id, fn) => onValue(at(`squads/${id}`), (s) => fn(s.val(), false), () => fn(null, true)),
    invites: (uid, fn) => onValue(at(`invites/${uid}`), (s) => fn(s.val()), oops('Invitations')),
    one: (uid, fn) => onValue(at(`here/${uid}`), (s) => fn(s.val()), oops('Mate')),
    /* Plain reading, writing and listening, for the market, clans, boards and the world boss. list() sorts by a field. */
    get: async (p) => (await get(at(p))).val(),
    async list(p, by, n, eq = null) { const s = await get(eq === null ? query(at(p), orderByChild(by), limitToLast(n)) : query(at(p), orderByChild(by), equalTo(eq), limitToLast(n))), out = []; s.forEach((x) => { out.unshift({ ...x.val(), key: x.key }); }); return out; },
    on: (p, fn) => onValue(at(p), (s) => fn(s.val()), oops(p.split('/')[0])),
    recent: (p, n, fn) => onValue(query(at(p), limitToLast(n)), (s) => { const out = []; s.forEach((x) => { out.push({ ...x.val(), key: x.key }); }); fn(out); }, oops(p.split('/')[0])),
    mute: (uid, on) => (on ? set(at(`muted/${uid}`), true) : remove(at(`muted/${uid}`))),
  };
}
