/* talk.js - the chat everyone shares, who is here right now, and announcements. Everything that comes in was
   written by somebody else, so it is checked here and only ever shown as plain text. */
import { OWNERS } from '../config/online.js';
import { heroLook } from '../config/cosmetics.js';
import { PLACES } from '../config/people.js';
import { cleanName, readLook } from './board.js';
import { tierOf } from '../config/nametier.js';
import { createSquad } from './squad.js';
import { checkEvent } from '../config/events.js';
import { pack, wrap, still } from './profile.js';

export const LONGEST = 200, KEEP = 50;
const NEWS = 'lanternfall.news', HIDE = 'lanternfall.hidden', GAP = 2100, DAY = 864e5, SLEEP = 5 * 60e3;
const stored = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* full */ } };
export const cleanText = (v, n = LONGEST) => String(v ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g, ' ').replace(/(\p{M}{3})\p{M}+/gu, '$1').replace(/\s+/g, ' ').trim().slice(0, n);
/** "#ff0000,#00ff00~" -> { list, moving }; the ~ makes the colours run. */
export function colours(v) { const m = /^(#[0-9a-f]{6}(?:,#[0-9a-f]{6}){0,6})(~?)$/i.exec(String(v || '')); return m ? { list: m[1].split(','), moving: !!m[2] } : null; }
const whole = (v) => (Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0);
const person = (x) => { const owner = OWNERS.includes(x.uid), { look, paint, me, gear } = readLook(x.look); return { uid: String(x.uid), name: cleanName(x.name) || 'Traveller', look, me, gear, owner, paint: (owner && colours(x.c)) || paint }; };

const LIVE_NEWS = 15e3; let lastNews = { text: '', at: 0 };
export function createTalk(g, link, live) {
  const came = performance.now();
  const uid = link.me.uid, bus = g.bus; let open = false, last = '', said = 0, stop = null, asleep = 0, tag = {}, hidden = new Set(stored(HIDE, []));
  const face = () => JSON.stringify({ ...heroLook(g.s, g.sim.st.cls), tier: tierOf(g.s) }).slice(0, 4000), named = () => { const n = cleanName(g.s.title.name); return n && n !== 'Lamplighter' ? n : ''; };
  const mine = () => ({ name: named() || 'Traveller', look: face(), ...(link.owner && colours(g.s.settings.paint) ? { c: g.s.settings.paint } : {}) });
  const talk = {
    list: [], here: {}, get online() { return open; }, named,
    async say(text) {
      const t = cleanText(text); if (!t) return 'empty'; if (!named()) return 'name'; if (!open) return 'offline';
      if (Date.now() - said < GAP) return 'slow'; said = Date.now();
      try { await live.say(uid, { ...mine(), text: t }); return 'ok'; } catch (e) { console.warn(e); return 'refused'; }
    },
    /** Owners only: a banner for everybody, which also stays in the chat. */
    async announce(text, ev = g.eventByHand, tb = g.bossByHand) { const t = cleanText(text); if (!t) return false; said = Date.now(); await live.say(uid, { ...mine(), text: t, news: true }, { ...mine(), text: t, ...(ev && ev.until > live.time() ? { ev } : {}), ...(tb && tb.until > live.time() ? { tb } : {}) }); return true; },
    /** Owners only: the world boss, right now. */
    boss(minutes, words) { const from = Math.floor(live.time()); return talk.announce(words, g.eventByHand, { from, until: from + minutes * 60e3 }); },
    /** Owners only: an event for everybody, starting now. It travels with the announcement; null ends it. */
    event(id, minutes, words) { const from = Math.floor(live.time()); return talk.announce(words, id ? { id, from, until: from + minutes * 60e3 } : null); },
    unsay: (key) => live.unsay(key), mute: (who, on) => live.mute(who, on),
    hides: (who) => hidden.has(who),
    hide(who, on) { on ? hidden.add(who) : hidden.delete(who); store(HIDE, [...hidden].slice(-500)); bus.emit('chat'); bus.emit('here'); },
    /** Tell the others where I am. */
    async be(force = false) {
      if (!open || g.stopped) return; const s = g.s, me = { ...pack(s, g.sim), ...((s.place || g.room) && g.walkTo ? g.walkTo : {}), ...(g.room?.id ? { h: g.room.id } : {}) };
      const card = { ...mine(), level: whole(s.level), floor: whole(s.bestFloor), place: s.place && s.place !== 'house' && !g.room ? s.place : '', ...tag }, plainLook = card.look; card.look = wrap(heroLook(s, g.sim.st.cls), tierOf(s), me);
      const key = JSON.stringify([card.name, plainLook, still(me), card.c, card.place, me.x, me.y, me.h, card.wave, Math.floor(card.floor / 10)]); if (!force && key === last) return; last = key;
      try { await live.be(uid, card); } catch (e) { last = ''; console.warn('Could not say where I am', e.code || e); }
    },
    wave(name) { tag = { wave: `waves at ${name}`.slice(0, 60), waveAt: Math.floor(live.time()) }; return talk.be(true); },
    /** Listen to who is here only while somebody is looking. */
    watch() { const R = g.renderer, on = !!(talk.looking || g.s.place || g.room?.id || document.getElementById('admin') || (['town', 'online'].includes(R.current) && !R.focused)); if (on && !stop) stop = live.here(gather); else if (!on && stop) { stop(); stop = null; } },
    /** Real players in one house. */
    inside(id) { return Object.values(talk.here).filter((p) => p.me?.h === id && p.uid !== uid && !hidden.has(p.uid)).sort((a, b) => a.at - b.at); },
    /** Real players in the place where I am. */
    around() { return g.s.place && g.s.place !== 'house' ? Object.values(talk.here).filter((p) => p.place === g.s.place && p.uid !== uid && !hidden.has(p.uid)).sort((a, b) => b.owner - a.owner || a.at - b.at) : []; },
  };
  const readCard = (id, x) => ({ ...person({ ...x, uid: id }), level: whole(x.level), floor: whole(x.floor), place: Object.hasOwn(PLACES, x.place || '') ? x.place : '', at: whole(x.at) });
  talk.myLook = () => heroLook(g.s, g.sim.st.cls); talk.myGear = () => tierOf(g.s)[1];
  let waves = {};
  function gather(all) {
    const out = {};
    for (const [id, x] of Object.entries(all).slice(0, 300)) { if (!x || typeof x !== 'object') continue; out[id] = readCard(id, x);
      if (x.wave && whole(x.waveAt) > (waves[id] ?? 0)) { if (waves[id] !== undefined || live.time() - x.waveAt < 8000) setTimeout(() => bus.emit('say', { seed: `u:${id}`, text: cleanText(x.wave, 60) }), 300); waves[id] = whole(x.waveAt); } else waves[id] ??= 0; }
    talk.here = out; bus.emit('here');
  }
  live.chat((m) => {
    if (typeof m.text !== 'string') return; const x = { ...person(m), key: m.key, text: cleanText(m.text), at: whole(m.at), news: !!m.news && OWNERS.includes(m.uid) }; if (!x.text || live.time() - x.at > DAY) return;
    talk.list.push(x); if (talk.list.length > KEEP) talk.list.shift(); const fresh = live.time() - x.at < 15e3 && x.uid !== uid && !hidden.has(x.uid);
    bus.emit('chat', fresh ? x : null); if (live.time() - x.at < 15e3 && !hidden.has(x.uid)) bus.emit('say', { seed: `u:${x.uid}`, text: x.text });
  }, (key) => { const n = talk.list.length; talk.list = talk.list.filter((m) => m.key !== key); if (talk.list.length !== n) bus.emit('chat'); });
  live.news((n) => { const at = whole(n.at); if (OWNERS.includes(n.uid)) { g.eventByHand = checkEvent(n.ev); g.bossByHand = n.tb && Number.isFinite(n.tb.from) && Number.isFinite(n.tb.until) && n.tb.until > n.tb.from && n.tb.until - n.tb.from <= 36e5 ? { from: n.tb.from, until: n.tb.until } : null; bus.emit('worldEvent'); } if (!OWNERS.includes(n.uid) || at <= stored(NEWS, 0) || live.time() - at > DAY) return; const text = cleanText(n.text); store(NEWS, at); if (!text || live.time() - at > Math.min(LIVE_NEWS, performance.now() - came) || (text === lastNews.text && Math.abs(at - lastNews.at) < 1e4)) return; lastNews = { text, at };          // only for whoever is here at that moment, and once
    bus.emit('news', { ...person(n), text, at, until: Date.now() + LIVE_NEWS }); });
  link.squad = createSquad(g, link, live, readCard);
  live.gifts(uid, (box) => link.post.open(box));
  live.line((on) => { open = on; last = ''; if (on) { talk.be(true); link.squad.listen(); if (Math.random() < 0.3) live.sweep().catch(() => {}); } bus.emit('here'); });
  bus.on('place', () => { talk.watch(); setTimeout(() => talk.be(), 100); }); talk.watch();
  /* The free plan has room for 100 open lines, so a game nobody has looked at for five minutes hangs up. */
  setInterval(() => { if (g.stopped) { live.close(); return; } const away = document.hidden || g.dark; if (!away) { if (asleep === -1) live.open(); asleep = 0; talk.be(); talk.watch(); } else if (!asleep) asleep = Date.now(); else if (asleep > 0 && Date.now() - asleep > (link.squad.on ? SLEEP * 12 : SLEEP)) { asleep = -1; live.close(); } }, 10e3);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !g.dark && asleep === -1) { live.open(); asleep = 0; } });
  return talk;
}
