/* squad.js - up to four real players who climb together. Nobody has to press anything: while mates are online you
   are stronger, whoever is behind climbs faster, and when a boss stops one of you the others strike it by themselves. */
import { cleanName } from './board.js';

export const SQUAD = { size: 4, share: 0.2, behind: 1.5, strike: 0.2, wait: 150e3, reward: 5, fresh: 5 * 60e3, asks: 60e3, invite: 24 * 3600e3 };
/** What one mate adds to attack and life: 20%, up to 40% from somebody much deeper, and never less than 10%. */
export const mateShare = (mine, theirs) => SQUAD.share * Math.max(0.5, Math.min(2, 1 + Math.log2(Math.max(1, theirs) / Math.max(1, mine)) / 2));

export function createSquad(g, link, live, readCard) {
  const uid = link.me.uid, bus = g.bus; let off = null, doc = null, watch = {}, cards = {}, pending = [], helped = 0, asked = 0, seen = {}, got = {}, invites = [], told = new Set(stored());
  function stored() { try { return JSON.parse(localStorage.getItem('lanternfall.invites')) || []; } catch { return []; } }
  const at = (p) => `squads/${g.s.squad}/${p}`, me = () => cleanName(g.s.title.name) || 'Traveller', fail = (e) => { console.warn(e); return false; };
  const seats = () => Object.entries(doc?.seats || {}).filter(([n, x]) => /^[0-3]$/.test(n) && x && typeof x.u === 'string').map(([n, x]) => ({ seat: n, uid: x.u, name: cleanName(x.n) || 'Traveller' })).filter((x, i, l) => l.findIndex((y) => y.uid === x.uid) === i);
  const sq = {
    get on() { return !!doc; }, get lead() { return doc?.lead; }, get invites() { return invites; },
    all: () => seats().map((x) => ({ ...x, me: x.uid === uid, card: x.uid === uid ? null : cards[x.uid] || null, lead: x.uid === doc.lead })),
    mates: () => sq.all().filter((x) => !x.me), online: () => sq.mates().filter((x) => x.card).map((x) => x.card), has: (who) => seats().some((x) => x.uid === who), full: () => seats().length >= SQUAD.size,
    bonus() { const s = g.s, on = sq.online(), add = on.reduce((t, c) => t + mateShare(s.bestFloor, c.floor), 0); return { atk: 1 + add, hp: 1 + add, gain: on.some((c) => c.floor > s.bestFloor) ? SQUAD.behind : 1, n: on.length }; },
    async start() { if (doc) return true; const id = live.key('squads'); try { await live.patch({ [`squads/${id}`]: { lead: uid, seats: { 0: { u: uid, n: me() } } } }); join(id); return true; } catch (e) { return fail(e); } },
    async invite(who) { if (!(await sq.start())) return 'failed'; if (sq.has(who)) return 'here'; if (sq.full()) return 'full'; try { await live.patch({ [`invites/${who}/${g.s.squad}`]: { from: uid, name: me(), at: live.now() } }); return 'ok'; } catch (e) { fail(e); return 'again'; } },
    async accept(id) {
      if (doc) await sq.leave();
      for (const n of [1, 2, 3, 0]) try { await live.patch({ [`squads/${id}/seats/${n}`]: { u: uid, n: me() } }); join(id); live.patch({ [`invites/${uid}/${id}`]: null }).catch(fail); return true; } catch { /* taken, try the next chair */ }
      live.patch({ [`invites/${uid}/${id}`]: null }).catch(fail); return false;
    },
    decline: (id) => live.patch({ [`invites/${uid}/${id}`]: null }).catch(fail),
    async leave() { const id = g.s.squad, mine = seats().find((x) => x.uid === uid), rest = sq.mates(); if (!id) return; const lead = doc?.lead === uid; quit();
      try { if (!rest.length) await live.patch({ [`squads/${id}`]: null }); else { if (lead) await live.patch({ [`squads/${id}/lead`]: rest[0].uid }); await live.patch({ [`squads/${id}/seats/${mine?.seat ?? 9}`]: null }); } } catch (e) { fail(e); } },
    async remove(who) { const x = seats().find((y) => y.uid === who); if (x) try { await live.patch({ [at(`seats/${x.seat}`)]: null }); return true; } catch (e) { return fail(e); } return false; },
  };
  function join(id) { g.s.squad = id; g.changed(true); listen(); }
  function quit() { g.s.squad = ''; off?.(); off = null; doc = null; for (const k in watch) watch[k](); watch = {}; cards = {}; pending = []; apply(); g.changed(true); }
  function listen() { off?.(); off = null; if (!g.s.squad) return; const id = g.s.squad; off = live.squad(id, (v, gone) => { if (g.s.squad !== id) return; if (gone || !v || !v.seats || !Object.values(v.seats).some((x) => x?.u === uid)) { if (gone || v || doc) { const was = !!doc; quit(); if (was) g.toast('You are no longer in that squad'); } return; } doc = v; follow(); help(); }); }
  /** Keep an eye on each mate: here now, and how deep. */
  function follow() {
    const now = new Set(sq.mates().map((x) => x.uid)); for (const k in watch) if (!now.has(k)) { watch[k](); delete watch[k]; delete cards[k]; }
    for (const k of now) watch[k] ??= live.one(k, (v) => { const was = cards[k]; if (v) cards[k] = readCard(k, v); else delete cards[k]; if (!was && v && doc) g.toast(`${cards[k].name} is climbing with you`, { kind: 'players' }); apply(); });
    apply();
  }
  let last = '';
  function apply() { const b = sq.bonus(), key = `${b.atk.toFixed(3)}|${b.gain}`; if (key !== last) { last = key; g.sim.mates = b.n ? b : null; g.sim.recompute(); } bus.emit('squad'); }
  /** Ask, lend a hand, and take the hands that were lent. */
  function help() {
    if (!doc) return; const t = live.time();
    for (const [who, x] of Object.entries(doc.stuck || {})) {
      if (who === uid || !sq.has(who) || !x || !(x.at > (seen[who] || 0)) || t - x.at > SQUAD.fresh) continue; if (t - helped < SQUAD.wait || !g.s.settings.helpOut) continue;
      helped = t; seen[who] = x.at; const name = seats().find((y) => y.uid === who).name, f = Math.max(1, Math.floor(Number(x.f) || 1));
      live.patch({ [at(`help/${who}/${uid}`)]: live.now() }).then(() => { g.s.gems += SQUAD.reward; g.changed(true); g.toast(`You helped ${name} with the boss on floor ${f}: +${SQUAD.reward} gems`, { kind: 'players' }); }).catch(fail);
    }
    const mine = doc.help?.[uid]; if (!mine) return; const clear = {};
    for (const [from, when] of Object.entries(mine)) { clear[at(`help/${uid}/${from}`)] = null; const x = seats().find((y) => y.uid === from); if (!x || t - (got[from] || 0) < SQUAD.wait * 0.8 || t - when > SQUAD.fresh) continue; got[from] = t; pending.push({ ...x, until: t + SQUAD.fresh }); }
    live.patch(clear).catch(fail); if (pending.length && g.s.retry && g.s.autoAdvance && !g.s.place && !g.sim.raid && !g.sim.duel && !g.sim.trial) g.sim.retryNow();
  }
  bus.on('fail', () => { const r = g.s.retry, t = live.time(); if (!doc || !r || !sq.online().length || t - asked < SQUAD.asks) return; asked = t; live.patch({ [at(`stuck/${uid}`)]: { f: r.floor, at: live.now() } }).catch(fail); });
  setInterval(() => { if (g.stopped) return; const t = live.time(); pending = pending.filter((x) => x.until > t); if (pending.length && g.sim.friendStrike(SQUAD.strike)) { const x = pending.shift(); bus.emit('say', { seed: `u:${x.uid}`, text: 'I have got this one!' }); g.toast(`${x.name} strikes the boss for you`, { kind: 'players', color: 'var(--gold)' }); g.chimes.play('rare'); } }, 1500);
  setInterval(() => { if (!g.stopped) { help(); apply(); } }, 15e3);
  live.invites(uid, (v) => {
    const t = live.time(); invites = Object.entries(v || {}).filter(([id, x]) => /^[-\w]{10,40}$/.test(id) && x && typeof x.from === 'string' && t - x.at < SQUAD.invite && !link.talk?.hides(x.from)).map(([id, x]) => ({ id, from: x.from, name: cleanName(x.name) || 'Traveller', at: x.at }));
    bus.emit('squad'); for (const x of invites) if (!told.has(x.id + x.at)) { told.add(x.id + x.at); try { localStorage.setItem('lanternfall.invites', JSON.stringify([...told].slice(-30))); } catch { /* full */ } bus.emit('squadInvite', x); }
  });
  return Object.assign(sq, { listen });
}
