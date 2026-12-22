window.Views = window.Views || {};

function allTabs() { return TABS.concat(window.SCALES || [], Store.s.myTabs || []); }
/* Tab-Teil aus einem Lied (z. B. Intro-Riff oder Solo im Chord-Sheet): id = st_g<Nummer>_<Lied-id> */
function songTab(id) {
  const m = /^st_g(\d+)_(.+)$/.exec(id);
  const s = m && findSong(m[2]);
  const t = s && Sheet.tabGroups(s)[+m[1]];
  if (!t) return null;
  const bpb = Math.min(6, Math.max(3, s.bpb || 4));
  return { id, title: s.title + ' · ' + (t.sec || 'Tab'), artist: s.artist, bpm: s.bpm || 80, bpb, step: Tabs.autoStep(Tabs.parseAscii(t.ascii), bpb), ascii: t.ascii, song: s.id, capo: s.capo || 0,
    desc: `Aus dem Lied${s.capo ? `, mit Capo im ${s.capo}. Bund` : ''}. Passt der Rhythmus nicht, stell unten in den Tab-Einstellungen den Notenwert oder das Tempo um.` };
}
function findTab(id) { return allTabs().find(t => t.id === id) || songTab(id); }

/* Notenwert eines Schritts (= häufigster Abstand zwischen zwei Tönen der Tab) */
const TAB_STEPS = [[0.25, '1/16 (Sechzehntel)'], [0.5, '1/8 (Achtel)'], [1, '1/4 (Viertel)'], [1 / 3, 'Triolen-Achtel']];
const stepWord = v => ({ 0.25: 'Sechzehntel', 0.5: 'Achtel', 1: 'Viertel' })[v] || 'Triole';
function stepOptions(sel) {
  return TAB_STEPS.map(([v, n]) => `<option value="${v}" ${Math.abs(v - sel) < 1e-3 ? 'selected' : ''}>${n}</option>`).join('');
}

Views.picking = function (el) {
  const { esc, ICON } = UI;
  const row = t => {
    const st = (Store.s.tabs || {})[t.id];
    return `<a class="list-item" href="#/picking/${t.id}">
      <div class="cover" style="background:${t.color || ['#4f7a6a', '#5d6f8f', '#8c5a3c'][(t.level || 1) - 1]}">${esc(t.title[0])}</div>
      <div class="meta"><b>${esc(t.title)}</b><span>${esc(t.artist || 'Eigene Tab')} · ${t.bpm} BPM</span></div>
      ${st && st.best ? `<span class="badge ${st.best >= 80 ? 'easy' : 'mid'}">${st.best} %</span>` : `<span style="color:var(--muted)">${ICON.play}</span>`}</a>`;
  };
  const mine = Store.s.myTabs || [];
  el.innerHTML = `
    <div class="lesson">Bei Tabs steht jede Linie für eine Saite – <b>oben die hohe e-Saite</b>, unten die tiefe E. Die Zahl ist der Bund. Im Modus <b>„Warten“</b> hält die App an jedem Ton an, bis du ihn richtig gespielt hast. Unter <b>„Muster“</b> zerlegt die App jede Tab in Bausteine, die du einzeln üben kannst.</div>
    <h2>Übungen</h2>${TABS.filter(t => t.artist === 'Übung').map(row).join('')}
    <h2>Stücke</h2>${TABS.filter(t => t.artist !== 'Übung').map(row).join('')}
    <h2>Meine Tabs</h2>${mine.map(row).join('')}
    <a class="list-item" href="#/picking-new" style="border-style:dashed"><div class="cover" style="background:var(--card2);color:var(--accent);font-size:28px">+</div>
      <div class="meta"><b>Tab einfügen</b><span>Text-Tab einfügen und üben</span></div></a>
    <a class="list-item" href="#/songs/new" style="border-style:dashed"><div class="cover" style="background:var(--card2);color:var(--accent)">${ICON.camera}</div>
      <div class="meta"><b>Tab aus Datei oder Screenshot</b><span>PDF, Guitar Pro, MusicXML oder Bilder: die App liest die Tab aus</span></div></a>`;
};

/* ---------- Tab-Player ----------
   Modi: Mitspielen (läuft im Tempo, Mikrofon wertet), Warten auf mich (hält an jedem Ton), Anhören.
   Übungen: ganze Tab oder ein Ausschnitt (Baustein, Folge, Übergang, rechte Hand auf leeren Saiten) in Schleife,
   optional mit Tempo-Treppe (wird nach jedem sauberen Durchgang schneller bis zum Originaltempo). */
Views.pickingPlay = function (el, [id], ctx) {
  const { esc, ICON } = UI;
  let piece = findTab(id);
  if (!piece) { el.innerHTML = '<p>Nicht gefunden.</p>'; return; }
  ctx.setTitle(piece.title);
  Store.s.tabs = Store.s.tabs || {};
  const T = () => (Store.s.tabs[piece.id] = Store.s.tabs[piece.id] || { best: 0, plays: 0 });
  const isSongTab = /^st_/.test(piece.id);
  const canRep = !isSongTab && !(window.SCALES || []).some(x => x.id === piece.id);   // Tonleitern und Tab-Teile sind keine Stücke
  const editable = !!piece.ascii && !piece.shape && (piece.custom || isSongTab);
  if (isSongTab && T().set) piece = Object.assign({}, piece, T().set);
  // Einstellungen speichern: eigene Tabs direkt, Tabs aus Liedern als Überschreibung (das Lied bleibt unverändert)
  function setPiece(k, v) {
    piece = Object.assign({}, piece, { [k]: v });
    if (piece.custom) { const t = (Store.s.myTabs || []).find(x => x.id === piece.id); if (t) t[k] = v; }
    else if (isSongTab) { const t = T(); t.set = Object.assign({}, t.set, { [k]: v }); }
    Store.save();
  }
  const P = Object.assign({ mode: 'time', loop: false, sound: false, ramp: false }, JSON.parse(sessionStorage.getItem('tabOpt') || '{}'));
  delete P.tempo;
  const saveP = () => sessionStorage.setItem('tabOpt', JSON.stringify(P));

  let data, ana, bounds, fwin, PX, bpb, stepB, guess, full, sel = null, TOP = 14;
  let raf = 0, clock = null, running = false, starting = false, runId = 0, retried = false, liveTempo = null, headX = 90;
  let stats = [], lastEv = -1, lastBar = -1;
  let lines = [], inlineTxt = false, tick = null, rib = null, lyrCard = null, tapping = null, songPos = 0;   // Songtext zum Mitsingen
  const $ = q => el.querySelector(q);

  /* ---- Daten ---- */
  function prepare() {
    bpb = piece.bpb || 4;
    data = Tabs.load(piece);
    bounds = Tabs.barBounds(data, bpb);
    ana = piece.shape || data.events.length < 2 ? null : Patterns.analyze(data, bpb);
    fwin = UI.fretWindow(data.events.flatMap(e => e.notes.map(n => n.f)).concat(piece.shape ? piece.shape.map(p => p.f) : []));
    stepB = piece.ascii ? (piece.step || 0.5) : (piece.unit || 0.5);
    PX = Math.max(64, Math.ceil(28 / stepB));
    TOP = ana ? 30 : 14;
    guess = piece.ascii ? Tabs.guessStep(Tabs.parseAscii(piece.ascii, 0.5), bpb) : null;
    loadLines();
    full = { key: 'all', events: data.events, total: data.total, bars: bounds, barNo0: 0, pickup: piece.pickup || 0, labels: barLabels(0, bounds.length) };
  }
  function chordAt(i) {
    if (piece.chords) { const c = piece.chords[i - (piece.pickup ? 1 : 0)]; return c || ''; }
    const b = ana && ana.bars[i];
    return b && b.chord ? b.chord.name : '';
  }
  function barLabels(from, to) {
    if (!ana) return [];
    const out = [];
    for (let i = from; i < to; i++) {
      const b = ana.bars[i];
      if (!b) continue;
      const ch = chordAt(i);
      out.push({ x: b.b0 - bounds[from][0], bar: i, lbl: b.block ? b.block.label : '', chord: ch ? Music.displayChord(ch) : '', color: b.block ? b.block.color : -1 });
    }
    return out;
  }
  const cur = () => sel || full;
  const looping = () => !!(cur().loop || P.loop || singLoop());

  /* ---- Songtext: geladen oder eingefügt, sonst aus der Tab selbst bzw. aus dem Lied, zu dem sie gehört ---- */
  const sing = () => Object.assign({ on: true, loop: true }, T().sing);
  function setSing(k, v) { T().sing = Object.assign({}, T().sing, { [k]: v }); Store.save(); }
  function loadLines() {
    const en = Lyrics.get(piece.id);
    inlineTxt = false;
    if (en) { lines = Lyrics.timed(en, { bpm: orig(), bpb }); return; }
    lines = piece.lyr ? (typeof piece.lyr[0] === 'string' ? Lyrics.onNotes(piece.lyr, data.events) : Lyrics.atBeats(piece.lyr))
      : isSongTab ? partLines() : piece.ascii ? Lyrics.inTab(piece.ascii, data) || [] : [];
    inlineTxt = lines.length > 0;
  }
  // Tab-Teil eines Liedes: der Text, der im Lied zu diesem Teil gehört
  function partLines() {
    const s = findSong(piece.song), prefs = songPrefs(s);
    Lyrics.attach(s, prefs);
    const e = songTimeline(s, Object.assign({}, prefs, { tabs: true })).events.find(x => x.tab && songTabId(s, x.n) === piece.id);
    if (!e || !data.events.length) return [];
    const d = e.notes[0].start - data.events[0].start;
    return e.lyr.map(l => ({ x: l.x, b: l.b - d, e: l.e - d, w: l.w.map(([p, b]) => [p, b - d]) }));
  }
  const singing = () => !sel && lines.length > 0 && sing().on;
  const textEnd = () => (lines.length ? lines[lines.length - 1].e : 0);
  // Kurzes Zupfmuster, langer Text: Tab so oft wiederholen, bis der Text zu Ende ist
  const canRepeat = () => lines.length > 0 && textEnd() > data.total + bpb;
  const singLoop = () => !!tapping || (singing() && canRepeat() && sing().loop);

  /* ---- Tempo (pro Tab gespeichert) ---- */
  const orig = () => piece.bpm || 80;
  const maxBpm = () => Math.max(240, Math.round(orig() * 2.5));
  const tempo = () => Math.max(20, Math.min(maxBpm(), Math.round(T().bpm || orig())));
  function setTempo(v) {
    v = Math.max(20, Math.min(maxBpm(), Math.round(v)));
    T().bpm = v; Store.save();
    if (liveTempo) liveTempo(v);
    updTempo();
  }
  function updTempo() {
    if (!$('#bpmV')) return;
    const v = tempo();
    $('#bpmV').textContent = v;
    $('#bpmS').textContent = `${Math.round(100 * v / orig())} % vom Original (${orig()} BPM)`;
    $('#tempo').max = maxBpm(); $('#tempo').value = v;
    $('#tOrig').classList.toggle('hidden', v === orig());
  }

  /* ---- Übungen (Ausschnitte) ---- */
  function slice(x0, x1, mapNote) {
    return data.events.filter(e => e.start >= x0 - 1e-6 && e.start < x1 - 1e-6)
      .map(e => ({ start: e.start - x0, dur: Math.min(e.dur, x1 - e.start), notes: mapNote ? e.notes.map(mapNote) : e.notes }));
  }
  function makeSel(ex) {
    if (!ex || ex.kind === 'all') return null;
    if (ex.kind === 'hand') {
      const b = ana.hand.sample, x0 = bounds[b.i][0], x1 = bounds[b.i][1];
      return { key: 'hand', title: ex.title, sub: 'Leere Saiten, nur das Zupfmuster. Die linke Hand ruht.', events: slice(x0, x1, n => ({ s: n.s, f: 0, midi: Tabs.midiOf(n.s, 0) })),
        total: x1 - x0, bars: [[0, x1 - x0]], barNo0: b.i, loop: true, labels: [{ x: 0, bar: b.i, lbl: '', chord: 'leere Saiten', color: -1 }], hand: true };
    }
    const a = ex.from, z = ex.to, x0 = bounds[a][0], x1 = bounds[z][1];
    return { key: ex.key, title: ex.title, sub: ex.sub, events: slice(x0, x1), total: x1 - x0, bars: bounds.slice(a, z + 1).map(([p, q]) => [p - x0, q - x0]),
      barNo0: a, loop: true, labels: barLabels(a, z + 1) };
  }
  function exForBar(i) {
    const b = ana.bars[i];
    if (b && b.block) { const e = ana.ex.find(x => x.key === 'b:' + b.block.label); if (e) return e; }
    return { key: 'bar:' + i, kind: 'range', from: i, to: i, title: 'Takt ' + (i + 1), sub: b && b.block ? 'Baustein ' + b.block.label : '' };
  }
  function select(ex) {
    stop();
    sel = makeSel(ex);
    renderPlayer();
    const top = $('#modes').getBoundingClientRect().top + window.scrollY - 70;
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }
  const exBest = key => ((T().ex || {})[key] || {}).best || 0;
  function recordEx(key, score) {
    const t = T();
    t.ex = t.ex || {};
    const e = t.ex[key] || { best: 0 };
    if (score >= e.best) { e.best = score; e.bpm = tempo(); }
    t.ex[key] = e; Store.save();
  }

  /* ---- Darstellung ---- */
  const tabY = s => TOP + (s - 1) * 22;
  const laneH = () => TOP + 5 * 22 + 16 + (singing() ? 24 : 0);
  function laneHtml(S) {
    const copies = looping() ? 2 : 1;
    let h = [1, 2, 3, 4, 5, 6].map(s => `<div class="tstr" style="top:${tabY(s)}px"><span>${Music.stringLabel(6 - s)}</span></div>`).join('');
    h += '<div class="playhead"></div><div class="track" id="track">';
    for (let c = 0; c < copies; c++) {
      const off = c * S.total * PX;
      S.bars.forEach(([b0]) => { h += `<div class="tbar" style="left:${off + b0 * PX}px;top:${TOP}px"></div>`; });
      S.labels.forEach(l => { h += `<div class="tlab${l.color >= 0 ? ' c' + l.color : ''}" style="left:${off + l.x * PX}px">${l.lbl ? `<b>${esc(l.lbl)}</b>` : ''}${l.chord ? esc(l.chord) : ''}</div>`; });
      S.events.forEach((e, i) => e.notes.forEach(n => { h += `<div class="tn${c ? ' nx' : ''}" data-i="${i}" data-c="${c}" style="left:${off + e.start * PX}px;top:${tabY(n.s)}px">${n.f}</div>`; }));
    }
    if (copies === 1) h += `<div class="tbar" style="left:${S.total * PX}px;top:${TOP}px"></div>`;
    return h + '</div>' + (singing() ? `<div class="ltrack" id="ltrack" style="top:${TOP + 5 * 22 + 14}px"></div>` : '');
  }
  function shapeMarks() {
    return piece.shape ? piece.shape.map(p => {
      const pc = (Music.STANDARD[6 - p.s] + p.f) % 12;
      return { s: 6 - p.s, f: p.f, ghost: true, root: pc === piece.root, label: Music.pcName(pc) };
    }) : [];
  }
  const noteDot = n => ({ s: 6 - n.s, f: n.f, label: String(n.f) });

  function layout() {
    const S = cur();
    const st = T();
    el.innerHTML = `
      ${piece.desc ? `<p class="small muted" style="margin-top:0">${esc(piece.desc)}</p>` : ''}
      ${canRep ? Rep.chips('t:' + piece.id) + '<div class="spacer"></div>' : ''}
      <div class="seg" id="modes">${[['time', 'Mitspielen'], ['wait', 'Warten auf mich'], ['listen', 'Anhören']].map(([k, n]) => `<button data-m="${k}" class="${P.mode === k ? 'on' : ''}">${n}</button>`).join('')}</div>
      <div id="selBox"></div>
      <div class="card" style="padding:10px 8px 4px"><div class="fretboard" id="fb"></div></div>
      <div class="row small" style="margin:-2px 2px 6px"><span class="muted grow" id="chordLbl"></span><span class="muted" id="posLbl"></span></div>
      <div class="tablane${ana ? ' lab' : ''}" id="lane"></div>
      <div id="kar" class="hidden"></div>
      <div class="waithint hidden" id="waitHint"></div>
      ${ana && ana.useful ? flowHtml() : ''}
      <div class="row small" style="margin-top:8px"><span class="muted">Gehört:</span><b id="heard">–</b><span class="grow"></span><span class="muted" id="score"></span></div>
      <button class="btn primary block" id="go" style="margin-top:12px"></button>
      <div id="selTab"></div>
      <div class="card tempo" style="margin-top:12px">
        <div class="row"><b class="grow">Tempo</b><button class="btn small ghost hidden" id="tOrig">Zurück aufs Original</button></div>
        <div class="row" style="margin-top:6px">
          <button class="btn round" id="tMinus" aria-label="Langsamer">−</button>
          <div class="grow center"><div class="bpm"><span id="bpmV"></span> <small>BPM</small></div><div class="small muted" id="bpmS"></div></div>
          <button class="btn round" id="tPlus" aria-label="Schneller">+</button>
        </div>
        <input type="range" id="tempo" min="20" max="${maxBpm()}" step="1" value="${tempo()}" style="margin:14px 0 6px">
        <div class="setting"><div><b>Schleife</b><div class="small muted">Am Ende von vorne beginnen (Übungen laufen immer in Schleife)</div></div><label class="switch"><input type="checkbox" id="loop" ${P.loop ? 'checked' : ''}><i></i></label></div>
        <div class="setting"><div><b>Tempo steigern</b><div class="small muted">Startet bei 60 % und wird nach jedem sauberen Durchgang etwas schneller, bis zum Originaltempo</div></div><label class="switch"><input type="checkbox" id="ramp" ${P.ramp ? 'checked' : ''}><i></i></label></div>
        <div class="setting"><div><b>App spielt leise mit</b><div class="small muted">Beim Mitspielen und Warten</div></div><label class="switch"><input type="checkbox" id="snd" ${P.sound ? 'checked' : ''}><i></i></label></div>
      </div>
      ${piece.shape || piece.artist === 'Übung' || piece.instrumental ? '' : '<div class="card" id="lyrCard"></div>'}
      ${editable && guess && Math.abs(guess.step - stepB) > 1e-3 ? `<div class="card hintcard" id="stepHint"><b>Klingt die Tab zu ${guess.step < stepB ? 'langsam' : 'schnell'}?</b>
        <p class="small" style="margin:6px 0 10px">Jeder Takt dieser Tab hat <b>${guess.perBar} Schritte</b>. Bei einem ${bpb}/4-Takt ist ein Schritt dann eine <b>${stepWord(guess.step)}</b>. Gerade liest die App ihn als ${stepWord(stepB)}, also ${guess.step < stepB ? 'zu langsam' : 'zu schnell'}.</p>
        <button class="btn small primary" id="stepFix">Schritt = ${stepWord(guess.step)} einstellen</button></div>` : ''}
      ${ana && ana.useful ? musterHtml() : ''}
      ${editable ? `<details class="card" id="tSet"><summary><b>Tab-Einstellungen</b><span class="small muted">Originaltempo, Notenwert, Takt</span></summary>
        <div class="row" style="gap:10px;margin-top:10px;align-items:flex-end">
          <div class="grow"><label class="small muted">Originaltempo</label><input class="inp" id="sBpm" type="number" inputmode="numeric" min="20" max="320" value="${orig()}"></div>
          <div class="grow"><label class="small muted">Takt</label><select class="inp" id="sBpb">${[3, 4, 6].map(n => `<option value="${n}" ${n === bpb ? 'selected' : ''}>${n}/4</option>`).join('')}</select></div>
        </div>
        <label class="small muted">Ein Schritt ist</label><select class="inp" id="sStep">${stepOptions(stepB)}</select>
        <p class="small muted" style="margin:0">Ein Schritt ist der häufigste Abstand zwischen zwei Tönen in der Tab.${guess ? ` Erkannt: ${guess.perBar} Schritte pro Takt, also ${stepWord(guess.step)}.` : ''} Klingt alles doppelt so langsam wie im Lied, wähle den nächstkleineren Notenwert.</p>
      </details>` : ''}
      <h2>Ganze Tab</h2>
      <pre class="tabblock" id="ascii">${esc(Tabs.toAscii(data, bpb))}</pre>
      ${piece.custom ? `<button class="btn ghost block small" id="del" style="color:var(--bad);margin-top:8px">Tab löschen</button>` : ''}`;
    bind();
    renderPlayer();
    updTempo();
    bindLyrics();
  }

  /* ---- Karte „Songtext“ ---- */
  const barOf = b => Math.floor((b + 1e-6) / bpb) + 1;
  function bindLyrics() {
    const box = $('#lyrCard');
    if (lyrCard) lyrCard.stop();
    lyrCard = null;
    if (!box) return;
    if (inlineTxt) {
      box.innerHTML = `<div class="row"><span class="ic">${ICON.note}</span><div class="grow"><b>Songtext</b><div class="small muted">${piece.lyr ? 'Läuft beim Spielen mit, zum Mitsingen' : isSongTab ? 'Aus dem Lied übernommen' : 'Steht in der eingefügten Tab'}</div></div>
        <label class="switch"><input type="checkbox" data-f="on" ${sing().on ? 'checked' : ''}><i></i></label></div>`;
      bindSing(box);
      return;
    }
    if (isSongTab) { box.remove(); return; }   // den Text lädt man beim Lied
    lyrCard = Lyrics.card(box, {
      get: () => Lyrics.get(piece.id), set: en => Lyrics.set(piece.id, en), del: () => Lyrics.markNone(piece.id),
      none: () => Lyrics.noneFor(piece.id), markNone: () => Lyrics.markNone(piece.id),
      title: () => (piece.title === 'Meine Tab' ? '' : piece.title), artist: () => piece.artist, dur: piece.dur, auto: true,
      intro: 'Zum Mitsingen: Die App holt den Text aus einer freien Online-Datenbank und lässt ihn unter der Tab mitlaufen. Er bleibt nur auf deinem Gerät.',
      extra: singHtml, bindExtra: bindSing, onChange: () => { stop(); loadLines(); lyrCard.render(); renderPlayer(); },
    });
  }
  function singHtml(en) {
    const rep = canRepeat(), n = en.tap ? Object.keys(en.tap).length : 0;
    const est = Lyrics.tempoFrom(data.total, en.dur || 0), odd = est && bounds.length >= 24 && !n && Math.abs(est - orig()) > orig() * 0.04;
    return `<div class="setting"><div><b>Text mitlaufen lassen</b><div class="small muted">Unter der Tab, im Takt der Töne</div></div><label class="switch"><input type="checkbox" data-f="on" ${sing().on ? 'checked' : ''}><i></i></label></div>
      ${rep ? `<div class="setting"><div><b>Tab wiederholen, bis der Text zu Ende ist</b><div class="small muted">Die Tab hat ${bounds.length} Takte, das ganze Lied etwa ${barOf(textEnd())}</div></div><label class="switch"><input type="checkbox" data-f="loop" ${sing().loop ? 'checked' : ''}><i></i></label></div>` : ''}
      <div class="setting"><div><b>Gesang beginnt in Takt</b><div class="small muted">${n ? `Von dir angetippt (${n} Zeile${n > 1 ? 'n' : ''})` : Lyrics.isTimed(en) ? `Aus der Aufnahme berechnet, bei ${orig()} BPM` : 'Der Text hat keine Zeitmarken: Takt einstellen oder Zeilen antippen'}</div></div>
        <div class="row nowrap" style="gap:8px"><button class="btn small" data-a="off-" aria-label="Früher">−</button><b style="min-width:26px;text-align:center">${lines.length ? barOf(lines[0].b) : ''}</b><button class="btn small" data-a="off+" aria-label="Später">+</button></div></div>
      <p class="small muted" style="margin:10px 0 0">Passt der Text nicht zu den Tönen? Lass die App spielen und tippe am Anfang jeder Zeile. Schon zwei, drei Zeilen reichen, den Rest rechnet sie aus.</p>
      ${odd ? `<div class="card hintcard" style="margin:10px 0 0"><p class="small" style="margin:0 0 8px">Geht diese Tab über das ganze Lied? Dann wäre das Originaltempo etwa <b>${est} BPM</b> statt ${orig()} (Länge der Aufnahme: ${Math.floor(en.dur / 60)}:${String(en.dur % 60).padStart(2, '0')}).</p><button class="btn small" data-a="est">${est} BPM übernehmen</button></div>` : ''}
      <div class="row wrap" style="gap:8px;margin-top:10px"><button class="btn small" data-a="tapgo">Zeilen antippen</button>${n || en.off ? '<button class="btn small ghost" data-a="untap">Wieder automatisch</button>' : ''}</div>`;
  }
  function bindSing(box) {
    const on = (q, f) => { const b = box.querySelector(q); if (b) { if (b.type === 'checkbox') b.onchange = () => f(b.checked); else b.onclick = f; } };
    const redo = () => { stop(); loadLines(); if (lyrCard) lyrCard.render(); renderPlayer(); };
    on('[data-f="on"]', v => { setSing('on', v); redo(); });
    on('[data-f="loop"]', v => { setSing('loop', v); redo(); });
    const shift = d => () => {
      const en = Lyrics.get(piece.id);
      if (en.tap) Object.keys(en.tap).forEach(k => { en.tap[k] += d; }); else en.off = (en.off || 0) + d;
      if (Lyrics.timed(en, { bpm: orig(), bpb })[0].b < -0.01) { if (en.tap) Object.keys(en.tap).forEach(k => { en.tap[k] -= d; }); else en.off -= d; return; }
      Lyrics.set(piece.id, en); redo();
    };
    on('[data-a="off-"]', shift(-bpb)); on('[data-a="off+"]', shift(bpb));
    on('[data-a="untap"]', () => { const en = Lyrics.get(piece.id); delete en.tap; delete en.off; Lyrics.set(piece.id, en); redo(); });
    on('[data-a="est"]', () => {
      const v = Lyrics.tempoFrom(data.total, Lyrics.get(piece.id).dur), same = !T().bpm || T().bpm === orig();
      if (editable) setPiece('bpm', v);
      if (same) T().bpm = v;
      Store.save(); redo(); updTempo();
      const b = $('#sBpm'); if (b) b.value = orig();
    });
    on('[data-a="tapgo"]', startTapping);
  }
  /* Zeilen antippen: Die App spielt die Tab vor (bei kurzen Mustern in Schleife), du tippst bei jeder Zeile mit */
  function startTapping() {
    stop();
    if (sel) sel = null;
    const mode = P.mode;
    tapping = { mode };
    P.mode = 'listen';
    renderPlayer();
    const box = $('#kar');
    box.className = '';
    tapping.ui = Lyrics.tapper(box, Lyrics.get(piece.id), {
      beat: () => (running && songPos >= -0.2 ? songPos : null),
      done: t => {
        tapping = null; P.mode = mode;
        stop();
        if (t) { const en = Lyrics.get(piece.id); en.tap = t; delete en.off; Lyrics.set(piece.id, en); UI.toast('Text angepasst'); }
        loadLines(); if (lyrCard) lyrCard.render(); renderPlayer();
      },
    });
    begin();
  }

  // Ablauf: ein Feld pro Takt, kleine Lücke zwischen wiederkehrenden Teilen und ihren Wiederholungen
  function flowHtml() {
    const sep = new Set();
    ana.parts.forEach(p => {
      if (p.L < 2 && p.reps < 2) return;
      sep.add(p.start); sep.add(p.start + p.L * p.reps);
      if (p.L >= 2) for (let k = 1; k < p.reps; k++) sep.add(p.start + k * p.L);
    });
    return `<div class="flow" id="flow">${ana.bars.map((b, i) => `<button class="fchip${b.block ? ' c' + b.block.color : ''}${i && sep.has(i) ? ' sep' : ''}" data-bar="${i}" title="Takt ${i + 1}">${b.block ? esc(b.block.label) : '·'}</button>`).join('')}</div>`;
  }
  function refreshEx() { const l = $('#exList'); if (l) { l.innerHTML = exRows(); bindEx(); } }
  function musterHtml() {
    const a = ana;
    const nBase = a.base.length;
    const summary = a.used > nBase
      ? `${a.bars.length} Takte, aber nur <b>${nBase} verschiedene Bausteine</b>. Lern sie einzeln, dann erkennst du sie beim Spielen wieder: Die Buchstaben stehen oben in der Spur und im Ablauf.`
      : `${a.bars.length} Takte. ${a.hand ? 'Die Griffe wechseln, aber die rechte Hand macht immer dasselbe.' : 'Jeder Takt ist etwas anders, übe sie einzeln in der Schleife.'}`;
    let h = `<h2>Muster in dieser Tab</h2><div class="card muster"><p class="small" style="margin-top:0">${summary}</p>`;
    if (a.hand) {
      h += `<div class="mrow"><b>Rechte Hand</b><span class="small muted">${a.hand.bars.length === a.used ? 'in allen Takten gleich' : `in ${a.hand.bars.length} von ${a.used} Takten gleich`}</span></div>
        ${Patterns.handHtml(a.hand.sample, esc)}
        <p class="small muted" style="margin:4px 0 12px">p = Daumen auf der Bass-Saite${a.hand.bassMoves ? ' (welche, wechselt mit dem Griff)' : ''}, i = Zeige-, m = Mittel-, a = Ringfinger. Die Buchstaben in den Feldern sind die Saiten.</p>`;
    }
    const prog = a.prog;
    if (prog && prog.P >= 2) {
      h += `<div class="mrow"><b>Linke Hand: Akkordfolge</b><span class="small muted">${prog.reps}× hintereinander</span></div>
        <div class="prog">${prog.chords.map(c => `<button class="chip small" data-strum="${esc(c)}">${esc(Music.displayChord(c))}</button>`).join('<span class="arr">→</span>')}</div>`;
    } else if (a.distinctChords.length) {
      h += `<div class="mrow"><b>Linke Hand: Griffe</b><span class="small muted">${prog && prog.P === 1 ? 'fast im ganzen Stück' : 'in dieser Reihenfolge'}</span></div>
        <div class="prog">${a.distinctChords.slice(0, 8).map(c => `<button class="chip small" data-strum="${esc(c)}">${esc(Music.displayChord(c))}</button>`).join('')}</div>`;
    }
    const chordList = prog && prog.P >= 2 ? [...new Set(prog.chords)] : a.distinctChords.slice(0, 6);
    const dia = chordList.filter(c => getChord(c));
    if (dia.length) h += `<div class="row wrap" style="gap:6px;margin:8px 0 4px">${dia.map(c => `<div class="card" style="margin:0;padding:6px 4px">${UI.chordDiagram(c, 'small')}</div>`).join('')}</div>`;
    const pairs = [];
    if (prog && prog.P >= 2) prog.chords.forEach((c, i) => { const d = prog.chords[(i + 1) % prog.P]; if (c !== d && getChord(c) && getChord(d) && !pairs.some(p => p[0] === d && p[1] === c) && !pairs.some(p => p[0] === c && p[1] === d)) pairs.push([c, d]); });
    if (pairs.length) h += `<div class="row wrap" style="gap:6px;margin:6px 0 2px">${pairs.slice(0, 2).map(([c, d]) => `<a class="btn small ghost" href="#/practice/changes?pair=${encodeURIComponent(c)},${encodeURIComponent(d)}">${ICON.swap} Wechsel ${esc(Music.displayChord(c))} ↔ ${esc(Music.displayChord(d))}</a>`).join('')}</div>`;
    h += `<div class="mrow" style="margin-top:14px"><b>Schritt für Schritt</b><span class="small muted">antippen, dann Start</span></div><div id="exList">${exRows()}</div></div>`;
    return h;
  }
  function exRows() {
    return ana.ex.map((ex, k) => {
      const best = ex.kind === 'all' ? T().best : exBest(ex.key);
      const on = (sel ? sel.key : 'all') === ex.key;
      const col = ex.block ? ' c' + ex.block.color : '';
      return `<button class="exrow${on ? ' on' : ''}" data-ex="${esc(ex.key)}"><span class="exn${col}">${ex.block ? esc(ex.block.label) : k + 1}</span>
        <span class="grow"><b>${esc(ex.title)}</b><span class="small muted">${esc(ex.sub)}</span></span>
        ${best ? `<span class="exs${best >= 80 ? ' ok' : ''}">${best >= 80 ? '✓ ' : ''}${best} %</span>` : ''}</button>`;
    }).join('');
  }

  // Spur, Auswahl-Hinweis und Griffbrett für die aktuelle Übung zeichnen
  function renderPlayer() {
    const S = cur();
    $('#lane').innerHTML = laneHtml(S);
    $('#lane').style.height = laneH() + 'px';
    if (!tapping) {
      const k = $('#kar'), on = singing();
      k.className = on ? '' : 'hidden'; k.innerHTML = '';
      tick = on ? Lyrics.ticker(k, lines, bpb) : null;
      rib = on ? Lyrics.ribbon($('#ltrack'), lines, PX) : null;
    } else { tick = null; rib = null; }
    $('#selBox').innerHTML = sel ? `<div class="selbar"><div class="grow"><b>Übung: ${esc(sel.title)}</b><div class="small muted">${esc(sel.sub || '')}${sel.sub ? ' · ' : ''}in Schleife</div></div>
      <button class="btn small ghost nowrap" id="selX">✕ Ganzes Stück</button></div>` : '';
    $('#selTab').innerHTML = sel && S.total <= 2 * bpb + 0.01 ? `<pre class="tabblock minitab">${esc(Patterns.miniTab(S.events, 0, S.total, Math.min(stepB, ...S.events.map(e => e.dur).filter(d => d > 1e-6))))}</pre>` : '';
    const x = $('#selX'); if (x) x.onclick = () => select(null);
    // Wo kommt der gewählte Baustein überall vor?
    const pickLbl = sel && /^b:/.test(sel.key) ? sel.key.slice(2) : null;
    el.querySelectorAll('.fchip').forEach(c => c.classList.toggle('pick', !!pickLbl && c.textContent === pickLbl));
    refreshEx();
    lastEv = -1; lastBar = -1;
    const lane = $('#lane');
    headX = lane.clientWidth * 0.25;
    $('#fb').innerHTML = UI.fretboardSvg(shapeMarks().concat(S.events[0] ? S.events[0].notes.map(noteDot) : []), fwin.frets, fwin.from);
    $('#score').textContent = ''; $('#heard').textContent = '–';
    el.querySelectorAll('.fchip.now').forEach(c => c.classList.remove('now'));
    showBar(0, S);
    setGo();
    place(-0.6);
  }
  function setGo() {
    const g = $('#go');
    if (!g) return;
    g.innerHTML = starting ? 'Moment …' : running ? `${ICON.pause} Stopp` : `${ICON.play} ${P.mode === 'listen' ? 'Abspielen' : 'Start'}`;
  }
  // pos = Schlag in der Tab, song = Schlag im ganzen Lied (läuft in der Schleife weiter)
  function place(pos, song = pos) {
    const tr = $('#track');
    songPos = song;
    if (tr) tr.style.transform = `translateX(${headX - pos * PX}px)`;
    if (rib) { $('#ltrack').style.transform = `translateX(${headX - song * PX}px)`; rib.update(song); }
    if (tick) tick.update(song);
  }
  function showBar(j, S) {
    const absBar = S.barNo0 + j;
    if (absBar === lastBar) return;
    lastBar = absBar;
    const pickupBar = !sel && piece.pickup && absBar === 0;
    $('#posLbl').textContent = pickupBar ? 'Auftakt' : 'Takt ' + (absBar + (piece.pickup ? 0 : 1));
    const l = S.labels[j] || {};
    const parts = [];
    if (l.chord) parts.push('Akkord: <b style="color:var(--text)">' + esc(l.chord) + '</b>');
    if (l.lbl) parts.push('Baustein <b class="blk' + (l.color >= 0 ? ' c' + l.color : '') + '">' + esc(l.lbl) + '</b>');
    $('#chordLbl').innerHTML = parts.join(' · ');
    if (!sel) {
      const f = $('#flow');
      if (f) {
        f.querySelectorAll('.fchip.now').forEach(c => c.classList.remove('now'));
        const c = f.querySelector(`.fchip[data-bar="${absBar}"]`);
        if (c) { c.classList.add('now'); const want = c.offsetLeft - f.clientWidth / 2 + c.offsetWidth / 2; if (Math.abs(f.scrollLeft - want) > 40) f.scrollLeft = want; }
      }
    }
  }
  function barIndexAt(S, t) { let j = 0; while (j + 1 < S.bars.length && S.bars[j + 1][0] <= t + 1e-6) j++; return j; }
  function showEvent(i, S) {
    if (i === lastEv) return;
    lastEv = i;
    const e = S.events[i];
    let nx = S.events[i + 1];
    if (!nx && looping()) nx = S.events[0];
    const marks = shapeMarks().concat(nx ? nx.notes.map(n => Object.assign(noteDot(n), { color: 'var(--card2)' })) : []).concat(e.notes.map(noteDot));
    $('#fb').innerHTML = UI.fretboardSvg(marks, fwin.frets, fwin.from);
    el.querySelectorAll('.tn.now').forEach(n => n.classList.remove('now'));
    el.querySelectorAll(`.tn[data-i="${i}"][data-c="0"]`).forEach(n => n.classList.add('now'));
    showBar(barIndexAt(S, e.start), S);
  }
  function mark(i, hit) {
    if (stats[i].judged) return;
    stats[i].judged = true; stats[i].hit = hit;
    el.querySelectorAll(`.tn[data-i="${i}"][data-c="0"]`).forEach(n => { n.classList.remove('now'); n.classList.add(hit ? 'hit' : 'miss'); });
    const done = stats.filter(s => s.judged);
    $('#score').textContent = `${done.filter(s => s.hit).length} / ${done.length} Töne`;
  }
  function clearMarks() { el.querySelectorAll('.tn').forEach(n => n.classList.remove('hit', 'miss', 'now')); }
  function hint(txt) { const h = $('#waitHint'); if (!h) return; h.textContent = txt || ''; h.classList.toggle('hidden', !txt); }

  /* ---- Bedienung ---- */
  function bind() {
    el.querySelectorAll('#modes button').forEach(b => b.onclick = () => {
      stop(); P.mode = b.dataset.m; saveP();
      el.querySelectorAll('#modes button').forEach(x => x.classList.toggle('on', x === b));
      setGo();
    });
    $('#tempo').oninput = e => setTempo(+e.target.value);
    $('#tMinus').onclick = () => setTempo(tempo() - 5);
    $('#tPlus').onclick = () => setTempo(tempo() + 5);
    $('#tOrig').onclick = () => setTempo(orig());
    $('#loop').onchange = e => { P.loop = e.target.checked; saveP(); stop(); renderPlayer(); };
    $('#ramp').onchange = e => {
      P.ramp = e.target.checked; saveP();
      if (P.ramp && tempo() > orig() * 0.6) { setTempo(Math.round(orig() * 0.6)); UI.toast(`Los geht's mit ${tempo()} BPM. Nach jedem sauberen Durchgang wird es schneller.`, 3200); }
    };
    $('#snd').onchange = e => { P.sound = e.target.checked; saveP(); };
    $('#go').onclick = () => { if (running || starting) stop(); else begin(); };
    const fix = $('#stepFix');
    if (fix) fix.onclick = () => { stop(); setPiece('step', guess.step); sel = null; prepare(); layout(); UI.toast(`Ein Schritt ist jetzt eine ${stepWord(guess.step)}`); };
    const sb = $('#sBpm');
    if (sb) {
      // Übungstempo bleibt, nur der Bezug (100 %) ändert sich
      sb.onchange = () => { const v = Math.max(20, Math.min(320, Math.round(+sb.value || orig()))); sb.value = v; setPiece('bpm', v); updTempo(); if (lines.length) { stop(); loadLines(); if (lyrCard) lyrCard.render(); renderPlayer(); } };
      $('#sStep').onchange = e => { stop(); setPiece('step', +e.target.value); sel = null; prepare(); layout(); };
      $('#sBpb').onchange = e => { stop(); setPiece('bpb', +e.target.value); sel = null; prepare(); layout(); };
    }
    const f = $('#flow');
    if (f) f.querySelectorAll('.fchip').forEach(c => c.onclick = () => select(exForBar(+c.dataset.bar)));
    el.querySelectorAll('[data-strum]').forEach(b => b.onclick = () => { const c = getChord(b.dataset.strum); if (c) AudioEngine.strum(c.frets.map((fr, i) => fr < 0 ? null : Music.OPEN_STRINGS[i] + fr).filter(m => m !== null)); });
    bindEx();
    const del = $('#del');
    if (del) { let armed = false; del.onclick = () => { if (!armed) { armed = true; del.textContent = 'Wirklich löschen? Nochmal tippen'; return; } Store.s.myTabs = Store.s.myTabs.filter(t => t.id !== piece.id); delete Store.s.lyrics[piece.id]; Rep.remove('t:' + piece.id); Store.save(); location.hash = '#/picking'; }; }
  }
  function bindEx() {
    el.querySelectorAll('.exrow').forEach(b => b.onclick = () => select(ana.ex.find(x => x.key === b.dataset.ex)));
  }

  /* ---- Ablauf ---- */
  async function begin() {
    const id = ++runId;
    starting = true; setGo();
    if (P.mode !== 'listen') {
      try { await AudioEngine.startMic(); }
      catch (e) {
        if (id !== runId) return;
        UI.toast('Kein Mikrofon – ich spiele es dir vor.'); P.mode = 'listen'; saveP();
        el.querySelectorAll('#modes button').forEach(x => x.classList.toggle('on', x.dataset.m === 'listen'));
      }
    }
    if (id !== runId) return;
    const ok = await AudioEngine.ready();
    if (id !== runId) return;
    starting = false;
    if (!ok) { setGo(); UI.toast('Der Ton startet nicht. Tippe nochmal auf Start. Hilft das nicht: App schließen und neu öffnen.', 5000); return; }
    running = true; setGo();
    clearMarks(); hint(''); lastEv = -1; lastBar = -1;
    const top = $('#modes').getBoundingClientRect().top + window.scrollY - 70;
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    if (P.mode === 'wait') runWait(id); else runTime(id);
  }
  function stop() {
    runId++;
    running = false; starting = false; liveTempo = null;
    if (clock) { clock.stop(); clock = null; }
    cancelAnimationFrame(raf);
    setGo(); hint('');
  }
  function stalled() {
    const again = !retried;
    stop();
    if (again) { retried = true; UI.toast('Der Ton hing kurz – ich starte neu …', 2200); setTimeout(() => { if (!running && !starting) begin(); }, 80); }
    else UI.toast('Der Ton hängt. Tippe nochmal auf Start. Hilft das nicht: App schließen und neu öffnen.', 5000);
  }

  const capo = piece.capo || 0;   // Tabs aus Liedern mit Capo klingen höher, als die Bünde sagen
  const matches = (e, p) => Tabs.matches(e, p, capo);
  function heardLabel(p) {
    const h = $('#heard');
    if (h && p && p.freq && p.clarity > 0.82) h.textContent = Music.midiName(Math.round(69 + 12 * Math.log2(p.freq / Store.s.settings.a4)));
  }
  function playEvent(e, when = 0) { e.notes.forEach(n => AudioEngine.playMidi(n.midi + capo, when, P.mode === 'listen' ? 0.55 : 0.22)); }

  // Ende eines Durchgangs in der Schleife: werten, merken, evtl. schneller werden
  function endPass(n, S) {
    let score = 100;
    if (P.mode !== 'listen') {
      S.events.forEach((e, i) => { if (!stats[i].judged) mark(i, false); });
      score = Math.round(100 * stats.filter(s => s.hit).length / S.events.length);
    }
    if (P.mode !== 'listen') {
      $('#score').textContent = `Durchgang ${n + 1}: ${score} %`;
      if (P.mode === 'time') { if (sel) recordEx(sel.key, score); else { T().best = Math.max(T().best || 0, score); T().last = Date.now(); Rep.played('t:' + piece.id, score); Store.save(); } refreshEx(); }
      if (score >= 60 || P.mode === 'wait') Store.addXp(2);
    }
    if (P.ramp && P.mode !== 'wait' && score >= 80) {
      const v = tempo(), o = orig();
      if (v < o) {
        const nv = Math.min(o, v + Math.max(2, Math.round(o * 0.05)));
        setTempo(nv);
        UI.toast(nv >= o ? `Originaltempo erreicht: ${nv} BPM` : `Sauber! Weiter mit ${nv} BPM`, 1800);
      }
    }
  }
  function newPass(S) {
    stats = S.events.map(() => ({ hit: false, judged: false }));
    el.querySelectorAll('.tn[data-c="0"]').forEach(x => x.classList.remove('hit', 'miss', 'now'));
    lastEv = -1;
  }
  function finishRun(S) {
    stop();
    if (P.mode === 'listen') return;
    const hits = stats.filter(s => s.hit).length;
    const score = Math.round(100 * hits / S.events.length);
    const st = T();
    if (sel) { if (P.mode === 'time') recordEx(sel.key, score); }
    else { st.plays = (st.plays || 0) + 1; st.last = Date.now(); Rep.played('t:' + piece.id, P.mode === 'time' ? score : null); if (P.mode === 'time') st.best = Math.max(st.best || 0, score); Store.save(); }
    const xp = P.mode === 'wait' ? 8 + Math.round(S.events.length / 6) : 10 + Math.round(score / 4);
    Store.addXp(xp);
    refreshEx();
    UI.toast(P.mode === 'wait' ? `Geschafft! Alle ${S.events.length} Töne gefunden · +${xp} XP` : `${score} % getroffen · +${xp} XP`, 3000);
  }

  /* Mitspielen und Anhören: läuft im Tempo. Position aus der Uhr des Taktgebers (auch bei Tempowechsel genau). */
  function runTime(id) {
    const S = cur(), evs = S.events, total = S.total, loop = looping();
    const lead = bpb + (S.pickup ? bpb - S.pickup : 0);
    const barStarts = new Set(S.bars.map(([b]) => Math.round(b * 1000)));
    let bpm = tempo();
    const ticks = [];
    const ck = AudioEngine.createClock({
      bpm, beatsPerBar: bpb, clicks: false,
      onSchedule: (k, t) => {
        ticks.push({ k, t, spb: 60 / ck.bpm });
        if (ticks.length > 24) ticks.shift();
        const g = k - lead;
        if (g < 0) AudioEngine.click(t, k % bpb === 0);
        else if (loop || g < total - 1e-6) { const pos = loop ? g % total : g; AudioEngine.click(t, barStarts.has(Math.round(pos * 1000))); }
      },
    });
    clock = ck;
    liveTempo = v => { bpm = v; ck.bpm = v; };
    ck.start();
    function G(now) {
      for (let j = ticks.length - 1; j >= 0; j--) { const tk = ticks[j]; if (tk.t <= now) return tk.k - lead + Math.min(1.5, (now - tk.t) / tk.spb); }
      return -lead - Math.max(0, (ck.startTime - now) * bpm / 60);
    }
    let pass = 0, si = 0, sp = 0, next = 0, cp = 0, lastDetect = 0, lastA = -1;
    let lastMove = performance.now(), okSince = performance.now();
    stats = evs.map(() => ({ hit: false, judged: false }));
    lastEv = -1;
    (function frame(ts) {
      if (id !== runId) return;
      raf = requestAnimationFrame(frame);
      const now = ck.now(), pnow = performance.now();
      // Wachhund: Steht die Uhr des Audio-Kontexts, hängt der Ton (iPhone nach App-Wechsel) → neu starten
      if (now !== lastA) { lastA = now; lastMove = pnow; }
      else if (!document.hidden && pnow - lastMove > 900) { stalled(); return; }
      if (retried && pnow - okSince > 4000) retried = false;
      const g = G(now);
      if (!loop && g > total + 0.5) {
        if (P.mode !== 'listen') evs.forEach((e, i) => { if (!stats[i].judged) mark(i, false); });
        finishRun(S); return;
      }
      const p = loop && g >= 0 ? Math.floor(g / total) : 0;
      if (p > pass) {
        endPass(pass, S);
        // Ganzes Lied gesungen: am Ende des Durchgangs aufhören (außer die Schleife ist von Hand eingeschaltet)
        if (!P.loop && !S.loop && !tapping && singLoop() && p * total >= textEnd()) { songDone(); return; }
        pass = p; next = 0; cp = 0; newPass(S);
      }
      const pos = g - pass * total;
      place(pos, g);
      if (P.mode === 'listen' || P.sound) {
        for (let guard = 0; guard < 400; guard++) {
          if (si >= evs.length) { if (!loop) break; sp++; si = 0; }
          const gs = evs[si].start + sp * total;
          if (gs >= g + 0.4) break;
          if (gs >= g - 0.05) playEvent(evs[si], Math.max(0, (gs - g) * 60 / bpm));
          si++;
        }
      }
      while (cp + 1 < evs.length && evs[cp + 1].start <= pos + 0.05) cp++;
      if (pos >= -0.05 && evs[cp] && evs[cp].start <= pos + 0.05) showEvent(cp, S);
      else if (pos < 0) showBar(0, S);
      if (P.mode !== 'listen' && (!ts || ts - lastDetect > 30)) {
        lastDetect = ts || 0;
        const pr = AudioEngine.detectPitch();
        heardLabel(pr);
        for (let i = next; i < evs.length; i++) {
          const e = evs[i];
          if (e.start - 0.3 > pos) break;
          const win = Math.max(0.5, Math.min(e.dur + 0.15, 1.2));
          if (!stats[i].judged && matches(e, pr)) mark(i, true);
          if (!stats[i].judged && pos > e.start + win) mark(i, false);
        }
        while (next < evs.length && stats[next].judged) next++;
      }
    })();
  }

  /* Warten-Modus: hält an jedem Ton an, bis er erkannt wurde */
  function runWait(id) {
    const S = cur(), evs = S.events, total = S.total, loop = looping();
    let pos = -1, i = 0, last = 0, hold = 0, pass = 0, waitSince = performance.now();
    stats = evs.map(() => ({ hit: false, judged: false }));
    lastEv = -1;
    (function frame(ts) {
      if (id !== runId) return;
      raf = requestAnimationFrame(frame);
      const dt = last ? Math.min(0.1, (ts - last) / 1000) : 0;
      last = ts;
      const bpm = tempo();
      if (i < evs.length) {
        const target = evs[i].start;
        if (pos < target) pos = Math.min(target, pos + dt * bpm / 60);
        showEvent(i, S);
        const p = AudioEngine.detectPitch();
        heardLabel(p);
        if (pos >= target - 0.05 && matches(evs[i], p)) hold++; else hold = Math.max(0, hold - 1);
        if (hold >= 2) {
          hold = 0;
          if (P.sound) playEvent(evs[i]);
          mark(i, true);
          i++; waitSince = performance.now(); hint('');
        } else if (pos >= target - 0.05 && performance.now() - waitSince > 4000) {
          hint(`Spiel ${Tabs.noteText(evs[i])}. Die App wartet, bis sie den Ton hört.`);
        }
      } else {
        pos += dt * bpm / 60;
        if (pos > total + 0.3) {
          if (loop) {
            endPass(pass++, S);
            if (!P.loop && !S.loop && singLoop() && pass * total >= textEnd()) { songDone(); return; }
            pos = -0.3; i = 0; newPass(S); waitSince = performance.now();
          }
          else { finishRun(S); return; }
        }
      }
      place(pos, pos + pass * total);
    })();
  }
  function songDone() {
    stop();
    if (P.mode !== 'listen') { T().plays = (T().plays || 0) + 1; Store.addXp(10); }
    UI.toast(P.mode === 'listen' ? 'Lied zu Ende' : 'Ganzes Lied gespielt! +10 XP', 3000);
  }

  prepare();
  layout();
  const onResize = () => { const l = $('#lane'); if (l) headX = l.clientWidth * 0.25; };
  window.addEventListener('resize', onResize);
  return () => { stop(); if (lyrCard) lyrCard.stop(); window.removeEventListener('resize', onResize); };
};

Views.pickingNew = function (el) {
  const { esc } = UI;
  const EX = `e|-----0-----0---|-----0-----0---|
B|---1---1-----1-|---0---0-----0-|
G|-------------0-|---------0-----|
D|-2-------2-----|---------------|
A|---------------|---------------|
E|---------------|-3-------3-----|`;
  el.innerHTML = `
    <div class="lesson">Füge eine <b>Text-Tab</b> ein (6 Linien mit Zahlen, z. B. von Ultimate Guitar). Die App liest die Töne aus und berechnet den Rhythmus aus den Abständen. Wie lang ein Schritt ist, erkennt sie an den Taktstrichen (16 Schritte im Takt = Sechzehntel). Das Tempo kannst du später beim Üben frei einstellen.</div>
    <div class="row" style="gap:12px">
      <div class="grow"><label class="small muted">Titel</label><input class="inp" id="tTitle" placeholder="z. B. Mein Zupfmuster"></div>
      <div class="grow"><label class="small muted">Interpret</label><input class="inp" id="tArtist" placeholder="für den Songtext"></div>
    </div>
    <textarea class="inp" id="tText" rows="10" placeholder="${esc(EX)}" style="font-family:ui-monospace,Menlo,monospace;font-size:13px;white-space:pre;overflow-x:auto"></textarea>
    <div class="row wrap" style="margin:-4px 0 12px;gap:8px"><button class="btn small ghost" id="tPaste">Aus Zwischenablage einfügen</button><button class="btn small ghost danger hidden" id="tClear">Alles löschen</button><button class="btn small ghost hidden" id="tUndo">Rückgängig</button></div>
    <div class="row" style="gap:12px">
      <div class="grow"><label class="small muted">Originaltempo (BPM)</label><input class="inp" id="tBpm" type="number" inputmode="numeric" value="90" min="20" max="320"></div>
      <div class="grow"><label class="small muted">Takt</label><select class="inp" id="tBpb">${[3, 4, 6].map(n => `<option value="${n}" ${n === 4 ? 'selected' : ''}>${n}/4</option>`).join('')}</select></div>
    </div>
    <label class="small muted">Ein Schritt ist</label><select class="inp" id="tStep">${stepOptions(0.5)}</select>
    <div id="tPrev"></div>
    <div class="card" id="tLyr"></div>
    <button class="btn primary block" id="tSave">Speichern & üben</button>`;
  const $ = q => el.querySelector(q);
  let stepTouched = false, bpmTouched = false, undo = '';
  /* Songtext zu Titel und Interpret, läuft später unter der Tab mit */
  let lyr = null, lyrFor = '';
  const lyrCard = Lyrics.card($('#tLyr'), {
    get: () => lyr, set: en => { lyr = en; }, del: () => { lyr = null; }, title: () => $('#tTitle').value, artist: () => $('#tArtist').value, onChange: () => {},
    intro: 'Zum Mitsingen: Trag oben Titel und Interpret ein, dann holt die App den Text aus einer freien Online-Datenbank. Er bleibt nur auf deinem Gerät.',
  });
  $('#tTitle').onchange = $('#tArtist').onchange = () => {
    const k = Lyrics.key(Lyrics.cleanTitle($('#tTitle').value)) + '|' + Lyrics.key($('#tArtist').value);
    if (k === lyrFor || !Lyrics.autoOn() || !$('#tTitle').value.trim() || !Lyrics.realArtist($('#tArtist').value) || (lyr && lyr.src === 'own')) return;
    lyrFor = k; lyr = null; lyrCard.search();
  };
  function prev() {
    const txt = $('#tText').value, bpb = +$('#tBpb').value;
    $('#tClear').classList.toggle('hidden', !txt);
    // Stehen auch Akkorde mit Text darin, ist es ein ganzes Lied: dann beides zusammen übernehmen
    const song = txt.trim() ? Sheet.parse(txt) : null;
    const mixed = !!song && Sheet.tabGroups(song).length > 0 && song.sections.some(sec => sec.lines.some(l => !l.tab && l.chords.length && l.lyric.trim()));
    const g = Tabs.guessStep(Tabs.parseAscii(txt, 0.5), bpb);
    if (g && !stepTouched) $('#tStep').value = String(g.step);
    const r = Tabs.parseAscii(txt, +$('#tStep').value);
    const nb = r.events.length ? Tabs.barBounds(r, bpb).length : 0;
    // Steht der Text schon in der Tab, braucht es keinen aus dem Netz
    const inline = r.events.length ? Lyrics.inTab(txt, r) : null;
    $('#tLyr').classList.toggle('hidden', !!inline);
    $('#tPrev').innerHTML = r.events.length
      ? `<p class="small muted">${r.events.length} Töne erkannt · ${nb} Takte${g ? ` · ${g.perBar} Schritte pro Takt, also ${stepWord(g.step)}` : ''}${inline ? ` · Liedtext erkannt (${inline.length} Zeilen), er läuft beim Spielen mit` : ''}</p>`
      : (txt.trim() ? '<p class="small" style="color:var(--warn)">Noch keine Tab erkannt. Es braucht 6 Zeilen mit „|“ und „-“.</p>' : '');
    if (mixed) {
      $('#tPrev').innerHTML += `<div class="card hintcard"><b>Hier stehen auch Akkorde und Text</b><p class="small" style="margin:6px 0 10px">Als Lied gespeichert, laufen Tab-Teile und Akkorde beim Mitspielen zusammen. Hier würde nur die Tab übernommen.</p><button class="btn small primary" id="tSong">Als ganzes Lied übernehmen</button></div>`;
      $('#tSong').onclick = () => { sessionStorage.setItem('newSong', JSON.stringify({ text: txt, title: $('#tTitle').value.trim(), bpm: bpmTouched ? +$('#tBpm').value : 0 })); location.hash = '#/songs/new'; };
    }
    return r;
  }
  $('#tBpm').oninput = () => { bpmTouched = true; };
  $('#tClear').onclick = () => { undo = $('#tText').value; $('#tText').value = ''; $('#tUndo').classList.remove('hidden'); prev(); UI.toast('Text gelöscht. „Rückgängig“ holt ihn zurück.', 2600); };
  $('#tUndo').onclick = () => { $('#tText').value = undo; $('#tUndo').classList.add('hidden'); prev(); };
  $('#tPaste').onclick = async () => {
    try { const x = await navigator.clipboard.readText(); if (x) { undo = $('#tText').value; $('#tUndo').classList.toggle('hidden', !undo); $('#tText').value = x; prev(); } }
    catch (e) { UI.toast('Kein Zugriff auf die Zwischenablage – lange ins Feld drücken und „Einsetzen“ wählen', 3200); }
  };
  $('#tText').oninput = prev; $('#tBpb').onchange = prev;
  $('#tStep').onchange = () => { stepTouched = true; prev(); };
  $('#tSave').onclick = () => {
    const r = prev();
    if (!r.events.length) { UI.toast('Keine Tab erkannt'); return; }
    const t = { id: 'tab-' + Date.now().toString(36), custom: true, title: $('#tTitle').value.trim() || 'Meine Tab', artist: $('#tArtist').value.trim() || 'Eigene Tab', level: 2,
      bpm: Math.max(20, Math.min(320, +$('#tBpm').value || 90)), bpb: +$('#tBpb').value, step: +$('#tStep').value, ascii: $('#tText').value, color: '#7a5c8c' };
    Store.s.myTabs = Store.s.myTabs || [];
    Store.s.myTabs.unshift(t);
    if (lyr && !Lyrics.inTab(t.ascii, r)) Store.s.lyrics[t.id] = lyr;
    Store.save();
    location.hash = '#/picking/' + t.id;
  };
  return () => lyrCard.stop();
};
