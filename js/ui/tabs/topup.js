/* topup.js - buying with real money. Shown only while the owner has opened the shop. */
import { h, icon, text } from '../dom.js';
import { page, btn } from '../page.js';
import { dialog } from '../overlay.js';
import { PACKS, PARTS, PASS, peso, ways } from '../../config/packs.js';

const till = (g) => g.cloud?.till;
const face = (p, size) => (p.pic === 'lantern' ? h('img', { src: 'assets/app/icon-192.png', alt: '', width: size, height: size }) : icon(p.pic, size));
const STATE = { new: 'Being checked', ok: 'Delivered', no: 'Not accepted' };
export const openShop = (g) => { g.renderer.focus(false); g.renderer.open('topup'); };
function pay(g, id) {
  const T = till(g), P = PACKS[id], p = T.pay, can = ways(p).filter((w) => w === 'gcash' || P.usd), note = h('p.codenote', { role: 'status' }), body = h('div.paybox'), say = (t, good) => { text(note, t); note.style.color = good ? 'var(--gold)' : '#ff9b9b'; };
  const copy = (t) => btn('Copy', async (e) => { try { await navigator.clipboard.writeText(t); e.target.textContent = 'Copied'; } catch { say('Select it and copy it by hand.'); } }, '.slim');
  const step = (n, ...kids) => h('li', {}, h('b', {}, n), h('div', {}, ...kids)); let busy = false;
  const run = async (b, fn) => { if (busy) return; busy = b.disabled = true; say('One moment\u2026', true); try { await fn(); } catch (e) { say(e.message || 'That did not work. Try again in a moment.'); } busy = b.disabled = false; };
  const gcash = () => { const ref = h('input', { type: 'text', inputmode: 'numeric', maxlength: '26', placeholder: 'Reference number', 'aria-label': 'GCash reference number', autocomplete: 'off' });
    const go = btn('I have paid', () => run(go, async () => { await T.gcash(id, ref.value); body.replaceChildren(h('p', {}, 'Thank you! Your payment is checked by hand. As soon as that is done, everything arrives here by itself, even if you close the game.')); say(''); g.chimes.play('rare'); }), '.go');
    return h('ol.steps', {}, step('1', h('p', {}, 'Send exactly ', h('b.big', {}, peso(P.php)), ' with GCash'), p.gnum && h('p.row.gap', {}, h('b', {}, p.gnum), p.gname && h('span', {}, p.gname), copy(p.gnum.replace(/\D/g, ''))), p.qr && h('img.payqr', { src: p.qr, alt: 'GCash QR code' })), step('2', h('p', {}, 'Type the reference number from the receipt'), h('div.row.gap.codeform', {}, ref, go))); };
  const kofi = () => { const at = h('div'), go = btn('Show my payment code', () => run(go, async () => { const c = await T.kofi(id); say(''); go.remove(); at.replaceChildren(h('p.row.gap', {}, h('b.big', {}, c), copy(c)), h('p.small.dim', {}, 'Write it in the message box when you pay. Without it nobody knows the payment is yours.'), h('a.btn.go', { href: p.kofi, target: '_blank', rel: 'noopener noreferrer' }, 'Open Ko-fi')); }), '.go');
    return h('ol.steps', {}, step('1', h('p', {}, 'Get the code for this order'), go, at), step('2', h('p', {}, 'On Ko-fi, pay ', h('b.big', {}, `$${P.usd}`), ' and write the code in the message'))); };
  const show = (w) => { say(''); body.replaceChildren(w === 'gcash' ? gcash() : kofi()); for (const b of pick.children) b.setAttribute('aria-pressed', String(b.dataset.w === w)); };
  const pick = h('div.row.gap.payways', { hidden: can.length < 2 }, can.map((w) => { const b = btn(w === 'gcash' ? 'GCash' : 'Ko-fi: PayPal or card', () => show(w), '.slim'); b.dataset.w = w; return b; }));
  dialog(P.name, h('div.payment', {}, pick, body, note, h('p.small.dim', {}, `This costs real money. If you are under 18, ask a parent or guardian first.${p.help ? ` Something wrong? ${p.help}` : ''}`)), [{ label: 'Close' }]);
  if (can.length) show(can[0]); else body.replaceChildren(h('p', {}, 'This pack cannot be paid for right now.'));
}
/** Is there a store at all, and can it take money right now? */
export const isOpen = (g) => !!till(g)?.pay.on && ways(till(g).pay).length > 0;
const CHIP = { gems: 'gems', comets: 'comets', keys: 'keys', chimes: 'chimes', bridles: 'bridles' }, NAMES = { gems: 'Gems', comets: 'Comet Tickets', keys: 'Vault Keys', chimes: 'Bell Chimes', bridles: 'Golden Horseshoes' }, num = (n) => n.toLocaleString('en-US');
/** How much more a pack gives for the same money than the smallest pack of its kind. */
const extra = (id) => { const P = PACKS[id], one = (p) => p.has[0][2] / p.php, first = Object.values(PACKS).find((p) => p.part === P.part && p.has.length === 1 && p.pic === P.pic); return P.part === 'bundle' || P.has.length !== 1 || first === P ? 0 : Math.round((one(P) / one(first) - 1) * 100); };
const holds = (P) => (P.has[0]?.[0] === 'pass' ? [['gems', PASS.gems], ['comets', PASS.comets]] : P.has.map(([, k, n]) => [k, n]));
export default {
  id: 'topup', label: 'Store', icon: 'chest', when: (g) => !!till(g),
  mount(root, g) {
    const view = page(root, g, { stamp: () => JSON.stringify([till(g)?.pay, till(g)?.mine, g.sim.plus, g.s.pass.left]), draw: () => {
      const T = till(g); if (!T) return [h('p.dim', {}, 'The store needs an internet connection.')]; const open = isOpen(g), w = ways(T.pay), usd = open && !w.includes('gcash');
      const buy = (id) => { const P = PACKS[id], had = T.has(id), able = !usd || P.usd; return h('button.btn.go.price', { type: 'button', disabled: had || !open || !able, onclick: () => pay(g, id) }, had ? 'Yours' : !able ? 'GCash only' : usd ? `$${P.usd}` : peso(P.php)); };
      const chips = (P) => h('div.packhas', {}, holds(P).map(([k, n]) => h('span', { title: NAMES[k] }, icon(CHIP[k], 20), num(n))), P.has[0]?.[0] === 'pass' && h('span.dim', {}, 'every day, 30 times'));
      const wide = (id) => { const P = PACKS[id]; return h(`article.pack.wide.k-${id}`, {}, h('div.packpic', {}, face(P, 72)), h('div', {}, h('b.packname', {}, P.name), chips(P), h('p.small', {}, { starter: 'The best start for a new player. Once per player.', pass: 'A present on every day you play. Days you miss are not lost.', plus: 'Autopilot that thinks: it plans fights, spending and the right moment to ascend. Yours for good.' }[id])), buy(id)); };
      const tall = ([id, P]) => { const more = extra(id); return h('article.pack.tall', {}, more > 0 && h('span.packmore', {}, `+${more}% more`), h('div.packpic', {}, P.has.map(([, k]) => icon(CHIP[k], P.has.length > 1 ? 42 : 58))), h('b.packname', {}, P.has.map(([, , n]) => num(n)).join(' + ')), h('span.small.dim', {}, P.has.map(([, k]) => NAMES[k]).join(' and ')), buy(id)); };
      const part = (k) => Object.entries(PACKS).filter(([, P]) => P.part === k);
      return [h('section.storehead', {}, h('div', {}, h('h2', {}, 'Store'), h('p', {}, open ? 'Everything arrives in your game by itself.' : 'Opening soon. You can already look around.'), h('p.small', {}, 'These cost real money. Everything needed to climb can also be earned by playing.')), h('div.storehave', {}, h('span', {}, icon('gems', 22), num(Math.floor(g.s.gems))), h('span', {}, icon('comets', 22), num(g.s.wish.comets)))),
        g.s.pass.left > 0 && h('p.passnow', {}, icon('gems', 20), ` Lantern Pass: ${g.s.pass.left} day${g.s.pass.left > 1 ? 's' : ''} left.`),
        h('section.sect', {}, h('h3', {}, PARTS.bundle), h('div.packs', {}, part('bundle').map(([id]) => wide(id)))),
        ...['gems', 'tickets'].map((k) => h('section.sect', {}, h('h3', {}, PARTS[k]), h('div.packs', {}, part(k).map(tall)))),
        T.mine.length > 0 && h('section.sect', {}, h('h3', {}, 'Your orders'), h('div.orders', {}, T.mine.slice(0, 12).map((o) => h('div.order', { 'data-s': o.state }, h('span', {}, new Date(o.at).toLocaleDateString()), h('b', {}, PACKS[o.pack].name), h('span', {}, o.state === 'new' && o.how === 'kofi' ? `Waiting for payment, code ${o.code}` : STATE[o.state] + (o.state === 'no' && o.why ? `: ${o.why}` : ''))))))];
    } });
    return view;
  },
};
