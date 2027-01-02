/* till.js - Lumens, the currency for the Store. Two separate steps:
   1. An order for real money. It only says what somebody claims to have paid. The owner looks at the money that really arrived
      and approves it, and only then the Lumens are added.
   2. Buying with Lumens. How many somebody has, the price list and every purchase are kept in the database, not in the save.
      Its rules check each purchase: the price is taken off exactly, and nobody can add Lumens to themselves. */
import { PACKS, cleanPay, refOf } from '../config/packs.js';
import { WARES, readWare, onSale, weekWare, stock } from '../config/wares.js';
import { check, hand, has, KEEPS } from '../features/give.js';
import { offers, dayOf } from '../features/daily.js';
import { cleanName } from './board.js';

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', WAIT = 3;
const read = (uid, key, x) => (x && PACKS[x.p] ? { uid, key, pack: x.p, how: x.m === 'kofi' ? 'kofi' : 'gcash', name: cleanName(x.n) || 'Traveller', at: Number(x.at) || 0, state: ['ok', 'no'].includes(x.s) ? x.s : 'new', ref: refOf(x.r), code: refOf(x.c), why: String(x.w || '').slice(0, 120) } : null);
const list = (uid, l) => Object.entries(l || {}).map(([k, x]) => read(uid, k, x)).filter(Boolean).sort((a, b) => b.at - a.at);
export function createTill(g, link, live) {
  const uid = link.me.uid, till = { pay: cleanPay(null), mine: [], all: [], lumens: 0, wares: [], bought: {} }, tell = () => g.bus.emit('till'); let known = null, had = null, busy = false, taking = '';
  live.on('pay', (v) => { till.pay = cleanPay(v); tell(); });
  live.on(`orders/${uid}/list`, (v) => { till.mine = list(uid, v); tell(); });
  live.on(`purse/${uid}`, (v) => { const n = Math.max(0, Math.floor(Number(v?.n) || 0)); if (had !== null && n > had) { g.toast(`${(n - had).toLocaleString('en-US')} Lumens arrived!`, { color: '#ff9ad8', ms: 9000, pic: 'lumens' }); g.chimes.play('legendary'); } had = till.lumens = n; tell(); });
  live.on('wares', (v) => {
    till.wares = Object.entries(v || {}).map(([id, x]) => readWare(id, x)).filter((w) => w && (!w.custom || w.has.every(([kind, id, n]) => check({ kind, id, n })))); tell(); open();
    /* The owner's game puts new things of this version on the price list. Prices that are there already stay as they are. */
    if (link.owner) { const t = live.time(), miss = Object.entries({ ...WARES, ...stock(t) }).filter(([id]) => !v?.[id]), old = Object.keys(v || {}).filter((id) => weekWare(id)?.until < t - 7 * 864e5); if (miss.length || old.length) live.patch({ ...Object.fromEntries(miss.map(([id, w]) => [`wares/${id}`, { c: w.c, on: true, one: !!w.one, at: live.now(), ...(w.until ? { until: w.until } : {}) }])), ...Object.fromEntries(old.map((id) => [`wares/${id}`, null])) }).catch((e) => console.warn('Price list not written', e)); }
  });
  live.on(`buys/${uid}`, (v) => { till.bought = v || {}; tell(); open(); });
  if (link.owner) live.on('orders', (v) => {
    till.all = Object.entries(v || {}).flatMap(([u, x]) => list(u, x?.list)).sort((a, b) => b.at - a.at); const open = till.all.filter((o) => o.state === 'new' && o.how === 'gcash');
    if (known) for (const o of open) if (!known.has(o.key)) g.toast(`New order: ${PACKS[o.pack].name} for ${o.name}. Check the payment, then approve it.`, { color: 'var(--gold)', ms: 12000, pic: 'shop' }); known = new Set(open.map((o) => o.key)); tell();
  });
  const up = () => { if (link.banned) throw new Error('Online play is closed for this account.'); if (!link.talk.online) throw new Error('No connection right now. Try again in a moment.'); };
  const refuse = (e) => { if (e.code) { console.warn(e); throw new Error('That was not accepted. Was this number already sent? Otherwise wait a few seconds and try again.'); } throw e; };
  const ware = (id) => { const w = till.wares.find((x) => x.id === id), k = !w && (Object.hasOwn(WARES, id) ? WARES[id] : weekWare(id)); return w || (k ? { ...k, id, on: false } : null); };   // what left the price list is still known
  /** What was bought and is not in the save yet. It comes through the same door as presents, so nothing is lost or doubled. */
  function open() {
    const box = []; for (const [key, b] of Object.entries(till.bought)) { if (b?.g) continue; const w = ware(b?.w); if (w) w.has.forEach(([kind, id, n], i) => box.push({ kind, id, n, buy: key, key: `b${key}-${i}` })); }
    const same = box.map((p) => p.key).join(); if (!box.length) taking = ''; else if (same !== taking) { taking = same; link.post.open(box).finally(() => { taking = ''; }); }
  }
  setInterval(open, 30e3);
  till.ware = ware; till.shelf = () => till.wares.filter((w) => onSale(w, live.time()));
  till.daily = () => offers(till.wares, till.bought, uid, live.time());
  { let seen = 0; const look = () => { const d = dayOf(live.time()); if (seen && d > seen && till.daily().length) g.toast('Your daily offers in the Store are new.', { color: '#ff9ad8', pic: 'lumens' }); seen = d; }; setInterval(look, 20e3); }
  till.has = (id) => (id === 'plus' ? !!link.plus : !!(till.bought[id] && ware(id)?.one));
  till.buy = async (id, along = {}) => {
    up(); const w = ware(id); if (busy) throw new Error('One moment, the last purchase is still going through.'); if (!w || !(onSale(w, live.time()) || till.daily().some((x) => x.id === id))) throw new Error('That is not on sale any more.'); if (till.has(id)) throw new Error('You already have that one.'); if (till.lumens < w.c) throw new Error('Not enough Lumens.');
    busy = true; const key = w.one ? id : live.key(`buys/${uid}`), left = till.lumens - w.c;
    try { await live.patch({ [`purse/${uid}`]: { n: left, k: key }, [`buys/${uid}/${key}`]: { w: id, c: w.c, at: live.now(), ...(w.has.length ? {} : { g: true }) }, ...(id === 'plus' ? { [`plus/${uid}`]: { k: 'store', at: live.now() } } : {}), ...along }); } catch (e) { if (e.code) { console.warn(e); throw new Error('That did not go through, and no Lumens were used. The price may have just changed. Try again.'); } throw e; } finally { busy = false; }
  };
  /** Things for good that this save does not have, for example after starting over. */
  till.lost = () => Object.values(till.bought).filter((b) => b?.g).flatMap((b) => ware(b.w)?.has || []).map(([kind, id, n]) => ({ kind, id, n })).filter((p) => KEEPS.includes(p.kind) && !has(g.s, p));
  till.back = () => { const l = till.lost(); for (const p of l) hand(g.sim, p); g.bus.emit('gear'); g.changed(true); return l.length; };
  const put = async (pack, how, more, extra) => {
    up(); if (!PACKS[pack]) throw new Error('That is not for sale.'); if (!till.pay.on && !link.owner) throw new Error('The shop is closed right now.');
    const key = live.key(`orders/${uid}/list`); await live.patch({ [`orders/${uid}/list/${key}`]: { p: pack, m: how, n: link.talk.named() || 'Traveller', s: 'new', at: live.now(), ...more }, [`orders/${uid}/last`]: live.now(), ...extra(key) }).catch(refuse); return key;
  };
  till.gcash = async (pack, t) => { const r = refOf(t); if (!/^\d{8,20}$/.test(r)) throw new Error('Type the reference number from your GCash receipt. It has only digits, usually 13.'); if (till.mine.filter((o) => o.how === 'gcash' && o.state === 'new').length >= WAIT) throw new Error('Three of your orders are still being checked. Please wait for those first.'); return put(pack, 'gcash', { r }, () => ({ [`payrefs/${r}`]: uid })); };
  /** A code to write in the payment message. An order that is still waiting keeps its code. */
  till.kofi = async (pack) => {
    if (!PACKS[pack]?.usd) throw new Error('That pack is too small for Ko-fi.'); const old = till.mine.find((o) => o.how === 'kofi' && o.state === 'new' && o.pack === pack && o.code); if (old) return old.code;
    const c = `LF${[...crypto.getRandomValues(new Uint8Array(8))].map((b) => LETTERS[b % 32]).join('')}`; await put(pack, 'kofi', { c }, (key) => ({ [`paycodes/${c}`]: { u: uid, o: key, at: live.now() } })); return c;
  };
  /* Owner only; the database refuses everybody else. */
  till.save = (p) => live.patch({ pay: { ...cleanPay(p), at: live.now() } });
  till.approve = (o) => { const at = `orders/${o.uid}/list/${o.key}`; return live.patch({ [`${at}/s`]: 'ok', [`${at}/t`]: live.now(), [`purse/${o.uid}/n`]: live.add(PACKS[o.pack].l) }); };
  till.refuse = (o, why) => live.patch({ [`orders/${o.uid}/list/${o.key}/s`]: 'no', [`orders/${o.uid}/list/${o.key}/w`]: String(why).slice(0, 120), ...(o.ref ? { [`payrefs/${o.ref}`]: null } : {}) });
  /** Add Lumens to somebody, or take them away. Never below zero. */
  till.grant = async (who, n) => { const now = Math.max(0, Number((await live.get(`purse/${who}`))?.n) || 0), step = Math.max(-now, Math.trunc(n)); if (step) await live.patch({ [`purse/${who}/n`]: live.add(step) }); return now + step; };
  till.setWare = (id, o) => live.patch(Object.fromEntries(Object.entries(o).map(([k, v]) => [`wares/${id}/${k}`, v])));
  till.addWare = async ({ present, name, c, one, days }) => { const p = check(present); if (!p) throw new Error('Choose something that exists.'); const id = `x${Date.now().toString(36)}`; await live.patch({ [`wares/${id}`]: { c, on: true, one: !!one, t: name || p.good.name, h: `${p.good.kind}|${p.good.id}|${p.n}`, at: live.now(), ...(days ? { until: live.time() + days * 864e5 } : {}) } }); return id; };
  till.dropWare = (id) => live.patch({ [`wares/${id}`]: null });
  return till;
}
