/* rename.js - choosing a name. The first one is free, every later one costs Lumens, and nobody can have a name that is taken. */
import { h, icon, text } from './dom.js';
import { dialog } from './overlay.js';
import { openShop } from './tabs/topup.js';
import { cleanName } from '../online/board.js';
import { START, wrong } from '../online/names.js';

const TAKEN = 'Another player has that name. Capitals, spaces and look-alikes such as 1 for l count as the same.';
/** A box for a name with a line under it that says at once whether it is free. */
export function nameField(g, value = '') {
  const box = h('input.nameask', { type: 'text', maxlength: '20', placeholder: 'Your name in the game', 'aria-label': 'Your name in the game', value, autocomplete: 'off', spellcheck: 'false' }), note = h('p.small', { role: 'status' }); let timer = 0, turn = 0;
  const say = (t, good) => { text(note, t); note.className = `small ${good ? 'good' : 'bad'}`; }, owner = !!g.cloud?.owner;
  box.addEventListener('input', () => { clearTimeout(timer); const n = cleanName(box.value), me = ++turn; if (!n) { say(''); return; } const w = wrong(n, owner); if (w) { say(w); return; } say(''); timer = setTimeout(async () => { const r = await g.cloud?.names?.look(n); if (me !== turn) return; if (r === 'taken') say(TAKEN); else if (r === 'free' || r === 'mine') say(r === 'mine' ? 'That is your name already.' : `${n} is free.`, true); }, 450); });
  const hush = () => { clearTimeout(timer); turn++; };
  return { box, note, say, hush, get name() { return cleanName(box.value); },
    /** Really takes it. true when it is ours now. */
    async take(pay = false) { hush(); const n = cleanName(box.value), w = wrong(n, owner); if (w) { say(w); box.focus(); return false; } if (g.cloud?.names) { say('One moment\u2026', true); let r; try { r = await (pay ? g.cloud.names.buy(n) : g.cloud.names.take(n)); } catch (e) { say(e.message || 'That did not work. No Lumens were used.'); return false; } if (r !== 'ok') { say(r === 'taken' ? TAKEN : 'No connection right now. Try again in a moment.'); box.focus(); return false; } } g.s.title.name = n; say(''); return true; } };
}
const share = (g) => { g.changed(true); g.cloud?.talk?.be?.(true); if (g.s.settings.board) g.cloud?.board?.send?.(true); g.cloud?.push?.(); };
/** Change the name for Lumens, or free when it has to be. why: words on top. */
export function rename(g, { free = false, why = '', locked = false } = {}) {
  const s = g.s, first = s.title.name === START, paid = !(free || first || !g.cloud?.api || g.cloud.owner), T = g.cloud?.till, w = T?.ware('rename'), f = nameField(g, ''); let busy = false;
  if (paid && !w?.on) { dialog('Change your name', h('p', {}, 'Changing names is not on sale right now. Try again later.'), [{ label: 'Close' }]); return null; }
  const cost = paid ? w.c : 0, short = paid ? cost - T.lumens : 0, lum = (n) => [icon('lumens', 18), n.toLocaleString('en-US')];
  const go = async () => {
    if (busy) return; f.hush(); if (short > 0) { d.closeNow(); openShop(g, 'lumens'); return; } if (f.name === s.title.name) { f.say('That is your name already.'); return; }
    busy = true; const ok = await f.take(paid); busy = false; if (!ok) return; g.chimes.play('rare'); share(g); d.closeNow(); g.toast(`You are ${g.s.title.name} now`, { color: 'var(--gold)', pic: 'crown' });
  };
  const d = dialog(first ? 'Choose your name' : 'Change your name', h('div.rename', {}, h('p', {}, why || (first ? 'Your first name is free. Every name belongs to one player only.' : `You are ${s.title.name}. Every name belongs to one player only, and your old one becomes free for others.`)), f.box, f.note, paid && h('p.warebill', {}, 'You have ', ...lum(T.lumens), short > 0 ? h('b.bad', {}, ` ${short.toLocaleString('en-US')} short`) : h('span.dim', {}, ` ${(-short).toLocaleString('en-US')} left after this`))),
    [!locked && { label: 'Keep my name' }, { label: !paid ? 'Use this name' : short > 0 ? 'Get Lumens' : h('span', {}, 'Change it ', h('span.price', {}, ...lum(cost))), kind: 'go', run: () => { go(); return false; } }].filter(Boolean), locked ? { locked: true } : undefined);
  f.box.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (short <= 0) go(); } }); setTimeout(() => f.box.focus(), 50); return d;
}
/** Once per visit, when the line is open: is our name really ours? */
export function watchName(g) {
  let tries = 0; const t = setInterval(async () => {
    if (g.stopped || ++tries > 200) { clearInterval(t); return; } if (!g.cloud?.live || !g.cloud.talk?.online || g.dark || document.hidden || document.querySelector('dialog[open], .cinema, .gate')) return; clearInterval(t);
    const r = await g.cloud.names.settle(); if (r === 'ok') return; const was = g.s.title.name;
    rename(g, { free: true, locked: true, why: r === 'bad' ? `Names can now only have letters A to Z, numbers, spaces, - and _. Please choose a new one instead of \u201c${was}\u201d. It is free this time.` : `Every name now belongs to one player only, and somebody was quicker with \u201c${was}\u201d. Please choose a new one. It is free this time.` });
  }, 2000);
}
