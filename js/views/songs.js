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
    rk: '', own: '', tempo: 100, bpc: song.bpb || 4, mic: true, accomp: false, autoscroll: 0,
  }, p, { v: Object.assign({ capo: song.capo || 0, transpose: 0, simple: false }, p.v || {}) });
}
function saveSongPrefs(song, prefs) { Store.s.songPrefs = Store.s.songPrefs || {}; Store.s.songPrefs[song.id] = prefs; Store.save(); }

/* Rhythmus-Varianten eines Liedes: Original (★), leichter, Alternativen, eigenes Muster */
function rhythmOptions(s, prefs) {
  const list = Strum.optionsFor(s);
  if (prefs.own && Strum.valid(prefs.own, s.bpb || 4)) list.push({ key: 'own', label: 'Mein Muster', desc: 'Von dir festgelegt', own: true, parts: [{ sec: '', p: prefs.own }] });
  return list;
}
function currentRhythm(s, prefs) {
  if (prefs.rk && prefs.rk.startsWith('lib:')) return Strum.libOption(prefs.rk.slice(4), s.bpb || 4);
  const list = rhythmOptions(s, prefs);
  return list.find(o => o.key === prefs.rk) || list[0];
}
const STRUM_LEGEND = '↓ ab · ↑ auf · ✕ abgedämpft · B Basston mit dem Daumen · b anderer Basston';

/* Muster-Editor: Felder antippen, schreiben („D DU UDU“) oder per Mikrofon vorspielen */
function patternEditor(box, { bpb, p, bpm = 80, chords = ['G'], onSave, saveLabel = 'Übernehmen', title = '' }) {
  const { ICON, esc } = UI;
  let pat = p && Strum.valid(p, bpb) ? p : 'D-D-D-D-D-D-'.slice(0, bpb * 2);
  let player = null, cap = null;
  const sub = () => pat.length / bpb;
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
        <span class="grow"></span><button class="btn small ghost" data-a="clear">Leeren</button></div>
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
  function setPat(np) { stopAll(); pat = np; box.querySelector('.pated-grid').innerHTML = grid(); box.querySelectorAll('[data-sub]').forEach(b => b.classList.toggle('on', +b.dataset.sub === sub())); bindCells(); changed(); }
  function changed() { if (box.onPatternChange) box.onPatternChange(pat); }
  function bindCells() {
    box.querySelectorAll('.pated-grid .sc').forEach(c => c.onclick = () => {
      const i = +c.dataset.i, onBeat = i % sub() === 0, even = i % 2 === 0;
      const order = even ? ['-', 'D', 'x', 'B', 'U'] : ['-', 'U', 'D', 'x'];
      const cur = pat[i] === 'b' ? 'B' : pat[i];
      const next = order[(order.indexOf(cur) + 1) % order.length] || '-';
      pat = pat.slice(0, i) + (next === 'B' && !onBeat ? 'b' : next) + pat.slice(i + 1);
      box.querySelector('.pated-grid').innerHTML = grid(); bindCells(); changed();
    });
  }
  function bind() {
    bindCells();
    box.querySelectorAll('[data-sub]').forEach(b => b.onclick = () => {
      const n = +b.dataset.sub;
      if (n === sub()) return;
      setPat(n === 4 ? pat.split('').map(c => c + '-').join('') : pat.split('').filter((c, i) => i % 2 === 0).join(''));
    });
    box.querySelector('[data-a="clear"]').onclick = () => setPat('-'.repeat(pat.length));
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
      <div class="meta"><b>Lied hinzufügen</b><span>Screenshots auswählen oder Chord-Sheet bzw. Tab einfügen</span></div></a>`;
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
      <div class="card" id="rhyCard">${rhythmCardHtml()}</div>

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
        ${(() => { let tn = 0; return Sheet.sectionsOf(s).map((sec, si) => `<div class="sec">${sec.name ? `<div class="secname">${esc(sec.name)}</div>` : ''}${sec.lines.map((l, li) => l.tab
          ? `<div class="tabwrap">${Sheet.lineHtml(l, map, si + '-' + li)}<a class="btn small ghost" href="#/picking/st_${tn++}_${s.id}">${ICON.play} Tab mit Griffbrett üben</a></div>`
          : Sheet.lineHtml(l, map, si + '-' + li)).join('')}</div>`).join(''); })()}
      </div>
      ${s.custom ? `<p class="small muted center">Liedtexte, die du einfügst, bleiben nur auf deinem Gerät.</p>` : ''}
    `;
    bind();
    updTempo();
  }

  /* ---- Anschlag ---- */
  let libOpen = false, selPart = 0, ownEd = null;
  function rhythmCardHtml() {
    const opts = rhythmOptions(s, prefs);
    const cur = currentRhythm(s, prefs);
    const parts = cur.parts;
    if (selPart >= parts.length) selPart = 0;
    const bpm = Math.round((s.bpm || 90) * prefs.tempo / 100);
    const legend = parts.some(p => /[Bbx]/.test(p.p));
    return `
      <div class="chips" id="rhy">${opts.map(o => `<span class="chip ${o.key === cur.key ? 'on' : ''}" data-k="${o.key}">${o.orig ? '★ ' : ''}${esc(o.label)}</span>`).join('')}
        ${cur.lib ? `<span class="chip on" data-k="${cur.key}">${esc(cur.label)}</span>` : ''}
        <span class="chip ghostchip" id="rhyMore">${libOpen ? 'Weniger' : 'Weitere Muster …'}</span></div>
      ${libOpen ? `<div class="chips" id="rhyLib" style="margin-top:8px">${Strum.forBpb(bpb).map(p => `<span class="chip small ${cur.key === 'lib:' + p.id ? 'on' : ''}" data-k="lib:${p.id}">${esc(p.name)}</span>`).join('')}</div>` : ''}
      <div id="patView" style="margin-top:12px">${parts.map((pt, i) => `<div class="patpart ${parts.length > 1 && i === selPart ? 'sel' : ''}" data-part="${i}">
        ${parts.length > 1 ? `<div class="patlbl">${pt.sec ? esc(pt.sec) : 'Strophe & alle anderen Teile'}</div>` : ''}${Strum.html({ p: pt.p, bpb })}</div>`).join('')}</div>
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
    return `#/practice/rhythm?pat=${encodeURIComponent(pt.p)}&bpb=${bpb}&bpm=${bpm}&name=${encodeURIComponent(s.title + ' · ' + cur.label + (pt.sec ? ' (' + pt.sec + ')' : ''))}`;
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
      const map = Sheet.mapper(s, prefs.v);
      ownEd = patternEditor(box, {
        bpb, p: (cur.parts[selPart] || cur.parts[0]).p, bpm: Math.round((s.bpm || 90) * prefs.tempo / 100),
        chords: [...new Set(songChordList(s).map(map))].slice(0, 4).map(c => Sheet.transpose(c, prefs.v.capo || 0)),
        title: 'Dein Muster für dieses Lied', saveLabel: s.custom ? 'Als Original speichern' : 'Speichern',
        onSave: p => {
          ownEd = null;
          if (s.custom) {
            const r = (s.rhythms && s.rhythms[0]) ? Object.assign({}, s.rhythms[0]) : { label: 'Original' };
            r.p = p; if (!r.src || /Vorschlag/.test(r.src)) r.src = 'Selbst festgelegt';
            s.rhythms = [r].concat((s.rhythms || []).slice(1));
            prefs.rk = 'r0';
            Store.save();
          } else { prefs.own = p; prefs.rk = 'own'; }
          saveSongPrefs(s, prefs);
          UI.toast('Muster gespeichert');
          renderRhythm();
        },
      });
    };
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
    const cur = currentRhythm(s, prefs);
    const pt = cur.parts[selPart] || cur.parts[0];
    const pat = { p: pt.p, bpb };
    const view = el.querySelector(`#patView .patpart[data-part="${cur.parts.indexOf(pt)}"]`) || el.querySelector('#patView');
    player = Strum.player({
      pattern: pat, bpm: Math.round((s.bpm || 90) * prefs.tempo / 100),
      getMidis: bar => chordMidis(chords[bar % chords.length]).map(m => m + prefs.v.capo),
      onStep: (i, bar) => {
        view.querySelectorAll('.sc').forEach((c, k) => c.classList.toggle('on', k === i));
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
  const rhythm = currentRhythm(s, prefs);
  const patFor = sec => Strum.partFor(rhythm, sec, bpb);
  const gcd = (a, b) => b ? gcd(b, a % b) : a;
  const L = rhythm.parts.map(pt => pt.p.length / bpb).reduce((a, b) => a * b / gcd(a, b), 1); // Ticks pro Schlag
  const eventAt = sb => events.find(e => sb >= e.start - 1e-9 && sb < e.start + e.beats - 1e-9);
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
      <div id="patMini" class="patmini">${Strum.html(patFor(events[0].sec))}</div>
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
    const patMini = el.querySelector('#patMini');
    let shownPat = patFor(events[0].sec).p, patCells = patMini.querySelectorAll('.sc');
    let lastIdx = -1, shownIntro = false;

    const countEl = document.createElement('div');
    countEl.className = 'count-in';
    document.body.appendChild(countEl);

    clock = AudioEngine.createClock({
      bpm, beatsPerBar: bpb, subdiv: L,
      onSchedule: (k, t) => {
        if (!prefs.accomp) return;
        const kk = k - bpb * L;
        if (kk < 0) return;
        const e = eventAt(kk / L);
        if (!e) return;
        const pat = patFor(e.sec), step = L / (pat.p.length / bpb);
        if (kk % step) return;
        Strum.play(pat.p[(kk / step) % pat.p.length], chordMidis(e.chord).map(m => m + capo), t, 0.32, /[Bb]/.test(pat.p));
      },
      onBeat: k => {
        // Anschlagmuster des aktuellen Abschnitts mitlaufen lassen (auch beim Einzählen)
        const kk = k - bpb * L;
        const e = kk >= 0 ? eventAt(kk / L) : events[0];
        if (e) {
          const pat = patFor(e.sec);
          if (pat.p !== shownPat) { shownPat = pat.p; patMini.innerHTML = Strum.html(pat); patCells = patMini.querySelectorAll('.sc'); }
          const step = L / (pat.p.length / bpb), kb = ((kk % (bpb * L)) + bpb * L) % (bpb * L);
          if (kb % step === 0) patCells.forEach((c, i) => c.classList.toggle('on', i === kb / step));
        }
        if (k % L) return;
        const b = k / L, sb = b - bpb;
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
  const { esc, ICON } = UI;
  const id = params[0];
  const existing = id ? (Store.s.mySongs || []).find(x => x.id === id) : null;
  if (id && !existing) { el.innerHTML = '<p>Lied nicht gefunden.</p>'; return; }
  const s = existing || { title: '', artist: '', bpm: 90, bpb: 4 };
  const src = existing ? (existing.src || Sheet.toText(existing)) : '';
  const r0 = existing && existing.rhythms && existing.rhythms[0];
  // Anschlag wie im Original: Hauptmuster + optional eigenes Muster für den Refrain
  const rhy = { main: r0 ? r0.p : '', refrain: r0 && r0.parts ? (r0.parts.Refrain || '') : '', src: r0 ? (r0.src || '') : '', desc: r0 ? (r0.desc || '') : '', alts: existing && existing.rhythms ? existing.rhythms.slice(1) : [], touched: !!r0, known: null };
  const lang = Store.s.settings.ocrLang || 'eng';
  el.innerHTML = `
    <div class="card hero">
      <b style="font-size:17px">So kommt ein Lied in die App</b>
      <p class="small" style="margin:6px 0 12px">Mach <b>Screenshots</b> vom Lied (z. B. in Ultimate Guitar oder auf einer Akkord-Webseite) und wähle sie hier aus, gern mehrere hintereinander. Die App liest Akkorde, Text, Abschnitte, Capo und Tabs selbst heraus, direkt auf dem Handy. Oder kopiere den Text und füge ihn unten ein.</p>
      <label class="btn primary block" for="eImg">${ICON.camera} Screenshots auswählen</label>
      <input type="file" id="eImg" accept="image/*" multiple style="display:none">
      <div class="row small" style="margin-top:10px;gap:8px"><span class="muted grow">Sprache des Liedtexts</span>
        <div class="seg" id="eLang" style="margin:0;width:auto">${[['eng', 'Englisch'], ['deu', 'Deutsch']].map(([k, n]) => `<button data-l="${k}" class="${lang === k ? 'on' : ''}" style="padding:6px 12px">${n}</button>`).join('')}</div></div>
      <div id="ocrBox"></div>
    </div>
    <h2>Text mit Akkorden</h2>
    <textarea class="inp" id="eText" rows="14" placeholder="${esc(SHEET_EXAMPLE)}" style="font-family:ui-monospace,Menlo,monospace;font-size:13.5px;line-height:1.45;white-space:pre;overflow-x:auto">${esc(src)}</textarea>
    <div class="row wrap" style="margin:-4px 0 12px;gap:8px"><button class="btn small ghost" id="ePaste">Aus Zwischenablage einfügen</button><button class="btn small ghost" id="eEx">Beispiel</button><button class="btn small ghost hidden" id="eUndo">Rückgängig</button></div>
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
  let parsed = null, touchedCapo = !!existing, touchedBpm = !!existing, touchedBpb = !!existing, undoText = null, fromImage = false;
  let edMain = null, edRef = null;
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
    if (rhy.known) info.innerHTML = `<span class="badge easy">Bekanntes Lied</span> Muster wie im Original von <b>${esc(rhy.known.t)}</b> (${esc(rhy.known.a)}) eingetragen${rhy.known.bpm ? `, Tempo ${rhy.known.bpm} BPM` : ''}. Du kannst es anpassen.`;
    else if (rhy.src === 'Vom Screenshot') info.innerHTML = `<span class="badge easy">Vom Screenshot</span> Das Strumming-Pattern stand auf deinem Bild und ist hier eingetragen${$('#eBpm').value ? `, Tempo ${esc($('#eBpm').value)} BPM` : ''}. Hör es dir mit „Anhören“ an.`;
    else if (rhy.src === 'Aus dem Chord-Sheet') info.innerHTML = '<span class="badge easy">Gefunden</span> Das Muster stand im eingefügten Text.';
    else if (rhy.main) info.innerHTML = '<span class="muted">Dein Original-Muster für dieses Lied.</span>';
    else info.innerHTML = '<span class="muted">Hör dir das Original an (z. B. über den YouTube-Link) und tipp das Muster ein, schreib es (z. B. „D DU UDU“) oder spiel es mit „Vorspielen“ vor. Ohne Angabe schlägt die App ein passendes Muster vor.</span>';
    if (edMain) edMain.stop();
    edMain = patternEditor($('#rhyMain'), { bpb, p: rhy.main || null, bpm, chords, title: $('#rhyRefSw').checked ? 'Strophe und alle anderen Teile' : '' });
    $('#rhyMain').onPatternChange = p => { rhy.main = p; rhy.touched = true; if (rhy.src !== 'Selbst festgelegt') { rhy.src = 'Selbst festgelegt'; rhy.known = null; info.innerHTML = '<span class="muted">Dein Original-Muster für dieses Lied.</span>'; } };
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
    if (!$('#eArtist').value && k.a) $('#eArtist').value = k.a;
    rhy.main = k.r[0].p; rhy.refrain = (k.r[0].parts && k.r[0].parts.Refrain) || '';
    rhy.desc = k.r[0].desc || ''; rhy.src = 'Bekanntes Lied · Richtwert'; rhy.alts = k.r.slice(1); rhy.touched = true;
    $('#rhyRefSw').checked = !!rhy.refrain;
    renderRhythm();
  }
  $('#eTitle').onchange = checkKnown;
  $('#eArtist').onchange = checkKnown;

  function preview() {
    parsed = Sheet.parse($('#eText').value);
    if (parsed.title && !$('#eTitle').value) $('#eTitle').value = parsed.title;
    if (parsed.artist && !$('#eArtist').value) $('#eArtist').value = parsed.artist;
    if (!touchedCapo) $('#eCapo').value = parsed.capo || 0;
    if (parsed.tuning && !existing) $('#eTuning').value = parsed.tuning;
    if (parsed.bpm && !touchedBpm) $('#eBpm').value = parsed.bpm;
    if (parsed.bpb && !touchedBpb && [2, 3, 4, 6].includes(parsed.bpb)) $('#eBpb').value = parsed.bpb;
    // Anschlag aus dem Text übernehmen, solange nichts anderes festgelegt ist
    if (parsed.strum && !rhy.touched) {
      const main = Strum.fromText(parsed.strum.main, bpbNow());
      const ref = Object.entries(parsed.strum.parts).find(([k]) => /refrain|chorus/i.test(k));
      const refP = ref ? Strum.fromText(ref[1], bpbNow()) : null;
      if (main || refP) {
        rhy.main = main || refP; rhy.refrain = main && refP ? refP : ''; rhy.src = fromImage ? 'Vom Screenshot' : 'Aus dem Chord-Sheet'; rhy.touched = true; rhy.known = null; rhy.alts = [];
        $('#rhyRefSw').checked = !!rhy.refrain;
        renderRhythm();
      }
    }
    checkKnown();
    const chords = Object.keys(Sheet.chordCounts(parsed));
    const nLines = parsed.sections.reduce((n, sec) => n + sec.lines.length, 0);
    const tabs = parsed.sections.reduce((n, sec) => n + sec.lines.filter(l => l.tab).length, 0);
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
      <p class="small muted">${parsed.sections.length} Abschnitt${parsed.sections.length === 1 ? '' : 'e'} · ${chords.length} verschiedene Akkorde${parsed.capo ? ` · Capo ${parsed.capo} erkannt` : ''}${tabs ? ` · ${tabs} Tab${tabs > 1 ? 's' : ''} (im Lied mit Griffbrett übbar)` : ''}${parsed.german ? ' · deutsche Akkordnamen' : ''}</p>
      <div class="row wrap" style="gap:6px">${chords.map(c => `<div class="card" style="margin:0;padding:6px 4px">${UI.chordDiagram(c, 'small')}</div>`).join('')}</div>
      ${parsed.bad.length ? `<p class="small" style="color:var(--warn)">Nicht verstanden: ${parsed.bad.map(esc).join(', ')}</p>` : ''}
      <div class="card sheet2" style="margin-top:12px;max-height:340px;overflow:auto">${parsed.sections.slice(0, 3).map(sec => `<div class="sec">${sec.name ? `<div class="secname">${esc(sec.name)}</div>` : ''}${sec.lines.map(l => Sheet.lineHtml(l, c => c, 'x')).join('')}</div>`).join('')}</div>`;
    }
    $('#ePrev').innerHTML = html;
    const ts = $('#eTabSave');
    if (ts) ts.onclick = saveAsTab;
  }
  function tabAscii() { return parsed.sections.flatMap(sec => sec.lines.filter(l => l.tab).map(l => l.tab)).join('\n\n'); }
  function saveAsTab() {
    const ascii = tabAscii();
    const step = +($('#tStep') || { value: 0.5 }).value;
    const r = Tabs.parseAscii(ascii, step);
    if (!r.events.length) { UI.toast('In der Tab habe ich keine Töne gefunden'); return; }
    const t = { id: 'tab-' + Date.now().toString(36), custom: true, title: $('#eTitle').value.trim() || 'Meine Tab', artist: $('#eArtist').value.trim() || 'Eigene Tab', level: 2,
      bpm: Math.max(20, Math.min(320, +$('#eBpm').value || 90)), bpb: Math.min(6, Math.max(3, bpbNow())), step, ascii, color: '#7a5c8c' };
    Store.s.myTabs = Store.s.myTabs || [];
    Store.s.myTabs.unshift(t); Store.save();
    UI.toast('Als Tab gespeichert');
    location.hash = '#/picking/' + t.id;
  }

  let t = null;
  $('#eText').oninput = () => { clearTimeout(t); t = setTimeout(preview, 250); };
  $('#eEx').onclick = () => { $('#eText').value = SHEET_EXAMPLE; preview(); };
  $('#ePaste').onclick = async () => {
    try { const txt = await navigator.clipboard.readText(); if (txt) { $('#eText').value = txt; preview(); } }
    catch (e) { UI.toast('Kein Zugriff auf die Zwischenablage – lange ins Feld drücken und „Einsetzen“ wählen', 3200); }
  };
  $('#eUndo').onclick = () => { if (undoText !== null) { $('#eText').value = undoText; undoText = null; $('#eUndo').classList.add('hidden'); preview(); } };

  /* ---- Screenshots lesen ---- */
  el.querySelectorAll('#eLang button').forEach(b => b.onclick = () => {
    Store.s.settings.ocrLang = b.dataset.l; Store.save();
    el.querySelectorAll('#eLang button').forEach(x => x.classList.toggle('on', x === b));
  });
  $('#eImg').onchange = async e => {
    const files = [...e.target.files].sort((a, b) => (a.lastModified - b.lastModified) || a.name.localeCompare(b.name, undefined, { numeric: true }));
    e.target.value = '';
    if (!files.length) return;
    const box = $('#ocrBox');
    const label = el.querySelector('label[for="eImg"]');
    label.classList.add('disabled');
    box.innerHTML = `<div class="ocrprog"><div class="small" id="ocrMsg">Texterkennung wird geladen …</div><div class="meter" style="margin-top:8px"><i id="ocrBar" style="width:2%"></i></div></div>`;
    try {
      const res = await OCR.readSong(files, {
        lang: Store.s.settings.ocrLang || 'eng',
        onProgress: (msg, p) => { const m = box.querySelector('#ocrMsg'), bar = box.querySelector('#ocrBar'); if (m) m.textContent = msg; if (bar) bar.style.width = Math.round(Math.max(0.02, p) * 100) + '%'; },
      });
      if (!res.text.trim()) { box.innerHTML = '<p class="small" style="color:var(--warn);margin:10px 0 0">Auf den Bildern habe ich keinen Text gefunden. Am besten klappt es mit scharfen Screenshots, auf denen nur das Lied zu sehen ist.</p>'; return; }
      const old = $('#eText').value;
      if (old.trim()) { undoText = old; $('#eUndo').classList.remove('hidden'); }
      $('#eText').value = res.text;
      // Neues Bild: Angaben vom Bild haben Vorrang vor allem, was vorher eingetragen war
      if (res.title && (!$('#eTitle').value || !existing)) $('#eTitle').value = res.title;
      if (res.artist && (!$('#eArtist').value || !existing)) $('#eArtist').value = res.artist;
      touchedCapo = touchedBpm = touchedBpb = false;
      fromImage = !!res.strum;
      if (fromImage) { rhy.touched = false; rhy.known = null; }
      preview();
      fromImage = false;
      const nCh = Object.keys(Sheet.chordCounts(parsed)).length;
      const got = [`${nCh} verschiedene Akkorde`];
      if (parsed.capo) got.push(`Capo ${parsed.capo}`);
      if (res.strum) got.push(`Strumming-Pattern${res.strum.n > 1 ? ` (${res.strum.n} Teile)` : ''}${res.strum.bpm ? ` und Tempo ${res.strum.bpm} BPM` : ''}`);
      if (res.tabs) got.push(`${res.tabs} Tab${res.tabs > 1 ? 's' : ''}`);
      const list = got.length > 1 ? got.slice(0, -1).join(', ') + ' und ' + got[got.length - 1] : got[0];
      box.innerHTML = `<div class="ocrdone small" style="margin-top:12px"><b>Fertig!</b> ${files.length > 1 ? `${files.length} Bilder zusammengesetzt. ` : ''}Erkannt: ${list}.
        Bitte kurz prüfen, ob die Akkorde über den richtigen Wörtern stehen. Zeilen, die nicht zum Lied gehören, kannst du im Textfeld einfach löschen.</div>`;
      $('#eText').scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      console.error(err);
      box.innerHTML = `<p class="small" style="color:var(--bad);margin:10px 0 0">${esc(err.message || 'Die Texterkennung hat nicht geklappt.')}</p>`;
    } finally { label.classList.remove('disabled'); }
  };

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
    Store.s.mySongs = Store.s.mySongs || [];
    if (!existing) Store.s.mySongs.unshift(song);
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
      Store.save();
      location.hash = '#/songs';
    };
  }
  // Texterkennung beim Verlassen freigeben (braucht sonst dauerhaft viel Speicher, auf dem iPhone spürbar)
  return () => { if (edMain) edMain.stop(); if (edRef) edRef.stop(); if (window.OCR) OCR.release(); };
};
