/* till.js - orders for real money. Nothing is handed over here: an order only says what somebody claims to have paid.
   The owner looks at the money that really arrived and approves it, and only then the presents are sent. */
import { PACKS, cleanPay, refOf } from '../config/packs.js';
import { cleanName } from './board.js';

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', WAIT = { gcash: 3, kofi: 3 };
const read = (uid, key, x) => (x && PACKS[x.p] ? { uid, key, pack: x.p, how: x.m === 'kofi' ? 'kofi' : 'gcash', name: cleanName(x.n) || 'Traveller', at: Number(x.at) || 0, state: ['ok', 'no'].includes(x.s) ? x.s : 'new', ref: refOf(x.r), code: refOf(x.c), why: String(x.w || '').slice(0, 120) } : null);
const list = (uid, l) => Object.entries(l || {}).map(([k, x]) => read(uid, k, x)).filter(Boolean).sort((a, b) => b.at - a.at);
export function createTill(g, link, live) {
  const uid = link.me.uid, till = { pay: cleanPay(null), mine: [], all: [], raw: {} }, tell = () => g.bus.emit('till'); let known = null;
  live.on('pay', (v) => { till.pay = cleanPay(v); tell(); });
  live.on(`orders/${uid}/list`, (v) => { till.mine = list(uid, v); tell(); });
  if (link.owner) live.on('orders', (v) => {
    till.all = Object.entries(v || {}).flatMap(([u, x]) => list(u, x?.list)).sort((a, b) => b.at - a.at); const open = till.all.filter((o) => o.state === 'new' && o.how === 'gcash');
    if (known) for (const o of open) if (!known.has(o.key)) g.toast(`New order: ${PACKS[o.pack].name} for ${o.name}. Check the payment, then approve it.`, { color: 'var(--gold)', ms: 12000, pic: 'shop' }); known = new Set(open.map((o) => o.key)); tell();
  });
  const up = () => { if (link.banned) throw new Error('Online play is closed for this account.'); if (!link.talk.online) throw new Error('No connection right now. Try again in a moment.'); };
  const refuse = (e) => { if (e.code) { console.warn(e); throw new Error('That was not accepted. Was this number already sent? Otherwise wait a few seconds and try again.'); } throw e; };
  till.has = (id) => (id === 'plus' ? !!link.plus : !!PACKS[id].once) && (id === 'plus' ? true : till.mine.some((o) => o.pack === id && o.state !== 'no'));
  const put = async (pack, how, more, extra) => {
    up(); if (!PACKS[pack] || till.has(pack)) throw new Error('You already have that one.'); if (!till.pay.on && !link.owner) throw new Error('The shop is closed right now.');
    const key = live.key(`orders/${uid}/list`); await live.patch({ [`orders/${uid}/list/${key}`]: { p: pack, m: how, n: link.talk.named() || 'Traveller', s: 'new', at: live.now(), ...more }, [`orders/${uid}/last`]: live.now(), ...extra(key) }).catch(refuse); return key;
  };
  till.gcash = async (pack, t) => { const r = refOf(t); if (!/^\d{8,20}$/.test(r)) throw new Error('Type the reference number from your GCash receipt. It has only digits, usually 13.'); if (till.mine.filter((o) => o.how === 'gcash' && o.state === 'new').length >= WAIT.gcash) throw new Error('Three of your orders are still being checked. Please wait for those first.'); return put(pack, 'gcash', { r }, () => ({ [`payrefs/${r}`]: uid })); };
  /** A code to write in the payment message. An order that is still waiting keeps its code. */
  till.kofi = async (pack) => {
    if (!PACKS[pack]?.usd) throw new Error('That pack is too small for Ko-fi.'); const old = till.mine.find((o) => o.how === 'kofi' && o.state === 'new' && o.pack === pack && o.code); if (old) return old.code;
    const c = `LF${[...crypto.getRandomValues(new Uint8Array(8))].map((b) => LETTERS[b % 32]).join('')}`; await put(pack, 'kofi', { c }, (key) => ({ [`paycodes/${c}`]: { u: uid, o: key, at: live.now() } })); return c;
  };
  /* Owner only; the database refuses everybody else. */
  till.save = (p) => live.patch({ pay: { ...cleanPay(p), at: live.now() } });
  till.approve = (o) => { const P = PACKS[o.pack], at = `orders/${o.uid}/list/${o.key}`; return live.patch({ [`${at}/s`]: 'ok', [`${at}/t`]: live.now(), ...Object.fromEntries(P.has.map(([kind, id, n], i) => [`gifts/${o.uid}/${o.key}-${i}`, { kind, id, n, at: live.now() }])), ...(P.plus ? { [`plus/${o.uid}`]: { k: 'bought', at: live.now() } } : {}) }); };
  till.refuse = (o, why) => live.patch({ [`orders/${o.uid}/list/${o.key}/s`]: 'no', [`orders/${o.uid}/list/${o.key}/w`]: String(why).slice(0, 120), ...(o.ref ? { [`payrefs/${o.ref}`]: null } : {}) });
  return till;
}
