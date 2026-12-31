/* rename.js - choosing a name. The first one is free, every later one costs gems, and nobody can have a name that is taken. */
import { h, icon, text } from './dom.js';
import { fmt } from '../core/bignum.js';
import { dialog } from './overlay.js';
import { cleanName } from '../online/board.js';
import { PRICE, START, wrong } from '../online/names.js';

const TAKEN = 'Another player has that name. Capitals, spaces and look-alikes such as 1 for l count as the same.';
/** A box for a name with a line under it that says at once whether it is free. */
export function nameField(g, value = '') {
  const box = h('input.nameask', { type: 'text', maxlength: '20', placeholder: 'Your name in the game', 'aria-label': 'Your name in the game', value, autocomplete: 'off', spellcheck: 'false' }), note = h('p.small', { role: 'status' }); let timer = 0, turn = 0;
  const say = (t, good) => { text(note, t); note.className = `small ${good ? 'good' : 'bad'}`; }, owner = !!g.cloud?.owner;
  box.addEventListener('input', () => { clearTimeout(timer); const n = cleanName(box.value), me = ++turn; if (!n) { say(''); return; } const w = wrong(n, owner); if (w) { say(w); return; } say(''); timer = setTimeout(async () => { const r = await g.cloud?.names?.look(n); if (me !== turn) return; if (r === 'taken') say(TAKEN); else if (r === 'free' || r === 'mine') say(r === 'mine' ? 'That is your name already.' : `${n} is free.`, true); }, 450); });
  const hush = () => { clearTimeout(timer); turn++; };
  return { box, note, say, hush, get name() { return cleanName(box.value); },
    /** Really takes it. true when it is ours now. */
    async take() { hush(); const n = cleanName(box.value), w = wrong(n, owner); if (w) { say(w); box.focus(); return false; } if (g.cloud?.names) { say('One moment\u2026', true); const r = await g.cloud.names.take(n); if (r !== 'ok') { say(r === 'taken' ? TAKEN : 'No connection right now. Try again in a moment.'); box.focus(); return false; } } g.s.title.name = n; say(''); return true; } };
}
const share = (g) => { g.changed(true); g.cloud?.talk?.be?.(true); if (g.s.settings.board) g.cloud?.board?.send?.(true); g.cloud?.push?.(); };
/** Change the name for gems, or free when it has to be. why: words on top. */
export function rename(g, { free = false, why = '', locked = false } = {}) {
  const s = g.s, first = s.title.name === START, cost = free || first || g.cloud?.owner ? 0 : PRICE(s.title.changes), f = nameField(g, ''); let busy = false;
  const go = async () => { if (busy) return; f.hush(); if (f.name === s.title.name) { f.say('That is your name already.'); return; } if (cost > g.s.gems) { f.say(`That takes ${fmt(cost)} gems, and you have ${fmt(g.s.gems)}.`); return; } busy = true; const ok = await f.take(); busy = false; if (!ok) return; g.s.gems -= cost; if (cost) g.s.title.changes++; g.chimes.play('rare'); share(g); d.closeNow(); g.toast(`You are ${g.s.title.name} now`, { color: 'var(--gold)', pic: 'crown' }); };
  const d = dialog(first ? 'Choose your name' : 'Change your name', h('div.rename', {}, why && h('p', {}, why), !why && h('p', {}, first ? 'Your first name is free. Every name belongs to one player only.' : `You are ${s.title.name}. Every name belongs to one player only, and your old one becomes free for others.`), f.box, f.note, cost > 0 && h('p.dim.small', {}, `Each change costs more than the last. The next one would be ${fmt(PRICE(s.title.changes + 1))} gems.`)),
    [!locked && { label: 'Keep my name' }, { label: cost ? h('span', {}, 'Change it ', h('span.price', {}, icon('gems', 18), fmt(cost))) : 'Use this name', kind: 'go', run: () => { go(); return false; } }].filter(Boolean), locked ? { locked: true } : undefined);
  f.box.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } }); setTimeout(() => f.box.focus(), 50); return d;
}
/** Once per visit, when the line is open: is our name really ours? */
export function watchName(g) {
  let tries = 0; const t = setInterval(async () => {
    if (g.stopped || ++tries > 200) { clearInterval(t); return; } if (!g.cloud?.live || !g.cloud.talk?.online || g.dark || document.hidden || document.querySelector('dialog[open], .cinema, .gate')) return; clearInterval(t);
    const r = await g.cloud.names.settle(); if (r === 'ok') return; const was = g.s.title.name;
    rename(g, { free: true, locked: true, why: r === 'bad' ? `Names can now only have letters A to Z, numbers, spaces, - and _. Please choose a new one instead of \u201c${was}\u201d. It is free this time.` : `Every name now belongs to one player only, and somebody was quicker with \u201c${was}\u201d. Please choose a new one. It is free this time.` });
  }, 2000);
}
