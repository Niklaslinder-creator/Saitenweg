window.Views = window.Views || {};

/* Offizielle Player-Schnittstelle von YouTube, wird erst beim Öffnen dieser Seite geladen */
const YTApi = (function () {
  let p = null;
  return () => {
    if (window.YT && YT.Player) return Promise.resolve();
    return p || (p = new Promise((ok, no) => {
      const s = document.createElement('script'), fail = () => { p = null; s.remove(); no(new Error('offline')); };
      const tm = setTimeout(fail, 15000);
      window.onYouTubeIframeAPIReady = () => { clearTimeout(tm); ok(); };
      s.src = 'https://www.youtube.com/iframe_api';
      s.onerror = () => { clearTimeout(tm); fail(); };
      document.head.appendChild(s);
    }));
  };
})();

/* Videozeit (Sekunden) → Schlag im Lied. pts = [[Schlag, Sekunde], …] sind die getippten Einsätze.
   Dazwischen läuft es im Liedtempo. Weicht die Aufnahme zwischen zwei Einsätzen nur leicht ab (Band wird schneller oder
   langsamer), wird gleichmäßig angepasst. Bei großen Unterschieden (im Video steht ein Solo, das hier gekürzt ist)
   wartet die Anzeige vor dem nächsten Einsatz bzw. springt dorthin. */
const VideoSync = {
  beat(pts, sec, bpm) {
    if (!pts.length) return null;
    const v = bpm / 60;
    let i = pts.length - 1;
    while (i > 0 && pts[i][1] > sec) i--;
    const [b0, t0] = pts[i], n = pts[i + 1];
    if (!n || sec < t0) return b0 + (sec - t0) * v;
    const own = (n[0] - b0) / (n[1] - t0);
    if (own > v * 0.85 && own < v * 1.15) return b0 + (sec - t0) * own;
    return Math.min(n[0] - 0.01, b0 + (sec - t0) * v);
  },
  sec(pts, beat, bpm) {   // Umkehrung, zum Springen im Video
    let i = pts.length - 1;
    while (i > 0 && pts[i][0] > beat) i--;
    const [b0, t0] = pts[i], n = pts[i + 1], v = bpm / 60;
    const own = n ? (n[0] - b0) / (n[1] - t0) : v;
    return t0 + (beat - b0) / (own > v * 0.85 && own < v * 1.15 ? own : v);
  },
  // Einsatz setzen: Einträge, die zeitlich nicht mehr dazu passen, fallen weg
  add(pts, beat, sec) {
    return pts.filter(([b, t]) => Math.abs(b - beat) > 1e-6 && (b < beat) === (t < sec)).concat([[beat, sec]]).sort((a, b) => a[0] - b[0]);
  },
};

/* ---------- Zum Originalvideo mitspielen ----------
   Das Video gibt den Takt vor: Akkorde und Text folgen seiner Zeit, auch bei Pause, Spulen und langsamerem Abspielen.
   Den Einsatz tippt man einmal selbst an. Das Mikrofon bleibt aus, es würde das Video mithören. */
Views.songVideo = function (el, [id], ctx) {
  const { esc, ICON } = UI;
  const s = findSong(id);
  if (!s) { el.innerHTML = '<p>Lied nicht gefunden.</p>'; return; }
  ctx.setTitle(s.title);
  const prefs = songPrefs(s), bpb = s.bpb || 4, bpm = s.bpm || 90;
  const yt = ytParse(prefs.yt !== undefined ? prefs.yt : s.yt);
  if (!yt) { el.innerHTML = `<div class="card center"><p>Für dieses Lied ist noch kein Video hinterlegt.</p><a class="btn" href="#/songs/${s.id}">Zum Lied</a></div>`; return; }
  AudioEngine.stopMic();   // ein offenes Mikrofon macht das Video am iPhone leise
  const map = Sheet.mapper(s, prefs.v);
  Lyrics.attach(s, prefs);
  const { events, totalBeats, flat } = songTimeline(s, prefs);
  if (!events.length) { el.innerHTML = '<div class="card center"><p>Dieses Lied hat noch keine Akkorde.</p></div>'; return; }
  const parts = Sheet.parts(events), rhythm = currentRhythm(s, prefs);
  const strums = Strum.track(events, sec => Strum.partFor(rhythm, sec, bpb), bpb);
  const $ = q => el.querySelector(q);

  // Einsätze gelten für genau dieses Video und diesen Ablauf: gemerkt wird die Nummer des Akkords, nicht der Schlag
  const saved = prefs.vid && prefs.vid.yt === yt.id && prefs.vid.n === events.length ? prefs.vid.pts : [];
  let pts = saved.filter(([i]) => events[i]).map(([i, t]) => [events[i].start, t]);
  function save() {
    prefs.vid = pts.length ? { yt: yt.id, n: events.length, pts: pts.map(([b, t]) => [events.findIndex(e => Math.abs(e.start - b) < 1e-6), t]) } : null;
    saveSongPrefs(s, prefs);
  }

  const CH = bpm >= 160 ? 30 : 46;
  const secName = p => p.name + (parts.filter(x => x.name === p.name).length > 1 ? ` (${parts.filter(x => x.name === p.name).indexOf(p) + 1}. Mal)` : '');
  const q = new URLSearchParams({ playsinline: 1, rel: 0, enablejsapi: 1 });
  if (yt.start) q.set('start', yt.start);
  if (/^http/.test(location.protocol)) q.set('origin', location.origin);
  el.innerHTML = `
    <div class="yt vid"><iframe id="vFrame" src="https://www.youtube-nocookie.com/embed/${yt.id}?${q}" title="Originalvideo" allow="autoplay; encrypted-media; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin"></iframe></div>
    ${prefs.v.transpose ? '<p class="small" style="color:var(--warn);margin:8px 0 0">Du hast die Tonart geändert. Zum Video passen die Akkorde nur in der Originaltonart.</p>' : ''}
    <div id="vSet"></div>
    <div id="vPlay" class="hidden">
      <div class="lane" id="lane"><div class="playhead"></div><div class="track" id="track">${events.map((e, i) => `<div class="blk" id="v${i}" style="left:${e.start * CH + 2}px;width:${e.beats * CH - 4}px"><span>${e.tab ? 'Tab' : esc(Music.displayChord(e.chord))}</span></div>`).join('')}</div></div>
      <div class="player-chord vchords"><div id="cur"></div><div class="player-next"><div class="small muted center" id="nxtLbl">Danach</div><div id="nxt"></div></div></div>
      <div class="lyric2 dlyr" id="lyr"></div>
      <div class="patmini" id="pat"></div>
    </div>
    <div class="card" id="vTools" style="margin-top:14px">
      <div class="row"><b class="grow">Video-Tempo</b><div class="seg" style="margin:0;width:auto" id="vRate">${[0.5, 0.75, 1].map(r => `<button data-r="${r}" class="${r === 1 ? 'on' : ''}" style="padding:7px 12px">${r * 100} %</button>`).join('')}</div></div>
      <div id="vFix"></div>
    </div>`;

  let player = null, raf = 0, rate = 1, playing = false, est = 0, lastV = -1, lastAt = 0, idx = -1, near = -1, heard = 0, counted = false, gone = false;

  // Videozeit: YouTube meldet sie nur ein paar Mal pro Sekunde, dazwischen wird weitergerechnet
  function vtime() {
    if (!player || !player.getCurrentTime) return 0;
    const v = player.getCurrentTime() || 0, now = performance.now(), dt = lastAt ? (now - lastAt) / 1000 : 0;
    if (playing) est += Math.min(dt, 0.25) * rate;
    if (v !== lastV) { const err = v - est; est = !playing || Math.abs(err) > 0.5 ? v : est + err * 0.25; lastV = v; }
    if (playing) heard += Math.min(dt, 0.25) * rate;
    lastAt = now;
    return est;
  }

  function tapNow(p) {
    // Der Daumen kommt im Schnitt etwas zu spät
    pts = VideoSync.add(pts, p.start, Math.max(0, vtime() - 0.08 * rate));
    save(); UI.vibrate(20); setup(); idx = -1;
  }
  function setup() {
    const first = parts[0], on = pts.length > 0;
    $('#vPlay').classList.toggle('hidden', !on);
    $('#vSet').innerHTML = on ? '' : `<div class="card center" style="margin-top:12px"><b>Einmal den Einsatz antippen</b>
      <p class="small muted" style="margin:6px 0 12px">Starte das Video. Tippe genau dann, wenn der erste Akkord <b style="color:var(--text)">${esc(events[0].tab ? 'der Tab' : Music.displayChord(events[0].chord))}</b> kommt (${esc(first.name)}). Danach laufen Akkorde und Text mit.</p>
      <button class="btn primary block" id="vNow" style="padding:20px">Jetzt!</button></div>`;
    if (!on) $('#vNow').onclick = () => { if (!playing) { UI.toast('Starte zuerst das Video'); return; } tapNow(first); };
    near = -1;
    $('#vFix').innerHTML = !on ? '' : `
      <div class="setting" style="margin-top:8px"><div><b>Feineinstellung</b><div class="small muted">Kommen die Akkorde zu spät oder zu früh?</div></div>
        <div class="row" style="gap:6px"><button class="btn small" data-n="-0.1">früher</button><button class="btn small" data-n="0.1">später</button></div></div>
      <div class="setting"><div><b>Läuft es auseinander?</b><div class="small muted">Tippe genau dann, wenn dieser Teil im Video beginnt</div></div><button class="btn small" id="vHere"></button></div>
      <div class="setting"><div class="small muted">${pts.length === 1 ? 'Ein Einsatz gesetzt' : pts.length + ' Einsätze gesetzt'}</div><button class="btn small ghost" id="vReset">Neu einrichten</button></div>`;
    if (!on) return;
    el.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { pts = pts.map(([x, t]) => [x, t + +b.dataset.n]); save(); });
    $('#vHere').onclick = () => { if (!playing) { UI.toast('Das geht nur, während das Video läuft'); return; } const p = parts[near]; tapNow(p); UI.toast(`${p.name} angepasst`); };
    $('#vReset').onclick = () => { pts = []; save(); setup(); };
  }
  // Teil, dessen Beginn dem aktuellen Schlag am nächsten liegt
  function showNear(b) {
    let k = 0;
    parts.forEach((p, i) => { if (Math.abs(p.start - b) < Math.abs(parts[k].start - b)) k = i; });
    if (k !== near) { near = k; $('#vHere').textContent = secName(parts[k]); }
  }

  let shownPat = null, cells = [];
  // Anschlagmuster: laufender Takt und das Feld, bei dem die Hand gerade ist
  function showPattern(b) {
    const { bar, k, cell } = Strum.barAt(strums, Math.max(0, b)), h = Strum.barHtml(strums, k, bpb);
    if (h !== shownPat) { shownPat = h; $('#pat').innerHTML = h; cells = $('#pat').querySelectorAll('.strum:first-child .sc'); }
    cells.forEach((x, i) => x.classList.toggle('on', playing && b >= 0 && !bar.tab && i === cell));
  }
  function show(i) {
    const e = events[i], nx = events[i + 1];
    const pic = (x, big) => !x ? '<div class="muted small center">Ende</div>' : x.tab ? `<div class="chord-diagram"><div class="name">Tab</div><div class="small muted">${esc(x.sec || '')}</div></div>` : UI.chordDiagram(x.chord, big);
    $('#cur').innerHTML = pic(e, true); $('#nxt').innerHTML = pic(nx);
    el.querySelectorAll('.blk.now').forEach(x => x.classList.remove('now'));
    $('#v' + i).classList.add('now');
    let txt = '';
    if (!e.tab) {
      txt = `<div class="lcur">${Sheet.lineHtml(flat[e.li].line, map, 'v' + e.li)}</div>`;
      const n = events.slice(i).find(x => x.tab || x.li !== e.li);
      if (n && !n.tab) txt += `<div class="lnext">${Sheet.lineHtml(flat[n.li].line, map, 'w' + n.li)}</div>`;
    }
    $('#lyr').innerHTML = `${e.sec ? `<div class="secname">${esc(e.sec)}</div>` : ''}${txt}`;
    const cc = e.tab ? null : $(`#lyr .lcur .cc[data-k="${e.k}"]`);
    if (cc) cc.classList.add('now');
  }
  function frame() {
    if (gone) return;
    raf = requestAnimationFrame(frame);
    const t = vtime();
    if (playing && window.Wake) Wake.touch();
    if (!pts.length) return;
    const b = VideoSync.beat(pts, t, bpm), lane = $('#lane').clientWidth * 0.22;
    $('#track').style.transform = `translateX(${lane - Math.min(b, totalBeats) * CH}px)`;
    let i = 0;
    while (i + 1 < events.length && events[i + 1].start <= b + 1e-6) i++;
    if (i !== idx) { idx = i; show(i); }
    showPattern(b);
    showNear(b);
    // Bis zum Ende mitgespielt und das meiste davon gehört: zählt als gespielt
    if (!counted && b >= totalBeats - bpb && heard > 0.6 * totalBeats * 60 / bpm) { counted = true; Rep.played(s.id); Store.addXp(15); UI.toast('Durchgespielt! +15 XP', 2600); }
  }

  el.querySelectorAll('#vRate button').forEach(b => b.onclick = () => { if (player && player.setPlaybackRate) player.setPlaybackRate(+b.dataset.r); else UI.toast('Das Video lädt noch'); });
  const fail = txt => { if (gone) return; $('#vSet').innerHTML = `<div class="card" style="margin-top:12px"><b>Das Video lässt sich hier nicht mitspielen</b><p class="small muted" style="margin:6px 0 0">${txt}</p></div>`; $('#vPlay').classList.add('hidden'); $('#vTools').classList.add('hidden'); };
  setup();
  YTApi().then(() => {
    if (gone) return;
    player = new YT.Player('vFrame', { events: {
      onStateChange: e => { playing = e.data === 1; lastAt = 0; },
      onPlaybackRateChange: e => { rate = e.data; el.querySelectorAll('#vRate button').forEach(b => b.classList.toggle('on', +b.dataset.r === rate)); },
      onError: e => fail(e.data === 100 ? 'Das Video gibt es nicht mehr. Trag im Lied unter „Link ändern“ ein anderes ein.' : 'YouTube erlaubt dieses Video nicht in anderen Apps. Trag im Lied unter „Link ändern“ ein anderes ein.'),
    } });
    frame();
  }).catch(() => fail('YouTube ist gerade nicht erreichbar. Bist du online?'));

  return () => { gone = true; cancelAnimationFrame(raf); if (player && player.destroy) try { player.destroy(); } catch (e) {} };
};
