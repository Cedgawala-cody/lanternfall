/* pc-login.js - the sign-in page for the Windows app. Google signs in here, in the normal browser, and the result goes to the
   app on this same computer. Nothing is kept in this browser, and the game played here keeps its own account. */
import { ONLINE } from './config/online.js';
import { initializeApp } from './vendor/firebase/firebase-app.js';
import { initializeAuth, inMemoryPersistence, browserPopupRedirectResolver, signInWithPopup, GoogleAuthProvider } from './vendor/firebase/firebase-auth.js';
const $ = (id) => document.getElementById(id), say = (head, note, btn = false) => { $('head').textContent = head; $('note').textContent = note; $('go').hidden = !btn; };
const done = location.hash === '#done', m = /^#(\d{4,5})\.([0-9a-f]{48})$/.exec(location.hash), port = Number(m?.[1]); history.replaceState(null, '', location.pathname);
if (done) say('You are signed in', 'Go back to the Lanternfall app. You can close this page.');
else if (!m || port < 1024 || port > 65535) say('Start in the app', 'Open Lanternfall on your computer and press Continue with Google there.');
else {
  const auth = initializeAuth(initializeApp(ONLINE, 'pc'), { persistence: inMemoryPersistence, popupRedirectResolver: browserPopupRedirectResolver });
  $('go').onclick = async () => {
    $('go').disabled = true; try {
      const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); const token = GoogleAuthProvider.credentialFromResult(await signInWithPopup(auth, p))?.idToken; if (!token) throw new Error('no token');
      say('Going back to the app\u2026', 'If this page says it cannot be reached, press Continue with Google in the app once more.'); location.replace(`http://127.0.0.1:${port}/signed-in?word=${m[2]}&token=${encodeURIComponent(token)}`);
    } catch (e) { $('go').disabled = false; say('Sign in to the Lanternfall app', e.code === 'auth/popup-blocked' ? 'Your browser blocked the Google window. Allow pop-ups for this page, then try again.' : e.code === 'auth/popup-closed-by-user' ? 'The Google window was closed before you finished.' : `Signing in did not work (${e.code || e.message}).`, true); }
  };
}
