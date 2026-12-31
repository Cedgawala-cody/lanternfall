/* hub.js - what players do together besides talking: boards and prizes, the world boss, the market, clans, visits and gift codes.
   Everything that comes from outside is checked here before the game touches it. */
import { newKey, isKey } from '../config/plus.js';
import { fmt } from '../core/bignum.js';
import { cleanItem } from '../core/state.js';
import { OWNERS } from '../config/online.js';
import { okCrest } from '../config/crest.js';
import { itemName, gradeScore, plausible } from '../engine/items.js';
import { LOOT, rarity } from '../config/balance.js';
import { JOBS } from '../features/craft.js';
import * as L from '../features/league.js';
import * as Give from '../features/give.js';
import * as Home from '../features/home.js';
import { cleanName } from './board.js';
import { parseSafe } from './armour.js';
import { cleanText } from './talk.js';
import { SCORE, SEAT, TOP_PRICE, most } from '../config/fair.js';

const num = (v, max = 1e15) => (Number.isFinite(v) ? Math.max(0, Math.min(max, v)) : 0), parse = parseSafe;
export const MATS = { ...Object.fromEntries(Object.entries(JOBS).map(([k, v]) => [k, v.mat])), pantry: 'Fresh crops', comets: 'Comet Tickets' }, MARKET = { mine: 8, fee: 0.05 }, CLAN = { max: 30, price: 500, chat: 50 };
const matOf = (s, k) => (k === 'comets' ? s.wish.comets : k === 'pantry' ? s.farm.pantry : s.craft.mat[k] || 0), addMat = (s, k, n) => { if (k === 'comets') s.wish.comets += n; else if (k === 'pantry') s.farm.pantry += n; else s.craft.mat[k] += n; };
export function createHub(g, link, live) {
  const uid = link.me.uid, s_ = () => g.s, now = () => live.time(), me = () => link.talk.named() || 'Traveller', up = () => link.talk.online, seen = {}, sent = {}; let stopClan = null, clanId = null, homeSent = '', homeAt = 0, listAt = 0, markAt = 0;
  const need = () => { if (link.banned) throw new Error('Online play is closed for this account.'); if (!up()) throw new Error('No connection right now. Try again in a moment.'); if (!link.talk.named()) throw new Error('Choose a name first, under Battle, Rankings.'); };
  const hub = {
    uid, clan: null, talkOfClan: [], likes: [], now, get online() { return up(); },

    /* ---------- Boards ---------- */
    async top(id) { if (seen[id] && Date.now() - seen[id].at < 25e3) return seen[id].list; const list = (await live.list(`scores/${id}`, 'v', 50 + OWNERS.length)).filter((x) => !OWNERS.includes(x.key)).slice(0, 50).map((x) => ({ uid: String(x.key), name: cleanName(x.n) || 'Traveller', v: num(x.v), w: cleanText(x.w || '', 24) })); seen[id] = { at: Date.now(), list }; return list; },
    async sendBoards() { const s = s_(); if (link.owner || link.banned || !up() || !link.talk.named()) return; for (const [id, [full, w]] of Object.entries(s.league.best)) { if (!full || s.league.owed.includes(id) || sent[id] === full) continue; const was = sent[id], lim = SCORE[id.split('-')[0]]; sent[id] = full; try { let v = full; if (lim) { const x = await live.get(`scores/${id}/${uid}`); v = Math.min(full, Math.floor(most(lim, x && { v: num(x.v), at: num(x.at) }, now()))); if (x && v <= x.v) { sent[id] = was; continue; } if (v < full) sent[id] = was; } await live.patch({ [`scores/${id}/${uid}`]: { n: me(), v, ...(w ? { w: cleanText(w, 24) } : {}), at: live.now() } }); delete seen[id]; } catch (e) { sent[id] = was; console.warn('Score not sent', e); } } },
    async prizes() { const s = s_(); if (!up()) return; for (const id of [...s.league.owed]) { try { const list = link.owner ? [] : await hub.top(id), r = L.prize(s, id, list.findIndex((x) => x.uid === uid) + 1); g.changed(true); g.toast(`${r.place ? `Place ${r.place}` : 'Taking part'}, ${r.what}: +${r.gems} gems${r.comets ? `, ${r.comets} Comet Tickets` : ''}`, { kind: 'players', color: 'var(--gold)', ms: 10000 }); g.chimes.play('legendary'); } catch (e) { console.warn('Prize later', e); return; } } },

    /* ---------- Market ---------- */
    read(x) { const o = { key: String(x.key), uid: String(x.u), name: cleanName(x.n) || 'Traveller', price: Math.floor(num(x.g, 1e9)), at: num(x.at), sold: x.s ? { uid: String(x.s.u), name: cleanName(x.s.n) || 'Traveller', at: num(x.s.at) } : null, kind: x.k }, d = parse(x.i); if (!d || o.price < 1) return null;
      if (x.k === 'mat') { const n = Math.floor(num(d.n, 1e6)); return Object.hasOwn(MATS, String(d.m)) && n > 0 ? { ...o, mat: d.m, n, title: `${fmt(n)} ${MATS[d.m]}`, score: 0 } : null; }
      if (x.k !== 'gear') return null; try { const it = cleanItem({ ...d, id: 1, lock: false }); if (!it || it.affixes.length > 12 || it.ilvl > 1e8 || it.rar > 200 || !plausible(it)) return null; return { ...o, item: it, title: itemName(it), color: rarity(it.rar).color, score: gradeScore(it) }; } catch { return null; } },
    async market() { return (await live.list('market', 'at', 150)).map(hub.read).filter((x) => x && !x.sold); },
    async mine() { return (await live.list('market', 'u', 40, uid)).map(hub.read).filter(Boolean); },
    canUse: (o) => !o.item || o.item.ilvl <= s_().bestFloor * 1.5 + 15,
    /** Take a thing out of the bag to sell it. back() puts it in again. */
    takeOut(what) {
      const s = s_(); let k, i, back; if (what.item) { const it = s.inventory.find((x) => x.id === what.item); if (!it) throw new Error('That item is not in your bag any more.'); s.inventory = s.inventory.filter((x) => x !== it); g.sim.dirty.inventory = true; k = 'gear'; i = JSON.stringify({ ...it, lock: false }); back = () => s.inventory.push(it); } else { const n = Math.floor(num(what.n, 1e6)); if (n < 1 || matOf(s, what.mat) < n) throw new Error(`You do not have that many ${MATS[what.mat]}.`); addMat(s, what.mat, -n); k = 'mat'; i = JSON.stringify({ m: what.mat, n }); back = () => addMat(s, what.mat, n); }
      return { k, i, back };
    },
    async sell(what, price) {
      need(); const s = s_(); price = Math.floor(num(price, TOP_PRICE)); if (price < 1) throw new Error('Set a price in gems.'); if ((await hub.mine()).filter((x) => !x.sold).length >= MARKET.mine) throw new Error(`You can have ${MARKET.mine} offers at a time.`);
      const { k, i, back } = hub.takeOut(what);
      try { await live.patch({ [`market/${live.key('market')}`]: { u: uid, n: me(), k, i, g: price, at: live.now() } }); } catch (e) { back(); throw new Error('The offer was not accepted. You keep it.', { cause: e }); } g.changed(true); g.bus.emit('gear');
    },
    deliver(o) { const s = s_(); if (s.league.trades.includes(o.key)) return false; s.league.trades.unshift(o.key); s.league.trades.length = Math.min(200, s.league.trades.length); if (o.mat) addMat(s, o.mat, o.n); else { const it = { ...o.item, id: s.nextId++, lock: true }; while (s.inventory.length >= LOOT.inventoryCap && s.inventory.some((x) => !x.lock)) { s.inventory.push(it); g.sim.trimInventory(); s.inventory = s.inventory.filter((x) => x !== it); } s.inventory.push(it); } g.sim.dirty.inventory = true; g.changed(true); g.bus.emit('gear'); return true; },
    async buy(o) {
      need(); const s = s_(); if (s.gems < o.price) throw new Error('Not enough gems.'); if (!hub.canUse(o)) throw new Error('That gear is too deep for you. Climb a little further first.');
      s.gems -= o.price; try { await live.patch({ [`market/${o.key}/s`]: { u: uid, n: me(), at: live.now() } }); } catch (e) { s.gems += o.price; throw new Error('Somebody else was faster.', { cause: e }); } hub.deliver(o); g.save.save(true);
    },
    async takeBack(o) { need(); await live.patch({ [`market/${o.key}`]: null }); hub.deliver({ ...o, key: `back-${o.key}`.slice(0, 24) }); },
    /** Money for what was sold, and things bought just before the game closed. */
    async settle() {
      if (!up()) return 0; const s = s_(); let got = 0;
      for (const o of await hub.mine()) { if (!o.sold) continue; const id = `paid${o.key}`.slice(0, 24); if (!s.league.trades.includes(id)) { s.league.trades.unshift(id); const pay = Math.max(1, Math.floor(o.price * (1 - MARKET.fee))); s.gems += pay; got += pay; g.toast(`${o.sold.name} bought your ${o.title}: +${fmt(pay)} gems`, { kind: 'players', color: 'var(--gold)', ms: 8000 }); g.changed(true); } if (now() - o.sold.at > 36e5) live.patch({ [`market/${o.key}`]: null }).catch(() => {}); }
      for (const x of await live.list('market', 's/u', 20, uid)) { const o = hub.read(x); if (o && hub.deliver(o)) g.toast(`Delivered from the market: ${o.title}`, { color: 'var(--gold)' }); } return got;
    },

    /* ---------- Clans of real players ---------- */
    readClan(id, c) { if (!c || typeof c !== 'object') return null; const week = L.weekOf(now()), seats = Object.entries(c.seats || {}).slice(0, 60).map(([u, x]) => ({ uid: u, name: cleanName(x?.n) || 'Traveller', at: num(x?.at), week: x?.w === week ? num(x.v) : 0, total: num(x?.t) })).sort((a, b) => b.week - a.week || b.total - a.total), total = seats.reduce((n, x) => n + x.total, 0); return { id, name: cleanText(c.n || '', 24) || 'A guild', color: /^#[0-9a-f]{6}$/.test(c.c) ? c.c : '#b5483f', emblem: okCrest(c.e), boss: String(c.b), open: !!c.open, seats, week: seats.reduce((n, x) => n + x.week, 0), total, level: 1 + Math.floor(Math.sqrt(total / 400)) }; },
    async clans() { const w = L.weekOf(now()); return (await live.list('clanlist', 'v', 200)).map((x) => ({ id: String(x.key), name: cleanText(x.n || '', 24) || 'A guild', color: /^#[0-9a-f]{6}$/.test(x.c) ? x.c : '#b5483f', emblem: okCrest(x.e), members: Math.floor(num(x.m, 40)), week: x.w === w ? num(x.v) : 0, open: !!x.open, level: 1 + Math.floor(Math.sqrt(num(x.t) / 400)) })).sort((a, b) => b.week - a.week || b.members - a.members); },
    listLine: (c, more = {}) => ({ n: c.name, c: c.color, e: c.emblem, m: Math.min(40, c.seats.length), v: Math.round(c.week), w: L.weekOf(now()), t: Math.round(c.total), open: c.open, ...more }),
    seat: () => ({ n: me(), at: live.now(), w: L.weekOf(now()), v: 0, t: 0 }),
    async found(name, color, emblem, price = CLAN.price) { need(); const s = s_(); name = cleanText(name, 24).trim(); if (name.length < 3) throw new Error('The name needs at least three letters.'); if (s.gems < price) throw new Error(`Founding a guild takes ${price} gems.`); if (s.league.clan) throw new Error('Leave your guild first.'); const id = live.key('clans'); s.gems -= price; try { await live.patch({ [`clans/${id}`]: { n: name, c: color, e: emblem, b: uid, open: true, seats: { [uid]: hub.seat() } }, [`clanlist/${id}`]: { n: name, c: color, e: emblem, m: 1, v: 0, w: L.weekOf(now()), t: 0, open: true } }); } catch (e) { s.gems += price; throw new Error('That did not work. Nothing was spent.', { cause: e }); } hub.enterClan(id); },
    /** The guild somebody runs in their own game goes on the public list too, free, so real players can find it. */
    async listMine() { const u = s_().guild; if (!u) throw new Error('Found a guild first.'); let name = cleanText(u.name || '', 24).trim(); if (name.length < 3) name = `${name} Guild`.trim(); await hub.found(name, /^#[0-9a-f]{6}$/i.test(u.color) ? u.color.toLowerCase() : '#b5483f', okCrest(u.emblem), 0); },
    /** Nobody but you in it: such a guild does not keep you from joining another. */
    get solo() { return !!hub.clan && hub.clan.boss === uid && hub.clan.seats.length === 1; },
    async join(id) { need(); if (s_().league.clan && !hub.solo) throw new Error('Leave your guild first.'); const c = hub.readClan(id, await live.get(`clans/${id}`)); if (!c) throw new Error('That guild is gone.'); Object.assign(c, hub.markOf(await live.get(`clanlist/${id}`))); if (!c.open) throw new Error('That guild is not taking anybody right now.'); if (c.seats.length >= CLAN.max) throw new Error('That guild is full.'); if (c.seats.some((x) => x.uid === uid)) return hub.enterClan(id); if (s_().league.clan) await hub.leaveClan(); await live.patch({ [`clans/${id}/seats/${uid}`]: hub.seat() }); hub.enterClan(id); live.patch({ [`clanlist/${id}`]: hub.listLine(c, { m: Math.min(40, c.seats.length + 1) }) }).catch(() => {}); },
    enterClan(id) { s_().league.clan = id; s_().league.listed = true; s_().league.crest = ''; g.changed(true); hub.watchClan(); },
    async leaveClan() { need(); const c = hub.clan, id = s_().league.clan, alone = c && c.seats.length <= 1; try { if (alone && c.boss === uid) { await live.patch({ [`clans/${id}`]: null }); await live.patch({ [`clanlist/${id}`]: null }).catch(() => {}); } else { if (c?.boss === uid) await live.patch({ [`clans/${id}/b`]: c.seats.find((x) => x.uid !== uid).uid }); await live.patch({ [`clans/${id}/seats/${uid}`]: null }); } } finally { s_().league.clan = ''; hub.watchClan(); g.changed(true); } },
    mark: null, markOf: (v) => (v && typeof v === 'object' && /^#[0-9a-f]{6}$/.test(v.c) ? { color: v.c, emblem: okCrest(v.e) } : null),
    /** What stands under my name for everybody. */
    wear() { const c = hub.clan; g.sim.badge = c && { name: c.name, color: c.color, emblem: c.emblem, level: c.level }; },
    async setCrest(color, emblem) { need(); const c = hub.clan; if (!c || c.boss !== uid) throw new Error('Only the leader can change the crest.'); color = color.toLowerCase(); const m = { color, emblem: okCrest(emblem) }; await live.patch({ [`clanlist/${c.id}`]: hub.listLine({ ...c, ...m }) }); s_().league.crest = `${m.color}|${m.emblem}`; hub.mark = m; Object.assign(hub.clan, m); hub.wear(); g.bus.emit('clan'); g.changed(true); },
    kick: (who) => live.patch({ [`clans/${s_().league.clan}/seats/${who}`]: null }), setOpen: (on) => live.patch({ [`clans/${s_().league.clan}/open`]: on }),
    async clanSay(text) { need(); const t = cleanText(text).trim(); if (t) await live.patch({ [`clanchat/${s_().league.clan}/${live.key('clanchat')}`]: { u: uid, n: me(), t, at: live.now() } }); },
    watchClan() {
      const id = s_().league.clan; if (id === clanId) return; stopClan?.(); stopClan = null; clanId = id; hub.clan = null; hub.mark = null; hub.wear(); hub.talkOfClan = []; g.sim.clan = null; g.sim.recompute(); if (!id) { g.bus.emit('clan'); return; }
      const a = live.on(`clans/${id}`, (v) => { const c = hub.readClan(id, v); if (!c || !c.seats.some((x) => x.uid === uid)) { if (hub.clan || (v === null && up())) { s_().league.clan = ''; g.toast(c ? 'You are no longer in that guild.' : 'Your guild was closed.'); hub.watchClan(); g.changed(true); } return; } hub.clan = Object.assign(c, hub.mark || {}); hub.wear(); const gain = 1 + Math.min(0.5, c.level * 0.02); if (g.sim.clan !== gain) { g.sim.clan = gain; g.sim.recompute(); } const sig = `${id}|${c.seats.length}|${c.open}`; if (c.boss === uid && sig !== hub.line) { const first = !hub.line; hub.line = sig; if (!first) live.patch({ [`clanlist/${id}`]: hub.listLine(c) }).catch(() => {}); } if (c.boss !== uid && !c.seats.some((x) => x.uid === c.boss) && c.seats[0].uid === uid) live.patch({ [`clans/${id}/b`]: uid }).catch(() => {}); g.bus.emit('clan'); });
      const b = live.recent(`clanchat/${id}`, CLAN.chat, (l) => { hub.talkOfClan = l.map((m) => ({ uid: String(m.u), name: cleanName(m.n) || 'Traveller', text: cleanText(m.t || ''), at: num(m.at) })).filter((m) => m.text); g.bus.emit('clanchat'); }); 
      /* The newest crest is on the public list, where its leader may change it. An old copy of the game may put the old one back: then the leader's game corrects it. */
      const d = live.on(`clanlist/${id}`, (v) => { const m = hub.markOf(v); if (!m) return; const mine = s_().league.crest.split('|'); if (hub.clan?.boss === uid && mine[1] && (mine[0] !== m.color || mine[1] !== m.emblem) && Date.now() > markAt) { markAt = Date.now() + 60e3; hub.setCrest(mine[0], mine[1]).catch(() => {}); return; } hub.mark = m; if (hub.clan) { Object.assign(hub.clan, m); hub.wear(); g.bus.emit('clan'); } });
      stopClan = () => { a?.(); b?.(); d?.(); };
    },
    /** Points earned together: the season points of every member count for the week. */
    async clanPoints() { const c = hub.clan; if (!c || !up() || !hub.owe) return; const mine = c.seats.find((x) => x.uid === uid), n = Math.floor(Math.min(hub.owe, SEAT.more - 10 + Math.max(0, now() - mine.at) / 1000 * SEAT.perSecond * 0.95)); if (n < 1) return; hub.owe -= n; try { await live.patch({ [`clans/${c.id}/seats/${uid}`]: { n: me(), at: live.now(), w: L.weekOf(now()), v: Math.min(1e9, Math.round(mine.week + n)), t: Math.min(1e12, Math.round(mine.total + n)) } }); await live.patch({ [`clanlist/${c.id}`]: hub.listLine(c, { v: Math.round(c.week + n), t: Math.round(c.total + n) }) }); } catch (e) { hub.owe += n; console.warn('Clan points later', e); } },
    owe: 0, line: '',

    /* ---------- Visits ---------- */
    async showHome() { const H = s_().home, d = JSON.stringify({ w: H.wall, f: H.floor, p: H.spots.map((id) => { const x = H.own.find((q) => q.id === id); return x ? [x.seed, x.score] : 0; }), c: Home.comfort(s_()), l: s_().league.visits.likes || 0 }); if (!up() || !link.talk.named() || d === homeSent || Date.now() - homeAt < 12e4) return; homeAt = Date.now(); try { await live.patch({ [`homes/${uid}`]: { n: me(), d, l: s_().league.visits.likes || 0, at: live.now() } }); homeSent = d; } catch (e) { console.warn('House not shown', e); } },
    async visit(who) { need(); const x = await live.get(`homes/${who}`), d = parse(x?.d); if (!d) return null; const wall = Home.WALLS[Math.floor(num(d.w, Home.WALLS.length - 1))], floor = Home.WALLS[Math.floor(num(d.f, Home.WALLS.length - 1))]; return { uid: who, name: cleanName(x.n) || 'Traveller', wall, floor, comfort: num(d.c, 1e12), likes: num(x.l, 1e9), items: Home.SPOTS.map((p, i) => { const q = Array.isArray(d.p) ? d.p[i] : 0; if (!Array.isArray(q) || !Number.isFinite(q[0])) return null; const f = Home.furniture({ seed: Math.floor(num(q[0], 2147483647)), score: num(q[1], 1e4) }); return f.where === p.on ? { ...p, f } : null; }).filter(Boolean) }; },
    liked: (who) => now() - (s_().league.visits[who] || 0) < 72e6,
    async like(who) { need(); if (hub.liked(who)) return false; await live.patch({ [`likes/${who}/${uid}`]: { n: me(), at: live.now() } }); const v = s_().league.visits; v[who] = now(); for (const k of Object.keys(v)) if (k !== 'likes' && now() - v[k] > 1728e5) delete v[k]; s_().gems += 5; g.changed(true); return true; },
    async guests() { if (!up()) return; const l = await live.get(`likes/${uid}`); if (!l) return; const names = Object.values(l).map((x) => cleanName(x?.n) || 'Somebody'); await live.patch({ [`likes/${uid}`]: null }); const s = s_(); s.league.visits.likes = (s.league.visits.likes || 0) + names.length; s.pets.treats += names.length * 2; s.gems += Math.min(100, names.length * 5); g.changed(true); g.toast(`${names.slice(0, 3).join(', ')}${names.length > 3 ? ` and ${names.length - 3} more` : ''} visited your house and liked it: +${Math.min(100, names.length * 5)} gems, ${names.length * 2} Pet Treats`, { kind: 'players', color: 'var(--gold)', ms: 9000 }); },

    /* ---------- Gift codes ---------- */
    /* Autopilot+: a key is claimed by one account, for good. The database checks both steps. */
    async claimKey(key) {
      if (link.plus) throw new Error('This account already has Autopilot+. Keep the key for somebody else.'); if (!up()) throw new Error('No connection right now. Try again in a moment.');
      const x = await live.get(`keys/${key}`); if (!x) throw new Error('That key does not exist. Check every letter.'); if (x.u && x.u !== uid) throw new Error('That key has already been used.');
      if (!x.u) await live.patch({ [`keys/${key}/u`]: uid }); await live.patch({ [`plus/${uid}`]: { k: key, at: live.now() } }); return 'Autopilot+, for good';
    },
    async makeKeys(n) { const l = Array.from({ length: n }, newKey), o = {}; for (const k of l) o[`keys/${k}`] = { at: live.now() }; await live.patch(o); return l; },
    keys: () => live.get('keys'), dropKey: (k) => live.patch({ [`keys/${k}`]: null }),
    async setPlus(who, on) { const was = await live.get(`plus/${who}`); await live.patch({ [`plus/${who}`]: on ? { k: 'gift', at: live.now() } : null, ...(!on && was && isKey(was.k) ? { [`keys/${was.k}`]: null } : {}) }); },
    tidy: (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20),
    async redeem(code) { code = hub.tidy(code); if (code.length < 3) throw new Error('Type the code first.'); if (isKey(code)) return hub.claimKey(code); if (s_().league.codes.includes(code)) throw new Error('You already used that code.'); need(); const c = await live.get(`codes/${code}`); if (!c) throw new Error('That code does not exist.'); if (c.until && now() > c.until) throw new Error('That code has run out.'); const p = { kind: c.k, id: c.i, n: c.x, text: c.t }; if (!Give.check(p)) throw new Error('That code does not work.'); s_().league.codes.unshift(code); const what = Give.hand(g.sim, p); g.changed(true); g.save.save(true); return what; },
    async makeCode(code, p, days) { code = hub.tidy(code); if (code.length < 3) throw new Error('The code needs at least three letters.'); await live.patch({ [`codes/${code}`]: { k: p.kind, i: p.id || '', x: p.n, ...(p.text ? { t: p.text } : {}), ...(days ? { until: Math.floor(now() + days * 864e5) } : {}), at: live.now() } }); return code; },
    codes: () => live.get('codes'), dropCode: (code) => live.patch({ [`codes/${hub.tidy(code)}`]: null }),

    /* ---------- The boss everybody fights ---------- */
    watchBoss: (id, fn) => live.on(`titan/${id}`, (v) => { const out = {}; for (const [u, h] of Object.entries(v || {}).slice(0, 200)) if (h && Number.isFinite(h.v)) out[u] = { n: cleanName(h.n) || 'Traveller', v: num(h.v, 5000) }; fn(out); }),
    hitBoss: (id, v) => live.patch({ [`titan/${id}/${uid}`]: { n: me(), v: Math.round(v * 10) / 10, at: live.now() } }),
    async sweep() { if (!link.owner || !up()) return; const t = now(), o = {}, n = Math.floor(t / 18e5); for (let i = 4; i < 200; i++) o[`titan/${n - i}`] = null; const w = L.weekOf(t); for (const k in L.CONTESTS) for (let i = 4; i < 9; i++) o[`scores/${k}-${w - i}`] = null; for (let i = 3; i < 7; i++) { const d = new Date(t); const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1)).toISOString().slice(0, 7); o[`scores/season-${m}`] = null; o[`scores/duel-${m}`] = null; } await live.patch(o).catch((e) => console.warn('Sweep', e)); },
  };
  let was = false; const calm = (p) => p.catch((e) => console.warn('Later', e));
  const settleAll = () => { if (!up()) return; calm(hub.settle()); calm(hub.guests()); calm(hub.prizes()); };
  setInterval(() => { if (g.stopped) return; const on = up(); if (on && !was) { hub.watchClan(); setTimeout(settleAll, 1500); if (link.owner) setTimeout(() => hub.sweep(), 20e3); } was = on; if (!on) return; hub.watchClan(); hub.showHome(); if (!s_().league.listed && s_().guild && !s_().league.clan && link.talk.named() && Date.now() > listAt) { listAt = Date.now() + 60e3; hub.listMine().then(() => g.toast(`${hub.clan?.name || s_().guild.name} is on the guild list now. Real players can join it.`, { color: 'var(--gold)', ms: 7000 })).catch((e) => console.warn('Guild not listed yet', e)); } }, 1000);
  setInterval(() => { if (g.stopped || !up()) return; calm(hub.sendBoards()); calm(hub.clanPoints()); }, 45e3); setInterval(() => { if (!g.stopped && !g.dark && !document.hidden) settleAll(); }, 5 * 60e3); setTimeout(() => calm(hub.sendBoards()), 12e3);
  return hub;
}
