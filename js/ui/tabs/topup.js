/* topup.js - the Store. Real money buys Lumens and nothing else; Lumens buy everything on the shelves.
   Prices and what is on sale come from the database, see online/till.js. */
import { rename } from '../rename.js';
import { h, icon, text } from '../dom.js';
import { page, btn } from '../page.js';
import { dialog } from '../overlay.js';
import { art } from '../../engine/art.js';
import { PACKS, RATE, bonus, peso, ways } from '../../config/packs.js';
import { PARTS, PASS, WARES, onSale } from '../../config/wares.js';
import { dayOf, dayStop } from '../../features/daily.js';
import { shopWeek, weekName, weekStop } from '../../config/weekly.js';
import { outfitOf, inkOf, honourOf } from '../../config/exclusive.js';
import { heroLook, lookOf, classLook } from '../../config/cosmetics.js';
import { specialOf, classFor } from '../../config/classes.js';
import { AFFIXES, ELEMENTS } from '../../config/balance.js';
import { mountInfo } from '../../features/mounts.js';
import { check, describe, KEEPS } from '../../features/give.js';
import { foundTitle, fxText } from '../../config/titles.js';
import { plate } from '../titles.js';
import { paintName } from '../paint.js';
import { VIGIL } from '../../online/vigils.js';
import { duration } from '../../core/bignum.js';

const till = (g) => g.cloud?.till, num = (n) => Math.floor(n).toLocaleString('en-US'), now = (g) => g.cloud?.live?.time() ?? Date.now();
const STATE = { new: 'Being checked', ok: 'Delivered', no: 'Not accepted' };
let shelf = 'special', dealt = 0;                                                // dealt: the day whose offers were already turned over
export const openShop = (g, at) => { if (at) shelf = at; g.renderer.focus(false); g.renderer.open('topup'); g.renderer.tabs.topup.view.update(); };
function pay(g, id) {
  const T = till(g), P = PACKS[id], p = T.pay, can = ways(p).filter((w) => w === 'gcash' || P.usd), note = h('p.codenote', { role: 'status' }), body = h('div.paybox'), say = (t, good) => { text(note, t); note.style.color = good ? 'var(--gold)' : '#ff9b9b'; };
  const copy = (t) => btn('Copy', async (e) => { try { await navigator.clipboard.writeText(t); e.target.textContent = 'Copied'; } catch { say('Select it and copy it by hand.'); } }, '.slim');
  const step = (n, ...kids) => h('li', {}, h('b', {}, n), h('div', {}, ...kids)); let busy = false;
  const run = async (b, fn) => { if (busy) return; busy = b.disabled = true; say('One moment\u2026', true); try { await fn(); } catch (e) { say(e.message || 'That did not work. Try again in a moment.'); } busy = b.disabled = false; };
  const gcash = () => { const ref = h('input', { type: 'text', inputmode: 'numeric', maxlength: '26', placeholder: 'Reference number', 'aria-label': 'GCash reference number', autocomplete: 'off' });
    const go = btn('I have paid', () => run(go, async () => { await T.gcash(id, ref.value); body.replaceChildren(h('p', {}, 'Thank you! Your payment is checked by hand. As soon as that is done, your Lumens arrive here by themselves, even if you close the game.')); say(''); g.chimes.play('rare'); }), '.go');
    return h('ol.steps', {}, step('1', h('p', {}, 'Send exactly ', h('b.big', {}, peso(P.php)), ' with GCash'), p.gnum && h('p.row.gap', {}, h('b', {}, p.gnum), p.gname && h('span', {}, p.gname), copy(p.gnum.replace(/\D/g, ''))), p.qr && h('img.payqr', { src: p.qr, alt: 'GCash QR code' })), step('2', h('p', {}, 'Type the reference number from the receipt'), h('div.row.gap.codeform', {}, ref, go))); };
  const kofi = () => { const at = h('div'), go = btn('Show my payment code', () => run(go, async () => { const c = await T.kofi(id); say(''); go.remove(); at.replaceChildren(h('p.row.gap', {}, h('b.big', {}, c), copy(c)), h('p.small.dim', {}, 'Write it in the message box when you pay. Without it nobody knows the payment is yours.'), h('a.btn.go', { href: p.kofi, target: '_blank', rel: 'noopener noreferrer' }, 'Open Ko-fi')); }), '.go');
    return h('ol.steps', {}, step('1', h('p', {}, 'Get the code for this order'), go, at), step('2', h('p', {}, 'On Ko-fi, pay ', h('b.big', {}, `$${P.usd}`), ' and write the code in the message'))); };
  const show = (w) => { say(''); body.replaceChildren(w === 'gcash' ? gcash() : kofi()); for (const b of pick.children) b.setAttribute('aria-pressed', String(b.dataset.w === w)); };
  const pick = h('div.row.gap.payways', { hidden: can.length < 2 }, can.map((w) => { const b = btn(w === 'gcash' ? 'GCash' : 'Ko-fi: PayPal or card', () => show(w), '.slim'); b.dataset.w = w; return b; }));
  dialog(P.name, h('div.payment', {}, pick, body, note, h('p.small.dim', {}, `This costs real money. If you are under 18, ask a parent or guardian first.${p.help ? ` Something wrong? ${p.help}` : ''}`)), [{ label: 'Close' }]);
  if (can.length) show(can[0]); else body.replaceChildren(h('p', {}, 'This pack cannot be paid for right now.'));
}
/** Is there a store at all, and can it take money right now? */
/** Vigils: how many, how long until the next one, and the button that makes Lumens of them. */
function vigilBox(g, t, each) {
  const V = g.cloud?.vigils; if (!V) return null; const all = Math.floor(V.n / VIGIL.give) * VIGIL.give, note = h('p.codenote', { role: 'status' }), swap = (n) => async (e) => { const b = e.currentTarget; b.disabled = true; try { await V.swap(n); } catch (x) { text(note, x.message); note.style.color = '#ff9b9b'; b.disabled = false; } }, worth = (n) => (n / VIGIL.give) * VIGIL.get;
  return h('section.vigilbox', {}, h('div.vigilpic', {}, icon('vigils', 56), h('b', {}, num(V.n)), h('span', {}, 'Vigils')), h('div.vigilmain', {}, h('h3', {}, 'Free Lumens for being online'), h('p.small', {}, `Every ${VIGIL.every / 6e4} minutes with the game open and in view bring one Vigil. ${VIGIL.give} Vigils become ${VIGIL.get} Lumens.`),
    h('div.vigilbar', {}, (() => { const i = h('i'); each(() => { i.style.width = `${V.full ? 100 : 100 * V.ms / VIGIL.every}%`; }); return i; })()), h('p.small', {}, t(() => (V.full ? `All ${VIGIL.day} for today are earned. More at midnight.` : `Next one in ${duration(Math.ceil(V.left / 1000))}. Today ${V.today} of ${VIGIL.day}.`))),
    h('div.row.gap', {}, h('button.btn.go', { type: 'button', disabled: V.n < VIGIL.give, onclick: swap(VIGIL.give) }, `Swap ${VIGIL.give} for `, cost(VIGIL.get)), all > VIGIL.give && h('button.btn', { type: 'button', onclick: swap(all) }, `Swap ${num(all)} for `, cost(worth(all)))), note));
}
export const isOpen = (g) => !!till(g)?.pay.on && ways(till(g).pay).length > 0;
const CHIP = { gems: 'gems', comets: 'comets' };
const GLOW = { mount: '#ff9a4a', class: '#ffcf4a', outfit: '#ff7ab8', flair: '#7dd8ff', bundle: '#a88bff', supply: '#6c78ff', special: '#ff9ad8' };
const cost = (n, size = 20) => h('span.lum', {}, icon('lumens', size), num(n));
/** A picture of what is for sale. big: for the window that opens. */
function face(g, w, big = false) {
  const [kind, id, n] = w.has[0] || [], im = h('img', { alt: '' });
  if (w.pic === 'lantern') return h('img', { src: 'assets/app/icon-192.png', alt: '' }); if (w.pic) return icon(w.pic, big ? 110 : 72);
  if (kind === 'mount' && mountInfo(id)) return art.mount(im, id);
  if (kind === 'class' && specialOf(id)) { art.hero(im, classLook(classFor(specialOf(id))), 2); return im; }
  if (kind === 'outfit' && outfitOf(id)) { const o = outfitOf(id); art.hero(im, { ...heroLook(g.s, g.sim.st.cls), ...Object.fromEntries(Object.entries(o.look).map(([p, l]) => [p, { ...lookOf(p, l), ...(o.dyes?.[p] ? { c: o.dyes[p] } : {}) }])) }, 1); return im; }
  if (kind === 'names' && inkOf(id)) return paintName(h('span.pname.facename', {}, g.s.title.name), inkOf(id));
  if (kind === 'honour' && honourOf(id)) { const o = honourOf(id); return plate(foundTitle({ s: o.s, r: 9.4, t: o.text, b: o.fx })); }
  const l = w.has.map(([, k]) => k).filter((k) => CHIP[k]); return l.length ? h('span.facerow', {}, l.map((k) => icon(CHIP[k], l.length > 1 ? 44 : 60))) : icon({ hero: 'tree', gear: 'anvil', set: 'anvil', egg: 'egg', pet: 'paw' }[kind] || 'gift', big ? 110 : 64);
}
const fxLine = (fx) => Object.entries(fx).map(([k, v]) => `+${v}% ${(AFFIXES[k]?.name || k).toLowerCase()}`).join(', ');
/** What it does, in plain words. */
function tells(w) {
  const [kind, id] = w.has[0] || [], out = [w.note];
  if (kind === 'mount' && mountInfo(id)) { const d = mountInfo(id); out.push(`Ride it for ${fxLine(d.fx)}.`, (w.week || w.id in WARES) && 'As strong as a Mythic mount. The Sky Stable never has it.'); }
  if (kind === 'class' && specialOf(id)) { const c = classFor(specialOf(id)); out.push(c.note, `${ELEMENTS[c.el].name}. Skills: ${c.skills.map((x) => x.name).join(', ')}.`, `${fxLine(c.fx)}. As strong as an SS class from the altar, without a weak spot.`); }
  if (kind === 'outfit' && outfitOf(id)) out.push(outfitOf(id).note, 'Eight pieces for your wardrobe. It changes only how you look. Other players see it too.');
  if (kind === 'names') out.push('Your name in these colours, in chat, in town and on the leaderboards. You can switch it off under Titles.');
  if (kind === 'honour') out.push(`A title nobody can find in the game. While you wear it: ${fxText(honourOf(id).fx)}.`);
  if (kind === 'pass') out.push(`${num(PASS.gems)} gems and ${PASS.comets} Comet Tickets a day, 30 times.`);
  if (w.has.length && !['mount', 'class', 'outfit', 'names', 'honour', 'pass'].includes(kind)) out.push(`You get ${w.has.map(([k, i, n]) => { const p = check({ kind: k, id: i, n }); return p ? describe(p) : ''; }).filter(Boolean).join(', ')}.`);
  if (w.one) out.push(!w.has.length || KEEPS.includes(kind) ? 'Once per player. It stays on your account, even if you start over.' : 'Once per player.'); return out.filter(Boolean);
}
/** Look at one thing, and buy it. */
export function wareSheet(g, id) {
  const T = till(g), w = T?.ware(id) || (WARES[id] && { id, ...WARES[id] }); if (!w) return; const had = T?.has(id), short = T ? w.c - T.lumens : 0, note = h('p.codenote', { role: 'status' }); let busy = false;
  const go = h('button.btn.go.big', { type: 'button', disabled: had, onclick: async () => {
    if (short > 0) { box.closeNow(); openShop(g, 'lumens'); return; } if (busy) return; busy = go.disabled = true; text(note, 'One moment\u2026'); note.style.color = 'var(--gold)';
    try { await T.buy(id); box.closeNow(); if (!w.has.length) g.changed(true); } catch (e) { text(note, e.message || 'That did not work. No Lumens were used.'); note.style.color = '#ff9b9b'; busy = go.disabled = false; }
  } }, had ? 'Yours' : short > 0 ? 'Get Lumens' : ['Buy for ', cost(w.c, 24)]);
  const box = dialog(w.name, h('div.waresheet', { style: { '--c': GLOW[w.part] || GLOW.special } }, h('div.warepic.big', {}, face(g, w, true)), h('div.waretext', {}, tells(w).map((t) => h('p', {}, t)),
    !had && h('p.warebill', {}, 'Price ', cost(w.c), ' You have ', cost(T?.lumens || 0), short > 0 ? h('b.bad', {}, ` ${num(short)} short`) : h('span.dim', {}, ` ${num(-short)} left after this`)), w.until > 0 && h('p.gold', {}, `On sale for ${duration(Math.max(0, (w.until - now(g)) / 1000))} more.`), note, go)), [{ label: 'Close' }]);
}
export default {
  id: 'topup', label: 'Store', icon: 'chest', when: (g) => !!till(g),
  mount(root, g) {
    let ids = ''; const pick = (k) => () => { shelf = k; view.update(); };
    const view = page(root, g, { stamp: () => { const T = till(g); return JSON.stringify([shelf, T?.pay, T?.mine, T?.lumens, g.cloud?.vigils?.n, T?.wares, Object.keys(T?.bought || {}).length, g.sim.plus, g.s.pass.left, g.s.title.name, g.s.looks.worn, T?.lost().length, Math.floor(now(g) / 6e4)]); }, draw: ({ t: live, each }) => {
      const T = till(g); if (!T) return [h('p.dim', {}, 'The store needs an internet connection.')]; const open = isOpen(g), t = now(g), sale = T.shelf(), ready = T.wares.length > 0;
      const goods = ready ? sale : Object.entries(WARES).map(([id, w]) => ({ id, on: true, until: 0, ...w })), part = (...k) => goods.filter((w) => k.includes(w.part)), fresh = goods.filter((w) => w.custom || (w.until && !w.week)), week = goods.filter((w) => w.week), back = goods.filter((w) => !w.week && !fresh.includes(w) && ['mount', 'class', 'outfit'].includes(w.part) || (w.part === 'flair' && w.one && !w.week && !fresh.includes(w)));
      const card = (w, small) => { const honour = w.has[0]?.[0] === 'honour', had = T.has(w.id); return h(`button.ware.p-${w.part}`, { type: 'button', 'aria-label': `${w.name}, ${num(w.c)} Lumens`, style: { '--c': GLOW[w.part] || GLOW.special }, 'data-id': w.id, onclick: () => (w.id === 'rename' ? rename(g) : wareSheet(g, w.id)) }, w.until > 0 && !w.week && h('span.packmore', {}, `${duration(Math.max(0, (w.until - t) / 1000))} left`), h('div.warepic', {}, small === true && honour ? icon('crown', 84) : face(g, w)), small === true && h('small.warekind', {}, { mount: 'Mount', class: 'Class', outfit: 'Outfit', names: 'Name colour', honour: 'Title' }[w.has[0]?.[0]]), h('b.packname', {}, honour && small !== true ? 'Title' : w.name), h('span.wareprice', { class: `wareprice${had ? ' had' : T.lumens < w.c ? ' short' : ''}` }, had ? 'Yours' : cost(w.c))); };
      const sect = (title, l, cls = '') => l.length > 0 && h('section.sect', {}, h('h3', {}, title), h(`div.wares${cls}`, {}, l.map((w) => card(w))));
      const usd = open && !ways(T.pay).includes('gcash'), pack = ([id, P], i) => { const able = !usd || P.usd, more = bonus(P); return h('article.pack.tall.lumpack', {}, more > 0 && h('span.packmore', {}, `+${num(more)} extra`), h('div.packpic', {}, icon('lumens', 44 + i * 9)), h('b.packname', {}, num(P.l)), h('span.small', {}, 'Lumens'), h('button.btn.go.price', { type: 'button', disabled: !open || !able, onclick: () => pay(g, id) }, !able ? 'GCash only' : usd ? `$${P.usd}` : peso(P.php))); };
      const mine = T.daily(), deal = mine.length > 0 && dealt !== dayOf(t); if (deal && shelf === 'special' && g.renderer.current === 'topup') dealt = dayOf(t);
      const daily = mine.length > 0 && h('section.dailyshop', {}, h('div.dailyhead', {}, h('div', {}, h('h3', {}, 'Your daily offers'), h('p', {}, 'Four things picked for you alone.')), h('div.weekleft', {}, h('small', {}, 'New ones in'), h('b', {}, live(() => { const s = Math.max(0, Math.floor((dayStop(now(g)) - now(g)) / 1000)); return [s / 3600, s / 60 % 60, s % 60].map((x) => String(Math.floor(x)).padStart(2, '0')).join(':'); })))), h(`div.wares.daily${deal ? '.deal' : ''}`, {}, mine.map((w, i) => { const c = card(w, true); c.style.setProperty('--i', i); return c; })));
      const lost = T.lost().length, tabs = [['special', 'Exclusives'], ['bundle', 'Bundles and supplies'], ['lumens', 'Get Lumens']];
      const nav = h('div.subnav', { role: 'tablist' }, tabs.map(([k, l]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(k === shelf), 'data-sub': k, onclick: pick(k) }, l)));
      const body = shelf === 'lumens' ? [vigilBox(g, live, each),
        h('section.sect', {}, h('h3', {}, 'Buy Lumens'), h('p.small', {}, `Lumens are the only thing here that can cost real money. ${RATE} Lumens are ${peso(1)}, and bigger packs add extra.${open ? '' : ' The Store opens soon. You can already look around.'}`), h('div.packs.lums', {}, Object.entries(PACKS).map(pack)), h('p.small.dim', {}, 'Lumens stay on your account until you use them. Everything needed to climb can also be earned by playing.')),
        T.mine.length > 0 && h('section.sect', {}, h('h3', {}, 'Your orders'), h('div.orders', {}, T.mine.slice(0, 12).map((o) => h('div.order', { 'data-s': o.state }, h('span', {}, new Date(o.at).toLocaleDateString()), h('b', {}, PACKS[o.pack].name), h('span', {}, o.state === 'new' && o.how === 'kofi' ? `Waiting for payment, code ${o.code}` : STATE[o.state] + (o.state === 'no' && o.why ? `: ${o.why}` : ''))))))]
        : shelf === 'bundle' ? [g.s.pass.left > 0 && h('p.passnow', {}, icon('gems', 20), ` Lantern Pass: ${g.s.pass.left} day${g.s.pass.left > 1 ? 's' : ''} left.`), sect(PARTS.bundle, part('bundle')), sect(PARTS.supply, part('supply').filter((w) => !w.custom))]
        : [lost > 0 && h('div.row.gap.passnow', {}, `${lost} thing${lost > 1 ? 's' : ''} you bought ${lost > 1 ? 'are' : 'is'} not in this game.`, btn('Bring back', () => { const n = T.back(); g.toast(`${n} thing${n > 1 ? 's are' : ' is'} back.`, { color: 'var(--gold)', pic: 'gift' }); view.update(); }, '.slim.go')), daily, week.length > 0 && h('section.weekhead', {}, h('div', {}, h('h3', {}, 'New this week'), h('p', {}, weekName(shopWeek(t)))), h('div.weekleft', {}, h('small', {}, 'New ones in'), h('b', {}, duration(Math.max(0, (weekStop(shopWeek(t)) - t) / 1000))))), week.length > 0 && h('div.wares.weekly', {}, week.filter((w) => w.part !== 'flair').map((w) => card(w))), week.length > 0 && h('div.wares.flat.weekly', {}, week.filter((w) => w.part === 'flair').map((w) => card(w))), sect(PARTS.special, fresh), sect('Back for this week', back), sect('Always here', part('flair').filter((w) => !w.one && !fresh.includes(w)), '.flat')];
      return [h('section.storehead', {}, h('div', {}, h('h2', {}, 'Store'), h('p', {}, shelf === 'special' ? 'Only here. Pick something to see it up close.' : shelf === 'bundle' ? 'A little help for the climb.' : 'Light for your lantern.')), h('button.storelum', { type: 'button', title: 'Get Lumens', onclick: pick('lumens') }, icon('lumens', 34), h('span', {}, h('b', {}, num(T.lumens)), h('small', {}, 'Lumens')), h('i', {}, '+'))), nav, ...body];
    } });
    return view;
  },
};
