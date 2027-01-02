/* clean.js - shows and uses addresses without .html on the website. Apps and local copies keep the file names they need.
   On a Windows computer Lanternfall is an app: the game itself is not played in the browser there, so every way to it leads to the
   download. Phones and tablets play on the web. So do Macs and Linux, which have no app yet. */
(() => {
  if (!/\.github\.io$/.test(location.hostname)) return;
  const win = /Windows NT/.test(navigator.userAgent) && !/Mobile|Phone/.test(navigator.userAgent), game = (p) => /\/play(\.html)?$/.test(p);
  if (win && game(location.pathname)) { location.replace('download#pc'); return; }
  const tidy = (p) => p.replace(/\/index\.html$/, '/').replace(/\.html$/, '');
  if (/\.html$/.test(location.pathname)) history.replaceState(history.state, '', tidy(location.pathname) + location.search + location.hash);
  const WORDS = { 'Play now': 'Play on PC', 'Play in the browser': 'Get the PC game', 'Join in': 'Get the PC game' };
  const fix = (a) => { if (win && a && a.origin === location.origin && game(a.pathname)) { a.href = 'download#pc'; if (a.childElementCount === 0) a.textContent = WORDS[a.textContent] || a.textContent; } if (a && a.origin === location.origin && /\.html$/.test(a.pathname) && !a.hasAttribute('download')) a.pathname = tidy(a.pathname); };
  for (const k of ['pointerover', 'pointerdown', 'focusin', 'click']) addEventListener(k, (e) => fix(e.target.closest?.('a[href]')), true);
  addEventListener('DOMContentLoaded', () => document.querySelectorAll('a[href]').forEach(fix));
  if (win) { document.documentElement.classList.add('pc'); addEventListener('DOMContentLoaded', () => new MutationObserver((l) => { for (const m of l) for (const n of m.addedNodes) if (n.nodeType === 1) { if (n.matches('a[href]')) fix(n); n.querySelectorAll('a[href]').forEach(fix); } }).observe(document.body, { childList: true, subtree: true })); }
})();
