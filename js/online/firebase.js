/* firebase.js - the only file that talks to Firebase. Loaded only when js/config/online.js is filled in. */
import { initializeApp } from '../vendor/firebase/firebase-app.js';
import { getAuth, onAuthStateChanged, signInWithPopup, signInWithCredential, signOut, GoogleAuthProvider } from '../vendor/firebase/firebase-auth.js';
import { getFirestore, doc, getDoc, setDoc, deleteDoc, runTransaction, serverTimestamp, collection, query, where, orderBy, limit, getDocs, getCount } from '../vendor/firebase/firebase-firestore-lite.js';

export function connect(config) {
  const app = initializeApp(config), auth = getAuth(app), db = getFirestore(app), at = (uid) => doc(db, 'saves', uid);
  const person = (u) => u && { uid: u.uid, name: u.displayName || u.email || 'Traveller', email: u.email || '' };
  return {
    /** Who is signed in on this device already, or null. */
    who: () => new Promise((done) => { const off = onAuthStateChanged(auth, (u) => { off(); done(person(u)); }, () => { off(); done(null); }); }),
    signIn: async () => {
      if (window.LanternPC) { const r = await window.LanternPC.signIn(); if (!r?.token) throw Object.assign(new Error('The sign-in did not come back'), { code: { cancelled: 'auth/cancelled-popup-request', late: 'pc/late' }[r?.error] || 'pc/failed' }); return person((await signInWithCredential(auth, GoogleAuthProvider.credential(r.token))).user); }      // the Windows app, see desktop/Door.cs
      const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); return person((await signInWithPopup(auth, p)).user); },
    signOut: () => signOut(auth),
    read: async (uid) => { const s = await getDoc(at(uid)); return s.exists() ? s.data() : null; },
    /* Leaderboards: one line for each player who joined. */
    putLine: (uid, line) => setDoc(doc(db, 'board', uid), { ...line, at: serverTimestamp() }),
    line: async (uid) => { const s = await getDoc(doc(db, 'board', uid)); return s.exists() ? s.data() : null; },
    dropLine: (uid) => deleteDoc(doc(db, 'board', uid)),
    top: async (key, n) => (await getDocs(query(collection(db, 'board'), orderBy(key, 'desc'), limit(n)))).docs.map((d) => ({ ...d.data(), uid: d.id })),
    above: async (key, value) => (await getCount(query(collection(db, 'board'), where(key, '>', value)))).data().count,
    /** Owners only: shut somebody out of the rankings. */
    ban: async (uid, why) => { await setDoc(doc(db, 'bans', uid), { why, at: serverTimestamp() }); await deleteDoc(doc(db, 'board', uid)); }, unban: (uid) => deleteDoc(doc(db, 'bans', uid)),
    /** Chat, presence, announcements and presents. Null when no address for it is filled in. */
    live: async () => (config.databaseURL ? (await import('./firebase-live.js')).live(app, config.databaseURL) : null),
    /** Writes only if nobody else wrote since `rev`; otherwise throws an error with conflict = true. */
    write: (uid, rev, data) => runTransaction(db, async (t) => {
      const s = await t.get(at(uid)), now = s.exists() ? s.data().rev : 0;
      if (now !== rev) throw Object.assign(new Error('Played somewhere else'), { conflict: true });
      t.set(at(uid), { ...data, rev: rev + 1, at: serverTimestamp() });
    }),
  };
}
