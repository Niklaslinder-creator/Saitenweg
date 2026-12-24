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

/* Gespeicherte Einstellungen pro Lied (Version, Tempo, Rhythmus …) */
function songPrefs(song) {
  Store.s.songPrefs = Store.s.songPrefs || {};
  const p = Store.s.songPrefs[song.id] || {};
  return Object.assign({
    rk: '', own: '', tempo: 100, bpc: song.bpc || song.bpb || 4, mic: true, accomp: false, autoscroll: 0, tabs: true,
  }, p, { v: Object.assign({ capo: song.capo || 0, transpose: 0, simple: false }, p.v || {}) });
}
function saveSongPrefs(song, prefs) { Store.s.songPrefs = Store.s.songPrefs || {}; Store.s.songPrefs[song.id] = prefs; Store.save(); }

/* Zeitleiste eines Liedes in der gewählten Version: Akkorde und (wenn gewünscht) Tab-Teile hintereinander */
const songTabId = (s, n) => `st_g${n}_${s.id}`;
// Um wie viele Halbtöne die Bünde der Tab wandern, wenn Capo oder Tonart vom Original abweichen
const tabShift = (s, v) => (s.capo || 0) + (v.transpose || 0) - (v.capo || 0);
function songTimeline(s, prefs) {
  const bpb = s.bpb || 4;
  return Sheet.timeline(s, Sheet.mapper(s, prefs.v), s.sections ? prefs.bpc : bpb, {
    tabs: prefs.tabs !== false, bpb, shift: tabShift(s, prefs.v),
    // Notenwert: Überschreibung aus den Tab-Einstellungen, sonst automatisch
    step: n => { const t = (Store.s.tabs || {})[songTabId(s, n)]; return (t && t.set && t.set.step) || 0; },
  });
}
const tabTag = '<i class="tabtag">TAB</i>';

/* Rhythmus-Varianten eines Liedes: Original (★), leichter, Alternativen, eigenes Muster */
function rhythmOptions(s, prefs) {
  const list = Strum.optionsFor(s), map = Sheet.mapper(s, prefs.v);
  if (prefs.own && Strum.valid(prefs.own, s.bpb || 4)) list.push({ key: 'own', label: 'Mein Muster', desc: 'Von dir festgelegt', own: true, parts: [{ sec: '', p: prefs.own }], chords: prefs.ownC || {} });
  // Muster für einzelne Akkorde: Namen in die gewählte Version umrechnen (Capo, Tonart, vereinfacht)
  list.forEach(o => { o.chordsRaw = o.chords || {}; o.chords = Object.fromEntries(Object.entries(o.chordsRaw).map(([c, p]) => [map(c), p])); });
  return list;
}
function currentRhythm(s, prefs) {
  if (prefs.rk && prefs.rk.startsWith('lib:')) return Strum.libOption(prefs.rk.slice(4), s.bpb || 4);
  const list = rhythmOptions(s, prefs);
  return list.find(o => o.key === prefs.rk) || list[0];
}
/* Zeile für Zeile, was im Lied geschlagen wird: eine Zeile gehört immer zu genau einem Akkord */
function songStrums(events, rhythm, bpb) { return Strum.track(events, (sec, chord) => Strum.partFor(rhythm, sec, bpb, chord), bpb); }
const STRUM_LEGEND = '↓ ab · ↑ auf · ✕ abgedämpft · B Basston mit dem Daumen · b anderer Basston';

/* Muster-Editor: Felder antippen, schreiben („D DU UDU“) oder per Mikrofon vorspielen */
function patternEditor(box, { bpb, p, bpm = 80, chords = ['G'], onSave, saveLabel = 'Übernehmen', title = '' }) {
  const { ICON, esc } = UI;
  let pat = p && Strum.valid(p, bpb) ? p : 'D-D-D-D-D-D-'.slice(0, bpb * 2);
  let player = null, cap = null;
  const bars = () => Strum.barsOf(pat), sub = () => Strum.subOf({ p: pat, bpb });
  function stopAll() {
    if (player) { player.stop(); player = null; }
    if (cap) { cap.stop(); cap = null; }
    const pb = box.querySelector('[data-a="play"]'); if (pb) pb.innerHTML = `${ICON.play} Anhören`;
  }
  function grid(active = -1) { return Strum.html({ p: pat, bpb }, active); }
  function render() {
    box.innerHTML = `<div class="pated">
      ${title ? `<div class="small" style="margin-bottom:8px"><b>${esc(title)}</b></div>` : ''}
      <div class="row" style="gap:8px;margin-bottom:10px">
        <div class="seg" style="margin:0;width:auto">${[2, 4].map(n => `<button data-sub="${n}" class="${sub() === n ? 'on' : ''}" style="padding:6px 12px">${n === 2 ? 'Achtel' : '16tel'}</button>`).join('')}</div>
        <span class="grow"></span><button class="btn small ghost" data-a="less">− Takt</button><button class="btn small ghost" data-a="more">+ Takt</button><button class="btn small ghost" data-a="clear">Leeren</button></div>
      <div class="pated-grid">${grid()}</div>
      <p class="small muted" style="margin:8px 0 10px">Feld antippen zum Ändern. ${STRUM_LEGEND}</p>
      <input class="inp" data-a="txt" placeholder="oder schreiben, z. B. D DU UDU" autocomplete="off" autocapitalize="characters">
      <div class="row wrap" style="gap:8px">
        <button class="btn small" data-a="play">${ICON.play} Anhören</button>
        <button class="btn small" data-a="cap">${ICON.mic} Vorspielen</button>
        <span class="grow"></span>
        ${onSave ? `<button class="btn small primary" data-a="save">${esc(saveLabel)}</button>` : ''}
      </div>
      <div class="small muted" data-a="info" style="margin-top:8px"></div>
    </div>`;
    bind();
  }
  function setPat(np) { stopAll(); pat = np; box.querySelector('.pated-grid').innerHTML = grid(); box.querySelectorAll('[data-sub]').forEach(b => b.classList.toggle('on', +b.dataset.sub === sub())); bindCells(); barBtns(); changed(); }
  function barBtns() { const n = bars().length; box.querySelector('[data-a="less"]').classList.toggle('hidden', n < 2); box.querySelector('[data-a="more"]').classList.toggle('hidden', n > 3); }
  function changed() { if (box.onPatternChange) box.onPatternChange(pat); }
  function bindCells() {
    box.querySelectorAll('.pated-grid .sc').forEach(c => c.onclick = () => {
      const i = +c.dataset.i, onBeat = i % sub() === 0, even = i % 2 === 0;
      const order = even ? ['-', 'D', 'x', 'B', 'U'] : ['-', 'U', 'D', 'x'];
      const at = i + Math.floor(i / (bpb * sub()));   // Taktstriche im Muster überspringen
      const cur = pat[at] === 'b' ? 'B' : pat[at];
      const next = order[(order.indexOf(cur) + 1) % order.length] || '-';
      pat = pat.slice(0, at) + (next === 'B' && !onBeat ? 'b' : next) + pat.slice(at + 1);
      box.querySelector('.pated-grid').innerHTML = grid(); bindCells(); changed();
    });
  }
  function bind() {
    bindCells(); barBtns();
    box.querySelector('[data-a="more"]').onclick = () => setPat(pat + '|' + bars().pop());
    box.querySelector('[data-a="less"]').onclick = () => setPat(bars().slice(0, -1).join('|'));
    box.querySelectorAll('[data-sub]').forEach(b => b.onclick = () => {
      const n = +b.dataset.sub;
      if (n === sub()) return;
      setPat(bars().map(p => n === 4 ? p.split('').map(c => c + '-').join('') : p.split('').filter((c, i) => i % 2 === 0).join('')).join('|'));
    });
    box.querySelector('[data-a="clear"]').onclick = () => setPat(pat.replace(/[^|]/g, '-'));
    const txt = box.querySelector('[data-a="txt"]');
    txt.oninput = () => {
      const np = Strum.fromText(txt.value, bpb);
      box.querySelector('[data-a="info"]').textContent = txt.value.trim() && !np ? 'Noch nicht verstanden. Beispiele: „D DU UDU“, „↓ ↓↑ ↑↓↑“, „D-DU-UDU“' : '';
      if (np) setPat(np);
    };
    box.querySelector('[data-a="play"]').onclick = e => {
      if (player) { stopAll(); return; }
      if (!/[DUBbx]/.test(pat)) { UI.toast('Das Muster ist noch leer'); return; }
      AudioEngine.ensure();
      const btn = e.currentTarget;
      player = Strum.player({ pattern: { p: pat, bpb }, bpm, getMidis: bar => chordMidis(chords[bar % chords.length]),
        onStep: i => { const g = box.querySelector('.pated-grid'); if (g) g.querySelectorAll('.sc').forEach((c, k) => c.classList.toggle('on', k === i)); } });
      btn.innerHTML = `${ICON.pause} Stopp`;
    };
    box.querySelector('[data-a="cap"]').onclick = async () => {
      stopAll();
      const info = box.querySelector('[data-a="info"]');
      try { await AudioEngine.startMic(); } catch (e) { UI.toast('Ohne Mikrofon geht das Vorspielen nicht'); return; }
      info.innerHTML = '<b>Erst zuhören:</b> ein Takt wird eingezählt …';
      cap = Strum.capture({ bpm, bpb, sub: sub(), bars: 4,
        onBeat: (beat, countIn) => {
          if (countIn) info.innerHTML = `<b>Zuhören:</b> ${beat + bpb + 1}`;
          else info.innerHTML = `<b style="color:var(--accent2)">Jetzt spielen!</b> Takt ${Math.floor(beat / bpb) + 1} von 4 · Schlag ${beat % bpb + 1}`;
        },
        onDone: (np, r) => {
          cap = null;
          if (!np) { info.textContent = 'Ich habe keine Anschläge gehört. Spiel etwas lauter oder näher am Handy.'; return; }
          setPat(np);
          info.textContent = 'Erkannt! Richtung nach der Pendel-Regel: auf dem Schlag ab, dazwischen auf. Gedämpfte Schläge (✕) bitte selbst antippen.' + (r.calibrated ? '' : ' (Mikrofon-Verzögerung geschätzt)');
        } });
    };
    const sv = box.querySelector('[data-a="save"]');
    if (sv) sv.onclick = () => { stopAll(); if (!/[DUBbx]/.test(pat)) { UI.toast('Das Muster ist noch leer'); return; } onSave(pat); };
  }
  render();
  return { get: () => pat, set: np => setPat(np), stop: stopAll };
}

function songCover(s, size) {
  const st = size ? `width:${size}px;height:${size}px;font-size:${Math.round(size * 0.38)}px;` : '';
  return `<div class="cover" style="${st}background:${s.color || 'var(--blue)'}">${UI.esc((s.title || '?')[0].toUpperCase())}</div>`;
}
function songChordList(s) { return Object.keys(Sheet.chordCounts(s)); }

/* Auswahl in der Bibliothek, bleibt beim Zurückgehen aus einem Lied erhalten */
const songFilter = { genre: '', level: 0, q: '' };
const LEVEL_SHORT = { 1: 'leicht', 2: 'mittel', 3: 'schwerer' };
const GENRE_PREVIEW = 4;

Views.songs = function (el) {
  const { esc, ICON } = UI;
  const row = s => {
    const st = Store.s.songs[s.id];
    const chords = songChordList(s);
    const side = st && st.best ? `<span class="badge ${st.best >= 80 ? 'easy' : 'mid'}">${st.best} %</span>`
      : s.level ? `<span class="badge ${LEVEL_CLS[s.level]}">${LEVEL_SHORT[s.level]}</span>`
      : `<span style="color:var(--muted)">${ICON.play}</span>`;
    return `<a class="list-item" href="#/songs/${s.id}">
      ${songCover(s)}
      <div class="meta"><b>${esc(s.title)}</b><span>${esc(s.artist || 'Eigenes Lied')} · ${chords.slice(0, 7).map(Music.displayChord).join(' ')}${chords.length > 7 ? ' …' : ''}</span></div>
      ${side}
    </a>`;
  };
  const mine = Store.s.mySongs || [];
  // Bekannte Lieder zuerst, sonst in der Reihenfolge der Lieddaten
  const library = SONGS.filter(s => s.noText).concat(SONGS.filter(s => !s.noText));
  const norm = t => String(t || '').toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const words = () => norm(songFilter.q).split(' ').filter(Boolean);
  const hit = (s, ws) => { const t = norm(s.title + ' ' + s.artist); const joined = t.replace(/ /g, ''); return ws.every(w => t.includes(w) || joined.includes(w)); };

  el.innerHTML = `${Rep.html()}
    <h2>Meine Lieder</h2>
    ${mine.map(row).join('')}
    <a class="list-item" href="#/songs/new" style="border-style:dashed">
      <div class="cover" style="background:var(--card2);color:var(--accent);font-size:28px">+</div>
      <div class="meta"><b>Lied hinzufügen</b><span>PDF, Datei oder Screenshots auswählen oder Text einfügen</span></div></a>
    <h2>Fingerpicking</h2>
    <a class="list-item" href="#/picking"><div class="ic green">${ICON.note}</div>
      <div class="meta"><b>Fingerpicking & Tabs</b><span>Zupfmuster und Stücke mit Tab-Ansicht und Griffbrett</span></div></a>
    <h2>Bibliothek</h2>
    <input class="inp" id="libQ" type="search" placeholder="Titel oder Interpret suchen" aria-label="Lieder suchen" autocomplete="off" autocorrect="off" value="${esc(songFilter.q)}">
    <div class="chips" id="libGenres" role="group" aria-label="Genre"></div>
    <div class="chips liblevels" id="libLevels" role="group" aria-label="Schwierigkeit"></div>
    <div id="libList"></div>`;
  const $ = id => el.querySelector('#' + id);
  Rep.bindList(el);

  function render() {
    const ws = words();
    const searched = library.filter(s => hit(s, ws));
    const byLevel = searched.filter(s => !songFilter.level || s.level === songFilter.level);
    const chip = (attr, val, on, label, n) => `<button class="chip small ${on ? 'on' : ''}" data-${attr}="${val}" aria-pressed="${on}">${esc(label)}${n === undefined ? '' : ` <small>${n}</small>`}</button>`;
    $('libGenres').innerHTML = chip('g', '', !songFilter.genre, 'Alle', byLevel.length)
      + GENRES.map(g => ({ g, n: byLevel.filter(s => s.genre === g.id).length })).filter(x => x.n || x.g.id === songFilter.genre)
        .map(({ g, n }) => chip('g', g.id, songFilter.genre === g.id, g.name, n)).join('');
    $('libLevels').innerHTML = '<span class="muted">Wie schwer?</span>' + [1, 2, 3].map(lv => chip('l', lv, songFilter.level === lv, LEVEL_SHORT[lv])).join('');

    const list = byLevel.filter(s => !songFilter.genre || s.genre === songFilter.genre);
    let html = '';
    const own = ws.length && !songFilter.genre && !songFilter.level ? mine.filter(s => hit(s, ws)) : [];
    if (own.length) html += `<h2>Meine Lieder</h2>` + own.map(row).join('');
    GENRES.forEach(g => {
      const part = list.filter(s => s.genre === g.id);
      if (!part.length) return;
      // Ohne Auswahl nur ein paar Lieder je Genre, sonst wird die Seite endlos
      const all = songFilter.genre || ws.length || part.length <= GENRE_PREVIEW + 1;
      html += `<h2>${esc(g.name)}</h2>` + (all ? part : part.slice(0, GENRE_PREVIEW)).map(row).join('');
      if (!all) html += `<button class="btn ghost small libmore" data-g="${g.id}">Alle ${part.length} Lieder zeigen</button>`;
    });
    $('libList').innerHTML = html || `<p class="muted libnone">Kein Lied gefunden. Über „Lied hinzufügen“ kannst du es selbst ergänzen.</p>`;
  }

  $('libQ').oninput = e => { songFilter.q = e.target.value; render(); };
  $('libQ').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
  $('libGenres').onclick = $('libLevels').onclick = $('libList').onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.l) { const lv = +b.dataset.l; songFilter.level = songFilter.level === lv ? 0 : lv; }
    else songFilter.genre = songFilter.genre === b.dataset.g ? '' : b.dataset.g;
    render();
    if (b.classList.contains('libmore')) $('libQ').scrollIntoView({ block: 'start' });
  };
  render();
};

/* ---------- Liedansicht ---------- */
Views.song = function (el, [id], ctx) {
  const { esc, ICON } = UI;
  const s = findSong(id);
  if (!s) { el.innerHTML = '<p>Lied nicht gefunden.</p>'; return; }
  ctx.setTitle(s.title);
  const prefs = songPrefs(s);
  const bpb = s.bpb || 4;
  let player = null, scrollRaf = 0, from = 0, lyrCard = null;
  let fitted = Lyrics.attach(s, prefs);   // geladenen Songtext einblenden
  let groups = Sheet.tabGroups(s);
  const known = s.custom ? Rhythms.find(s.title, s.artist) : null, twin = known && known.id ? known : null;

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
        ${Rep.chips(s.id)}
        ${s.custom ? `<a class="btn small ghost" style="margin-top:10px" href="#/songs/${s.id}/edit">Bearbeiten</a>` : ''}
        ${twin ? `<p class="small" style="margin:10px 0 0">Dieses Lied gibt es auch in der Bibliothek, mit geprüften Akkordlängen und dem Anschlag der Aufnahme: <a href="#/songs/${twin.id}" style="text-decoration:underline">ansehen</a></p>` : ''}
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
      <div class="card" id="rhyCard">${rhythmCardHtml()}</div>

      <div id="spotBox"></div>

      <h2>Mitspielen</h2>
      <div class="card">
        <div class="row"><b class="grow">Tempo</b><span id="tv"></span></div>
        <input type="range" id="tempo" min="40" max="130" step="5" value="${prefs.tempo}" style="margin:12px 0 6px">
        ${s.sections ? `<div class="row" style="margin-top:8px"><span class="grow"><b>Schläge pro Akkord</b><div class="small muted">Wie lange jeder Akkord klingt</div></span>
          <div class="seg" style="margin:0;width:auto">${[2, 4, 8].map(n => `<button data-bpc="${n}" class="${prefs.bpc === n ? 'on' : ''}" style="padding:7px 12px">${n}</button>`).join('')}</div></div>` : ''}
        <div class="setting"><div><b>Mikrofon-Wertung</b><div class="small muted">App prüft, ob du die Akkorde triffst</div></div><label class="switch"><input type="checkbox" id="mic" ${prefs.mic ? 'checked' : ''}><i></i></label></div>
        <div class="setting"><div><b>Begleitung</b><div class="small muted">App spielt das Anschlagmuster mit</div></div><label class="switch"><input type="checkbox" id="acc" ${prefs.accomp ? 'checked' : ''}><i></i></label></div>
        ${groups.length ? `<div class="setting"><div><b>Tab-Teile mitspielen</b><div class="small muted">Riffs und Soli laufen im Lied mit und gehen direkt in die Akkorde über</div></div><label class="switch"><input type="checkbox" id="tabsOn" ${prefs.tabs !== false ? 'checked' : ''}><i></i></label></div>
        <div class="setting${prefs.tabs === false ? ' hidden' : ''}" id="tabStepRow"><div><b>Tempo der Tab-Teile</b><div class="small muted">Klingen sie zu schnell oder zu langsam? Dann hier den Notenwert ändern</div></div>
          <select class="inp" id="tabStep" style="width:auto;margin:0">${tabStepOptions()}</select></div>` : ''}
        <div id="partsBox"></div>
        <div class="spacer"></div>
        <a class="btn primary block" id="goPlay" href="#/songs/${s.id}/play">${ICON.play} Los geht's</a>
        <a class="btn ghost block${ytParse(ytLink()) ? '' : ' hidden'}" id="goVid" style="margin-top:8px" href="#/songs/${s.id}/video">Zum Originalvideo mitspielen</a>
      </div>

      <div class="row" style="margin:22px 0 10px"><h2 class="grow" style="margin:0">Text & Akkorde</h2>
        <button class="btn small ghost" id="asBtn">Auto-Scroll</button></div>
      <div class="lyrwrap" id="lyrWrap">
        ${Lyrics.needsText(s) ? '<div class="card" id="lyrCard"></div>' : ''}
        <div class="card sheet2" id="sheet">${sheetHtml(map)}</div>
      </div>
      ${s.custom ? `<p class="small muted center">Liedtexte, die du einfügst, bleiben nur auf deinem Gerät.</p>` : ''}
    `;
    bind();
    updTempo();
    bindLyrics();
  }

  /* ---- Songtext: fehlt er im Lied, holt ihn die App (nur auf dieses Gerät) ---- */
  function bindLyrics() {
    const box = el.querySelector('#lyrCard'), wrap = el.querySelector('#lyrWrap');
    if (lyrCard) lyrCard.stop();
    wrap.classList.toggle('has', !!Lyrics.get(s.id));
    if (!box) return;
    lyrCard = Lyrics.card(box, {
      get: () => Lyrics.get(s.id), set: en => Lyrics.set(s.id, en), del: () => Lyrics.markNone(s.id),
      none: () => Lyrics.noneFor(s.id), markNone: () => Lyrics.markNone(s.id),
      title: () => s.title, artist: () => s.artist, dur: s.dur, auto: true,
      intro: 'Zu diesem Lied fehlt noch der Text. Die App holt ihn aus einer freien Online-Datenbank, er bleibt nur auf deinem Gerät.',
      extra: en => fitted && fitted.grown ? `<p class="small muted" style="margin:10px 0 0">In diesem Lied steht nur die Akkordfolge. Die App hat daraus den ganzen Ablauf gebaut: Jeder Absatz im Text bekommt die Akkorde von Strophe oder Refrain. Wo genau gewechselt wird, ist geschätzt.</p>`
        : `<p class="small muted" style="margin:10px 0 0">Die App verteilt die Zeilen automatisch auf die Akkorde. Wo genau im Wort gewechselt wird, ist geschätzt. Sitzt eine Zeile falsch, lass das Lied laufen und tippe bei jeder Zeile mit.${en.tap ? ' <b>Von dir angepasst.</b>' : ''}</p>
        <div class="row wrap" style="gap:8px;margin-top:10px"><a class="btn small" href="#/songs/${s.id}/play?sync=1">Zeilen antippen</a>${en.tap ? '<button class="btn small ghost" data-a="untap">Wieder automatisch</button>' : ''}</div>`,
      bindExtra: (b, en) => { const u = b.querySelector('[data-a="untap"]'); if (u) u.onclick = () => { delete en.tap; Lyrics.set(s.id, en); refreshText(); }; },
      onChange: refreshText,
    });
  }
  // Text neu verteilen, ohne die ganze Seite neu aufzubauen
  function refreshText() {
    fitted = Lyrics.attach(s, prefs);
    if (lyrCard) lyrCard.render();
    groups = Sheet.tabGroups(s);
    el.querySelector('#lyrWrap').classList.toggle('has', !!Lyrics.get(s.id));
    el.querySelector('#sheet').innerHTML = sheetHtml(Sheet.mapper(s, prefs.v));
    bindSheet();
    renderParts();
  }

  // Text, Akkorde und Tabs. Zusammenhängende Tab-Zeilen bekommen einen gemeinsamen Übe-Knopf.
  function sheetHtml(map) {
    const lastRow = new Map(groups.map(g => [g.rows[g.rows.length - 1].i, g]));
    const shift = tabShift(s, prefs.v);
    let i0 = 0;
    return Sheet.sectionsOf(s).map((sec, si) => {
      const h = Sheet.sectionHtml(sec, map, si).map(({ html, li }) => {
        const g = lastRow.get(i0 + li);
        if (!g) return html;
        return `<div class="tabwrap">${html}${shift ? `<p class="small muted" style="margin:0 0 6px">Die Tab steht hier wie im Original${origCapo ? ` (Capo ${origCapo})` : ''}. Beim Mitspielen rechnet die App die Bünde auf deine Version um (${shift > 0 ? '+' : '−'}${Math.abs(shift)}).</p>` : ''}<a class="btn small ghost" href="#/picking/${songTabId(s, g.n)}">${ICON.play} Tab einzeln mit Griffbrett üben</a></div>`;
      }).join('');
      i0 += sec.lines.length;
      return `<div class="sec">${sec.name ? `<div class="secname">${esc(sec.name)}</div>` : ''}${h}</div>`;
    }).join('');
  }

  /* ---- Ablauf: Teile des Liedes, antippen = ab dort mitspielen ---- */
  function tabStepOptions() {
    const own = [...new Set(groups.map(g => (((Store.s.tabs || {})[songTabId(s, g.n)] || {}).set || {}).step || 0))];
    const v = own.length === 1 ? own[0] : -1;
    return `${v === -1 ? '<option value="-1" selected>Verschieden</option>' : ''}<option value="0" ${v === 0 ? 'selected' : ''}>Automatisch</option>${stepOptions(v)}`;
  }
  function renderParts() {
    const box = el.querySelector('#partsBox');
    const list = Sheet.parts(songTimeline(s, prefs).events);
    if (!list.some(p => p.from === from)) from = 0;
    const cur = list.find(p => p.from === from);
    box.innerHTML = list.length < 2 ? '' : `<div class="small muted" style="margin:12px 0 8px">Ablauf: Antippen, um ab dort zu spielen</div>
      <div class="chips parts">${list.map(p => `<span class="chip small${p.tab ? ' tabpart' : ''}${p.from === from ? ' on' : ''}" data-from="${p.from}">${p.tab ? tabTag : ''}${esc(p.name)}</span>`).join('')}</div>`;
    box.querySelectorAll('[data-from]').forEach(c => c.onclick = () => { from = +c.dataset.from; renderParts(); });
    const go = el.querySelector('#goPlay');
    go.href = `#/songs/${s.id}/play${from ? '?from=' + from : ''}`;
    go.innerHTML = `${ICON.play} ${from && cur ? `Los ab ${esc(cur.name)}` : "Los geht's"}`;
    renderSpots();
  }
  /* ---- Schwere Stellen aus den letzten Durchgängen, dazu frei gewählte Ausschnitte ---- */
  function renderSpots() {
    const { events } = songTimeline(s, prefs), box = el.querySelector('#spotBox');
    if (!events.some((e, i) => Spots.change(events, i))) { box.innerHTML = ''; return; }
    const list = Spots.list(events, s.id, bpb).slice(0, 3), cur = Sheet.parts(events).find(p => p.from === from);
    box.innerHTML = `<h2>Schwere Stellen</h2>
      ${list.map(x => Spots.row(s.id, x, [x.sec, x.r >= 0.67 ? 'hakt meistens' : 'hakt manchmal', x.t ? `sauber bis ${x.t} % Tempo` : ''].filter(Boolean).join(' · '))).join('')
        || '<p class="small muted" style="margin-top:0">Spiel das Lied einmal mit Mikrofon-Wertung. Danach stehen hier die Akkordwechsel, die noch haken, und du kannst sie einzeln in Schleife üben.</p>'}
      <a class="btn small ghost" href="#/songs/${s.id}/drill?from=${from}">${cur && !cur.tab && from ? `„${esc(cur.name)}“ in Schleife üben` : 'Stelle selbst wählen'}</a>`;
  }

  /* ---- Anschlag ---- */
  let libOpen = false, selPart = 0, ownEd = null;
  /* Zeilen eines Liedteils (Strophe, Refrain …), wie sie im Lied vorkommen */
  function partRows(cur, i) {
    const pt = cur.parts[i], { events } = songTimeline(s, Object.assign({}, prefs, { tabs: false }));
    const rows = songStrums(events, cur, bpb).filter(r => !r.tab && Strum.partFor(cur, r.sec, bpb).sec === pt.sec);
    return rows.length ? rows : [{ start: 0, len: bpb, sub: Strum.subOf({ p: pt.p, bpb }), p: Strum.barsOf(pt.p)[0], chord: '', n: 0, ev: 0 }];
  }
  function patListHtml(cur, i) {
    const rows = partRows(cur, i), names = new Set(rows.map(r => r.chord));
    const list = Strum.groups(rows).filter(g => g.rows[0].chord || names.size === 1);
    const multi = cur.cyc && Strum.barsOf(cur.parts[i].p).length > 1 || list.length > 6;
    const row = (r, label, x) => `<div data-p="${r.p}" data-c="${esc(r.chord)}">${Strum.rowHtml(r, bpb, label)}${x > 1 ? `<span class="patx">${x}×</span>` : ''}</div>`;
    // Läuft das Muster der Aufnahme über mehrere Akkorde, den Anfang des Teils zeigen, sonst jedes Muster einmal mit seinen Akkorden
    if (multi) return rows.slice(0, Math.max(4, Strum.barsOf(cur.parts[i].p).length)).map(r => row(r, r.n ? '' : esc(Music.displayChord(r.chord)))).join('');
    const all = list.length === 1 && names.size > 1;
    return list.map(g => {
      const xs = new Set(g.chords.map(c => c.x)), short = g.rows[0].len < bpb;
      const label = all ? 'Alle' : g.chords.map(c => esc(Music.displayChord(c.c))).join(' ') + (short ? '<small>kurz</small>' : '');
      return g.rows.map((r, k) => row(r, k ? '' : label, !all && g.rows.length === 1 && xs.size === 1 ? g.chords[0].x : 0)).join('');
    }).join('');
  }
  function rhythmCardHtml() {
    const opts = rhythmOptions(s, prefs);
    const cur = currentRhythm(s, prefs);
    const parts = cur.parts;
    if (selPart >= parts.length) selPart = 0;
    const bpm = Math.round((s.bpm || 90) * prefs.tempo / 100);
    const legend = parts.some(p => /[Bbx]/.test(p.p)) || Object.values(cur.chords).some(p => /[Bbx]/.test(p));
    return `
      <div class="chips" id="rhy">${opts.map(o => `<span class="chip ${o.key === cur.key ? 'on' : ''}" data-k="${o.key}">${o.orig ? '★ ' : ''}${esc(o.label)}</span>`).join('')}
        ${cur.lib ? `<span class="chip on" data-k="${cur.key}">${esc(cur.label)}</span>` : ''}
        <span class="chip ghostchip" id="rhyMore">${libOpen ? 'Weniger' : 'Weitere Muster …'}</span></div>
      ${libOpen ? `<div class="chips" id="rhyLib" style="margin-top:8px">${Strum.forBpb(bpb).map(p => `<span class="chip small ${cur.key === 'lib:' + p.id ? 'on' : ''}" data-k="lib:${p.id}">${esc(p.name)}</span>`).join('')}</div>` : ''}
      <div id="patView" style="margin-top:12px">${parts.map((pt, i) => `<div class="patpart ${parts.length > 1 && i === selPart ? 'sel' : ''}" data-part="${i}">
        ${parts.length > 1 ? `<div class="patlbl">${pt.sec ? esc(pt.sec) : 'Strophe & alle anderen Teile'}</div>` : ''}<div class="patlist">${patListHtml(cur, i)}</div></div>`).join('')}</div>
      <p class="small" style="margin:10px 0 0">${esc(cur.desc || '')}${cur.src ? `<span class="muted"> · ${esc(cur.src)}</span>` : ''}</p>
      ${legend ? `<p class="small muted" style="margin:4px 0 0">${STRUM_LEGEND}</p>` : ''}
      ${cur.guess ? `<p class="small" style="color:var(--warn);margin:8px 0 0">Für dieses Lied ist noch kein Original-Muster hinterlegt. ${s.custom ? `<a href="#/songs/${s.id}/edit" style="text-decoration:underline">Beim Bearbeiten festlegen</a> oder unten „Eigenes Muster“.` : 'Leg unten ein eigenes fest.'}</p>` : ''}
      ${s.pick ? `<a class="btn small ghost block" style="margin-top:10px" href="#/picking/${s.pick}">${ICON.note} Gezupft wie im Original</a>` : ''}
      <div class="row wrap" style="margin-top:12px;gap:8px">
        <button class="btn small" id="patPlay">${ICON.play} Anhören</button>
        ${bpb === 4 || bpb === 3 ? `<a class="btn small ghost" id="patTrain" href="${trainHref(cur, bpm)}">${ICON.metro} Mit Mikrofon üben</a>` : ''}
        <button class="btn small ghost" id="ownBtn">${ICON.edit} Eigenes Muster</button>
      </div>
      <div id="ownBox" style="margin-top:12px"></div>`;
  }
  function trainHref(cur, bpm) {
    const pt = cur.parts[selPart] || cur.parts[0];
    // Haben die Akkorde verschiedene Muster, alle hintereinander üben, wie sie im Lied kommen
    const own = Object.keys(cur.chords).length && partRows(cur, cur.parts.indexOf(pt)).slice(0, 4).filter(r => r.len === bpb && r.p.length === Strum.barsOf(pt.p)[0].length).map(r => r.p).join('|');
    return `#/practice/rhythm?pat=${encodeURIComponent(own || pt.p)}&bpb=${bpb}&bpm=${bpm}&name=${encodeURIComponent(s.title + ' · ' + cur.label + (pt.sec ? ' (' + pt.sec + ')' : ''))}`;
  }
  function renderRhythm() {
    stopPlayer();
    const card = el.querySelector('#rhyCard');
    card.innerHTML = rhythmCardHtml();
    bindRhythm();
  }
  function bindRhythm() {
    const card = el.querySelector('#rhyCard');
    card.querySelectorAll('[data-k]').forEach(c => c.onclick = () => { prefs.rk = c.dataset.k; selPart = 0; saveSongPrefs(s, prefs); renderRhythm(); });
    card.querySelector('#rhyMore').onclick = () => { libOpen = !libOpen; renderRhythm(); };
    card.querySelectorAll('.patpart').forEach(pp => pp.onclick = () => {
      if (currentRhythm(s, prefs).parts.length < 2) return;
      selPart = +pp.dataset.part;
      card.querySelectorAll('.patpart').forEach(x => x.classList.toggle('sel', x === pp));
      const wasPlaying = !!player; stopPlayer(); if (wasPlaying) playPattern();
      const pt = card.querySelector('#patTrain'); if (pt) pt.href = trainHref(currentRhythm(s, prefs), Math.round((s.bpm || 90) * prefs.tempo / 100));
    });
    card.querySelector('#patPlay').onclick = () => { if (player) stopPlayer(); else playPattern(); };
    card.querySelector('#ownBtn').onclick = () => {
      const box = card.querySelector('#ownBox');
      if (ownEd) { ownEd.stop(); ownEd = null; box.innerHTML = ''; return; }
      stopPlayer();
      const cur = currentRhythm(s, prefs);
      const map = Sheet.mapper(s, prefs.v), names = songChordList(s), up = c => Sheet.transpose(map(c), prefs.v.capo || 0);
      // '' = Muster für alle Akkorde, dazu eigene für einzelne Akkorde (Name wie im Lied)
      const edit = Object.assign({ '': (cur.parts[selPart] || cur.parts[0]).p }, cur.chordsRaw);
      let sel = '';
      box.innerHTML = `<p class="small" style="margin:0 0 8px"><b>Für welchen Akkord?</b> <span class="muted">Jeder kann sein eigenes Muster haben.</span></p>
        <div class="chips" id="ownFor" style="margin-bottom:10px"></div><div id="ownEdit"></div>`;
      const chips = () => {
        box.querySelector('#ownFor').innerHTML = ['', ...names].map(c => `<span class="chip small ${c === sel ? 'on' : ''}" data-for="${esc(c)}">${c ? esc(Music.displayChord(map(c))) + (edit[c] ? ' ✓' : '') : 'Alle Akkorde'}</span>`).join('');
        box.querySelectorAll('[data-for]').forEach(x => x.onclick = () => { ownEd.stop(); sel = x.dataset.for; chips(); editor(); });
      };
      const editor = () => { ownEd = patternEditor(box.querySelector('#ownEdit'), {
        bpb, p: edit[sel] || edit[''], bpm: Math.round((s.bpm || 90) * prefs.tempo / 100),
        chords: sel ? [up(sel)] : names.slice(0, 4).map(up),
        title: sel ? `Muster nur für ${Music.displayChord(map(sel))}` : 'Muster für alle Akkorde ohne eigenes', saveLabel: s.custom ? 'Als Original speichern' : 'Speichern',
        onSave: () => {
          ownEd = null;
          const p = edit[''], own = Object.fromEntries(Object.entries(edit).filter(([c, x]) => c && x !== p && Strum.valid(x, bpb) && /[DUBbx]/.test(x)));
          if (s.custom) {
            const r = (s.rhythms && s.rhythms[0]) ? Object.assign({}, s.rhythms[0]) : { label: 'Original' };
            r.chords = own; delete r.cyc; delete r.v;
            r.p = p; r.src = 'Selbst festgelegt';
            s.rhythms = [r].concat((s.rhythms || []).slice(1));
            prefs.rk = 'r0';
            Store.save();
          } else { prefs.own = p; prefs.ownC = own; prefs.rk = 'own'; }
          saveSongPrefs(s, prefs);
          UI.toast('Muster gespeichert');
          renderRhythm();
        },
      });
      box.querySelector('#ownEdit').onPatternChange = p => { const had = !!edit[sel]; edit[sel] = p; if (!had) chips(); }; };
      chips(); editor();
    };
  }

  function ytLink() { return prefs.yt !== undefined ? prefs.yt : (s.yt || ''); }
  function ytCardHtml(edit) {
    const yt = ytParse(ytLink());
    if (yt && !edit) return `<div class="row"><span class="ic" style="width:40px;height:40px">${ICON.play}</span>
        <div class="grow"><b>Referenz-Video</b><div class="small muted">Original anhören oder unten dazu mitspielen${yt.start ? ' · ab ' + Math.floor(yt.start / 60) + ':' + String(yt.start % 60).padStart(2, '0') : ''}</div></div>
        <button class="btn small primary" id="ytShow">Anzeigen</button></div>
      <div id="ytBox"></div>
      <div class="row small" style="margin-top:8px;justify-content:flex-end"><a href="javascript:void 0" class="muted" id="ytEdit" style="text-decoration:underline">Link ändern</a></div>`;
    if (!edit) return `<div class="row"><span class="ic" style="width:40px;height:40px">${ICON.play}</span>
        <div class="grow"><b>Referenz-Video</b><div class="small muted">Original von YouTube hier anhören</div></div>
        <button class="btn small ghost" id="ytEdit">Link einfügen</button></div>
      ${s.artist === 'Übung' ? '' : `<div class="row small" style="margin-top:8px;justify-content:flex-end"><a href="https://www.youtube.com/results?search_query=${encodeURIComponent([s.title, s.artist].filter(Boolean).join(' '))}" target="_blank" rel="noopener" class="muted" style="text-decoration:underline">Auf YouTube suchen</a></div>`}`;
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
      el.querySelector('#goVid').classList.toggle('hidden', !v);
      if (v) UI.toast('Video gespeichert');
    };
  }

  function updTempo() {
    const bpm = Math.round((s.bpm || 90) * prefs.tempo / 100);
    const tv = el.querySelector('#tv');
    if (tv) tv.textContent = `${prefs.tempo} % · ${bpm} BPM`;
    const pt = el.querySelector('#patTrain'); if (pt) pt.href = trainHref(currentRhythm(s, prefs), bpm);
  }
  function setV(v) { prefs.v = v; saveSongPrefs(s, prefs); stopPlayer(); const y = window.scrollY; render(); window.scrollTo(0, y); }
  function stopPlayer() {
    if (player) { player.stop(); player = null; }
    const pp = el.querySelector('#patPlay'); if (pp) pp.innerHTML = `${ICON.play} Anhören`;
    el.querySelectorAll('#patView .sc').forEach(c => c.classList.remove('on'));
    if (ownEd) ownEd.stop();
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
    bindRhythm();
    Rep.bind(el, s.id);
    el.querySelector('#tempo').oninput = e => { prefs.tempo = +e.target.value; saveSongPrefs(s, prefs); updTempo(); if (player) player.bpm = Math.round((s.bpm || 90) * prefs.tempo / 100); };
    el.querySelectorAll('[data-bpc]').forEach(b => b.onclick = () => {
      prefs.bpc = +b.dataset.bpc;
      const twice = Rhythms.whole(s, prefs);
      saveSongPrefs(s, prefs);
      if (twice) { Store.save(); UI.toast(`Jetzt doppelt so fein gezählt: ${s.bpm} BPM, 4 Schläge pro Akkord. So bekommt jeder Akkord ein ganzes Muster, das Lied bleibt gleich schnell.`, 5000); const y = window.scrollY; render(); window.scrollTo(0, y); return; }
      renderRhythm(); el.querySelectorAll('[data-bpc]').forEach(x => x.classList.toggle('on', x === b)); if (Lyrics.get(s.id)) refreshText(); else renderParts(); });
    const to = el.querySelector('#tabsOn');
    if (to) {
      to.onchange = () => { prefs.tabs = to.checked; saveSongPrefs(s, prefs); el.querySelector('#tabStepRow').classList.toggle('hidden', !to.checked); from = 0; renderParts(); };
      el.querySelector('#tabStep').onchange = e => {
        const v = +e.target.value;
        if (v < 0) return;
        Store.s.tabs = Store.s.tabs || {};
        groups.forEach(g => {
          const id = songTabId(s, g.n), t = Store.s.tabs[id] = Store.s.tabs[id] || { best: 0, plays: 0 };
          t.set = Object.assign({}, t.set);
          if (v) t.set.step = v; else delete t.set.step;
        });
        Store.save();
        e.target.innerHTML = tabStepOptions();
      };
    }
    renderParts();
    el.querySelector('#mic').onchange = e => { prefs.mic = e.target.checked; saveSongPrefs(s, prefs); };
    el.querySelector('#acc').onchange = e => { prefs.accomp = e.target.checked; saveSongPrefs(s, prefs); };
    bindSheet();
    el.querySelector('#asBtn').onclick = () => {
      prefs.autoscroll = (prefs.autoscroll + 1) % 4;
      el.querySelector('#asBtn').textContent = prefs.autoscroll ? 'Scrollen: ' + prefs.autoscroll + '×' : 'Auto-Scroll';
      el.querySelector('#asBtn').classList.toggle('primary', !!prefs.autoscroll);
      runScroll();
    };
  }
  function bindSheet() {
    el.querySelectorAll('.sheet2 .cc').forEach(b => b.onclick = () => {
      const n = Sheet.normalize(b.textContent.trim());
      if (n) AudioEngine.strum(chordMidis(n).map(m => m + prefs.v.capo));
    });
  }
  /* Anhören: der Anfang des gewählten Teils mit den echten Akkorden, jeder mit seinem Muster */
  function playPattern() {
    const cur = currentRhythm(s, prefs), i = Math.min(selPart, cur.parts.length - 1), all = partRows(cur, i);
    let n = Math.min(8, all.length);
    while (n < all.length && n < 12 && all[n].ev === all[n - 1].ev) n++;
    const rows = all.slice(0, n), L = Strum.ticks(cur, bpb), at = [], bpm = Math.round((s.bpm || 90) * prefs.tempo / 100);
    let len = 0;
    rows.forEach(r => { at.push(len); len += Math.round(r.len * L); });
    const view = el.querySelector(`#patView .patpart[data-part="${i}"]`) || el.querySelector('#patView'), lines = [...view.querySelectorAll('[data-p]')];
    const find = k => { const t = k % len; let j = 0; while (j + 1 < rows.length && at[j + 1] <= t) j++; return { j, r: rows[j], x: (t - at[j]) * rows[j].sub / L }; };
    // Passende Zeile der Übersicht: gleiche Stelle, sonst gleicher Akkord mit diesem Muster, sonst gleiches Muster
    const line = rows.map((r, j) => (lines[j] && lines.length >= rows.length && lines[j].dataset.p === r.p && lines[j]) || lines.find(l => l.dataset.p === r.p && l.dataset.c === r.chord) || lines.find(l => l.dataset.p === r.p));
    player = AudioEngine.createClock({
      bpm, beatsPerBar: bpb, subdiv: L, clickEvery: Strum.clickEvery(bpm, bpb),
      onSchedule: (k, t) => { const { r, x } = find(k); if (Number.isInteger(x) && r.chord) Strum.play(r.p[x], chordMidis(r.chord).map(m => m + prefs.v.capo), t, 0.38, /[Bb]/.test(r.p)); },
      onBeat: k => {
        const { j, r, x } = find(k);
        view.querySelectorAll('.sc.on').forEach(c => c.classList.remove('on'));
        const c = line[j] && line[j].querySelectorAll('.sc')[Math.floor(x + 1e-6)];
        if (c) c.classList.add('on');
        const pp = el.querySelector('#patPlay');
        if (pp && player) pp.innerHTML = `${ICON.pause} ${esc(Music.displayChord(r.chord))}`;
      },
    }).start();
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
  return () => { stopPlayer(); cancelAnimationFrame(scrollRaf); if (lyrCard) lyrCard.stop(); };
};

/* ---------- Mitspielen ----------
   Eine Zeitleiste für das ganze Lied: Akkord-Teile (Griffbild, Anschlagmuster, Akkord-Erkennung) und Tab-Teile
   (Griffbrett, Tab-Linien, Ton-Erkennung) laufen in derselben Spur ohne Pause ineinander über. */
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
  // „Zeilen antippen“: App spielt das Lied vor, du tippst am Anfang jeder Textzeile
  const sync = !!(ctx.query && ctx.query.sync) && !!Lyrics.get(s.id);
  if (sync) Sheet.setOverlay(s, null); else Lyrics.attach(s, prefs);
  const { events, totalBeats, flat } = songTimeline(s, sync ? Object.assign({}, prefs, { tabs: true }) : prefs);
  const rhythm = currentRhythm(s, prefs);
  const strums = songStrums(events, rhythm, bpb);
  const L = Strum.ticks(rhythm, bpb); // Ticks pro Schlag
  const lead = Strum.countIn(bpm, bpb); // Einzählen
  const eventAt = sb => events.find(e => sb >= e.start - 1e-9 && sb < e.start + e.beats - 1e-9);
  const useMic = prefs.mic && !sync, accomp = prefs.accomp || sync;
  let clock = null, raf = 0, finished = false;

  if (!events.length) { el.innerHTML = '<div class="card center"><p>Dieses Lied hat noch keine Akkorde.</p></div>'; return; }

  // Start ab einem bestimmten Teil (Ablauf in der Liedansicht)
  const from = events[+(ctx.query && ctx.query.from)] ? +ctx.query.from : 0;
  const base = events[from].start;
  const stats = events.map(() => ({ frames: 0, good: 0 }));
  // Alle Tab-Töne des Liedes hintereinander: [{start, dur, notes, ev, i}]
  const tnotes = events.flatMap((e, ev) => e.tab && ev >= from ? e.notes.map((n, i) => Object.assign({ ev, i }, n)) : []);
  const hasTabs = events.some(e => e.tab);

  /* Schlag → Pixel. Tab-Teile brauchen mehr Platz als Akkorde, dort läuft die Spur schneller. */
  const CH = bpm >= 160 ? 30 : 46, TOP = 30, tabY = n => TOP + (n - 1) * 22;
  let x0 = 0;
  const pos2x = events.map(e => {
    let px = CH;
    if (e.tab) {
      const gaps = e.notes.slice(1).map((n, i) => n.start - e.notes[i].start).filter(g => g > 0.1);
      px = Math.max(64, Math.min(130, Math.ceil(27 / Math.min(1, ...gaps))));
      e.win = UI.fretWindow(e.notes.flatMap(n => n.notes.map(x => x.f)));
    }
    const r = { b0: e.start, x0, px };
    x0 += e.beats * px;
    return r;
  });
  function xAt(beat) {
    let r = pos2x[0];
    for (const q of pos2x) { if (q.b0 <= beat + 1e-9) r = q; else break; }
    return r.x0 + (beat - r.b0) * (beat < 0 ? CH : r.px);
  }

  const noteDot = n => ({ s: 6 - n.s, f: n.f, label: String(n.f) });
  const secOf = e => e.sec || (e.tab ? 'Tab' : '');
  function trackHtml() {
    return events.map((e, i) => {
      const x = xAt(e.start), w = e.beats * pos2x[i].px;
      if (!e.tab) return `<div class="blk" id="b${i}" style="left:${x + 2}px;width:${w - 4}px"><span>${esc(Music.displayChord(e.chord))}</span></div>`;
      return `<div class="tseg" id="b${i}" style="left:${x}px;width:${w}px">
        ${[1, 2, 3, 4, 5, 6].map(n => `<div class="tstr" style="top:${tabY(n)}px"></div>`).join('')}
        ${e.bars.map(b => `<div class="tbar" style="left:${xAt(b) - x}px"></div>`).join('')}
        ${e.labels.length ? e.labels.map(l => `<div class="tlab" style="left:${xAt(l.x) - x}px">${esc(Music.displayChord(l.chord))}</div>`).join('') : `<div class="tlab" style="left:0">${esc(secOf(e))}</div>`}
        ${e.notes.map((n, k) => n.notes.map(q => `<div class="tn" data-e="${i}" data-n="${k}" style="left:${xAt(n.start) - x}px;top:${tabY(q.s)}px">${q.f}</div>`).join('')).join('')}
      </div>`;
    }).join('');
  }
  // „Danach“: Griffbild des nächsten Akkords oder die ersten Töne des nächsten Tab-Teils
  function nextHtml(i, small) {
    const e = events[i];
    if (!e) return '<div class="muted small center">Ende</div>';
    if (!e.tab) return UI.chordDiagram(e.chord, small ? 'small' : undefined);
    const f = e.notes[0].notes, w = UI.fretWindow(f.map(n => n.f), 4);
    return `<div class="nexttab"><div class="name">Tab</div>${UI.fretboardSvg(f.map(noteDot), w.frets, w.from)}<div class="small">${esc(Tabs.noteText(e.notes[0]))}</div></div>`;
  }

  function start() {
    el.innerHTML = `
      <div class="row" style="justify-content:space-between;align-items:center">
        <div class="beat-dots" id="dots" style="margin:0">${Array.from({ length: bpb }, (_, i) => `<i class="${i === 0 ? 'first' : ''}"></i>`).join('')}</div>
        <span class="small muted">${capo ? `Capo ${capo} · ` : ''}${bpm} BPM</span>
      </div>
      <div class="stage${hasTabs ? ' mix' : ''}" id="stage">
        <div class="player-chord">
          <div id="cur"></div>
          <div class="player-next"><div class="small muted center" id="nxtLbl">Danach</div><div id="nxt"></div></div>
        </div>
        ${hasTabs ? `<div class="player-tab">
          <div class="fretboard" id="fb"></div>
          <div class="tabrow"><div class="grow"><b id="tabNote"></b><div class="small muted" id="tabPos"></div></div>
            <div class="tabnext"><div class="small muted" id="tabNxtLbl">Danach</div><div id="tabNxt"></div></div></div>
        </div>` : ''}
      </div>
      <div class="lane${hasTabs ? ' tablane mix' : ''}" id="lane">${hasTabs ? `<div class="tnames">${[1, 2, 3, 4, 5, 6].map(n => `<span style="top:${tabY(n)}px">${Music.stringLabel(6 - n)}</span>`).join('')}</div>` : ''}<div class="playhead"></div><div class="track" id="track">${trackHtml()}</div></div>
      <div id="patMini" class="patmini"></div>
      <div class="lyric2" id="lyr"></div>
      ${sync ? '<p class="small muted center" style="margin:10px 0 0">Kennst du den Einsatz nicht, hör dir vorher das Original an. Schon ein paar Zeilen reichen, den Rest rechnet die App aus.</p>' : ''}
      ${useMic ? `<div class="row small"><span class="muted">Erkannt:</span><b id="heard">–</b><span class="grow"></span><span class="muted" id="scoreLive"></span></div>
        <div class="meter" style="margin-top:6px"><i id="match"></i></div>` : ''}
      <div class="spacer"></div>
      <div class="row"><button class="btn ghost grow" id="stop">Abbrechen</button><button class="btn grow" id="restart">Neu starten</button></div>
    `;
    const $ = q => el.querySelector(q);
    $('#stop').onclick = () => { location.hash = '#/songs/' + s.id; };
    $('#restart').onclick = () => { stopAll(); remember(); resetStats(); start(); };
    const headX = $('#lane').clientWidth * (hasTabs ? 0.25 : 0.22);
    const track = $('#track');
    const dots = el.querySelectorAll('#dots i');
    const patMini = $('#patMini');
    let shownBar = -1, shownPat = '', patCells = [];
    let lastIdx = -1, shownNote = '', shownLyr = '', shownCount = '', next = 0, lastDetect = 0, tick = null, tap = null;
    if (sync) {
      tap = Lyrics.tapper($('#lyr'), Lyrics.get(s.id), {
        beat: () => { const b = (clock.now() - clock.startTime) * bpm / 60 - lead.beats + base; return b < 0 ? null : b; },
        done: t => {
          stopAll();
          if (t) { const en = Lyrics.get(s.id); en.tap = t; en.tapBpc = prefs.bpc; en.tapBpm = s.bpm; Lyrics.set(s.id, en); UI.toast('Text angepasst'); }
          location.hash = '#/songs/' + s.id;
        },
      });
    }

    function showPattern(k) {
      if (k === shownBar) return;
      shownBar = k;
      patMini.classList.toggle('off', strums[k].tab);
      const h = Strum.nowHtml(strums, k, bpb);
      if (h !== shownPat) { shownPat = h; patMini.innerHTML = h; patCells = patMini.querySelectorAll('.patnow .sc'); }
    }
    showPattern(Strum.rowAt(strums, base).k);

    const countEl = document.createElement('div');
    countEl.className = 'count-in';
    document.body.appendChild(countEl);

    const baseTick = Math.round(base * L);
    clock = AudioEngine.createClock({
      bpm, beatsPerBar: bpb, subdiv: L, clickEvery: Strum.clickEvery(bpm, bpb),
      onSchedule: (k, t) => {
        if (!accomp) return;
        const kk = k - lead.beats * L;
        if (kk < 0) return;
        const sb = (kk + baseTick) / L, e = eventAt(sb);
        if (!e) return;
        if (e.tab) {
          // Töne, die zwischen diesem und dem nächsten Tick beginnen
          e.notes.forEach(n => {
            if (n.start >= sb - 1e-6 && n.start < sb + 1 / L - 1e-6) n.notes.forEach(q => AudioEngine.playMidi(q.midi + capo, Math.max(0, t - AudioEngine.ctx.currentTime + (n.start - sb) * 60 / bpm), 0.3));
          });
          return;
        }
        const { row, i } = Strum.rowAt(strums, sb);
        if (i >= 0) Strum.play(row.p[i], chordMidis(e.chord).map(m => m + capo), t, 0.32, /[Bb]/.test(row.p));
      },
      onBeat: k => {
        // Anschlagmuster des aktuellen Abschnitts mitlaufen lassen (auch beim Einzählen)
        const kk = k - lead.beats * L, at = (kk + baseTick) / L;
        let dot = Math.floor(k / L) % bpb;
        if (kk < 0 || at < totalBeats) {
          // Beim Einzählen läuft schon die erste Zeile mit
          const { row, k: n, cell, beat } = Strum.rowAt(strums, kk >= 0 ? at : base + (kk + lead.beats * L) % (strums[Strum.rowAt(strums, base).k].len * L) / L);
          showPattern(n);
          patCells.forEach((c, i) => c.classList.toggle('on', !row.tab && i === cell));
          if (kk >= 0) dot = beat % bpb;   // gezählt wird ab dem Anfang des Akkords
        }
        if (k % L) return;
        const b = k / L, sb = b - lead.beats;
        if (sb < 0) { const n = lead.label(b); if (n) countEl.textContent = n; countEl.style.display = 'grid'; }
        else countEl.style.display = 'none';
        dots.forEach((d, i) => d.classList.toggle('on', i === dot));
      },
    }).start();

    /* Textzeilen: aktuelle Zeile und was danach kommt */
    const tabOf = i => events.find(e => e.tab && i >= e.first && i <= e.last);
    function nextLine(n) {
      for (; flat[n]; n++) {
        const l = flat[n].line, t = tabOf(n);
        if (t) return `<div class="sl only"><b class="cc">Tab-Teil</b><span>${esc(t.sec || '')}</span></div>`;
        if (!l.tab && ((l.chords && l.chords.length) || (l.lyric || '').trim())) return Sheet.lineHtml(l, map, 'n' + n);
      }
      return '';
    }
    function showLyric(e, li) {
      if (sync) return;
      // Tab-Teil mit Text: Wörter laufen im Takt der Töne mit
      const sing = !!(e.tab && e.lyr.length);
      const key = sing ? 'k' + e.start : li + ':' + (e.k === undefined ? 't' : e.k);
      if (key === shownLyr) return;
      shownLyr = key;
      tick = null;
      if (sing) {
        $('#lyr').innerHTML = `${e.sec ? `<div class="secname">${esc(e.sec)}</div>` : ''}<div id="kar"></div>`;
        tick = Lyrics.ticker($('#kar'), e.lyr, bpb);
        tick.update(e.start - 1);
        return;
      }
      let cur, n;
      if (e.tab) { cur = ''; n = e.last + 1; }
      else { cur = Sheet.lineHtml(flat[li].line, map, 'p' + li); n = li + 1; }
      const nx = nextLine(n);
      $('#lyr').innerHTML = `${e.sec ? `<div class="secname">${esc(e.sec)}</div>` : ''}
        <div class="lcur">${cur || '<div class="sl">♪</div>'}</div>
        ${nx ? `<div class="lnext">${nx}</div>` : ''}`;
      const cc = e.tab ? null : $(`#lyr .lcur .cc[data-k="${e.k}"]`);
      if (cc) cc.classList.add('now');
    }

    function showEvent(idx) {
      const e = events[idx];
      $('#stage').classList.toggle('tab', !!e.tab);
      $('#lane').classList.toggle('tabmode', !!e.tab);
      if (e.tab) { shownNote = ''; showNote(e, 0); $('#tabNxt').innerHTML = nextHtml(idx + 1, true); }
      else { $('#cur').innerHTML = UI.chordDiagram(e.chord, true); $('#nxt').innerHTML = nextHtml(idx + 1); }
      showLyric(e, e.tab ? e.rows[0].li : e.li);
    }
    function showNote(e, k) {
      const key = e.n + ':' + k;
      if (key === shownNote) return;
      shownNote = key;
      const n = e.notes[k], nx = e.notes[k + 1];
      $('#fb').innerHTML = UI.fretboardSvg((nx ? nx.notes.map(q => Object.assign(noteDot(q), { color: 'var(--card2)' })) : []).concat(n.notes.map(noteDot)), e.win.frets, e.win.from);
      $('#tabNote').textContent = Tabs.noteText(n);
    }
    // Hinweis im letzten Takt vor einem Wechsel zwischen Tab und Akkorden
    function showSwitch(idx, pos) {
      const e = events[idx], nx = events[idx + 1];
      const left = nx && !!nx.tab !== !!e.tab ? Math.ceil(e.start + e.beats - pos - 1e-6) : 99;
      const txt = left <= bpb ? `${nx.tab ? 'Gleich Tab' : 'Gleich Akkorde'} · ${left}` : 'Danach';
      if (txt + idx === shownCount) return;
      shownCount = txt + idx;
      const lbl = $(e.tab ? '#tabNxtLbl' : '#nxtLbl');
      lbl.textContent = txt;
      lbl.parentElement.classList.toggle('soon', left <= bpb);
    }

    function frame(ts) {
      raf = requestAnimationFrame(frame);
      const pos = (clock.now() - clock.startTime) * bpm / 60 - lead.beats + base;
      track.style.transform = `translateX(${headX - (pos >= base ? xAt(pos) : xAt(base) - (base - Math.max(base - bpb, pos)) * CH)}px)`;
      const idx = events.findIndex(e => pos >= e.start && pos < e.start + e.beats);
      const e = events[idx];
      if (e && !e.tab) {
        const left = headX + xAt(e.start) - xAt(pos);
        const span = $('#b' + idx + ' span');
        const maxShift = e.beats * CH - 4 - span.offsetWidth - 20;
        span.style.transform = `translateX(${Math.max(0, Math.min(maxShift, 8 - left))}px)`;
      }
      if (e && idx !== lastIdx) {
        if (lastIdx >= 0) judge(lastIdx);
        lastIdx = idx;
        showEvent(idx);
        $('#b' + idx).classList.add('now');
      }
      if (e) showSwitch(idx, pos);
      if (e && e.tab) {
        let k = -1;
        while (k + 1 < e.notes.length && e.notes[k + 1].start <= pos + 0.03) k++;
        showNote(e, Math.max(0, k));
        let b = 0;
        while (b + 1 < e.bars.length && e.bars[b + 1] <= pos + 1e-6) b++;
        $('#tabPos').textContent = `${secOf(e)} · Takt ${b + 1} von ${e.bars.length}`;
        let r = e.rows[0];
        e.rows.forEach(x => { if (x.start <= pos + 1e-6) r = x; });
        showLyric(e, r.li);
        if (tick) tick.update(pos);
        el.querySelectorAll('.tn.now').forEach(x => { if (+x.dataset.n !== k) x.classList.remove('now'); });
        if (k >= 0 && !stats[idx]['n' + k]) el.querySelectorAll(`.tn[data-e="${idx}"][data-n="${k}"]`).forEach(x => x.classList.add('now'));
      }
      if (useMic) {
        // Tab-Töne: gleiche Fenster wie im Tab-Player (auch kurz über das Ende des Tab-Teils hinaus)
        if (next < tnotes.length && tnotes[next].start - 0.3 <= pos && (!ts || ts - lastDetect > 30)) {
          lastDetect = ts || 0;
          const p = AudioEngine.detectPitch();
          for (let i = next; i < tnotes.length && tnotes[i].start - 0.3 <= pos; i++) {
            const n = tnotes[i];
            if (n.hit === undefined && Tabs.matches(n, p, capo)) markNote(n, true);
            if (n.hit === undefined && pos > n.start + Math.max(0.5, Math.min(n.dur + 0.15, 1.2))) markNote(n, false);
          }
          while (next < tnotes.length && tnotes[next].hit !== undefined) next++;
          if (e && e.tab) {
            const ok = p && p.freq && p.clarity > 0.82;
            $('#heard').textContent = ok ? Music.midiName(Math.round(69 + 12 * Math.log2(p.freq / Store.s.settings.a4)) - capo) : '–';
            $('#heard').style.color = ok ? 'var(--text)' : 'var(--muted)';
          }
        }
        if (e && !e.tab) {
          const sounding = Sheet.transpose(e.chord, capo, false);
          const r = AudioEngine.matchChord(sounding);
          if (pos - e.start > 0.5) { stats[idx].frames++; if (r.ok) stats[idx].good++; }
          const heard = r.ok ? e.chord : r.best ? Sheet.transpose(r.best, -capo, false) : null;
          $('#heard').textContent = heard ? Music.displayChord(heard) : '–';
          $('#heard').style.color = r.ok ? 'var(--good)' : 'var(--muted)';
          $('#match').style.width = Math.max(0, (r.score - 0.4) / 0.6 * 100) + '%';
          $('#match').style.background = r.ok ? 'var(--good)' : 'var(--warn)';
        } else if (e) $('#match').style.width = '0%';
      }
      if (pos >= totalBeats && !finished) {
        finished = true;
        if (lastIdx >= 0) judge(lastIdx);
        if (useMic) tnotes.forEach(n => { if (n.hit === undefined) markNote(n, false); });
        if (tap) { tap.finish(); return; }
        setTimeout(finish, 300);
      }
    }
    function live() {
      const done = stats.filter(x => x.hit !== undefined).concat(tnotes.filter(n => n.hit !== undefined));
      $('#scoreLive').textContent = `${done.filter(x => x.hit).length} / ${done.length} getroffen`;
    }
    function markNote(n, hit) {
      n.hit = hit;
      stats[n.ev]['n' + n.i] = true;
      el.querySelectorAll(`.tn[data-e="${n.ev}"][data-n="${n.i}"]`).forEach(x => { x.classList.remove('now'); x.classList.add(hit ? 'hit' : 'miss'); });
      live();
    }
    function judge(i) {
      const b = $('#b' + i);
      if (!b) return;
      b.classList.remove('now');
      if (!useMic || events[i].tab) return;
      const st = stats[i];
      const hit = st.frames > 0 && st.good / st.frames >= 0.25;
      st.hit = hit;
      b.classList.add(hit ? 'hit' : 'miss');
      Store.recordChord(events[i].chord, hit);
      live();
    }
    // Schon beim Einzählen zeigen, womit es losgeht
    showEvent(from);
    if (events[from].tab) $('#tabPos').textContent = `${secOf(events[from])} · Takt 1 von ${events[from].bars.length}`;
    frame();
  }
  function resetStats() { stats.forEach((x, i) => { stats[i] = { frames: 0, good: 0 }; }); tnotes.forEach(n => { delete n.hit; }); finished = noted = false; }
  function stopAll() {
    if (clock) clock.stop();
    cancelAnimationFrame(raf);
    document.querySelectorAll('.count-in').forEach(n => n.remove());
  }
  // Schwere Wechsel merken, auch wenn mittendrin abgebrochen wurde
  let noted = false;
  function remember() {
    if (!useMic || noted) return null;
    noted = true;
    return Spots.record(s.id, events, i => stats[i].hit);
  }
  function finish() {
    stopAll();
    let score = 100, xp = 15;
    const chordEv = events.map((e, i) => ({ e, i })).filter(x => !x.e.tab && x.i >= from);
    const chordHits = chordEv.filter(x => stats[x.i].hit).length, noteHits = tnotes.filter(n => n.hit).length;
    if (useMic) {
      if (!tnotes.length) score = Math.round(100 * chordHits / chordEv.length);
      else {
        // Lied mit Tab-Teilen: jeder Teil zählt so viel, wie er lang ist (sonst überwiegen die vielen Einzeltöne)
        let sum = 0, all = 0;
        events.forEach((e, i) => {
          if (i < from) return;
          const mine = e.tab ? tnotes.filter(n => n.ev === i) : null;
          sum += e.beats * (mine ? mine.filter(n => n.hit).length / mine.length : stats[i].hit ? 1 : 0);
          all += e.beats;
        });
        score = Math.round(100 * sum / all);
      }
      xp = 10 + Math.round(score / 4);
    }
    // Nur ein Durchgang vom Anfang zählt als Ergebnis des Liedes
    if (from) xp = Math.round(xp / 2); else { Store.recordSong(s.id, useMic ? score : 0); Rep.played(s.id, useMic ? score : null); }
    const run = remember() || {};
    Store.addXp(xp);
    const weak = {};
    if (useMic) chordEv.forEach(({ e, i }) => { if (!stats[i].hit) weak[e.chord] = (weak[e.chord] || 0) + 1; });
    const weakList = Object.entries(weak).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]);
    // Schwächster Tab-Teil (unter 70 % der Töne)
    const weakTab = useMic ? events.map((e, i) => ({ e, i })).filter(x => x.e.tab && x.i >= from).map(x => { const m = tnotes.filter(n => n.ev === x.i); return { e: x.e, q: m.filter(n => n.hit).length / m.length }; })
      .filter(x => x.q < 0.7).sort((a, b) => a.q - b.q)[0] : null;
    // Wo hat es gehakt? Nur Wechsel aus diesem Durchgang, die mindestens jedes dritte Mal nicht geklappt haben
    const spots = Spots.list(events, s.id, bpb, Object.keys(run).filter(k => run[k].miss / run[k].n >= Spots.WEAK)).slice(0, 3);
    const often = k => run[k].n === 1 ? 'nicht getroffen' : `${run[k].miss} von ${run[k].n} Mal nicht getroffen`;
    const msg = !useMic ? 'Durchgespielt!' : score >= 90 ? 'Hervorragend! 🎉' : score >= 70 ? 'Richtig gut!' : score >= 40 ? 'Gute Fortschritte' : 'Dranbleiben – das wird!';
    el.innerHTML = `<div class="card hero center fade-in" style="padding:28px 16px">
      ${useMic ? UI.ring(score / 100, score + ' %', score >= 70 ? 'var(--good)' : 'var(--accent)').replace('class="ring"', 'class="ring" style="margin:0 auto 10px"') : '<div style="font-size:56px">🎸</div>'}
      <h2 style="margin:8px 0">${msg}</h2>
      ${useMic && tnotes.length ? `<p class="muted">${chordEv.length ? `Akkorde: <b style="color:var(--text)">${chordHits} von ${chordEv.length}</b> · ` : ''}Töne im Tab-Teil: <b style="color:var(--text)">${noteHits} von ${tnotes.length}</b></p>` : ''}
      ${weakList.length ? `<p class="muted">Noch unsicher: <b style="color:var(--text)">${weakList.map(Music.displayChord).join(', ')}</b></p>
        <a class="btn small" href="#/practice/chord-trainer?chords=${encodeURIComponent(weakList.join(','))}">Diese Akkorde gezielt üben</a><div class="spacer"></div>`
        : !useMic ? '<p class="muted">Schalte die Mikrofon-Wertung ein, um zu sehen, wie sauber du spielst.</p>' : weakTab ? '' : '<p class="muted">Probier das Tempo etwas höher oder nimm dir das nächste Lied vor.</p>'}
      ${weakTab ? `<a class="btn small" href="#/picking/${songTabId(s, weakTab.e.n)}">Tab-Teil${weakTab.e.sec ? ` „${esc(weakTab.e.sec)}“` : ''} einzeln üben</a><div class="spacer"></div>` : ''}
      <div style="color:var(--accent2);font-weight:800;font-size:18px">+${xp} XP</div>
      <div class="spacer"></div>
      <div class="row"><a class="btn ghost grow" href="#/songs/${s.id}">Zum Lied</a><button class="btn primary grow" id="again">Nochmal</button></div>
    </div>
    ${spots.length ? `<h2>Hier hat es gehakt</h2><p class="small muted" style="margin-top:0">Tippe eine Stelle an, dann läuft sie langsam in Schleife und wird von allein schneller.</p>
      ${spots.map(x => Spots.row(s.id, x, [x.sec, often(x.key)].filter(Boolean).join(' · '))).join('')}` : ''}
    <div class="center repdone"><b>Wie sitzt das Lied?</b>${Rep.chips(s.id)}</div>`;
    Rep.bind(el, s.id);
    el.querySelector('#again').onclick = () => { resetStats(); start(); };
  }

  if (useMic) UI.micGate(el, `Damit die App hören kann, ob du die richtigen Akkorde${hasTabs ? ' und Töne' : ''} spielst. Es wird nichts aufgenommen oder gesendet.`, start);
  else { AudioEngine.ensure(); start(); }
  return () => { stopAll(); remember(); };
};

/* ---------- Lied hinzufügen / bearbeiten ---------- */
const SHEET_EXAMPLE = `[Intro]
G               Em
e|-3-------3-----|-0-------0-----|
B|---0-------0---|---0-------0---|
G|-----0-------0-|-----0-------0-|
D|---------------|---------------|
A|---------------|---------------|
E|-3-------3-----|-0-------0-----|

[Strophe 1]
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
  const { esc, ICON } = UI;
  const id = params[0];
  const existing = id ? (Store.s.mySongs || []).find(x => x.id === id) : null;
  if (id && !existing) { el.innerHTML = '<p>Lied nicht gefunden.</p>'; return; }
  const s = existing || { title: '', artist: '', bpm: 90, bpb: 4 };
  const src = existing ? (existing.src || Sheet.toText(existing)) : '';
  const r0 = existing && existing.rhythms && existing.rhythms[0];
  // Anschlag wie im Original: Hauptmuster + optional eigenes Muster für den Refrain
  const rhy = { main: r0 ? r0.p : '', refrain: r0 && r0.parts ? (r0.parts.Refrain || '') : '', src: r0 ? (r0.src || '') : '', desc: r0 ? (r0.desc || '') : '', chords: r0 ? r0.chords : null, cyc: !!(r0 && r0.cyc), alts: existing && existing.rhythms ? existing.rhythms.slice(1) : [], touched: !!r0, known: null };
  const lang = Store.s.settings.ocrLang || 'eng';
  el.innerHTML = `
    <div class="card hero" id="eDrop">
      <b style="font-size:17px">So kommt ein Lied in die App</b>
      <p class="small" style="margin:6px 0 12px">Wähle ein <b>PDF</b> (alle Seiten auf einmal), eine andere <b>Datei</b> oder <b>Screenshots</b>, gern mehrere zusammen. Die App liest Akkorde, Text, Capo, Strumming und Tabs selbst heraus, direkt auf dem Gerät. Oder füge unten kopierten Text ein. <b>Tabs und Akkorde dürfen gemischt sein</b>, z. B. ein gezupftes Intro und danach Akkorde mit Text.</p>
      <label class="btn primary block" for="eFile">${ICON.file} PDF oder Datei auswählen</label>
      <label class="btn block" for="eImg" style="margin-top:8px">${ICON.camera} Screenshots auswählen</label>
      <input type="file" id="eFile" multiple style="display:none">
      <input type="file" id="eImg" accept="image/*" multiple style="display:none">
      <p class="small muted" style="margin:10px 0 0">Geht auch: Word, Text, ChordPro, Guitar Pro, MusicXML, RTF und OpenDocument.</p>
      <div class="row small" style="margin-top:10px;gap:8px"><span class="muted grow">Sprache des Liedtexts</span>
        <div class="seg" id="eLang" style="margin:0;width:auto">${[['eng', 'Englisch'], ['deu', 'Deutsch']].map(([k, n]) => `<button data-l="${k}" class="${lang === k ? 'on' : ''}" style="padding:6px 12px">${n}</button>`).join('')}</div></div>
      <div id="ocrBox"></div>
    </div>
    <h2>Text mit Akkorden</h2>
    <textarea class="inp" id="eText" rows="14" placeholder="${esc(SHEET_EXAMPLE)}" style="font-family:ui-monospace,Menlo,monospace;font-size:13.5px;line-height:1.45;white-space:pre;overflow-x:auto">${esc(src)}</textarea>
    <div class="row wrap" style="margin:-4px 0 12px;gap:8px"><button class="btn small ghost" id="ePaste">Aus Zwischenablage einfügen</button><button class="btn small ghost" id="eAddTab">+ Tab-Teil</button><button class="btn small ghost" id="eEx">Beispiel</button><button class="btn small ghost danger hidden" id="eClear">Alles löschen</button><button class="btn small ghost hidden" id="eUndo">Rückgängig</button></div>
    <div id="eTabBox"></div>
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
    <div class="card hidden" id="eLyr"></div>
    <h2>Anschlag wie im Original</h2>
    <div class="card" id="eRhy">
      <div id="rhyInfo" class="small" style="margin-bottom:10px"></div>
      <div id="rhyMain"></div>
      <div class="setting" style="padding-bottom:0"><div><b>Refrain anders</b><div class="small muted">Eigenes Muster für den Refrain</div></div>
        <label class="switch"><input type="checkbox" id="rhyRefSw" ${rhy.refrain ? 'checked' : ''}><i></i></label></div>
      <div id="rhyRef" style="margin-top:10px"></div>
    </div>
    <div id="ePrev"></div>
    <div class="spacer"></div>
    <button class="btn primary block" id="eSave">Speichern</button>
    ${existing ? '<div class="spacer"></div><button class="btn ghost block" id="eDel" style="color:var(--bad)">Lied löschen</button>' : ''}
  `;
  const $ = q => el.querySelector(q);
  let parsed = null, touchedCapo = !!existing, touchedBpm = !!existing, touchedBpb = !!existing, undo = null, fromImage = false;
  const auto = {};   // automatisch eingetragene Werte (Titel, Interpret, Stimmung), im Unterschied zu selbst getippten
  let edMain = null, edRef = null;
  /* ---- Songtext: Stehen nur Akkorde oder eine Tab da, holt die App den Text zu Titel und Interpret ---- */
  let lyr = existing ? Lyrics.get(existing.id) : null, lyrFor = existing ? Lyrics.key(s.title) + '|' + Lyrics.key(s.artist) : '', lyrCard = null, lyrNone = false;
  function wantsLyrics() {
    if (!parsed || !parsed.sections.length) return false;
    if (Object.keys(Sheet.chordCounts(parsed)).length) return Lyrics.needsText({ sections: parsed.sections });
    return parsed.sections.some(sec => sec.lines.some(l => l.tab)) && !Lyrics.inTab($('#eText').value, Tabs.parseAscii($('#eText').value, 0.5));
  }
  function updLyrics() {
    const on = wantsLyrics();
    $('#eLyr').classList.toggle('hidden', !on);
    if (!on) return;
    if (!lyrCard) lyrCard = Lyrics.card($('#eLyr'), {
      get: () => lyr, set: en => { lyr = en; }, del: () => { lyr = null; lyrNone = true; }, none: () => lyrNone,
      title: () => $('#eTitle').value, artist: () => $('#eArtist').value, onChange: () => {},
      intro: 'Trag oben Titel und Interpret ein. Dann holt die App den Songtext aus einer freien Online-Datenbank und setzt ihn zu den Akkorden oder zur Tab. Er bleibt nur auf deinem Gerät.',
    });
    const k = Lyrics.key(Lyrics.cleanTitle($('#eTitle').value)) + '|' + Lyrics.key($('#eArtist').value);
    if (k === lyrFor || !Lyrics.autoOn() || !$('#eTitle').value.trim() || !Lyrics.realArtist($('#eArtist').value)) return;
    lyrFor = k; lyrNone = false;
    if (lyr && lyr.src === 'own') return;
    lyr = null;
    lyrCard.search();
  }
  $('#eCapo').oninput = () => { touchedCapo = true; };
  $('#eBpm').oninput = () => { touchedBpm = true; };
  $('#eBpb').onchange = () => { touchedBpb = true; rhy.main = ''; rhy.refrain = ''; rhy.touched = false; renderRhythm(); };
  const bpbNow = () => +$('#eBpb').value || 4;

  /* ---- Anschlag-Bereich ---- */
  function renderRhythm() {
    const bpb = bpbNow();
    const bpm = +$('#eBpm').value || 90;
    const chords = parsed ? Object.keys(Sheet.chordCounts(parsed)).slice(0, 4) : ['G', 'C'];
    const info = $('#rhyInfo');
    if (rhy.known) info.innerHTML = `<span class="badge easy">Bekanntes Lied</span> Muster wie im Original von <b>${esc(rhy.known.t)}</b> (${esc(rhy.known.a)}) eingetragen${rhy.known.bpm ? `, Tempo ${rhy.known.bpm} BPM` : ''}. Du kannst es anpassen.${rhy.known.id ? ` In der Bibliothek liegt es schon mit geprüften Akkordlängen: <a href="#/songs/${rhy.known.id}" style="text-decoration:underline">ansehen</a>` : ''}`;
    else if (rhy.src === 'Vom Screenshot') info.innerHTML = `<span class="badge easy">Vom Screenshot</span> Das Strumming-Pattern stand auf deinem Bild und ist hier eingetragen${$('#eBpm').value ? `, Tempo ${esc($('#eBpm').value)} BPM` : ''}. Hör es dir mit „Anhören“ an.`;
    else if (rhy.src === 'Aus dem Chord-Sheet') info.innerHTML = '<span class="badge easy">Gefunden</span> Das Muster stand im eingefügten Text.';
    else if (rhy.main) info.innerHTML = '<span class="muted">Dein Original-Muster für dieses Lied.</span>';
    else info.innerHTML = '<span class="muted">Hör dir das Original an (z. B. über den YouTube-Link) und tipp das Muster ein, schreib es (z. B. „D DU UDU“) oder spiel es mit „Vorspielen“ vor. Ohne Angabe schlägt die App ein passendes Muster vor.</span>';
    if (edMain) edMain.stop();
    edMain = patternEditor($('#rhyMain'), { bpb, p: rhy.main || null, bpm, chords, title: $('#rhyRefSw').checked ? 'Strophe und alle anderen Teile' : '' });
    $('#rhyMain').onPatternChange = p => { rhy.main = p; rhy.touched = true; if (rhy.src !== 'Selbst festgelegt') { rhy.src = 'Selbst festgelegt'; rhy.known = null; rhy.chords = null; rhy.cyc = false; info.innerHTML = '<span class="muted">Dein Original-Muster für dieses Lied.</span>'; } };
    if (!rhy.main) $('#rhyMain').querySelector('.pated-grid').classList.add('placeholder');
    if (edRef) { edRef.stop(); edRef = null; }
    if ($('#rhyRefSw').checked) {
      edRef = patternEditor($('#rhyRef'), { bpb, p: rhy.refrain || rhy.main || null, bpm, chords, title: 'Refrain' });
      $('#rhyRef').onPatternChange = p => { rhy.refrain = p; rhy.touched = true; };
      if (!rhy.refrain) rhy.refrain = edRef.get();
    } else $('#rhyRef').innerHTML = '';
  }
  $('#rhyRefSw').onchange = () => { if (!$('#rhyRefSw').checked) rhy.refrain = ''; renderRhythm(); };

  // Bekanntes Lied? Dann Original-Muster, Takt und Tempo vorschlagen
  function checkKnown() {
    if (rhy.touched && !rhy.known) return;
    const k = Rhythms.find($('#eTitle').value, $('#eArtist').value);
    if (!k || (rhy.known && rhy.known === k)) return;
    rhy.known = k;
    if (!touchedBpb && k.bpb) $('#eBpb').value = k.bpb;
    if (!touchedBpm && k.bpm) $('#eBpm').value = k.bpm;
    if (!$('#eArtist').value && k.a) $('#eArtist').value = auto.eArtist = k.a;
    rhy.main = k.r[0].p; rhy.refrain = (k.r[0].parts && k.r[0].parts.Refrain) || '';
    rhy.desc = k.r[0].desc || ''; rhy.src = 'Bekanntes Lied' + (k.r[0].src ? ' · ' + k.r[0].src : ''); rhy.chords = k.r[0].chords; rhy.cyc = !!k.r[0].cyc; rhy.alts = k.r.slice(1); rhy.touched = true;
    $('#rhyRefSw').checked = !!rhy.refrain;
    renderRhythm();
  }
  $('#eTitle').onchange = $('#eArtist').onchange = () => { checkKnown(); updLyrics(); };

  function preview() {
    parsed = Sheet.parse($('#eText').value);
    $('#eClear').classList.toggle('hidden', !$('#eText').value);
    if (parsed.title && !$('#eTitle').value) $('#eTitle').value = auto.eTitle = parsed.title;
    if (parsed.artist && !$('#eArtist').value) $('#eArtist').value = auto.eArtist = parsed.artist;
    if (!touchedCapo) $('#eCapo').value = parsed.capo || 0;
    if (parsed.tuning && !existing) $('#eTuning').value = auto.eTuning = parsed.tuning;
    if (parsed.bpm && !touchedBpm) $('#eBpm').value = parsed.bpm;
    if (parsed.bpb && !touchedBpb && [2, 3, 4, 6].includes(parsed.bpb)) $('#eBpb').value = parsed.bpb;
    // Anschlag aus dem Text übernehmen, solange nichts anderes festgelegt ist
    if (parsed.strum && !rhy.touched) {
      const main = Strum.fromText(parsed.strum.main, bpbNow());
      const ref = Object.entries(parsed.strum.parts).find(([k]) => /refrain|chorus/i.test(k));
      const refP = ref ? Strum.fromText(ref[1], bpbNow()) : null;
      if (main || refP) {
        rhy.main = main || refP; rhy.refrain = main && refP ? refP : ''; rhy.src = fromImage ? 'Vom Screenshot' : 'Aus dem Chord-Sheet'; rhy.touched = true; rhy.known = null; rhy.chords = null; rhy.cyc = false; rhy.alts = [];
        $('#rhyRefSw').checked = !!rhy.refrain;
        renderRhythm();
      }
    }
    checkKnown();
    const chords = Object.keys(Sheet.chordCounts(parsed));
    const nLines = parsed.sections.reduce((n, sec) => n + sec.lines.length, 0);
    const tabs = parsed.sections.reduce((n, sec) => n + sec.lines.filter(l => l.tab).length, 0);
    const groups = tabs ? Sheet.tabGroups(parsed) : [];
    const unread = parsed.sections.some(sec => sec.lines.some(l => l.tab && !Tabs.parseAscii(l.tab).events.length));
    let html = '';
    if (!chords.length && tabs) {
      // Notenwert eines Schritts an der Taktlänge erkennen (16 Schritte im 4/4-Takt = Sechzehntel)
      const g = Tabs.guessStep(Tabs.parseAscii(tabAscii(), 0.5), bpbNow());
      html = `<div class="card" style="margin-top:12px"><b>Das ist eine Tab ohne Akkorde</b>
        <p class="small" style="margin:6px 0 10px">Speichere sie als Fingerpicking-Stück. Dann zeigt dir die App auf dem Griffbrett, welche Saite und welcher Bund dran ist, hört über das Mikrofon mit und zerlegt die Tab in Bausteine zum Üben.</p>
        <div class="row" style="gap:12px"><div class="grow"><label class="small muted">Ein Schritt ist</label><select class="inp" id="tStep">${stepOptions(g ? g.step : 0.5)}</select></div></div>
        ${g ? `<p class="small muted" style="margin:-4px 0 10px">Erkannt: ${g.perBar} Schritte pro Takt, also ${stepWord(g.step)}.</p>` : ''}
        <button class="btn primary block" id="eTabSave">${ICON.note} Als Fingerpicking-Tab speichern</button></div>`;
    } else if (!chords.length) {
      html = nLines ? '<p class="small" style="color:var(--warn)">Ich habe noch keine Akkorde gefunden. Akkorde müssen in einer eigenen Zeile über dem Text stehen oder in [eckigen Klammern] im Text.</p>' : '';
    } else {
      html = `
      <h2>Vorschau</h2>
      <p class="small muted">${parsed.sections.length} Abschnitt${parsed.sections.length === 1 ? '' : 'e'} · ${chords.length} verschiedene Akkorde${parsed.capo ? ` · Capo ${parsed.capo} erkannt` : ''}${groups.length ? ` · ${groups.length} Tab-Teil${groups.length > 1 ? 'e' : ''}` : ''}${parsed.german ? ' · deutsche Akkordnamen' : ''}</p>
      <div class="row wrap" style="gap:6px">${chords.map(c => `<div class="card" style="margin:0;padding:6px 4px">${UI.chordDiagram(c, 'small')}</div>`).join('')}</div>
      ${groups.length ? `<p class="small">Tabs und Akkorde sind verbunden: Beim Mitspielen laufen die Tab-Teile${groups.some(g => g.sec) ? ` (${[...new Set(groups.map(g => g.sec).filter(Boolean))].map(esc).join(', ')})` : ''} an ihrer Stelle im Lied mit und gehen direkt in die Akkorde über.</p>` : ''}
      ${unread ? '<p class="small" style="color:var(--warn)">Eine Tab konnte ich nicht lesen. Sie braucht 6 Zeilen direkt untereinander, eine pro Saite.</p>' : ''}
      ${parsed.bad.length ? `<p class="small" style="color:var(--warn)">Nicht verstanden: ${parsed.bad.map(esc).join(', ')}</p>` : ''}
      ${groups.length && parsed.sections.every(sec => sec.lines.every((l, k) => l.tab || !(l.chords || []).length || (!l.lyric.trim() && l.over !== false && sec.lines[k + 1] && sec.lines[k + 1].tab))) ? `<div class="card hintcard"><b>Die Akkorde benennen hier nur die Griffe der Tab</b><p class="small" style="margin:6px 0 10px">Als Fingerpicking-Stück bekommst du dafür die Bausteine zum Üben. Mit „Speichern“ unten wird es ein Lied.</p><button class="btn small primary" id="eTabSave">Als Fingerpicking-Tab speichern</button></div>` : ''}
      <div class="card sheet2" style="margin-top:12px;max-height:340px;overflow:auto">${parsed.sections.slice(0, 3).map(sec => `<div class="sec">${sec.name ? `<div class="secname">${esc(sec.name)}</div>` : ''}${Sheet.sectionHtml(sec, c => c, 'x').map(x => x.html).join('')}</div>`).join('')}</div>`;
    }
    $('#ePrev').innerHTML = html;
    const ts = $('#eTabSave');
    if (ts) ts.onclick = saveAsTab;
    updLyrics();
  }
  function tabAscii() { return parsed.sections.flatMap(sec => sec.lines.filter(l => l.tab).map(l => l.tab)).join('\n\n'); }
  function saveAsTab() {
    // Steht Liedtext zwischen den Tab-Zeilen, bleibt er dabei
    const ascii = Lyrics.inTab($('#eText').value, Tabs.parseAscii($('#eText').value, 0.5)) ? $('#eText').value : tabAscii();
    const g0 = Tabs.guessStep(Tabs.parseAscii(ascii, 0.5), bpbNow());
    const step = +($('#tStep') || { value: g0 ? g0.step : 0.5 }).value;
    const r = Tabs.parseAscii(ascii, step);
    if (!r.events.length) { UI.toast('In der Tab habe ich keine Töne gefunden'); return; }
    const t = { id: 'tab-' + Date.now().toString(36), custom: true, title: $('#eTitle').value.trim() || 'Meine Tab', artist: $('#eArtist').value.trim() || 'Eigene Tab', level: 2,
      bpm: Math.max(20, Math.min(320, +$('#eBpm').value || 90)), bpb: Math.min(6, Math.max(3, bpbNow())), step, ascii, color: '#7a5c8c' };
    // Mit Capo klingt die Tab höher, das muss die Tonerkennung wissen
    const capo = Math.max(0, Math.min(12, +$('#eCapo').value || 0)), tun = Music.TUNINGS.find(x => x.id === $('#eTuning').value);
    if (capo) t.capo = capo;
    const hint = [capo && `Capo im ${capo}. Bund`, tun && tun.id !== 'standard' && `Stimmung ${tun.name} (im Stimmgerät einstellen)`].filter(Boolean);
    if (hint.length) t.desc = hint.join(', ') + '.';
    Store.s.myTabs = Store.s.myTabs || [];
    Store.s.myTabs.unshift(t);
    if (lyr && wantsLyrics()) Store.s.lyrics[t.id] = lyr;
    Store.save();
    UI.toast('Als Tab gespeichert');
    location.hash = '#/picking/' + t.id;
  }

  let t = null;
  $('#eText').oninput = () => { clearTimeout(t); t = setTimeout(preview, 250); };
  /* ---- Text ersetzen und leeren, immer mit „Rückgängig“ ---- */
  const FIELDS = ['eText', 'eTitle', 'eArtist', 'eBpm', 'eBpb', 'eCapo', 'eTuning'];
  function remember() {
    undo = { v: FIELDS.map(f => $('#' + f).value), rhy: Object.assign({}, rhy), touched: [touchedCapo, touchedBpm, touchedBpb], auto: Object.assign({}, auto) };
    $('#eUndo').classList.remove('hidden');
  }
  $('#eUndo').onclick = () => {
    if (!undo) return;
    FIELDS.forEach((f, i) => { $('#' + f).value = undo.v[i]; });
    Object.assign(rhy, undo.rhy); Object.assign(auto, undo.auto);
    [touchedCapo, touchedBpm, touchedBpb] = undo.touched;
    undo = null; $('#eUndo').classList.add('hidden');
    $('#rhyRefSw').checked = !!rhy.refrain;
    renderRhythm(); preview();
  };
  $('#eClear').onclick = () => {
    clearTimeout(t);
    remember();
    $('#eText').value = '';
    if (!existing) {
      // Neues Lied: auch alles leeren, was die App aus dem alten Text übernommen hat (selbst Getipptes bleibt)
      ['eTitle', 'eArtist', 'eTuning'].forEach(f => { if (auto[f] && $('#' + f).value === auto[f]) $('#' + f).value = ''; delete auto[f]; });
      if (!touchedBpm) $('#eBpm').value = 90;
      if (!touchedBpb) $('#eBpb').value = 4;
      if (rhy.known || /Vom Screenshot|Aus dem Chord-Sheet/.test(rhy.src)) {
        Object.assign(rhy, { main: '', refrain: '', src: '', desc: '', chords: null, cyc: false, alts: [], touched: false, known: null });
        $('#rhyRefSw').checked = false;
        renderRhythm();
      }
      $('#ocrBox').innerHTML = '';
    }
    preview();
    $('#eText').scrollTop = 0; $('#eText').scrollLeft = 0;
    UI.toast('Text gelöscht. „Rückgängig“ holt ihn zurück.', 2600);
  };
  function setText(txt) { if ($('#eText').value.trim()) remember(); $('#eText').value = txt; preview(); }
  $('#eEx').onclick = () => setText(SHEET_EXAMPLE);
  $('#ePaste').onclick = async () => {
    try { const txt = await navigator.clipboard.readText(); if (txt) setText(txt); }
    catch (e) { UI.toast('Kein Zugriff auf die Zwischenablage – lange ins Feld drücken und „Einsetzen“ wählen', 3200); }
  };

  /* ---- Tab-Teil einfügen: eigene Tab oder kopierter Text an eine Stelle im Lied ---- */
  $('#eAddTab').onclick = () => {
    const box = $('#eTabBox');
    if (box.innerHTML) { box.innerHTML = ''; return; }
    clearTimeout(t); preview();
    const mine = (Store.s.myTabs || []).filter(x => x.ascii);
    const secs = parsed.sections;
    const names = secs.map((x, i) => x.name || (i ? `Teil ${i + 1}` : 'Anfang ohne Überschrift'));
    box.innerHTML = `<div class="card">
      <b>Tab-Teil einfügen</b><p class="small muted" style="margin:4px 0 10px">Zum Beispiel ein Intro oder Solo. Beim Mitspielen kommt es genau an dieser Stelle.</p>
      ${mine.length ? `<label class="small muted">Welche Tab?</label><select class="inp" id="atSrc"><option value="">Neue Tab einfügen</option>${mine.map((x, i) => `<option value="${i}">${esc(x.title)}</option>`).join('')}</select>` : ''}
      <textarea class="inp" id="atText" rows="7" placeholder="e|---0---|&#10;B|-1---1-|&#10;…" style="font-family:ui-monospace,Menlo,monospace;font-size:13px;white-space:pre;overflow-x:auto"></textarea>
      <div class="row" style="gap:12px;align-items:flex-end">
        <div class="grow"><label class="small muted">Name</label><input class="inp" id="atName" value="${secs.length ? 'Solo' : 'Intro'}"></div>
        <div class="grow"><label class="small muted">Wo?</label><select class="inp" id="atPos"><option value="0">Ganz am Anfang</option>${names.map((n, i) => `<option value="${i + 1}" ${i === secs.length - 1 ? 'selected' : ''}>Nach: ${esc(n)}</option>`).join('')}</select></div>
      </div>
      <div class="row" style="gap:8px"><button class="btn small ghost" id="atX">Abbrechen</button><span class="grow"></span><button class="btn small primary" id="atGo">Einfügen</button></div></div>`;
    const src = $('#atSrc');
    if (src) src.onchange = () => { $('#atText').value = src.value === '' ? '' : mine[+src.value].ascii; };
    $('#atX').onclick = () => { box.innerHTML = ''; };
    $('#atGo').onclick = () => {
      const tab = $('#atText').value.replace(/\r/g, '').replace(/^\s*\n|\s+$/g, '');
      if (!Tabs.parseAscii(tab).events.length) { UI.toast('Darin habe ich keine Tab gefunden. Es braucht 6 Zeilen, eine pro Saite.', 3000); return; }
      const k = +$('#atPos').value, name = $('#atName').value.trim().replace(/[[\]]/g, '') || 'Tab';
      const rows = $('#eText').value.replace(/\r/g, '').split('\n');
      // Vor dem nächsten Abschnitt einfügen (Capo- und Tempo-Zeilen ganz oben bleiben oben)
      const at = k < secs.length ? parsed.secRows[k] : rows.length;
      const before = rows.slice(0, at).join('\n').trimEnd(), after = rows.slice(at).join('\n').replace(/^\s*\n/, '');
      // Beginnt der Rest ohne Überschrift, würden seine Akkorde sonst zum Tab-Teil zählen
      const cont = after.trim() && !secs[k].name ? '[Strophe]\n' : '';
      remember();
      $('#eText').value = (before ? before + '\n\n' : '') + `[${name}]\n${tab}\n` + (after.trim() ? '\n' + cont + after : '');
      box.innerHTML = '';
      preview();
      UI.toast(`„${name}“ eingefügt`);
    };
  };

  /* ---- Screenshots lesen ---- */
  el.querySelectorAll('#eLang button').forEach(b => b.onclick = () => {
    Store.s.settings.ocrLang = b.dataset.l; Store.save();
    el.querySelectorAll('#eLang button').forEach(x => x.classList.toggle('on', x === b));
  });
  /* ---- Dateien lesen: PDF, Screenshots, Word, Guitar Pro … (js/files.js) ---- */
  let job = null;   // laufender Import, damit er sich abbrechen lässt
  const pageForm = (n, r, btn) => `<div class="row" style="gap:8px;margin-top:8px;align-items:center"><span class="small">Seite</span><input class="inp" id="pgA" type="number" inputmode="numeric" min="1" max="${n}" value="${r.from}" style="margin:0;width:70px"><span class="small">bis</span><input class="inp" id="pgB" type="number" inputmode="numeric" min="1" max="${n}" value="${r.to}" style="margin:0;width:70px"><button class="btn small ${btn === 'Lesen' ? 'primary' : 'ghost'}" id="pgGo">${btn}</button></div>`;
  const pageRange = (box, n) => {
    const a = Math.max(1, Math.min(n, Math.round(+box.querySelector('#pgA').value) || 1)), b = Math.max(1, Math.min(n, Math.round(+box.querySelector('#pgB').value) || a));
    return { from: Math.min(a, b), to: Math.max(a, b) };
  };
  async function importFiles(files, opt = {}) {
    if (!files.length || job) return;
    const box = $('#ocrBox'), labels = el.querySelectorAll('label[for="eImg"], label[for="eFile"]');
    const me = job = { stop: false };
    labels.forEach(l => l.classList.add('disabled'));
    const progress = () => {
      box.innerHTML = `<div class="ocrprog"><div class="row" style="gap:8px"><div class="small grow" id="ocrMsg">Datei wird geöffnet …</div><button class="btn small ghost" id="ocrStop">Abbrechen</button></div><div class="meter" style="margin-top:8px"><i id="ocrBar" style="width:2%"></i></div></div>`;
      box.querySelector('#ocrStop').onclick = e => { me.stop = true; e.target.disabled = true; box.querySelector('#ocrMsg').textContent = 'Wird abgebrochen …'; };
    };
    progress();
    try {
      const res = await Files.read(files, Object.assign({
        lang: Store.s.settings.ocrLang || 'eng', signal: me,
        onProgress: (msg, p) => { if (me.stop) return; const m = box.querySelector('#ocrMsg'), bar = box.querySelector('#ocrBar'); if (m) m.textContent = msg; if (bar) bar.style.width = Math.round(Math.max(0.02, p) * 100) + '%'; },
        // Liederbuch: erst fragen, welche Seiten gemeint sind
        askRange: (n, file) => new Promise(done => {
          box.innerHTML = `<div class="card" style="margin:12px 0 0"><b>Das PDF hat ${n} Seiten</b><p class="small" style="margin:6px 0 0">„${esc(file.name)}“ ist wohl ein ganzes Heft. Auf welchen Seiten steht das Lied?</p>${pageForm(n, { from: 1, to: Math.min(n, 2) }, 'Lesen')}<div class="spacer"></div><button class="btn small ghost" id="pgX">Abbrechen</button></div>`;
          me.cancel = () => done(null);
          box.querySelector('#pgX').onclick = () => done(null);
          box.querySelector('#pgGo').onclick = () => { const r = pageRange(box, n); progress(); done(r); };
        }),
      }, opt));
      if (me.stop) { box.innerHTML = ''; return; }
      if (!res.text.trim()) { box.innerHTML = '<p class="small" style="color:var(--warn);margin:10px 0 0">Darin habe ich keinen Text gefunden. Bei Bildern klappt es am besten mit scharfen Screenshots, auf denen nur das Lied zu sehen ist.</p>'; return; }
      if ($('#eText').value.trim()) remember();
      $('#eText').value = res.text;
      // Neue Datei: Angaben daraus haben Vorrang vor allem, was vorher eingetragen war
      if (res.title && (!$('#eTitle').value || !existing)) $('#eTitle').value = auto.eTitle = res.title;
      if (res.artist && (!$('#eArtist').value || !existing)) $('#eArtist').value = auto.eArtist = res.artist;
      touchedCapo = touchedBpm = touchedBpb = false;
      fromImage = !!res.strum;
      if (fromImage) { rhy.touched = false; rhy.known = null; }
      preview();
      fromImage = false;
      const nCh = Object.keys(Sheet.chordCounts(parsed)).length;
      const got = nCh || !res.tabs ? [`${nCh} verschiedene Akkorde`] : [];
      if (parsed.capo) got.push(`Capo ${parsed.capo}`);
      if (res.strum) got.push(`Strumming-Pattern${res.strum.n > 1 ? ` (${res.strum.n} Teile)` : ''}${res.strum.bpm ? ` und Tempo ${res.strum.bpm} BPM` : ''}`);
      if (res.tabs) got.push(`${res.tabs} Tab-Zeile${res.tabs > 1 ? 'n' : ''}`);
      const list = got.length > 1 ? got.slice(0, -1).join(', ') + ' und ' + got[got.length - 1] : got[0];
      const joined = res.pages > 1 ? `${res.pages} ${res.pdfPages ? 'Seiten' : 'Bilder'} zusammengesetzt. ` : files.length > 1 ? `${files.length} Dateien zusammengesetzt. ` : '';
      const exact = res.tracks || (res.pages && !res.scanned && res.pdfPages);
      box.innerHTML = `<div class="ocrdone small" style="margin-top:12px"><b>Fertig!</b> ${joined}Erkannt: ${list}.
        ${res.tracks ? 'Töne und Rhythmus stammen genau aus der Datei.' : `${res.scanned ? `${res.scanned === res.pages ? 'Das PDF ist gescannt' : `${res.scanned} Seite${res.scanned > 1 ? 'n sind' : ' ist'} gescannt`}, deshalb kam die Texterkennung zum Einsatz. ` : ''}Bitte kurz prüfen, ob die Akkorde über den richtigen Wörtern stehen.${exact ? '' : ' Zeilen, die nicht zum Lied gehören, kannst du im Textfeld einfach löschen.'}`}
        ${res.engraved ? '<br>Der Rhythmus der gedruckten Tab ist aus den Abständen geschätzt. Genau wird er mit einer Guitar-Pro-Datei.' : ''}
        ${res.notes.map(n => `<br>${esc(n)}`).join('')}
        ${res.tracks && res.tracks.length > 1 ? `<label class="muted" style="display:block;margin-top:10px">Welche Spur?</label><select class="inp" id="trk" style="margin-bottom:0">${res.tracks.map(t => `<option value="${t.i}" ${t.i === res.track ? 'selected' : ''}>${esc(t.name)} (${t.n} Töne)</option>`).join('')}</select>` : ''}
        ${res.pdfPages > 1 && files.length === 1 ? `<div style="margin-top:10px" class="muted">Nur bestimmte Seiten übernehmen (das PDF hat ${res.pdfPages}):</div>${pageForm(res.pdfPages, res.range, 'Neu lesen')}` : ''}</div>`;
      const again = o => { job = null; importFiles(files, Object.assign({}, opt, o)); };
      const trk = box.querySelector('#trk'), pg = box.querySelector('#pgGo');
      if (trk) trk.onchange = () => again({ track: +trk.value });
      if (pg) pg.onclick = () => again({ range: pageRange(box, res.pdfPages) });
      if (!opt.track && !opt.range) $('#eText').scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      if (err.cancelled || me.stop) { box.innerHTML = ''; return; }
      console.error(err);
      box.innerHTML = `<p class="small" style="color:var(--bad);margin:10px 0 0">${esc(err.message || 'Das Einlesen hat nicht geklappt.')}</p>`;
    } finally { if (job === me) job = null; labels.forEach(l => l.classList.remove('disabled')); }
  }
  $('#eImg').onchange = e => {
    const files = [...e.target.files].sort((a, b) => (a.lastModified - b.lastModified) || a.name.localeCompare(b.name, undefined, { numeric: true }));
    e.target.value = '';
    importFiles(files);
  };
  $('#eFile').onchange = e => {
    // Dateien nach Namen (Seite 1, Seite 2, …), Fotos nach Aufnahmezeit
    const files = [...e.target.files], img = files.every(f => /^image\//.test(f.type));
    files.sort((a, b) => (img && a.lastModified - b.lastModified) || a.name.localeCompare(b.name, undefined, { numeric: true }));
    e.target.value = '';
    importFiles(files);
  };
  // Am Mac: Dateien auf die Karte ziehen
  const drop = $('#eDrop');
  drop.ondragover = e => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); drop.classList.add('dropping'); } };
  drop.ondragleave = e => { if (!drop.contains(e.relatedTarget)) drop.classList.remove('dropping'); };
  drop.ondrop = e => { e.preventDefault(); drop.classList.remove('dropping'); importFiles([...e.dataTransfer.files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))); };

  // Aus „Tab einfügen“ übernommener Text, in dem auch Akkorde stehen
  const handed = !existing && sessionStorage.getItem('newSong');
  if (handed) { sessionStorage.removeItem('newSong'); const h = JSON.parse(handed); $('#eText').value = h.text; $('#eTitle').value = h.title || ''; if (h.bpm) { $('#eBpm').value = h.bpm; touchedBpm = true; } }
  preview();
  renderRhythm();

  $('#eSave').onclick = () => {
    preview();
    const title = $('#eTitle').value.trim();
    if (!title) { UI.toast('Bitte gib einen Titel ein'); return; }
    if (!Object.keys(Sheet.chordCounts(parsed)).length) { UI.toast(parsed.sections.some(sec => sec.lines.some(l => l.tab)) ? 'Das ist eine Tab: unten „Als Fingerpicking-Tab speichern“' : 'Ich habe keine Akkorde gefunden'); return; }
    const colors = ['var(--accent)', 'var(--blue)', 'var(--good)', '#ffd166', '#c58aff', '#ff7aa8', '#7ee0ff', '#9be37a'];
    const song = existing || { id: 'my-' + Date.now().toString(36), color: colors[(Store.s.mySongs || []).length % colors.length], custom: true };
    delete song.lines; delete song._sections; delete song.desc; delete song.level; delete song.pattern;
    const bpb = bpbNow();
    let rhythms;
    if (rhy.main && Strum.valid(rhy.main, bpb)) {
      const r = { label: 'Original', p: rhy.main, src: rhy.src || 'Selbst festgelegt' };
      if (rhy.desc) r.desc = rhy.desc;
      if (rhy.chords) r.chords = rhy.chords;
      if (rhy.cyc && rhy.src !== 'Selbst festgelegt') r.cyc = true;
      if (/^Bekanntes Lied/.test(r.src)) r.v = Rhythms.V;
      if (rhy.refrain && Strum.valid(rhy.refrain, bpb) && rhy.refrain !== rhy.main) r.parts = { Refrain: rhy.refrain };
      rhythms = [r].concat((rhy.alts || []).filter(x => Strum.valid(x.p, bpb)));
    }
    Object.assign(song, {
      title, artist: $('#eArtist').value.trim() || 'Eigenes Lied',
      bpm: Math.max(40, Math.min(220, +$('#eBpm').value || 90)), bpb,
      capo: Math.max(0, Math.min(12, +$('#eCapo').value || 0)), tuning: $('#eTuning').value || null,
      sections: parsed.sections, src: $('#eText').value, custom: true,
      yt: ytParse($('#eYt').value.trim()) ? $('#eYt').value.trim() : '',
      rhythms,
    });
    if (!rhythms) delete song.rhythms;
    if (rhy.known && rhy.known.bpc) song.bpc = rhy.known.bpc;
    Rhythms.whole(song, (Store.s.songPrefs || {})[song.id]);   // jeder Akkord ein ganzes Muster
    Store.s.mySongs = Store.s.mySongs || [];
    if (!existing) Store.s.mySongs.unshift(song);
    if (lyr && wantsLyrics()) Store.s.lyrics[song.id] = lyr; else if (!lyrNone) delete Store.s.lyrics[song.id];
    if (Store.s.songPrefs && Store.s.songPrefs[song.id]) { delete Store.s.songPrefs[song.id].v; delete Store.s.songPrefs[song.id].yt; delete Store.s.songPrefs[song.id].rk; }
    Store.save();
    if (edMain) edMain.stop(); if (edRef) edRef.stop();
    UI.toast('Gespeichert');
    location.hash = '#/songs/' + song.id;
  };
  if (existing) {
    let armed = false;
    $('#eDel').onclick = e => {
      if (!armed) { armed = true; e.target.textContent = 'Wirklich löschen? Nochmal tippen'; setTimeout(() => { armed = false; e.target.textContent = 'Lied löschen'; }, 3000); return; }
      Store.s.mySongs = Store.s.mySongs.filter(x => x.id !== existing.id);
      delete Store.s.lyrics[existing.id];
      Spots.remove(existing.id); Rep.remove(existing.id);
      Store.save();
      location.hash = '#/songs';
    };
  }
  // Texterkennung beim Verlassen freigeben (braucht sonst dauerhaft viel Speicher, auf dem iPhone spürbar)
  return () => { if (lyrCard) lyrCard.stop(); if (edMain) edMain.stop(); if (edRef) edRef.stop(); if (job) { job.stop = true; if (job.cancel) job.cancel(); } if (window.OCR) OCR.release(); };
};
