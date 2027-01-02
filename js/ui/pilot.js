/* pilot.js - the window where you talk to Autopilot+. What it understands and does is in features/pilot.js. */
import { h, icon, text, show } from './dom.js';
import { page, btn } from './page.js';
import { say, choose, called, phrase } from '../features/pilot.js';
import { words, thinks } from '../features/mind.js';
import { fmt } from '../core/bignum.js';
import * as Goals from '../features/goals.js';
import { facePic, moodOf } from './cockpit.js';
import { ponder, warm, status } from './deepmind.js';
import { carryOut } from './press.js';

const ago = (at) => { const m = Math.floor((Date.now() - at) / 60000); return m < 1 ? '' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : new Date(at).toLocaleDateString(); };
export { facePic };
const START = ['Get me 5 five-star squad mates', 'Can you do the weeklies?', 'Prioritize heroes over relics', 'How are my goals?', 'What would help most?', 'How far can we get?', 'Make a plan for tonight', 'Which weapon is best now?', 'Why are we stuck?', 'If we get stuck, farm gold for 20 minutes, then push again', 'When is the reset?', 'How do I get gems?', 'How do I get stronger?', 'Open the market', 'Turn off the weather', 'What does Forge evenly do?', 'What can you do?'];
export function createTalk(root, g) {
  const face = h('span.pfacebox', {}, facePic(64)), name = h('h2'), doing = h('p'), brain = h('p.pbrain'), head = h('section.phead', {}, face, h('div', {}, name, doing, brain)), logBox = h('div.plog', { role: 'log', 'aria-live': 'polite' }), chips = h('div.pchips'), orders = h('div.porders');
  const inp = h('input', { type: 'text', maxlength: '600', placeholder: 'Tell me what to do, or ask me anything about the game', 'aria-label': 'Talk to your pilot', autocomplete: 'off' });
  let last_ = ''; const send = (t) => { t = t.trim(); if (!t || wait) return; last_ = t; inp.value = ''; think(() => say(g.sim, t)); };
  const form = h('form.pform', { onsubmit: (e) => { e.preventDefault(); send(inp.value); } }, inp, h('button.btn.go', { type: 'submit' }, 'Send'));
  inp.addEventListener('input', () => { warm(g); }); inp.addEventListener('focus', () => { warm(g); });
  let wait = false, drawn = '', at = 0;
  function think(fn) {                                                          // it answers at once; the short pause only shows who is speaking
    if (wait) return; wait = true; face.firstChild?.classList.add('busy'); const r = fn(), done = (x) => { wait = false; face.firstChild?.classList.remove('busy'); face.firstChild?.classList.add('talk'); setTimeout(() => face.firstChild?.classList.remove('talk'), 900); draw(true); g.changed(true); if (x?.open) g.renderer.open(x.open); carryOut(g, x, (m) => { g.s.auto.pilot.log.push({ w: 'it', t: m, at: Date.now() }); draw(true); }); };
    if (r?.deep) { draw(true); ponder(g, last_).then(done); return; }
    draw(true); setTimeout(() => done(r), g.s.settings.reducedMotion ? 0 : 420);
  }
  const P = () => g.s.auto.pilot;
  function bubble(m, last) { return h(`div.pmsg.${m.w === 'me' ? 'me' : 'it'}`, {}, m.w === 'me' ? null : facePic(30, P().skin), h('div', {}, h('p', {}, m.t), m.c && last && h('div.pchoice', {}, m.c.map((c) => btn(c[0], () => think(() => choose(g.sim, c)), '.slim'))), (ago(m.at) || m.by) && h('small', {}, [m.by, ago(m.at)].filter(Boolean).join(' \u00b7 ')))); }
  function draw(force) {
    const p = P(), w = thinks(g.sim) && words(g.sim); text(name, called(g.s)); text(doing, !g.s.auto.on ? 'Hands off the controls' : p.now ? `Your order: ${phrase(p.now)}` : g.s.place ? 'Taking a break with you' : w ? w.doing : 'Looking around');
    text(brain, status()); show(brain, !!status());
    const l = p.log, key = JSON.stringify([l.length, l.at(-1)?.at, l.at(-1)?.t, wait, p.now, p.queue, p.goals.map((o) => [o.id, Goals.count(g.s, o)]), p.rules.map((r) => r.id), p.words, p.notes, p.name, Math.floor(Date.now() / 60000)]); if (key === drawn && !force) return; drawn = key;
    const shown = wait && l.at(-1)?.w === 'it' ? l.slice(0, -1) : l, look = `${p.skin}${moodOf(g)}`; if (face.dataset.look !== look && !wait) { face.dataset.look = look; face.replaceChildren(facePic(64, p.skin, moodOf(g))); } logBox.replaceChildren(...(shown.length ? shown.slice(-40).map((m, i, a) => bubble(m, i === a.length - 1)) : [bubble({ w: 'it', t: `Hello! I am ${called(g.s)}, your pilot. Tell me what you want in your own words, and I do it, also while you are away. You can give me goals, set rules, or just ask why something happens.`, at: Date.now() }, true)]), ...(wait ? [h('div.pmsg.it', {}, facePic(30, P().skin), h('div.pdots', {}, h('i'), h('i'), h('i')))] : []));
    { const b = [...logBox.children], end = b.at(-1), top = end ? end.offsetTop - logBox.offsetTop : 0; logBox.scrollTop = end && end.offsetHeight > logBox.clientHeight - 20 ? top - 6 : logBox.scrollHeight; }          // a long answer is read from its first line
    p.seen = l.length; chips.replaceChildren(...START.map((t) => h('button.pchip', { type: 'button', onclick: () => send(t === 'Push to the next boss' ? `Push to floor ${Math.ceil((g.s.runBest + 1) / 5) * 5}` : t) }, t)));
    const row = (label, words_, off) => h('div.porder', {}, h('b', {}, label), h('span', {}, words_), h('button.px', { type: 'button', 'aria-label': `Forget: ${words_}`, onclick: () => { off(); g.changed(true); draw(true); } }, '\u00d7')), list = [];
    if (p.now) list.push(row('Now', phrase(p.now), () => say(g.sim, 'cancel'))); p.queue.forEach((a, i) => list.push(row('Then', phrase(a), () => p.queue.splice(i, 1)))); for (const r of p.rules) list.push(row(r.when.k === 'every' ? 'Again and again' : 'Rule', `${ruleText(r)}`, () => { p.rules = p.rules.filter((x) => x !== r); }));
    p.goals.forEach((o, i) => list.push(row(`Goal ${i + 1}`, `${Goals.cap(Goals.words(o))}: ${Goals.count(g.s, o)}`, () => Goals.drop(g.s, o.id))));
    p.words.forEach((w) => list.push(row('Word', `\u201c${w[0]}\u201d means \u201c${w[1]}\u201d`, () => { p.words = p.words.filter((x) => x !== w); }))); p.notes.forEach((n) => list.push(row('Note', n, () => { p.notes = p.notes.filter((x) => x !== n); })));
    show(orders, list.length > 0); orders.replaceChildren(h('h3', {}, 'What you told me'), ...list);
  }
  const ruleText = (r) => { const c = r.when, t = r.todo.map(phrase).join(', then '); return c.k === 'every' ? `${t}, every ${c.n >= 3600 ? `${Math.round(c.n / 360) / 10} h` : `${Math.round(c.n / 60)} min`}` : c.k === 'floor' ? `Floor ${fmt(c.n)}: ${t}` : c.k === 'res' ? `${fmt(c.n)} ${c.r}: ${t}` : c.k === 'level' ? `Level ${fmt(c.n)}: ${t}` : c.k === 'in' ? `Later: ${t}` : `When stuck: ${t}`; };
  root.append(head, logBox, chips, form, orders); return { open() { drawn = ''; draw(true); requestAnimationFrame(() => draw(true)); }, update() { if (Date.now() - at > 400) { at = Date.now(); draw(); } }, focus: () => inp.focus() };
}
