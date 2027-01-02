/* site.js - the website around the game: news, world events and downloads. News comes from news.json and from the game's
   own database, where only an owner can write. Nothing on a page is ever built from a string of HTML. */
import { ONLINE, OWNERS } from './config/online.js';
import { EVENTS, eventAt, comingUp } from './config/events.js';
const $ = (id) => document.getElementById(id), page = document.body.dataset.page, DB = ONLINE?.databaseURL || '';
function h(tag, props = {}, ...kids) { const [n, ...c] = tag.split('.'), el = document.createElement(n); if (c.length) el.className = c.join(' '); for (const [k, v] of Object.entries(props)) if (v === false || v === null || v === undefined) continue; else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k === 'style') for (const [a, b] of Object.entries(v)) el.style.setProperty(a, b); else el.setAttribute(k, v === true ? '' : v); el.append(...kids.flat().filter((x) => x !== null && x !== undefined && x !== false)); return el; }
document.querySelector(`[data-nav="${page}"]`)?.setAttribute('aria-current', 'page');

/* ---------- News ---------- */
const TAGS = { update: ['Update', '#7ee3f5'], event: ['Event', '#ffc94d'], notice: ['Notice', '#ff9ac0'] };
const PIC = /^(?:data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+|assets\/site\/[\w.-]+)$/, pic = (v) => (typeof v === 'string' && PIC.test(v) ? v : ''), str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
const clean = (id, x) => ({ id: String(id), at: Number(x?.at) || 0, tag: TAGS[x?.tag] ? x.tag : 'update', title: str(x?.title, 90) || 'News', text: str(x?.text, 8000), cover: pic(x?.cover), own: !!x?.own });
async function news(n = 30) {
  const fixed = fetch('news.json').then((r) => r.json()).then((l) => l.map((x) => clean(x.id, x)), () => []), sent = DB ? fetch(`${DB}/news.json?orderBy="at"&limitToLast=${n}`).then((r) => (r.ok ? r.json() : null)).then((o) => Object.entries(o || {}).map(([id, x]) => clean(id, { ...x, own: true })), () => []) : [];
  return [...await sent, ...await fixed].filter((x) => x.at).sort((a, b) => b.at - a.at).slice(0, n);
}
const when = (at) => { const m = (Date.now() - at) / 60000; return m < 1 ? 'Just now' : m < 60 ? `${Math.floor(m)} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : m < 10080 ? `${Math.floor(m / 1440)} day${m < 2880 ? '' : 's'} ago` : new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }); };
const meta = (x) => h('div.meta', {}, h('span.tag', { style: { '--k': TAGS[x.tag][1] } }, TAGS[x.tag][0]), h('time', { datetime: new Date(x.at).toISOString() }, when(x.at)));
const plain = (t) => t.replace(/\[picture \d+\]/g, '').replace(/^#+ |^- /gm, '').replace(/\s+/g, ' ').trim();
const story = (x) => h('a.story', { href: `news.html#${encodeURIComponent(x.id)}` }, x.cover ? h('div.pic', {}, h('img', { src: x.cover, alt: '' })) : h('div.pic.none', {}, h('img', { src: 'assets/app/icon-192.png', alt: '' })), h('div.tx', {}, h('h3', {}, x.title), h('p', {}, plain(x.text).slice(0, 260)), meta(x)));
const links = (t) => t.split(/(https:\/\/[^\s<>"]+[^\s<>".,!?)])/).map((p, i) => (i % 2 ? h('a', { href: p, rel: 'noopener', target: '_blank' }, p.replace(/^https:\/\//, '').slice(0, 60)) : p));
/** A blank line starts a paragraph, "- " a list, "## " a heading, [picture 2] shows that picture. */
function words(text, pics) {
  const used = new Set(), out = []; for (const b of text.replace(/\r/g, '').split(/\n{2,}/)) { let list = null, p = []; const end = () => { if (p.length) out.push(h('p', {}, p.flatMap((l, i) => [i ? h('br') : null, ...links(l)]))); p = []; }; for (const l of b.split('\n')) { const m = /^\s*\[picture (\d+)\]\s*$/i.exec(l); if (m) { end(); list = null; const s = pics[m[1] - 1]; if (s) { used.add(m[1] - 1); out.push(h('figure', {}, h('img', { src: s, alt: '' }))); } } else if (/^- /.test(l)) { end(); if (!list) out.push(list = h('ul')); list.append(h('li', {}, links(l.slice(2)))); } else if (/^## /.test(l)) { end(); list = null; out.push(h('h2', {}, l.slice(3))); } else if (l.trim()) { list = null; p.push(l); } } end(); }
  pics.forEach((s, i) => { if (i && !used.has(i)) out.push(h('figure', {}, h('img', { src: s, alt: '' }))); }); return out;
}
const pictures = async (x) => { if (!x.own) return x.cover ? [x.cover] : []; const o = await fetch(`${DB}/newsart/${encodeURIComponent(x.id)}.json`).then((r) => (r.ok ? r.json() : null), () => null); return Object.values(o || {}).map(pic).filter(Boolean); };
let all = [], desk = null;
async function show() {
  const box = $('stories'); if (page === 'home') { box.replaceChildren(...(all.length ? all.slice(0, all.length > 4 ? 5 : all.length > 2 ? 3 : 1).map(story) : [h('p', {}, 'No news could be loaded. Try again in a moment.')])); return; }
  const id = decodeURIComponent(location.hash.slice(1)), x = all.find((n) => n.id === id), bar = document.querySelector('.bar'); document.title = x ? `${x.title} | Lanternfall` : 'News | Lanternfall'; bar.hidden = !!x; box.className = x ? '' : 'stories all';
  if (!x) { box.replaceChildren(...(all.length ? all.map(story) : [h('p', {}, 'No news yet.')])); return; }
  const art = h('div', {}, x.cover && h('img.cover', { src: x.cover, alt: '' })), body = h('div', {}, words(x.text, [])); box.replaceChildren(h('article.read', {}, h('a.back', { href: 'news.html#' }, 'All news'), h('h1', {}, x.title), meta(x), art, body, desk && x.own && h('div.deskrow', {}, h('button.big', { type: 'button', onclick: () => desk(x) }, 'Change this story'), remove(x)))); scrollTo(0, 0);
  const l = await pictures(x); if (decodeURIComponent(location.hash.slice(1)) !== id) return; if (l[0]) art.replaceChildren(h('img.cover', { src: l[0], alt: '' })); body.replaceChildren(...words(x.text, l));
}
const again = async () => { all = await news(page === 'home' ? 8 : 60); await show(); };
if (page === 'home' || page === 'news') { again(); addEventListener('hashchange', show); }

/* ---------- Writing news: only for an owner who is signed in, and the database refuses everybody else ---------- */
let token = null; const send = async (o) => { const r = await fetch(`${DB}/.json?auth=${encodeURIComponent(await token())}`, { method: 'PATCH', body: JSON.stringify(o) }); if (!r.ok) throw new Error(r.status === 401 ? 'The database does not accept news yet. Its rules need the part about news.' : `The server said no (${r.status}).`); };
function remove(x) { const b = h('button.big.red', { type: 'button', onclick: async () => { if (!b.sure) { b.sure = true; b.textContent = 'Really delete it?'; setTimeout(() => { b.sure = false; b.textContent = 'Delete'; }, 4000); return; } b.disabled = true; try { await send({ [`news/${x.id}`]: null, [`newsart/${x.id}`]: null }); location.hash = ''; await again(); } catch (e) { b.textContent = e.message; } } }, 'Delete'); return b; }
/** Makes a picture small enough to load quickly. Small pixel art is left as it is. */
async function shrink(file, side, most) {
  const im = await createImageBitmap(file); if (Math.max(im.width, im.height) <= side && file.size < most * 0.7 && /png|jpeg|webp|gif/.test(file.type)) return new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(file); });
  for (let s = side, q = 0.86; ; q > 0.6 ? q -= 0.1 : (s *= 0.8)) { const k = Math.min(1, s / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); const x = c.getContext('2d'); x.fillStyle = '#14133a'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height); let d = c.toDataURL('image/webp', q); if (!d.startsWith('data:image/webp')) d = c.toDataURL('image/jpeg', q); if (d.length < most * 1.34 || s < 200) return d; }
}
const blobOf = async (d) => (await fetch(d).catch(() => null))?.blob() || (() => { const [a, b] = d.split(','); return new Blob([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))], { type: /:(.*?);/.exec(a)[1] }); })();
function write(x = null) {
  const box = $('desk'); let pics = []; const title = h('input', { type: 'text', maxlength: 90, placeholder: 'What is new?' }), tag = h('select', {}, Object.entries(TAGS).map(([k, [n]]) => h('option', { value: k }, n))), text = h('textarea', { maxlength: 8000, placeholder: 'Write here. Leave a line empty to start a new paragraph.' }), row = h('div.pics'), note = h('p', { role: 'status' }), view = h('div'), file = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true });
  const draw = () => { row.replaceChildren(...pics.map((p, i) => h('figure', {}, h('img', { src: p, alt: '' }), h('figcaption', {}, i ? `Picture ${i + 1} ` : 'Cover ', h('button', { type: 'button', onclick: () => { pics.splice(i, 1); draw(); } }, 'Remove'), i > 0 && [' ', h('button', { type: 'button', onclick: () => { pics.unshift(...pics.splice(i, 1)); draw(); } }, 'Make cover')])))); };
  const add = async (l) => { for (const f of l) { if (!/^image\//.test(f.type)) continue; if (pics.length >= 8) { note.textContent = 'Eight pictures is the most for one story.'; break; } note.textContent = 'Getting the picture ready\u2026'; try { pics.push(await shrink(f, 1280, 260e3)); note.textContent = ''; } catch { note.textContent = `${f.name} could not be read as a picture.`; } draw(); } };
  file.addEventListener('change', () => { add([...file.files]); file.value = ''; }); const drop = h('div.drop', { tabindex: 0, role: 'button', onclick: () => file.click(), onkeydown: (e) => { if (e.key === 'Enter') file.click(); }, ondragover: (e) => { e.preventDefault(); drop.classList.add('over'); }, ondragleave: () => drop.classList.remove('over'), ondrop: (e) => { e.preventDefault(); drop.classList.remove('over'); add([...e.dataTransfer.files]); } }, 'Add pictures: press here, drop them here, or paste one'); text.addEventListener('paste', (e) => { const l = [...e.clipboardData.files]; if (l.length) { e.preventDefault(); add(l); } });
  const post = h('button.big.go', { type: 'button', onclick: async () => { if (!title.value.trim()) { note.textContent = 'Give it a title first.'; title.focus(); return; } post.disabled = true; note.textContent = 'Publishing\u2026'; try { const id = x?.id || `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, cover = pics[0] ? await shrink(await blobOf(pics[0]), 760, 60e3) : null; await send({ [`news/${id}`]: { at: x?.at || Date.now(), tag: tag.value, title: title.value.trim(), text: text.value.trim() || title.value.trim(), ...(cover ? { cover } : {}) }, [`newsart/${id}`]: pics.length ? Object.fromEntries(pics.map((p, i) => [`p${i}`, p])) : null }); box.hidden = true; box.replaceChildren(); await again(); location.hash = id; } catch (e) { note.textContent = e.message; } post.disabled = false; } }, x ? 'Save the changes' : 'Publish');
  box.replaceChildren(h('div.desk', {}, h('h2', {}, x ? 'Change this story' : 'Write news'), h('div.two', {}, h('label', {}, 'Title', title), h('label', {}, 'Kind', tag)), h('label', {}, 'Text', text), h('p.dim.small', {}, '\u201c- \u201d makes a list, \u201c## \u201d a heading, and [picture 2] on its own line puts that picture there.'), file, drop, row, h('div.deskrow', {}, post, h('button.big', { type: 'button', onclick: () => { view.replaceChildren(h('article.read', {}, h('h1', {}, title.value || 'Title'), pics[0] && h('img.cover', { src: pics[0], alt: '' }), words(text.value, pics))); } }, 'Preview'), h('button.big', { type: 'button', onclick: () => { box.hidden = true; } }, 'Cancel'), note), view));
  if (x) { title.value = x.title; tag.value = x.tag; text.value = x.text; pictures(x).then((l) => { pics = l; draw(); }); } box.hidden = false; box.scrollIntoView({ block: 'start' }); title.focus();
}
if (page === 'news' && ONLINE) (async () => {
  const [{ initializeApp }, A] = await Promise.all([import('./vendor/firebase/firebase-app.js'), import('./vendor/firebase/firebase-auth.js')]), auth = A.getAuth(initializeApp(ONLINE));
  A.onAuthStateChanged(auth, (u) => { const own = !!u && OWNERS.includes(u.uid); $('write').hidden = !own; if (!own) return; token = () => u.getIdToken(); desk = write; $('write').onclick = () => write(); show(); });
})().catch((e) => console.warn('No sign-in here', e));

/* ---------- World events, by the clock that every player shares ---------- */
const left = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }, pict = (e) => h('img', { src: `assets/site/i-${e.icon}.png`, alt: '' });
if (page === 'home') {
  let was = ''; const tick = () => { const now = Date.now(), on = eventAt(now), next = comingUp(now, on ? 2 : 3), key = `${on?.id}${on?.from}|${next.map((n) => n.from)}`; if (key !== was) { was = key; $('events').replaceChildren(...[...(on ? [{ ...on, on: true }] : []), ...next].map((n) => { const e = EVENTS[n.id]; return h('div.evt', { style: { '--tint': e.tint } }, pict(e), h('b', {}, e.name), h('time', { 'data-to': n.on ? n.until : n.from }), h('span', {}, `${n.on ? 'On now. ' : ''}${e.text}`)); })); const s = $('strip'); s.hidden = !on; if (on) { const e = EVENTS[on.id]; s.style.setProperty('--tint', e.tint); s.replaceChildren(pict(e), h('span', {}, h('b', {}, `${e.name} is on. `), `${e.text}, for another `, h('time', { 'data-to': on.until })), h('a', { href: 'play.html' }, 'Join in')); } } for (const t of document.querySelectorAll('[data-to]')) t.textContent = left(t.dataset.to - now); };
  tick(); setInterval(tick, 500);
}

/* ---------- Downloads ---------- */
if (page === 'download') {
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), android = /Android/.test(ua), mine = ios ? 'ios' : android ? 'android' : 'pc'; document.querySelector(`[data-for="${mine}"]`).classList.add('mine'); $('scan').hidden = ios || android;
  let ask = null; const btn = $('install'), note = $('installnote'); addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e; if (!android) note.textContent = 'Also works as an app on this computer'; if (!android) btn.textContent = 'Install from the browser'; });
  btn.onclick = async () => { if (!ask) { note.textContent = android ? 'Chrome did not offer it. Open the game, then the menu with three dots, and press Add to Home screen.' : 'Open this page in Chrome on your Android phone.'; return; } ask.prompt(); const r = await ask.userChoice; note.textContent = r.outcome === 'accepted' ? 'Done. Lanternfall is on its way to your home screen.' : 'Not installed. You can press it again any time.'; ask = null; }; addEventListener('appinstalled', () => { note.textContent = 'Installed. Open it from your home screen.'; });
}
