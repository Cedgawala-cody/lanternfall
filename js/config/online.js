/* online.js - fill this in to put the game online with Google sign-in and cloud saves. See ONLINE-SETUP.md.
   While it is null the game runs on its own, with the save kept in this browser. */
export const ONLINE = {
  apiKey: 'AIzaSyCmqib3QOvHhoX4fUvAtyvztBYULNkCqHc',
  authDomain: 'lanternfall-a7ebf.firebaseapp.com',
  projectId: 'lanternfall-a7ebf',
  appId: '1:452934467324:web:7281d2c08e5b75d97c2179',
};
/* These four are addresses, not passwords: they may be seen by anyone. The rules in Firestore protect the saves. */

/* Who may open the hidden tools when the game is online: player IDs, shown under Settings after signing in. */
export const OWNERS = [];
