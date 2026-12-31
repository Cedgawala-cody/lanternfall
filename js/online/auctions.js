/* auctions.js - the auction house. Somebody puts a thing up for a few hours, everybody can bid gems, and the highest bid at the
   end wins it. Gems for a bid leave the purse at once and come back when somebody bids more. The database keeps the bids: it
   lets nobody bid after the end, below the step, or on their own thing, and nobody can touch a bid that is not theirs.
   auction/<id> = { u, n, k, i, s: first bid, e: end, at, b: { u, n, g, at }, c: true once the winner has it } */
import { cleanName } from './board.js';
import { fmt } from '../core/bignum.js';
export const AUCTION = { mine: 5, fee: 0.05, step: 0.05, hours: [1, 6, 12, 24] };
const num = (v, max = 1e9) => (Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0);
export const nextBid = (a) => (a.bid ? Math.max(a.bid.g + 1, Math.ceil(a.bid.g * (1 + AUCTION.step))) : a.start);
export function createAuctions(g, link, live, hub) {
  const uid = link.me.uid, s_ = () => g.s, now = () => live.time(), bids = () => s_().league.bids; let busy = false;
  const need = () => { if (link.banned) throw new Error('Online play is closed for this account.'); if (!link.talk.online) throw new Error('No connection right now. Try again in a moment.'); if (!link.talk.named()) throw new Error('Choose a name first, under Battle, Rankings.'); };
  const read = (x) => { const o = x && hub.read({ ...x, g: x.s, s: null }); if (!o) return null; const b = x.b && Number.isFinite(x.b.g) ? { uid: String(x.b.u), name: cleanName(x.b.n) || 'Traveller', g: num(x.b.g) } : null; return { ...o, start: num(x.s), end: Number(x.e) || 0, bid: b, claimed: !!x.c, mine: String(x.u) === uid, lead: b?.uid === uid }; };
  const pay = (n) => { s_().gems += n; g.changed(true); }, save = () => g.save.save(true);
  const A = {
    read, over: (a) => a.end <= now(),
    async list() { return (await live.list('auction', 'e', 150)).map(read).filter((a) => a && a.end > now()).sort((a, b) => a.end - b.end); },
    async mine() { return (await live.list('auction', 'u', 30, uid)).map(read).filter(Boolean); },
    /** what: { item: id } or { mat, n }. */
    async open(what, start, hours) {
      need(); start = num(start, 1e6); if (start < 1) throw new Error('Set the first bid in gems.'); if (!AUCTION.hours.includes(hours)) throw new Error('Choose how long it runs.'); if ((await A.mine()).filter((a) => a.end > now()).length >= AUCTION.mine) throw new Error(`You can have ${AUCTION.mine} auctions at a time.`);
      const { k, i, back } = hub.takeOut(what); try { await live.patch({ [`auction/${live.key('auction')}`]: { u: uid, n: link.talk.named(), k, i, s: start, e: Math.round(now() + hours * 36e5), at: live.now() } }); } catch (e) { back(); throw new Error('The auction was not accepted. You keep it.', { cause: e }); } g.changed(true); g.bus.emit('gear'); save();
    },
    async bid(a, n) {
      need(); n = num(n); const s = s_(); if (busy) throw new Error('One moment, your last bid is still going through.'); if (a.mine) throw new Error('That is your own auction.'); if (a.lead) throw new Error('You already have the highest bid.'); if (A.over(a)) throw new Error('That auction is over.'); if (n < nextBid(a)) throw new Error(`Bid at least ${fmt(nextBid(a))} gems.`); if (s.gems < n) throw new Error('Not enough gems.'); if (!hub.canUse(a)) throw new Error('That gear is too deep for you. Climb a little further first.');
      busy = true; const old = bids()[a.key]?.g || 0; s.gems -= n; bids()[a.key] = { g: n, t: a.title }; save();
      try { await live.patch({ [`auction/${a.key}/b`]: { u: uid, n: link.talk.named(), g: n, at: live.now() } }); if (old) pay(old); } catch (e) { s.gems += n; if (old) bids()[a.key] = { g: old, t: a.title }; else delete bids()[a.key]; throw new Error('Somebody else was faster. Look at the new bid and try again.', { cause: e }); } finally { busy = false; } g.changed(true); save();
    },
    async cancel(a) { need(); if (a.bid) throw new Error('Somebody has bid already, so it runs to the end.'); await live.patch({ [`auction/${a.key}`]: null }); hub.deliver({ ...a, key: `au-${a.key}`.slice(0, 24) }); save(); },
    /** A sold thing stays listed until its winner has it, so a missing auction always means that the bid was beaten.
        Gems back for bids that were beaten, things that were won, and gems for things that were sold. */
    async settle() {
      if (!link.talk.online || busy) return; const L = s_().league;
      for (const [id, b] of Object.entries(bids())) {
        const a = read(await live.get(`auction/${id}`).then((x) => x && { ...x, key: id })); if (busy) return;
        if (a?.lead) { if (!A.over(a)) continue; if (!a.claimed) await live.patch({ [`auction/${id}/c`]: true }); delete bids()[id]; if (hub.deliver({ ...a, key: `won-${id}`.slice(0, 24) })) { g.toast(`You won the auction: ${a.title}, for ${fmt(a.bid.g)} gems`, { kind: 'players', color: 'var(--gold)', ms: 9000, pic: 'gift' }); g.chimes.play('legendary'); } save(); }
        else { delete bids()[id]; pay(b.g); g.toast(`${a?.bid ? `${a.bid.name} bid more for` : 'The auction has closed for'} ${b.t}. Your ${fmt(b.g)} gems are back.`, { kind: 'players', color: '#8fd8ff', ms: 8000, pic: 'gems' }); save(); }
      }
      for (const a of await A.mine()) {
        if (!A.over(a)) continue; const id = `sold-${a.key}`.slice(0, 24);
        if (!a.bid) { await live.patch({ [`auction/${a.key}`]: null }); if (hub.deliver({ ...a, key: `au-${a.key}`.slice(0, 24) })) g.toast(`Nobody bid on ${a.title}. You have it back.`, { kind: 'players', color: '#8fd8ff', ms: 8000 }); save(); continue; }
        if (!L.trades.includes(id)) { L.trades.unshift(id); L.trades.length = Math.min(200, L.trades.length); const got = Math.max(1, Math.floor(a.bid.g * (1 - AUCTION.fee))); pay(got); g.toast(`${a.bid.name} won your ${a.title}: +${fmt(got)} gems`, { kind: 'players', color: 'var(--gold)', ms: 9000, pic: 'gems' }); save(); }
        if (a.claimed) await live.patch({ [`auction/${a.key}`]: null }).catch(() => {});
      }
    },
  };
  setInterval(() => { if (!g.stopped && !document.hidden) A.settle().catch((e) => console.warn('Auctions later', e)); }, 60e3); setTimeout(() => A.settle().catch(() => {}), 8000);
  return A;
}
