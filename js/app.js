/* Router und App-Start */
(function () {
  const { $, $$ } = UI;
  let cleanup = null;

  const routes = [
    { re: /^\/?$/, tab: 'home', title: 'Saitenweg', view: p => Views.home },
    { re: /^\/path$/, tab: 'home', title: 'Dein Weg', back: '#/', view: () => Views.path },
    { re: /^\/welcome$/, tab: 'home', title: 'Willkommen', view: () => Views.welcome },
    { re: /^\/settings$/, tab: 'home', title: 'Einstellungen', back: '#/', view: () => Views.settings },
    { re: /^\/tuner$/, tab: 'tuner', title: 'Stimmgerät', view: () => Views.tuner },
    { re: /^\/songs$/, tab: 'songs', title: 'Lieder', view: () => Views.songs },
    { re: /^\/songs\/new$/, tab: 'songs', title: 'Neues Lied', back: '#/songs', view: () => Views.songEdit },
    { re: /^\/songs\/([\w-]+)\/edit$/, tab: 'songs', title: 'Lied bearbeiten', back: '#/songs', view: () => Views.songEdit },
    { re: /^\/songs\/([\w-]+)$/, tab: 'songs', title: 'Lied', back: '#/songs', view: () => Views.song },
    { re: /^\/songs\/([\w-]+)\/play$/, tab: 'songs', title: 'Mitspielen', back: null, view: () => Views.songPlay },
    { re: /^\/songs\/([\w-]+)\/drill$/, tab: 'songs', title: 'Stelle üben', back: null, view: () => Views.songDrill },
    { re: /^\/songs\/([\w-]+)\/video$/, tab: 'songs', title: 'Zum Video spielen', back: null, view: () => Views.songVideo },
    { re: /^\/picking$/, tab: 'songs', title: 'Fingerpicking', back: '#/songs', view: () => Views.picking },
    { re: /^\/picking-new$/, tab: 'songs', title: 'Tab einfügen', back: '#/picking', view: () => Views.pickingNew },
    { re: /^\/picking\/([\w-]+)$/, tab: 'songs', title: 'Tab', back: '#/picking', view: () => Views.pickingPlay },
    { re: /^\/routine$/, tab: 'home', title: 'Tagestraining', back: '#/', view: () => Views.routine },
    { re: /^\/scales$/, tab: 'practice', title: 'Tonleitern & Tonfolgen', back: '#/practice', view: () => Views.scales },
    { re: /^\/scale\/([\w-]+)$/, tab: 'practice', title: 'Tonleiter', back: '#/scales', view: () => Views.pickingPlay },
    { re: /^\/practice$/, tab: 'practice', title: 'Üben', view: () => Views.practice },
    { re: /^\/practice\/([\w-]+)$/, tab: 'practice', title: 'Üben', back: '#/practice', view: () => Views.practiceItem },
    { re: /^\/theory$/, tab: 'theory', title: 'Theorie', view: () => Views.theory },
    { re: /^\/theory\/([\w-]+)$/, tab: 'theory', title: 'Theorie', back: '#/theory', view: () => Views.quiz },
  ];

  function render() {
    if (cleanup) { try { cleanup(); } catch (e) { console.error(e); } cleanup = null; }
    const full = location.hash.replace(/^#/, '') || '/';
    const [path, qs] = full.split('?');
    const query = Object.fromEntries(new URLSearchParams(qs || ''));
    let r = routes.find(x => x.re.test(path)) || routes[0];
    const params = (r.re.exec(path) || []).slice(1);
    const el = $('#view');
    el.innerHTML = '';
    el.className = 'fade-in';
    void el.offsetWidth;
    $('#pageTitle').textContent = r.title;
    $$('#tabbar a').forEach(a => a.classList.toggle('active', a.dataset.tab === r.tab));
    const back = $('#backBtn');
    let backTarget = r.back;
    if (/play|drill|video/.test(r.re.source)) backTarget = '#/songs/' + params[0];
    const st = /^st_g\d+_(.+)$/.exec(params[0] || '');
    if (r.re.source.startsWith('^\\/picking\\/') && st) backTarget = '#/songs/' + st[1];
    back.classList.toggle('hidden', !backTarget);
    back.onclick = () => { location.hash = backTarget; };
    const ctx = { query, setTitle: t => { $('#pageTitle').textContent = t; } };
    // Geht beim Aufbau etwas schief, eine Meldung zeigen statt einer leeren (schwarzen) Seite
    try { cleanup = r.view()(el, params, ctx) || null; }
    catch (e) {
      console.error(e);
      el.innerHTML = `<div class="card"><b>Diese Seite lässt sich gerade nicht öffnen</b><p class="small">Deine Lieder und dein Fortschritt sind noch gespeichert.</p><p class="small muted">Fehler: ${UI.esc(e.message)}</p><a class="btn small primary" href="#/">Zur Startseite</a></div>`;
    }
    window.scrollTo(0, 0);
  }

  function updateXp() { $('#xpVal').textContent = Store.s.xp; }
  window.addEventListener('xp', e => {
    updateXp();
    const pill = $('#xpPill');
    pill.animate([{ transform: 'scale(1.25)' }, { transform: 'scale(1)' }], { duration: 300 });
  });

  /* Farbthema: Holz (dunkel), Notenpapier (hell) oder automatisch */
  window.applyTheme = function () {
    const t = Store.s.settings.theme || 'wood';
    const dark = t === 'auto' ? !window.matchMedia('(prefers-color-scheme: light)').matches : t === 'wood';
    document.documentElement.dataset.theme = dark ? 'wood' : 'paper';
    const m = document.querySelector('meta[name=theme-color]');
    if (m) m.content = dark ? '#15100d' : '#f3ebdc';
  };
  applyTheme();
  window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', applyTheme);
  Music.setGerman(Store.s.settings.german);
  Music.setTuning(Store.s.settings.tuning);
  if (Rhythms.refresh(Store.s.mySongs)) Store.save();
  window.addEventListener('hashchange', render);
  updateXp();
  if (!Store.s.onboarded && !location.hash.startsWith('#/welcome')) location.replace('#/welcome');
  render();

  // Offline-Fähigkeit und Aktualisierung (nur wenn über http(s) geöffnet).
  // Vom Home-Bildschirm geöffnet lädt das iPhone die Seite oft nicht neu, sondern holt die alte aus dem Speicher.
  // Darum bei jedem Zurückkehren nach einer neuen Fassung sehen und sie laden, sobald nichts dabei verloren geht.
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    const sw = navigator.serviceWorker, old = !!sw.controller;
    let reg = null, stale = false;
    const calm = () => !/^#\/songs\/new/.test(location.hash) && !document.querySelector('#ownEdit .pated') && /^#?\/?$|^#\/(songs|practice|theory|picking|path|settings)?$|^#\/songs\/[^/]+$/.test(location.hash) && !document.querySelector('input:focus, textarea:focus');
    const swap = () => { if (stale && calm()) location.reload(); };
    sw.register('sw.js', { updateViaCache: 'none' }).then(r => { reg = r; }).catch(() => {});
    sw.addEventListener('controllerchange', () => { if (old) { stale = true; swap(); } });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && reg) reg.update().catch(() => {}); });
    window.addEventListener('hashchange', swap);
  }
})();
