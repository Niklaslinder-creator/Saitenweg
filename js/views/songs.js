window.Views = window.Views || {};

const LEVEL_NAME = { 1: 'Einsteiger', 2: 'Fortgeschrittene Anfänger', 3: 'Mittelstufe' };
const LEVEL_CLS = { 1: 'easy', 2: 'mid', 3: 'hard' };

/* YouTube-Link → { id, start } (youtu.be, watch?v=, shorts, embed; t=90 oder t=1m30s) */
function ytParse(url) {
  if (!url) return null;
  const m = String(url).match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})/);
  if (!m) return /^[\w-]{11}$/.test(String(url).trim()) ? { id: String(url).trim(), start: 0 } : null;
  let start = 0;
  const t = String(url).match(/[?&](?:t|start)=(\d+h)?(\d+m)?(\d+)s?/);
  if (t) start = (parseInt(t[1]) || 0) * 3600 + (parseInt(t[2]) || 0) * 60 + (parseInt(t[3]) || 0);
  return { id: m[1], start };
}
function ytEmbed(yt) {
  return `<div class="yt"><iframe src="https://www.youtube-nocookie.com/embed/${yt.id}?playsinline=1&rel=0${yt.start ? '&start=' + yt.start : ''}" title="Referenz-Video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>`;
}

/* Gespeicherte Einstellungen pro Lied (Version, Tempo, Muster …) */
function songPrefs(song) {
  Store.s.songPrefs = Store.s.songPrefs || {};
  const p = Store.s.songPrefs[song.id] || {};
  return Object.assign({
    pattern: song.pattern || Strum.defaultFor(song.bpb || 4),
    tempo: 100, bpc: song.bpb || 4, mic: true, accomp: false, autoscroll: 0,
  }, p, { v: Object.assign({ capo: song.capo || 0, transpose: 0, simple: false }, p.v || {}) });
}
function saveSongPrefs(song, prefs) { Store.s.songPrefs = Store.s.songPrefs || {}; Store.s.songPrefs[song.id] = prefs; Store.save(); }

function songCover(s, size) {
  const st = size ? `width:${size}px;height:${size}px;font-size:${Math.round(size * 0.38)}px;` : '';
  return `<div class="cover" style="${st}background:${s.color || 'var(--blue)'}">${UI.esc((s.title || '?')[0].toUpperCase())}</div>`;
}
function songChordList(s) { return Object.keys(Sheet.chordCounts(s)); }

Views.songs = function (el) {
  const { esc, ICON } = UI;
  const row = s => {
    const st = Store.s.songs[s.id];
    const chords = songChordList(s);
    return `<a class="list-item" href="#/songs/${s.id}">
      ${songCover(s)}
      <div class="meta"><b>${esc(s.title)}</b><span>${esc(s.artist || 'Eigenes Lied')} · ${chords.slice(0, 7).map(Music.displayChord).join(' ')}${chords.length > 7 ? ' …' : ''}</span></div>
      ${st && st.best ? `<span class="badge ${st.best >= 80 ? 'easy' : 'mid'}">${st.best} %</span>` : `<span style="color:var(--muted)">${ICON.play}</span>`}
    </a>`;
  };
  const mine = Store.s.mySongs || [];
  let html = `<h2 style="margin-top:6px">Meine Lieder</h2>`;
  html += mine.map(row).join('');
  html += `<a class="list-item" href="#/songs/new" style="border-style:dashed">
      <div class="cover" style="background:var(--card2);color:var(--accent);font-size:28px">+</div>
      <div class="meta"><b>Lied hinzufügen</b><span>Chord-Sheet einfügen (z. B. von Ultimate Guitar) oder selbst schreiben</span></div></a>`;
  html += `<h2>Fingerpicking</h2>
    <a class="list-item" href="#/picking"><div class="ic green">${ICON.note}</div>
      <div class="meta"><b>Fingerpicking & Tabs</b><span>Zupfmuster und Stücke mit Tab-Ansicht und Griffbrett</span></div></a>`;
  [3, 2, 1].forEach(lv => {
    const list = SONGS.filter(s => s.level === lv);
    if (list.length) html += `<h2>${LEVEL_NAME[lv]}</h2>` + list.map(row).join('');
  });
  el.innerHTML = html;
};

/* ---------- Liedansicht ---------- */
Views.song = function (el, [id], ctx) {
  const { esc, ICON } = UI;
  const s = findSong(id);
  if (!s) { el.innerHTML = '<p>Lied nicht gefunden.</p>'; return; }
  ctx.setTitle(s.title);
  const prefs = songPrefs(s);
  const bpb = s.bpb || 4;
  let player = null, scrollRaf = 0;

  const origCapo = s.capo || 0;
  const best = Sheet.bestCapo(s, false);
  const bestS = Sheet.bestCapo(s, true);
  const versions = [{ label: origCapo ? `Original · Capo ${origCapo}` : 'Original', v: { capo: origCapo, transpose: 0, simple: false } }];
  if (origCapo) versions.push({ label: 'Ohne Capo', v: { capo: 0, transpose: 0, simple: false } });
  if (best.capo !== origCapo && best.capo !== 0) versions.push({ label: `Leichter · Capo ${best.capo}`, v: { capo: best.capo, transpose: 0, simple: false } });
  versions.push({ label: `Vereinfacht${bestS.capo ? ' · Capo ' + bestS.capo : ''}`, v: { capo: bestS.capo, transpose: 0, simple: true } });
  const sameV = (a, b) => a.capo === b.capo && (a.transpose || 0) === (b.transpose || 0) && !!a.simple === !!b.simple;
  // Versionen, die genau dieselben Griffe ergeben, nur einmal anzeigen
  const sig = v => { const m = Sheet.mapper(s, v); return v.capo + ':' + songChordList(s).map(m).join(','); };
  const seen = new Set();
  for (let i = 0; i < versions.length; i++) { const k = sig(versions[i].v); if (seen.has(k)) versions.splice(i--, 1); else seen.add(k); }

  function diffLabel(v) {
    const sc = Sheet.variantScore(s, Object.assign({}, v)) - (v.capo || 0) * 0.04;
    return sc < 1.3 ? ['leicht', 'easy'] : sc < 2.2 ? ['mittel', 'mid'] : ['schwer', 'hard'];
  }

  function render() {
    const v = prefs.v;
    const map = Sheet.mapper(s, v);
    const chords = [...new Set(songChordList(s).map(map))];
    const pat = Strum.get(prefs.pattern, bpb);
    const st = Store.s.songs[s.id];
    const [dl, dc] = diffLabel(v);
    const tuning = s.tuning ? Music.TUNINGS.find(t => t.id === s.tuning) : null;
    const tuningWarn = tuning && tuning.id !== Music.tuning.id;
    el.innerHTML = `
      <div class="card hero">
        <div class="row">
          ${songCover(s, 64)}
          <div class="grow" style="min-width:0"><h3 style="font-size:19px">${esc(s.title)}</h3><div class="muted small">${esc(s.artist || 'Eigenes Lied')}</div>
            <div class="row wrap small" style="margin-top:6px;gap:6px">
              ${s.level ? `<span class="badge ${LEVEL_CLS[s.level]}">${LEVEL_NAME[s.level]}</span>` : ''}
              <span class="badge">${s.bpm || 90} BPM · ${bpb}/4</span>
              <span class="badge">Klingt in ${esc(Music.displayChord(Sheet.soundingKey(s, v)))}</span>
            </div></div>
        </div>
        ${s.desc ? `<p class="small" style="margin-bottom:0">${esc(s.desc)}</p>` : ''}
        ${tuning ? `<p class="small" style="margin:8px 0 0;${tuningWarn ? 'color:var(--warn)' : ''}">Stimmung: <b>${tuning.name}</b>${tuningWarn ? ` – deine Gitarre ist auf ${Music.tuning.name} eingestellt. <a href="#/tuner" style="text-decoration:underline">Stimmgerät öffnen</a>` : ''}</p>` : ''}
        ${st ? `<p class="small muted" style="margin:6px 0 0">Bestes Ergebnis: <b style="color:var(--text)">${st.best} %</b> · ${st.plays}× gespielt</p>` : ''}
        ${s.custom ? `<a class="btn small ghost" style="margin-top:10px" href="#/songs/${s.id}/edit">Bearbeiten</a>` : ''}
      </div>

      <div class="card" id="ytCard">${ytCardHtml()}</div>

      <h2>Version</h2>
      <div class="chips" id="vers">${versions.map((x, i) => `<span class="chip ${sameV(x.v, v) ? 'on' : ''}" data-i="${i}">${x.label}</span>`).join('')}</div>
      <div class="card" style="margin-top:10px">
        <div class="row"><span class="grow"><b>Capo</b> <span class="muted small">${v.capo ? v.capo + '. Bund' : 'ohne'}</span></span>
          <button class="btn small" data-a="capo-">−</button><b style="width:28px;text-align:center">${v.capo}</b><button class="btn small" data-a="capo+">+</button></div>
        <div class="row" style="margin-top:10px"><span class="grow"><b>Tonart</b> <span class="muted small">${v.transpose ? (v.transpose > 0 ? '+' : '') + v.transpose + ' Halbtöne' : 'original'}</span></span>
          <button class="btn small" data-a="tr-">−</button><b style="width:28px;text-align:center">${v.transpose > 0 ? '+' : ''}${v.transpose}</b><button class="btn small" data-a="tr+">+</button></div>
        <div class="setting" style="padding-bottom:0"><div><b>Vereinfachte Griffe</b><div class="small muted">Zusätze weglassen, Barré durch leichte Varianten ersetzen</div></div>
          <label class="switch"><input type="checkbox" id="simple" ${v.simple ? 'checked' : ''}><i></i></label></div>
        <div class="small muted" style="margin-top:8px">Schwierigkeit dieser Version: <span class="badge ${dc}">${dl}</span></div>
      </div>

      <h2>Akkorde</h2>
      <div class="row wrap" style="justify-content:center;gap:8px">
        ${chords.map(c => `<button class="card chordbtn" data-strum="${esc(c)}" title="Antippen zum Anhören">${UI.chordDiagram(c, 'small')}${(getChord(c) || {}).approx ? '<div class="small muted">ähnlicher Griff</div>' : ''}</button>`).join('')}
      </div>

      <h2>Anschlag</h2>
      <div class="card">
        <div class="chips" id="pats" style="margin-bottom:12px">${Strum.forBpb(bpb).map(p => `<span class="chip ${p.id === pat.id ? 'on' : ''}" data-p="${p.id}">${p.name}</span>`).join('')}</div>
        <div id="patView">${Strum.html(pat)}</div>
        <div class="row" style="margin-top:10px"><span class="small muted grow" id="patDesc">${esc(pat.desc)}</span>
          <button class="btn small" id="patPlay">${ICON.play} Anhören</button></div>
        ${bpb === 4 || bpb === 3 ? `<a class="btn small ghost block" id="patTrain" style="margin-top:10px" href="#/practice/rhythm?p=${pat.id}&bpm=${Math.round((s.bpm || 90) * prefs.tempo / 100)}">${ICON.metro} Muster mit Mikrofon üben</a>` : ''}
      </div>

      <h2>Mitspielen</h2>
      <div class="card">
        <div class="row"><b class="grow">Tempo</b><span id="tv"></span></div>
        <input type="range" id="tempo" min="40" max="130" step="5" value="${prefs.tempo}" style="margin:12px 0 6px">
        ${s.sections ? `<div class="row" style="margin-top:8px"><span class="grow"><b>Schläge pro Akkord</b><div class="small muted">Wie lange jeder Akkord klingt</div></span>
          <div class="seg" style="margin:0;width:auto">${[2, 4, 8].map(n => `<button data-bpc="${n}" class="${prefs.bpc === n ? 'on' : ''}" style="padding:7px 12px">${n}</button>`).join('')}</div></div>` : ''}
        <div class="setting"><div><b>Mikrofon-Wertung</b><div class="small muted">App prüft, ob du die Akkorde triffst</div></div><label class="switch"><input type="checkbox" id="mic" ${prefs.mic ? 'checked' : ''}><i></i></label></div>
        <div class="setting"><div><b>Begleitung</b><div class="small muted">App spielt das Anschlagmuster mit</div></div><label class="switch"><input type="checkbox" id="acc" ${prefs.accomp ? 'checked' : ''}><i></i></label></div>
        <div class="spacer"></div>
        <a class="btn primary block" href="#/songs/${s.id}/play">${ICON.play} Los geht's</a>
      </div>

      <div class="row" style="margin:22px 0 10px"><h2 class="grow" style="margin:0">Text & Akkorde</h2>
        <button class="btn small ghost" id="asBtn">Auto-Scroll</button></div>
      <div class="card sheet2">
        ${Sheet.sectionsOf(s).map((sec, si) => `<div class="sec">${sec.name ? `<div class="secname">${esc(sec.name)}</div>` : ''}${sec.lines.map((l, li) => Sheet.lineHtml(l, map, si + '-' + li)).join('')}</div>`).join('')}
      </div>
      ${s.custom ? `<p class="small muted center">Liedtexte, die du einfügst, bleiben nur auf deinem Gerät.</p>` : ''}
    `;
    bind();
    updTempo();
  }

  function ytLink() { return prefs.yt !== undefined ? prefs.yt : (s.yt || ''); }
  function ytCardHtml(edit) {
    const yt = ytParse(ytLink());
    if (yt && !edit) return `<div class="row"><span class="ic" style="width:40px;height:40px">${ICON.play}</span>
        <div class="grow"><b>Referenz-Video</b><div class="small muted">Original anhören, bevor du loslegst${yt.start ? ' · ab ' + Math.floor(yt.start / 60) + ':' + String(yt.start % 60).padStart(2, '0') : ''}</div></div>
        <button class="btn small primary" id="ytShow">Anzeigen</button></div>
      <div id="ytBox"></div>
      <div class="row small" style="margin-top:8px;justify-content:flex-end"><a href="javascript:void 0" class="muted" id="ytEdit" style="text-decoration:underline">Link ändern</a></div>`;
    if (!edit) return `<div class="row"><span class="ic" style="width:40px;height:40px">${ICON.play}</span>
        <div class="grow"><b>Referenz-Video</b><div class="small muted">Original von YouTube hier anhören</div></div>
        <button class="btn small ghost" id="ytEdit">Link einfügen</button></div>`;
    return `<div class="row"><span class="ic" style="width:40px;height:40px">${ICON.play}</span>
        <div class="grow"><b>Referenz-Video</b><div class="small muted">Link aus der YouTube-App kopieren (Teilen → Link kopieren)</div></div></div>
      <div class="row" style="margin-top:10px;gap:8px"><input class="inp grow" id="ytIn" placeholder="https://youtu.be/…" value="${esc(ytLink())}" style="margin:0">
        <button class="btn small primary" id="ytSave">Speichern</button></div>`;
  }
  function bindYt() {
    const c = el.querySelector('#ytCard');
    const show = c.querySelector('#ytShow');
    if (show) show.onclick = () => { c.querySelector('#ytBox').innerHTML = ytEmbed(ytParse(ytLink())); show.remove(); };
    const ed = c.querySelector('#ytEdit');
    if (ed) ed.onclick = () => { c.innerHTML = ytCardHtml(true); bindYt(); };
    const sv = c.querySelector('#ytSave');
    if (sv) sv.onclick = () => {
      const v = c.querySelector('#ytIn').value.trim();
      if (v && !ytParse(v)) { UI.toast('Das sieht nicht nach einem YouTube-Link aus'); return; }
      prefs.yt = v; saveSongPrefs(s, prefs);
      c.innerHTML = ytCardHtml(); bindYt();
      if (v) UI.toast('Video gespeichert');
    };
  }

  function updTempo() {
    const bpm = Math.round((s.bpm || 90) * prefs.tempo / 100);
    const tv = el.querySelector('#tv');
    if (tv) tv.textContent = `${prefs.tempo} % · ${bpm} BPM`;
    const pt = el.querySelector('#patTrain'); if (pt) pt.href = `#/practice/rhythm?p=${Strum.get(prefs.pattern, bpb).id}&bpm=${bpm}`;
  }
  function setV(v) { prefs.v = v; saveSongPrefs(s, prefs); stopPlayer(); const y = window.scrollY; render(); window.scrollTo(0, y); }
  function stopPlayer() {
    if (player) { player.stop(); player = null; }
    const pp = el.querySelector('#patPlay'); if (pp) pp.innerHTML = `${ICON.play} Anhören`;
    el.querySelectorAll('#patView .sc').forEach(c => c.classList.remove('on'));
  }

  function bind() {
    bindYt();
    el.querySelectorAll('#vers .chip').forEach(c => c.onclick = () => setV(Object.assign({}, versions[+c.dataset.i].v)));
    el.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
      const v = Object.assign({}, prefs.v);
      const a = b.dataset.a;
      if (a === 'capo-') v.capo = Math.max(0, v.capo - 1);
      if (a === 'capo+') v.capo = Math.min(9, v.capo + 1);
      if (a === 'tr-') v.transpose = Math.max(-6, v.transpose - 1);
      if (a === 'tr+') v.transpose = Math.min(6, v.transpose + 1);
      setV(v);
    });
    el.querySelector('#simple').onchange = e => setV(Object.assign({}, prefs.v, { simple: e.target.checked }));
    el.querySelectorAll('[data-strum]').forEach(b => b.onclick = () => AudioEngine.strum(chordMidis(b.dataset.strum).map(m => m + prefs.v.capo)));
    el.querySelectorAll('#pats .chip').forEach(c => c.onclick = () => {
      prefs.pattern = c.dataset.p; saveSongPrefs(s, prefs);
      const p = Strum.get(prefs.pattern, bpb);
      el.querySelectorAll('#pats .chip').forEach(x => x.classList.toggle('on', x === c));
      el.querySelector('#patView').innerHTML = Strum.html(p);
      el.querySelector('#patDesc').textContent = p.desc;
      const pt = el.querySelector('#patTrain'); if (pt) pt.href = `#/practice/rhythm?p=${p.id}&bpm=${Math.round((s.bpm || 90) * prefs.tempo / 100)}`;
      if (player) { stopPlayer(); playPattern(); }
    });
    el.querySelector('#patPlay').onclick = () => { if (player) stopPlayer(); else playPattern(); };
    el.querySelector('#tempo').oninput = e => { prefs.tempo = +e.target.value; saveSongPrefs(s, prefs); updTempo(); if (player) player.bpm = Math.round((s.bpm || 90) * prefs.tempo / 100); };
    el.querySelectorAll('[data-bpc]').forEach(b => b.onclick = () => { prefs.bpc = +b.dataset.bpc; saveSongPrefs(s, prefs); el.querySelectorAll('[data-bpc]').forEach(x => x.classList.toggle('on', x === b)); });
    el.querySelector('#mic').onchange = e => { prefs.mic = e.target.checked; saveSongPrefs(s, prefs); };
    el.querySelector('#acc').onchange = e => { prefs.accomp = e.target.checked; saveSongPrefs(s, prefs); };
    el.querySelectorAll('.sheet2 .cc').forEach(b => b.onclick = () => {
      const n = Sheet.normalize(b.textContent.trim());
      if (n) AudioEngine.strum(chordMidis(n).map(m => m + prefs.v.capo));
    });
    el.querySelector('#asBtn').onclick = () => {
      prefs.autoscroll = (prefs.autoscroll + 1) % 4;
      el.querySelector('#asBtn').textContent = prefs.autoscroll ? 'Scrollen: ' + prefs.autoscroll + '×' : 'Auto-Scroll';
      el.querySelector('#asBtn').classList.toggle('primary', !!prefs.autoscroll);
      runScroll();
    };
  }
  function playPattern() {
    const map = Sheet.mapper(s, prefs.v);
    const chords = [...new Set(songChordList(s).map(map))].slice(0, 4);
    const pat = Strum.get(prefs.pattern, bpb);
    player = Strum.player({
      pattern: pat, bpm: Math.round((s.bpm || 90) * prefs.tempo / 100),
      getMidis: bar => chordMidis(chords[bar % chords.length]).map(m => m + prefs.v.capo),
      onStep: (i, bar) => {
        el.querySelectorAll('#patView .sc').forEach((c, k) => c.classList.toggle('on', k === i));
        const pp = el.querySelector('#patPlay');
        if (pp && player) pp.innerHTML = `${ICON.pause} ${esc(Music.displayChord(chords[bar % chords.length]))}`;
      },
    });
  }
  let lastScrollT = 0, scrollAcc = 0;
  function runScroll() {
    cancelAnimationFrame(scrollRaf);
    if (!prefs.autoscroll) return;
    lastScrollT = 0;
    const step = t => {
      scrollRaf = requestAnimationFrame(step);
      if (lastScrollT) {
        scrollAcc += (t - lastScrollT) / 1000 * 12 * prefs.autoscroll;
        const px = Math.floor(scrollAcc);
        if (px >= 1) { window.scrollBy(0, px); scrollAcc -= px; }
      }
      lastScrollT = t;
    };
    scrollRaf = requestAnimationFrame(step);
  }

  prefs.autoscroll = 0;
  render();
  return () => { stopPlayer(); cancelAnimationFrame(scrollRaf); };
};

/* ---------- Mitspielen ---------- */
Views.songPlay = function (el, [id], ctx) {
  const { esc } = UI;
  const s = findSong(id);
  if (!s) { el.innerHTML = '<p>Lied nicht gefunden.</p>'; return; }
  ctx.setTitle(s.title);
  const prefs = songPrefs(s);
  const bpb = s.bpb || 4;
  const bpm = Math.round((s.bpm || 90) * prefs.tempo / 100);
  const map = Sheet.mapper(s, prefs.v);
  const capo = prefs.v.capo || 0;
  const { events, totalBeats, flat } = Sheet.timeline(s, map, s.sections ? prefs.bpc : bpb);
  const pat = Strum.get(prefs.pattern, bpb);
  const useMic = prefs.mic;
  const PX = 46;
  let clock = null, raf = 0, finished = false;
  const stats = events.map(() => ({ frames: 0, good: 0 }));

  if (!events.length) { el.innerHTML = '<div class="card center"><p>Dieses Lied hat noch keine Akkorde.</p></div>'; return; }

  function start() {
    el.innerHTML = `
      <div class="row" style="justify-content:space-between;align-items:center">
        <div class="beat-dots" id="dots" style="margin:0">${Array.from({ length: bpb }, (_, i) => `<i class="${i === 0 ? 'first' : ''}"></i>`).join('')}</div>
        <span class="small muted">${capo ? `Capo ${capo} · ` : ''}${bpm} BPM</span>
      </div>
      <div class="player-chord">
        <div id="cur">${UI.chordDiagram(events[0].chord, true)}</div>
        <div class="player-next"><div class="small muted center">Danach</div><div id="nxt">${events[1] ? UI.chordDiagram(events[1].chord) : ''}</div></div>
      </div>
      <div class="lane"><div class="playhead"></div><div class="track" id="track">
        ${events.map((e, i) => `<div class="blk" id="b${i}" style="left:${e.start * PX + 2}px;width:${e.beats * PX - 4}px"><span>${esc(Music.displayChord(e.chord))}</span></div>`).join('')}
      </div></div>
      <div id="patMini" class="patmini">${Strum.html(pat)}</div>
      <div class="lyric2" id="lyr"></div>
      ${useMic ? `<div class="row small"><span class="muted">Erkannt:</span><b id="heard">–</b><span class="grow"></span><span class="muted" id="scoreLive"></span></div>
        <div class="meter" style="margin-top:6px"><i id="match"></i></div>` : ''}
      <div class="spacer"></div>
      <div class="row"><button class="btn ghost grow" id="stop">Abbrechen</button><button class="btn grow" id="restart">Neu starten</button></div>
    `;
    el.querySelector('#stop').onclick = () => { location.hash = '#/songs/' + s.id; };
    el.querySelector('#restart').onclick = () => { stopAll(); resetStats(); start(); };
    const W = el.querySelector('.lane').clientWidth;
    const headX = W * 0.22;
    const track = el.querySelector('#track');
    const dots = el.querySelectorAll('#dots i');
    const patCells = el.querySelectorAll('#patMini .sc');
    let lastIdx = -1, shownIntro = false;

    const countEl = document.createElement('div');
    countEl.className = 'count-in';
    document.body.appendChild(countEl);
    const slots = pat.p.length;

    clock = AudioEngine.createClock({
      bpm, beatsPerBar: bpb, subdiv: 2,
      onSchedule: (k, t) => {
        if (!prefs.accomp) return;
        const sb = k / 2 - bpb;
        if (sb < 0) return;
        const e = events.find(e => sb >= e.start && sb < e.start + e.beats);
        const c = pat.p[k % slots];
        if (e && c !== '-') AudioEngine.strumAt(chordMidis(e.chord).map(m => m + capo), c, t, 0.32);
      },
      onBeat: k => {
        patCells.forEach((c, i) => c.classList.toggle('on', i === k % slots));
        if (k % 2) return;
        const b = k / 2, sb = b - bpb;
        if (sb < 0) { countEl.textContent = String(b + 1); countEl.style.display = 'grid'; }
        else countEl.style.display = 'none';
        dots.forEach((d, i) => d.classList.toggle('on', i === b % bpb));
      },
    }).start();

    function showLyric(idx) {
      const e = events[idx];
      const f = flat[e.li];
      let n = e.li + 1;
      while (flat[n] && (flat[n].line.tab || (!(flat[n].line.chords && flat[n].line.chords.length) && !(flat[n].line.lyric || '').trim()))) n++;
      const nf = flat[n];
      el.querySelector('#lyr').innerHTML = `${f.sec ? `<div class="secname">${esc(f.sec)}</div>` : ''}
        <div class="lcur">${Sheet.lineHtml(f.line, map, 'p' + e.li) || '<div class="sl">♪</div>'}</div>
        ${nf ? `<div class="lnext">${Sheet.lineHtml(nf.line, map, 'n' + n)}</div>` : ''}`;
      const cc = el.querySelector(`#lyr .lcur .cc[data-k="${e.k}"]`);
      if (cc) cc.classList.add('now');
    }

    function frame() {
      raf = requestAnimationFrame(frame);
      const pos = (clock.now() - clock.startTime) * bpm / 60 - bpb;
      track.style.transform = `translateX(${headX - Math.max(-bpb, pos) * PX}px)`;
      const idx = events.findIndex(e => pos >= e.start && pos < e.start + e.beats);
      if (idx >= 0) {
        const e = events[idx];
        const left = headX + (e.start - pos) * PX;
        const span = el.querySelector('#b' + idx + ' span');
        const maxShift = e.beats * PX - 4 - span.offsetWidth - 20;
        span.style.transform = `translateX(${Math.max(0, Math.min(maxShift, 8 - left))}px)`;
      }
      if (idx !== lastIdx && idx >= 0) {
        if (lastIdx >= 0) judge(lastIdx);
        lastIdx = idx;
        el.querySelector('#cur').innerHTML = UI.chordDiagram(events[idx].chord, true);
        el.querySelector('#nxt').innerHTML = events[idx + 1] ? UI.chordDiagram(events[idx + 1].chord) : '<div class="muted small">Ende</div>';
        el.querySelector('#b' + idx).classList.add('now');
        showLyric(idx);
      } else if (idx < 0 && pos < 0 && !shownIntro) {
        shownIntro = true; showLyric(0);
      }
      if (useMic && idx >= 0) {
        const e = events[idx];
        const sounding = Sheet.transpose(e.chord, capo, false);
        const r = AudioEngine.matchChord(sounding);
        if (pos - e.start > 0.5) { stats[idx].frames++; if (r.ok) stats[idx].good++; }
        const heard = r.ok ? e.chord : r.best ? Sheet.transpose(r.best, -capo, false) : null;
        el.querySelector('#heard').textContent = heard ? Music.displayChord(heard) : '–';
        el.querySelector('#heard').style.color = r.ok ? 'var(--good)' : 'var(--muted)';
        el.querySelector('#match').style.width = Math.max(0, (r.score - 0.4) / 0.6 * 100) + '%';
        el.querySelector('#match').style.background = r.ok ? 'var(--good)' : 'var(--warn)';
      }
      if (pos >= totalBeats && !finished) {
        finished = true;
        if (lastIdx >= 0) judge(lastIdx);
        setTimeout(finish, 300);
      }
    }
    function judge(i) {
      const b = el.querySelector('#b' + i);
      if (!b) return;
      b.classList.remove('now');
      if (!useMic) return;
      const st = stats[i];
      const hit = st.frames > 0 && st.good / st.frames >= 0.25;
      st.hit = hit;
      b.classList.add(hit ? 'hit' : 'miss');
      Store.recordChord(events[i].chord, hit);
      const done = stats.filter(x => x.hit !== undefined);
      el.querySelector('#scoreLive').textContent = `${done.filter(x => x.hit).length} / ${done.length} getroffen`;
    }
    frame();
  }
  function resetStats() { stats.forEach(x => { x.frames = 0; x.good = 0; delete x.hit; }); finished = false; }
  function stopAll() {
    if (clock) clock.stop();
    cancelAnimationFrame(raf);
    document.querySelectorAll('.count-in').forEach(n => n.remove());
  }
  function finish() {
    stopAll();
    let score = 100, xp = 15;
    if (useMic) {
      score = Math.round(100 * stats.filter(x => x.hit).length / events.length);
      xp = 10 + Math.round(score / 4);
    }
    Store.recordSong(s.id, useMic ? score : 0);
    Store.addXp(xp);
    const weak = {};
    if (useMic) events.forEach((e, i) => { if (!stats[i].hit) weak[e.chord] = (weak[e.chord] || 0) + 1; });
    const weakList = Object.entries(weak).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]);
    const msg = !useMic ? 'Durchgespielt!' : score >= 90 ? 'Hervorragend! 🎉' : score >= 70 ? 'Richtig gut!' : score >= 40 ? 'Gute Fortschritte' : 'Dranbleiben – das wird!';
    el.innerHTML = `<div class="card hero center fade-in" style="padding:28px 16px">
      ${useMic ? UI.ring(score / 100, score + ' %', score >= 70 ? 'var(--good)' : 'var(--accent)').replace('class="ring"', 'class="ring" style="margin:0 auto 10px"') : '<div style="font-size:56px">🎸</div>'}
      <h2 style="margin:8px 0">${msg}</h2>
      ${weakList.length ? `<p class="muted">Noch unsicher: <b style="color:var(--text)">${weakList.map(Music.displayChord).join(', ')}</b></p>
        <a class="btn small" href="#/practice/chord-trainer?chords=${encodeURIComponent(weakList.join(','))}">Diese Akkorde gezielt üben</a><div class="spacer"></div>`
        : !useMic ? '<p class="muted">Schalte die Mikrofon-Wertung ein, um zu sehen, wie sauber du spielst.</p>' : '<p class="muted">Probier das Tempo etwas höher oder nimm dir das nächste Lied vor.</p>'}
      <div style="color:var(--accent2);font-weight:800;font-size:18px">+${xp} XP</div>
      <div class="spacer"></div>
      <div class="row"><a class="btn ghost grow" href="#/songs/${s.id}">Zum Lied</a><button class="btn primary grow" id="again">Nochmal</button></div>
    </div>`;
    el.querySelector('#again').onclick = () => { resetStats(); start(); };
  }

  if (useMic) UI.micGate(el, 'Damit die App hören kann, ob du die richtigen Akkorde spielst. Es wird nichts aufgenommen oder gesendet.', start);
  else { AudioEngine.ensure(); start(); }
  return stopAll;
};

/* ---------- Lied hinzufügen / bearbeiten ---------- */
const SHEET_EXAMPLE = `[Strophe 1]
G                D
Hier steht die erste Zeile
Em               C
und hier geht es weiter

[Refrain]
C        G         D
Akkorde stehen über den Wörtern
C        D         G
genau da, wo gewechselt wird`;

Views.songEdit = function (el, params) {
  const { esc } = UI;
  const id = params[0];
  const existing = id ? (Store.s.mySongs || []).find(x => x.id === id) : null;
  if (id && !existing) { el.innerHTML = '<p>Lied nicht gefunden.</p>'; return; }
  const s = existing || { title: '', artist: '', bpm: 90, bpb: 4 };
  const src = existing ? (existing.src || Sheet.toText(existing)) : '';
  el.innerHTML = `
    <div class="lesson">Kopiere ein <b>Chord-Sheet</b> (Akkorde über dem Text, z. B. von Ultimate Guitar) und füge es unten ein. Die App erkennt Akkorde, Abschnitte wie [Chorus], „Capo 2“ und Tabs automatisch. Deutsche Namen wie <b>H7</b>, <b>Fis</b> oder <b>Es</b> gehen auch.</div>
    <textarea class="inp" id="eText" rows="14" placeholder="${esc(SHEET_EXAMPLE)}" style="font-family:ui-monospace,Menlo,monospace;font-size:13.5px;line-height:1.45;white-space:pre;overflow-x:auto">${esc(src)}</textarea>
    <div class="row wrap" style="margin:-4px 0 12px"><button class="btn small ghost" id="ePaste">Aus Zwischenablage einfügen</button><button class="btn small ghost" id="eEx">Beispiel</button></div>
    <div class="card">
      <label class="small muted">Titel</label><input class="inp" id="eTitle" value="${esc(s.title)}" placeholder="z. B. Mein Lieblingslied">
      <label class="small muted">Interpret</label><input class="inp" id="eArtist" value="${esc(s.artist && s.artist !== 'Eigenes Lied' ? s.artist : '')}" placeholder="optional">
      <div class="row" style="gap:12px">
        <div class="grow"><label class="small muted">Tempo (BPM)</label><input class="inp" id="eBpm" type="number" min="40" max="220" value="${s.bpm || 90}"></div>
        <div class="grow"><label class="small muted">Takt</label><select class="inp" id="eBpb">${[2, 3, 4, 6].map(n => `<option value="${n}" ${n === (s.bpb || 4) ? 'selected' : ''}>${n}/4</option>`).join('')}</select></div>
        <div class="grow"><label class="small muted">Capo</label><input class="inp" id="eCapo" type="number" min="0" max="12" value="${s.capo || 0}"></div>
      </div>
      <label class="small muted">YouTube-Link zum Original (optional)</label><input class="inp" id="eYt" value="${esc(s.yt || '')}" placeholder="https://youtu.be/…">
      <label class="small muted">Stimmung</label>
      <select class="inp" id="eTuning"><option value="">Standard</option>${Music.TUNINGS.slice(1).map(t => `<option value="${t.id}" ${s.tuning === t.id ? 'selected' : ''}>${t.name}</option>`).join('')}</select>
    </div>
    <div id="ePrev"></div>
    <div class="spacer"></div>
    <button class="btn primary block" id="eSave">Speichern</button>
    ${existing ? '<div class="spacer"></div><button class="btn ghost block" id="eDel" style="color:var(--bad)">Lied löschen</button>' : ''}
  `;
  const $ = q => el.querySelector(q);
  let parsed = null, touchedCapo = !!existing;
  $('#eCapo').oninput = () => { touchedCapo = true; };
  function preview() {
    parsed = Sheet.parse($('#eText').value);
    if (parsed.title && !$('#eTitle').value) $('#eTitle').value = parsed.title;
    if (parsed.artist && !$('#eArtist').value) $('#eArtist').value = parsed.artist;
    if (!touchedCapo) $('#eCapo').value = parsed.capo || 0;
    if (parsed.tuning && !existing) $('#eTuning').value = parsed.tuning;
    if (parsed.bpm && !existing) $('#eBpm').value = parsed.bpm;
    const chords = Object.keys(Sheet.chordCounts(parsed));
    const nLines = parsed.sections.reduce((n, sec) => n + sec.lines.length, 0);
    $('#ePrev').innerHTML = !chords.length ? (nLines ? '<p class="small" style="color:var(--warn)">Ich habe noch keine Akkorde gefunden. Akkorde müssen in einer eigenen Zeile über dem Text stehen oder in [eckigen Klammern] im Text.</p>' : '') : `
      <h2>Vorschau</h2>
      <p class="small muted">${parsed.sections.length} Abschnitt${parsed.sections.length === 1 ? '' : 'e'} · ${chords.length} verschiedene Akkorde${parsed.capo ? ` · Capo ${parsed.capo} erkannt` : ''}</p>
      <div class="row wrap" style="gap:6px">${chords.map(c => `<div class="card" style="margin:0;padding:6px 4px">${UI.chordDiagram(c, 'small')}</div>`).join('')}</div>
      ${parsed.bad.length ? `<p class="small" style="color:var(--warn)">Nicht verstanden: ${parsed.bad.map(esc).join(', ')}</p>` : ''}
      <div class="card sheet2" style="margin-top:12px;max-height:340px;overflow:auto">${parsed.sections.slice(0, 3).map(sec => `<div class="sec">${sec.name ? `<div class="secname">${esc(sec.name)}</div>` : ''}${sec.lines.map(l => Sheet.lineHtml(l, c => c, 'x')).join('')}</div>`).join('')}</div>`;
  }
  let t = null;
  $('#eText').oninput = () => { clearTimeout(t); t = setTimeout(preview, 250); };
  $('#eEx').onclick = () => { $('#eText').value = SHEET_EXAMPLE; preview(); };
  $('#ePaste').onclick = async () => {
    try { const txt = await navigator.clipboard.readText(); if (txt) { $('#eText').value = txt; preview(); } }
    catch (e) { UI.toast('Kein Zugriff auf die Zwischenablage – lange ins Feld drücken und „Einsetzen“ wählen', 3200); }
  };
  preview();
  $('#eSave').onclick = () => {
    preview();
    const title = $('#eTitle').value.trim();
    if (!title) { UI.toast('Bitte gib einen Titel ein'); return; }
    if (!Object.keys(Sheet.chordCounts(parsed)).length) { UI.toast('Ich habe keine Akkorde gefunden'); return; }
    const colors = ['var(--accent)', 'var(--blue)', 'var(--good)', '#ffd166', '#c58aff', '#ff7aa8', '#7ee0ff', '#9be37a'];
    const song = existing || { id: 'my-' + Date.now().toString(36), color: colors[(Store.s.mySongs || []).length % colors.length], custom: true };
    delete song.lines; delete song._sections; delete song.desc; delete song.level;
    Object.assign(song, {
      title, artist: $('#eArtist').value.trim() || 'Eigenes Lied',
      bpm: Math.max(40, Math.min(220, +$('#eBpm').value || 90)), bpb: +$('#eBpb').value,
      capo: Math.max(0, Math.min(12, +$('#eCapo').value || 0)), tuning: $('#eTuning').value || null,
      sections: parsed.sections, src: $('#eText').value, custom: true,
      yt: ytParse($('#eYt').value.trim()) ? $('#eYt').value.trim() : '',
    });
    Store.s.mySongs = Store.s.mySongs || [];
    if (!existing) Store.s.mySongs.unshift(song);
    if (Store.s.songPrefs && Store.s.songPrefs[song.id]) { delete Store.s.songPrefs[song.id].v; delete Store.s.songPrefs[song.id].yt; }
    Store.save();
    UI.toast('Gespeichert');
    location.hash = '#/songs/' + song.id;
  };
  if (existing) {
    let armed = false;
    $('#eDel').onclick = e => {
      if (!armed) { armed = true; e.target.textContent = 'Wirklich löschen? Nochmal tippen'; setTimeout(() => { armed = false; e.target.textContent = 'Lied löschen'; }, 3000); return; }
      Store.s.mySongs = Store.s.mySongs.filter(x => x.id !== existing.id);
      Store.save();
      location.hash = '#/songs';
    };
  }
};
