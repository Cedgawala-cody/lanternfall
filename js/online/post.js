/* post.js - presents that arrive from outside. Only an owner can send one (the database rules see to that);
   everyone can open their own. A present is taken out of the box only once the save that holds it is safely online. */
import { h } from '../ui/dom.js';
import { dialog } from '../ui/overlay.js';
import { hand, check } from '../features/give.js';
import { cleanName } from './board.js';

const PEOPLE = 200;
export function createPost(g, link) {
  const { api, me } = link; let busy = false, again = null, folk = null, folkAt = 0;
  const show = (got, bought) => {
    const words = bought ? `Yours now: ${got.join(', ')}` : got.length > 1 ? `${got.length} presents arrived` : `A present arrived: ${got[0]}`;
    if (g.dark || document.hidden || document.querySelector('dialog[open], .cinema, #admin')) { g.toast(words, { color: 'var(--gold)', ms: 12000 }); return; }
    dialog(bought ? 'Yours now' : got.length > 1 ? 'Presents for you' : 'A present for you', h('div.presents', {}, got.map((t) => h('p', {}, t))), [{ label: 'Thank you', kind: 'go' }]);
  };
  return {
    /** The box changed: open what is new. */
    async open(box) {
      if (busy) { again = [...(again || []), ...box]; return; } if (!box.length || g.stopped || link.asking) return; busy = true;
      try {
        const s = g.s, got = [];
        for (const p of box) { if (s.post.includes(p.key)) continue; const t = hand(g.sim, p); s.post.unshift(p.key); if (t) got.push(t); }
        s.post.length = Math.min(200, s.post.length);
        if (got.length) { g.bus.emit('gear'); g.chimes.play('legendary'); g.changed(true); g.renderer.open(g.renderer.current, true); show(got, box.every((p) => p.buy)); }
        g.save.touch(); g.save.save(true); const rev = g.save.rev;
        for (let i = 0; i < 3 && !(link.sentRev() >= rev); i++) if (!(await link.push(true))) return;      // not online yet: they stay in the box, and are known here already
        for (const k of new Set(box.map((p) => p.buy).filter(Boolean))) await link.live.patch({ [`buys/${me.uid}/${k}/g`]: true }); await Promise.all(box.filter((p) => !p.buy).map((p) => link.live.taken(me.uid, p.key)));
      } catch (e) { console.warn('Presents could not be opened', e); } finally { busy = false; if (again) { const b = again; again = null; this.open(b); } }
    },
    /** Owners only. */
    async send(uid, p) { const ok = check(p); if (!ok) throw new Error('Not something that can be given'); if (!link.live) throw new Error('No live line'); await link.live.give(uid, { kind: ok.good.kind, id: ok.good.id, n: ok.n, ...(ok.text ? { text: ok.text } : {}), ...(ok.fx ? { b: Object.entries(ok.fx).map(([k, v]) => `${k}:${v}`).join() } : {}) }); },
    /** Everyone on the leaderboards. */
    async people(fresh = false) {
      if (!folk || fresh || Date.now() - folkAt > 30e3) { folk = (await api.top('floor', PEOPLE)).map((x) => ({ uid: String(x.uid), name: cleanName(x.name) || 'Traveller', floor: Number(x.floor) || 0, level: Number(x.level) || 0, me: x.uid === me.uid })); folkAt = Date.now(); }
      const on = link.talk?.here || {}; for (const [uid, p] of Object.entries(on)) if (!folk.some((x) => x.uid === uid)) folk.push({ uid, name: p.name, floor: p.floor, level: p.level, me: uid === me.uid });
      return folk;
    },
  };
}
