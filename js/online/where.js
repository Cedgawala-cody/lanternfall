/* where.js - is this the web version on a Windows computer? There the game is played in the app. What a browser says about itself can be
   changed in a second, so the graphics system is asked too: only Windows draws with Direct3D. */
export function onWindows() {
  if (window.LanternPC || !/\.github\.io$/.test(location.hostname)) return false; const n = navigator;
  if (/Windows NT/.test(n.userAgent) || /^Win/.test(n.platform || '') || /^Windows/.test(n.userAgentData?.platform || '')) return true;
  try { const g = document.createElement('canvas').getContext('webgl'), i = g?.getExtension('WEBGL_debug_renderer_info'), t = g ? `${i ? g.getParameter(i.UNMASKED_RENDERER_WEBGL) : ''} ${g.getParameter(g.RENDERER)}` : ''; g?.getExtension('WEBGL_lose_context')?.loseContext(); return /Direct3D|D3D1[12]/i.test(t); } catch { return false; }
}
