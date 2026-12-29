/* worker.js - heartbeat. Dedicated workers keep their timers while the tab is
   hidden, so the page hears from here even when its own setInterval is throttled.
   The page measures real elapsed time itself; a late beat never loses progress. */
let timer = null;
self.onmessage = (e) => {
  clearInterval(timer);
  if (e.data > 0) timer = setInterval(() => self.postMessage(0), e.data);
};
