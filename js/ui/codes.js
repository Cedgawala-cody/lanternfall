/* codes.js - the window where a gift code is typed in, and the moment a special class arrives. */
import { h, text } from './dom.js';
import { art } from '../engine/art.js';
import { dialog } from './overlay.js';
import { classFor } from '../config/classes.js';
import { classLook } from '../config/cosmetics.js';
import { switchClass } from '../engine/kit.js';

export function openCodes(g) {
  const hub = () => g.cloud?.hub, note = h('p.codenote', { role: 'status' }), inp = h('input', { type: 'text', maxlength: '24', placeholder: 'Type your code', 'aria-label': 'Gift code', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', enterkeyhint: 'go' });
  const say = (t, good) => { text(note, t); note.style.color = good ? 'var(--gold)' : '#ff9b9b'; }; let busy = false;
  const send = async (e) => {
    e.preventDefault(); if (busy) return; if (!hub()?.online) return say('Codes need the online version and an internet connection.'); busy = true; go.disabled = true; say('Checking\u2026', true);
    try { const got = await hub().redeem(inp.value); inp.value = ''; g.chimes.play('legendary'); say(`You got ${got}!`, true); } catch (x) { if (x.code) console.warn(x); say(x.message && !x.code ? x.message : 'That did not work. Try again in a moment.'); }
    busy = false; go.disabled = false;
  };
  const go = h('button.btn.go', { type: 'submit' }, 'Claim');
  dialog('Claim a code', h('div', {}, h('p.dim', {}, 'Got a gift code, or a key for Autopilot+? Type it here.'), h('form.row.gap.codeform', { onsubmit: send }, inp, go), note), [{ label: 'Close' }]); inp.focus();
}
/** A class nobody can roll has arrived: show it, and offer to become it. Waits for other windows to close. */
export function greetClasses(g) {
  g.bus.on('newclass', (ref) => {
    const wait = setInterval(() => {
      if (g.stopped) return clearInterval(wait); if (g.dark || document.hidden || document.querySelector('dialog[open]:not(:has(.codeform)), .cinema, .gate, #admin')) return; clearInterval(wait);
      document.querySelectorAll('dialog[open]').forEach((d) => d.closeNow?.());
      const i = g.s.roster.findIndex((c) => c.seed === ref.seed), c = classFor(ref), im = h('img', { alt: '' }); if (i < 0) return; im.style.width = '144px'; art.hero(im, classLook(c)); g.chimes.play('legendary');
      dialog(`New class: ${c.name}`, h('div.newclass', {}, im, h('div', {}, h('p', {}, c.note), h('p.dim', {}, 'It is yours to keep. You can switch between your classes for free under Heroes > Class.'))), [{ label: 'Keep it for later' }, { label: 'Become it now', kind: 'go', run: () => { const at = g.s.roster.findIndex((x) => x.seed === ref.seed); if (at >= 0 && switchClass(g.s, at)) { g.sim.recompute(); g.toast(`You are now a ${c.name}`, { color: 'var(--gold)' }); g.gear(true); g.changed(true); g.renderer.open(g.renderer.current, true); } } }]);
    }, 400);
  });
}
