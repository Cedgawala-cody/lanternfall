/* cloud.js - Google sign-in and the online save.
   The browser copy stays the working copy; it is sent up every few minutes and whenever the game is left.
   Each online save has a number. A device may only write on top of the number it last saw, so two devices
   can never quietly overwrite each other. */
import { onWindows } from './where.js';
import { createTill } from './till.js';
import { createVigils } from './vigils.js';
import { createAuctions } from './auctions.js';
import { ONLINE, OWNERS } from '../config/online.js';
import { unpack, toBase64, fromBase64, KEY, useSeal } from '../core/storage.js';
import { shield } from './armour.js';
import { trustTime } from '../core/clock.js';
import { setupGuard } from './guard.js';
import { duration } from '../core/bignum.js';
import { h, icon } from '../ui/dom.js';
import { art } from '../engine/art.js';
import { classFor } from '../config/classes.js';
import { classLook } from '../config/cosmetics.js';
import { bossFor } from '../config/bosses.js';
import { dialog } from '../ui/overlay.js';
import { createBoard, cleanName } from './board.js';
import { createPost } from './post.js';
import { createTalk } from './talk.js';
import { setupChat } from '../ui/chat.js';
import { watchInvites } from '../ui/squadpage.js';
import { createHub } from './hub.js';
import { createNames } from './names.js';
import { watchRanks } from './ranks.js';
import { watchName } from '../ui/rename.js';
import { askName, newPlayer } from '../ui/tabs/ranks.js';

const META = 'lanternfall.cloud', ASIDE = 'lanternfall.aside', EVERY = 5 * 60e3;
const meta = () => { try { return JSON.parse(localStorage.getItem(META)) || {}; } catch { return {}; } }, keep = (m) => localStorage.setItem(META, JSON.stringify(m));

/* Saves shrink to about a quarter, which keeps the free storage free. */
const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s); };
async function shrink(text) { return window.CompressionStream ? `z${b64(await pipe(new TextEncoder().encode(text), new CompressionStream('gzip')))}` : `b${toBase64(text)}`; }
async function grow(s) { return s[0] === 'z' ? new TextDecoder().decode(await pipe(Uint8Array.from(atob(s.slice(1)), (c) => c.charCodeAt(0)), new DecompressionStream('gzip'))) : fromBase64(s.slice(1)); }

const WHY = { 'pc/late': 'That took too long. Press the button to try again.', 'pc/failed': 'The browser could not be opened. Try again.', 'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this page, then try again.', 'auth/popup-closed-by-user': 'The Google window was closed before you finished.', 'auth/cancelled-popup-request': '', 'auth/network-request-failed': 'No internet connection.',
  'auth/unauthorized-domain': 'This web address is not allowed yet. Add it in Firebase under Authentication, Settings, Authorized domains.', 'auth/operation-not-allowed': 'Google sign-in is not switched on in Firebase yet.' };
/** Google refuses to sign people in inside the little browsers of chat apps. */
const inChat = () => /FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|Viber|; wv\)/i.test(navigator.userAgent);

/** The door: a title screen that waits until someone is signed in. */
async function door(api) {
  let who = await api.who(); if (who) return who;
  const note = h('p.gatenote', { role: 'status' }, inChat() ? 'You opened this inside a chat app, where Google does not allow signing in. Open this page in Chrome or Safari instead.' : ''), btn = h('button.btn.go', { type: 'button' }, 'Continue with Google');
  const view = h('div.gatescene'), crowd = h('div.gatecrowd'), fact = (pic, t) => h('span', {}, icon(pic, 24), t);
  try { art.placeLayer(view, 'market', {}); [[7, 6], [21, 8], [33, 7], [58, 9]].forEach(([seed, score], i) => { const im = h('img', { alt: '', style: { '--i': i } }); art.hero(im, classLook(classFor({ seed, score })), 1); crowd.append(im); }); const b = bossFor(150), im = h('img.gateboss', { alt: '' }); art.applyEnemy(im, { ...b, boss: true }); crowd.append(im); } catch (e) { console.warn('The title picture could not be drawn', e); }
  const box = h('div.gate', {}, view, crowd, h('div.gatecard', {}, h('div.gatetop', {}, h('img', { src: 'assets/app/icon-512.png', alt: '', width: 96, height: 96 }), h('div', {}, h('h1', {}, 'Lanternfall'), h('p', {}, 'An idle RPG that climbs by itself.'))), h('div.gatefacts', {}, fact('flag', 'Endless floors'), fact('shirt', 'Summon heroes'), fact('party', 'Play together'), fact('fish', 'Fish, mine, garden')), h('h2', {}, 'Create your account'), h('p.dim', {}, 'New here or coming back, it is the same button.'), btn, note, h('p.dim.small', {}, 'It is free, and there is no new password to remember. Your progress is kept online, so you can carry on from any phone or computer. Other players never see your Google name or email.')));
  document.body.append(box); btn.focus();
  who = await new Promise((done) => { btn.onclick = async () => { const pc = !!window.LanternPC; btn.disabled = !pc; note.textContent = pc ? 'Your browser is open now. Sign in there, and you come back here by itself. If you closed it, press the button again.' : 'Waiting for Google\u2026'; try { done(await api.signIn()); } catch (e) { if (pc && e.code === 'auth/cancelled-popup-request') return; note.textContent = WHY[e.code] ?? `Signing in did not work (${e.code || e.message}).`; btn.disabled = false; } }; });
  box.remove(); return who;
}

const facts = (st, at) => [`Floor ${st.bestFloor}, level ${st.level}`, `${duration(st.stats.playTime)} played`, `Saved ${new Date(at).toLocaleString()}`];
/** Two different games: the player decides. Resolves to 'cloud' or 'here'. */
const choose = (cloud, here, title = 'Which game do you want to keep?') => new Promise((done) => dialog(title, h('div.twosaves', {}, [['Online', cloud], ['On this device', here]].map(([name, s]) => h('div.well', {}, h('h3', {}, name), facts(s.state, s.savedAt).map((x) => h('p.small', {}, x))))),
  [{ label: 'Keep the online game', kind: 'go', run: () => done('cloud') }, { label: 'Keep the game on this device', run: () => done('here') }], { locked: true }));

/** Before the game loads: sign in, and put the right save in place. Returns the live link, or null when offline-only. */
export async function enter(save) {
  if (!ONLINE || window.LanternApp) return null;
  if (onWindows()) { document.body.replaceChildren(h('p.boot', {}, 'On a Windows computer you play in the app. ', h('a', { href: 'download#pc' }, 'Get it here'))); location.replace('download#pc'); await new Promise(() => {}); }
  if (window.top !== window.self) { document.body.replaceChildren(h('p.boot', {}, 'Open Lanternfall in its own tab: ', h('a', { href: location.href, target: '_blank' }, 'open'))); await new Promise(() => {}); }      // never inside somebody else's page
  const time = trustTime(); let api; try { api = shield((await import('./firebase.js')).connect(ONLINE), ['live', 'read', 'who', 'signIn', 'write']); } catch (e) { console.error(e); return { off: 'Could not reach the sign-in service' }; }
  const me = await door(api), m = meta(), link = { me, api, owner: OWNERS.includes(me.uid), rev: 0, sent: 0, state: 'saved' };
  link.plus = link.owner || !!(await Promise.race([api.live?.().then((l) => l?.get(`plus/${me.uid}`)).catch(() => null), new Promise((r) => setTimeout(r, 5000))]));
  await time; useSeal(me.uid);
  if (m.uid && m.uid !== me.uid) { await save.setAside(ASIDE); keep({}); }               // someone else played here
  const mine = m.uid === me.uid ? m : {}, here = await save.peek();
  let cloud = null; try { cloud = await api.read(me.uid); } catch (e) { console.error(e); if (!mine.uid || (here && !here.sealOk)) { await new Promise((done) => dialog('No connection', h('p', {}, 'Your online save could not be reached. Check your internet and try again.'), [{ label: 'Try again', kind: 'go', run: done }], { locked: true })); location.reload(); await new Promise(() => {}); } link.rev = mine.rev; link.state = 'offline'; return link; }
  link.rev = cloud?.rev || 0;
  /* Only a save this account made here itself counts. Anything put on the device by hand is set aside: the online game is used, or a new one begins. */
  if (here && !here.sealOk) { link.tampered = !!(here.sealed || mine.sealed); await save.setAside(ASIDE); if (cloud?.text) await save.adopt(await grow(cloud.text)); keep({ uid: me.uid, rev: link.rev }); return link; }
  if (cloud?.text) {
    const text = await grow(cloud.text); let up = null; try { up = unpack(text); } catch (e) { console.error(e); }
    if (up && cloud.rev !== mine.rev) {                                                  // it changed since this device last looked
      const fresh = !here || (!mine.uid && here.state.stats.playTime < 180), take = fresh || (mine.uid && up.savedAt >= here.savedAt) ? 'cloud' : await choose(up, here);
      if (take === 'cloud') { if (here && !fresh) await save.setAside(ASIDE); await save.adopt(text); }
    } else if (up && !here) await save.adopt(text);
  } else if (cloud && cloud.rev !== mine.rev) await save.adopt(null);                    // started over on another device
  keep({ uid: me.uid, rev: link.rev, ...(here?.sealOk ? { sealed: 1 } : {}) }); return link;
}

/** While the game runs: send it up now and then. */
export function follow(g, link) {
  g.cloud = link; if (!link || !link.api) return;
  link.board = createBoard(g, link); link.post = createPost(g, link); link.sentRev = () => seen;
  setupGuard(g, link); let busy = null, seen = -1;
  const lost = async () => {                                                              // the same game went on somewhere else
    if (link.asking) return; link.asking = true; g.save.save(true); const cloud = await link.api.read(link.me.uid), text = cloud?.text ? await grow(cloud.text) : null, here = await g.save.peek();
    const take = text ? await choose(unpack(text), here, 'You also played on another device') : 'here';
    if (take === 'here') { link.rev = cloud?.rev || 0; keep({ uid: link.me.uid, rev: link.rev }); link.asking = false; seen = -1; return link.push(); }
    g.save.stop(); g.stopped = true; await g.save.adopt(text); keep({ uid: link.me.uid, rev: cloud.rev }); location.reload();
  };
  /** Send the game up. Resolves to true when it is safely online. */
  link.push = (force = false) => busy ??= (async () => {
    if (g.stopped || link.asking || (!force && g.save.rev === seen)) return link.state === 'saved';
    const rev = g.save.rev; link.state = 'sending';
    try { const st = g.s; await link.api.write(link.me.uid, link.rev, { text: await shrink(g.save.packed()), floor: st.bestFloor, level: st.level }); link.rev++; g.save.save(true); keep({ uid: link.me.uid, rev: link.rev, sealed: 1 }); seen = rev; link.sent = Date.now(); link.state = 'saved'; link.board.send(); return true; }
    catch (e) { if (e.conflict) { link.state = 'conflict'; lost(); } else { console.error(e); link.state = 'offline'; } return false; }
  })().finally(() => { busy = null; });
  setInterval(() => link.push(), EVERY); setInterval(() => { if (!g.stopped) link.board.send(); }, 30e3);
  link.names = createNames(g, link);
  link.api.live?.().then((live) => { if (!live) return; live = shield(live, ['now', 'time', 'key', 'add']); link.live = live; watchRanks(g, live); link.talk = createTalk(g, link, live); setupChat(g, link.talk); watchInvites(g); link.hub = createHub(g, link, live); link.auctions = createAuctions(g, link, live, link.hub); link.till = createTill(g, link, live); link.vigils = createVigils(g, link, live); if (!link.owner) live.on(`plus/${link.me.uid}`, (v) => { const was = link.plus; link.plus = g.sim.plus = !!v; if (v && !was) g.bus.emit('plus'); }); g.bus.emit('hub'); }).catch((e) => console.warn('No chat', e)); setTimeout(() => link.push(), 20e3);
  if (!cleanName(g.s.title.name) || g.s.title.name === 'Lamplighter') newPlayer(g); watchName(g);            // the account needs a name before anything else
  /* Ask once about the leaderboards, when nothing else is open and there is something to show. */
  const ask = setInterval(() => { if (g.s.settings.boardAsked || link.owner) return clearInterval(ask); if (g.dark || document.hidden || g.s.bestFloor < 5 || document.querySelector('dialog[open], .cinema, .gate, #admin')) return; clearInterval(ask); askName(g); }, 3000);
  document.addEventListener('visibilitychange', () => { if (document.hidden && Date.now() - link.sent > 30e3) link.push(); });
  addEventListener('online', () => link.push());
  link.leave = async () => { if (!(await link.push(true))) { g.toast('Could not save online. Check your internet, then sign out.'); return; } g.save.stop(); g.stopped = true; await g.save.adopt(null); localStorage.removeItem(META); await link.api.signOut(); location.reload(); };
  /** A hard reset has to reach the online save too, or it would come straight back. */
  link.erase = async () => { await busy; await link.api.write(link.me.uid, link.rev, { text: '', floor: 1, level: 1 }); await link.api.dropLine(link.me.uid).catch(() => {}); keep({ uid: link.me.uid, rev: link.rev + 1 }); };
}

/** The part of Settings about the online save. */
export function cloudPanel(g) {
  const link = g.cloud; if (!link?.api) return null;
  const line = h('p.small'), said = { saved: () => (link.sent ? `Saved online ${duration((Date.now() - link.sent) / 1000)} ago.` : 'Connected.'), sending: () => 'Saving online\u2026', offline: () => 'No connection right now. Your game is safe on this device and goes online later.', conflict: () => 'This game was also played somewhere else.' };
  const el = h('section.sect', {}, h('h2', {}, 'Online save'), h('p', {}, 'Signed in as ', h('b', {}, link.me.name)), line, h('div.row', { style: { margin: '10px 0' } }, h('button.btn.go.slim', { type: 'button', onclick: async () => { g.save.save(true); if (await link.push(true)) g.toast('Saved online'); paint(); } }, 'Save online now'), h('button.btn.slim', { type: 'button', onclick: () => link.leave() }, 'Sign out')), h('p.dim.small', {}, 'Player ID: ', h('span.pid', {}, link.me.uid)));
  const paint = () => { line.textContent = said[link.state](); }; paint(); setInterval(() => { if (el.isConnected) paint(); }, 3000); return el;
}
