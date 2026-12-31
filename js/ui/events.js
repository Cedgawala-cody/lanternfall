/* events.js - shows the event of the moment: the timer in the corner, the sky, the banner, and what comes next. */
import { h, text, icon } from './dom.js';
import { dialog } from './overlay.js';
import { force } from './weather.js';
import { banner } from './chat.js';
import { EVENTS, EVERY, LASTS, eventAt, comingUp } from '../config/events.js';

export const clock = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)), hh = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return `${hh ? `${hh}:${String(m).padStart(2, '0')}` : m}:${String(s % 60).padStart(2, '0')}`; };
export function setupEvents(g) {
  const scene = document.getElementById('arena-scene'), now = () => g.cloud?.live?.time() ?? Date.now();
  const pic = h('span.evpic'), name = h('b'), time = h('span.evtime'), chip = h('button.evchip', { type: 'button', onclick: (e) => { e.stopPropagation(); more(); } }, pic, h('span', {}, name, time)), veil = h('div.evveil', { hidden: true, 'aria-hidden': 'true' });
  scene.append(veil, chip); g.eventView = (el) => (el || scene).append(veil, chip); let key = '', shown = '', first = true, bar = null, list = null;
  const row = (e, on, t) => { const d = EVENTS[e.id]; return h(`div.evrow${on ? '.on' : ''}`, { style: { '--ev': d.tint } }, icon(d.icon, 34), h('div', {}, h('b', {}, d.name), h('span.dim.small', {}, d.text)), h('span.evwhen', { 'data-at': on ? e.until : e.from }, on ? `${clock(e.until - t)} left` : `in ${clock(e.from - t)}`)); };
  function more() {
    const t = now(), on = eventAt(t, g.eventByHand); list = h('div.evlist', {}, on && row(on, true, t), ...comingUp(t).map((e) => row(e, false, t)));
    dialog('World events', h('div', {}, h('p.dim', { style: { 'margin-bottom': '12px' } }, `The same for every player, everywhere. A new one starts every ${EVERY / 60e3} minutes and lasts ${LASTS / 60e3}. The bonus works while the game is open.`), list), [{ label: 'Close' }]);
  }
  function announce(e) {
    const d = EVENTS[e.id], b = banner({ uid: 'event', name: d.name, icon: d.icon, text: `${d.text}. ${clock(e.until - now())} left!`, paint: { list: d.colours, moving: true } });
    bar?.remove(); bar = b.el; (g.mode?.el || scene).append(b.el); b.start(); g.chimes.play('legendary'); setTimeout(() => { b.el.classList.add('leave'); setTimeout(() => b.el.remove(), 450); }, b.ms);
  }
  function tick() {
    if (g.stopped) return; const t = now(), e = eventAt(t, g.eventByHand), k = e ? `${e.id}|${e.from}` : '';
    if (k !== key) {
      const old = key; key = k; const d = e && EVENTS[e.id]; g.sim.event = d ? d.gives : null; g.sim.recompute(); force.event = d ? d.sky : null; veil.hidden = !d; chip.classList.toggle('on', !!d); if (d) { veil.style.setProperty('--ev', d.tint); chip.style.setProperty('--ev', d.tint); }
      if (e && !e.byHand && g.s.settings.notices && g.s.settings.nWorld && !g.dark && !document.hidden && !document.querySelector('.cinema, .newplayer, .newsbar')) announce(e);            // one started by hand comes with its own banner
      else if (!e && old && !first) g.toast(`${EVENTS[old.split('|')[0]].name} is over`, { kind: 'world' });
    }
    first = false; if (g.dark || document.hidden) return; const next = e || comingUp(t, 1)[0], d = EVENTS[next.id]; if (shown !== next.id) { shown = next.id; pic.replaceChildren(icon(d.icon)); }
    text(name, e ? d.name : `Next: ${d.name}`); text(time, clock((e ? e.until : next.from) - t)); chip.setAttribute('aria-label', e ? `${d.name} is on. Show world events` : `Next event: ${d.name}. Show world events`);
    if (list?.isConnected) for (const w of list.querySelectorAll('.evwhen')) { const left = Number(w.dataset.at) - t; text(w, w.parentNode.classList.contains('on') ? (left > 0 ? `${clock(left)} left` : 'over') : left > 0 ? `in ${clock(left)}` : 'now'); }
  }
  setInterval(tick, 500); g.bus.on('worldEvent', tick); tick();
}
