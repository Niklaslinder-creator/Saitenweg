/* Bildschirm anlassen, solange gespielt oder geübt wird (Screen Wake Lock, am iPhone als Home-Bildschirm-App ab iOS 18.4).
   Nach zehn Minuten ohne Berührung, Taktgeber oder Gitarrenton darf das Gerät wieder schlafen. */
window.Wake = (function () {
  const PAGES = /^#\/(tuner|songs\/[\w-]+(\/(play|drill|video))?|picking\/|scale\/|practice\/)/, IDLE = 10 * 60e3;
  let lock = null, asking = false, last = performance.now();

  const wanted = () => PAGES.test(location.hash) && !/^#\/songs\/new/.test(location.hash) && !document.hidden && performance.now() - last < IDLE;
  async function check() {
    if (!('wakeLock' in navigator)) return;
    if (!wanted()) { if (lock) { const l = lock; lock = null; l.release().catch(() => {}); } return; }
    if (lock || asking) return;
    asking = true;
    try {
      const l = await navigator.wakeLock.request('screen');
      l.addEventListener('release', () => { if (lock === l) lock = null; });   // z. B. nach App-Wechsel
      lock = l;
    } catch (e) {}   // z. B. im Stromsparmodus
    asking = false;
    if (lock && !wanted()) check();
  }
  function touch() { last = performance.now(); }

  window.addEventListener('hashchange', () => { touch(); check(); });
  document.addEventListener('visibilitychange', check);
  document.addEventListener('pointerdown', () => { touch(); if (!lock) check(); }, { passive: true, capture: true });
  setInterval(check, 15000);
  return { touch, get on() { return !!lock; } };
})();
