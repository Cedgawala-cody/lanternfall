/* clean.js - shows and uses addresses without .html on the website. Apps and local copies keep the file names they need. */
(() => {
  if (!/\.github\.io$/.test(location.hostname)) return;
  const tidy = (p) => p.replace(/\/index\.html$/, '/').replace(/\.html$/, '');
  if (/\.html$/.test(location.pathname)) history.replaceState(history.state, '', tidy(location.pathname) + location.search + location.hash);
  const fix = (a) => { if (a && a.origin === location.origin && /\.html$/.test(a.pathname) && !a.hasAttribute('download')) a.pathname = tidy(a.pathname); };
  for (const k of ['pointerover', 'pointerdown', 'focusin', 'click']) addEventListener(k, (e) => fix(e.target.closest?.('a[href]')), true);
  addEventListener('DOMContentLoaded', () => document.querySelectorAll('a[href]').forEach(fix));
})();
