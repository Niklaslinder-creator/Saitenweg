window.Views = window.Views || {};

function allTabs() { return TABS.concat(window.SCALES || [], Store.s.myTabs || []); }
/* Tab aus einem Lied (z. B. Intro-Riff im Chord-Sheet): id = st_<Nummer>_<Lied-id> */
function songTab(id) {
  const m = /^st_(\d+)_(.+)$/.exec(id);
  const s = m && findSong(m[2]);
  if (!s) return null;
  const list = [];
  Sheet.sectionsOf(s).forEach(sec => sec.lines.forEach(l => { if (l.tab) list.push({ tab: l.tab, sec: sec.name }); }));
  const t = list[+m[1]];
  if (!t) return null;
  return { id, title: s.title + ' · ' + (t.sec || 'Tab'), artist: s.artist, bpm: s.bpm || 80, bpb: Math.min(6, Math.max(3, s.bpb || 4)), step: 0.5, ascii: t.tab, song: s.id,
    desc: 'Aus dem Lied. Passt der Rhythmus nicht, stell das Tempo kleiner. Die Tab zeigt nur, welche Töne nacheinander kommen.' };
}
function findTab(id) { return allTabs().find(t => t.id === id) || songTab(id); }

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
    <div class="lesson">Bei Tabs steht jede Linie für eine Saite – <b>oben die hohe e-Saite</b>, unten die tiefe E. Die Zahl ist der Bund. Im Modus <b>„Warten“</b> hält die App an jedem Ton an, bis du ihn richtig gespielt hast.</div>
    <h2>Übungen</h2>${TABS.filter(t => t.artist === 'Übung').map(row).join('')}
    <h2>Stücke</h2>${TABS.filter(t => t.artist !== 'Übung').map(row).join('')}
    <h2>Meine Tabs</h2>${mine.map(row).join('')}
    <a class="list-item" href="#/picking-new" style="border-style:dashed"><div class="cover" style="background:var(--card2);color:var(--accent);font-size:28px">+</div>
      <div class="meta"><b>Tab einfügen</b><span>Text-Tab einfügen und üben</span></div></a>
    <a class="list-item" href="#/songs/new" style="border-style:dashed"><div class="cover" style="background:var(--card2);color:var(--accent)">${ICON.camera}</div>
      <div class="meta"><b>Tab aus Screenshot</b><span>Unter „Lied hinzufügen“ Screenshots auswählen, die App liest die Tab aus</span></div></a>`;
};

Views.pickingPlay = function (el, [id], ctx) {
  const { esc, ICON } = UI;
  const piece = findTab(id);
  if (!piece) { el.innerHTML = '<p>Nicht gefunden.</p>'; return; }
  ctx.setTitle(piece.title);
  const data = Tabs.load(piece);
  const { events, total, bars } = data;
  if (!events.length) { el.innerHTML = '<div class="card">In dieser Tab wurden keine Noten gefunden.</div>'; return; }
  const P = Object.assign({ mode: 'time', tempo: 100, loop: false, sound: false }, JSON.parse(sessionStorage.getItem('tabOpt') || '{}'));
  const save = () => sessionStorage.setItem('tabOpt', JSON.stringify(P));
  const bpb = piece.bpb || 4;
  const fwin = UI.fretWindow(events.flatMap(e => e.notes.map(n => n.f)).concat(piece.shape ? piece.shape.map(p => p.f) : []));
  const frets = fwin.frets;
  const PX = 64;
  let raf = 0, clock = null, running = false;
  let stats = events.map(() => ({ hit: false, judged: false }));

  function noteDot(n) { return { s: 6 - n.s, f: n.f, label: String(n.f) }; }
  // Bei Tonleitern: alle Töne der Lage blass anzeigen, Grundtöne umrandet
  const shapeMarks = piece.shape ? piece.shape.map(p => {
    const pc = (Music.STANDARD[6 - p.s] + p.f) % 12;
    return { s: 6 - p.s, f: p.f, ghost: true, root: pc === piece.root, label: Music.pcName(pc) };
  }) : [];

  function layout() {
    el.innerHTML = `
      ${piece.desc ? `<p class="small muted" style="margin-top:0">${esc(piece.desc)}</p>` : ''}
      <div class="seg" id="modes">${[['time', 'Mitspielen'], ['wait', 'Warten auf mich'], ['listen', 'Anhören']].map(([k, n]) => `<button data-m="${k}" class="${P.mode === k ? 'on' : ''}">${n}</button>`).join('')}</div>
      <div class="card" style="padding:10px 8px 4px"><div class="fretboard" id="fb">${UI.fretboardSvg(shapeMarks.concat(events[0].notes.map(noteDot)), frets, fwin.from)}</div></div>
      <div class="row small" style="margin:-2px 2px 6px"><span class="muted grow" id="chordLbl">${piece.chords ? 'Akkord: <b style="color:var(--text)">' + esc(Music.displayChord(piece.chords[0])) + '</b>' : ''}</span><span class="muted" id="posLbl">Takt 1</span></div>
      <div class="tablane" id="lane">
        ${[1, 2, 3, 4, 5, 6].map(s => `<div class="tstr" style="top:${tabY(s)}px"><span>${Music.stringLabel(6 - s)}</span></div>`).join('')}
        <div class="playhead"></div>
        <div class="track" id="track">
          ${bars.map(b => `<div class="tbar" style="left:${b * PX}px"></div>`).join('')}
          ${events.map((e, i) => e.notes.map(n => `<div class="tn" data-i="${i}" style="left:${e.start * PX}px;top:${tabY(n.s)}px">${n.f}</div>`).join('')).join('')}
        </div>
      </div>
      <div class="row small" style="margin-top:8px"><span class="muted">Gehört:</span><b id="heard">–</b><span class="grow"></span><span class="muted" id="score"></span></div>
      <button class="btn primary block" id="go" style="margin-top:12px">${ICON.play} Start</button>
      <div class="card" style="margin-top:12px">
        <div class="row"><b class="grow">Tempo</b><span id="tv">${P.tempo} % · ${Math.round(piece.bpm * P.tempo / 100)} BPM</span></div>
        <input type="range" id="tempo" min="30" max="130" step="5" value="${P.tempo}" style="margin:12px 0 4px">
        <div class="setting"><div><b>Schleife</b><div class="small muted">Am Ende von vorne beginnen</div></div><label class="switch"><input type="checkbox" id="loop" ${P.loop ? 'checked' : ''}><i></i></label></div>
        <div class="setting"><div><b>App spielt leise mit</b><div class="small muted">Beim Mitspielen und Warten</div></div><label class="switch"><input type="checkbox" id="snd" ${P.sound ? 'checked' : ''}><i></i></label></div>
      </div>
      <h2>Ganze Tab</h2>
      <pre class="tabblock" id="ascii">${esc(Tabs.toAscii(data, bpb))}</pre>
      ${piece.custom ? `<button class="btn ghost block small" id="del" style="color:var(--bad);margin-top:8px">Tab löschen</button>` : ''}`;
    el.querySelectorAll('#modes button').forEach(b => b.onclick = () => { stop(); P.mode = b.dataset.m; save(); el.querySelectorAll('#modes button').forEach(x => x.classList.toggle('on', x === b)); });
    el.querySelector('#tempo').oninput = e => { P.tempo = +e.target.value; save(); el.querySelector('#tv').textContent = `${P.tempo} % · ${Math.round(piece.bpm * P.tempo / 100)} BPM`; };
    el.querySelector('#loop').onchange = e => { P.loop = e.target.checked; save(); };
    el.querySelector('#snd').onchange = e => { P.sound = e.target.checked; save(); };
    el.querySelector('#go').onclick = () => { if (running) stop(); else begin(); };
    const del = el.querySelector('#del');
    if (del) { let armed = false; del.onclick = () => { if (!armed) { armed = true; del.textContent = 'Wirklich löschen? Nochmal tippen'; return; } Store.s.myTabs = Store.s.myTabs.filter(t => t.id !== piece.id); Store.save(); location.hash = '#/picking'; }; }
    place(-bpb);
  }
  function tabY(s) { return 14 + (s - 1) * 22; }

  function place(pos) {
    const lane = el.querySelector('#lane');
    if (!lane) return;
    const headX = lane.clientWidth * 0.25;
    el.querySelector('#track').style.transform = `translateX(${headX - pos * PX}px)`;
  }

  async function begin() {
    const needMic = P.mode !== 'listen';
    if (needMic) { try { await AudioEngine.startMic(); } catch (e) { UI.toast('Kein Mikrofon – ich spiele es dir vor.'); P.mode = 'listen'; } }
    AudioEngine.ensure();
    stats = events.map(() => ({ hit: false, judged: false }));
    el.querySelectorAll('.tn').forEach(n => n.classList.remove('hit', 'miss', 'now'));
    running = true;
    el.querySelector('#go').innerHTML = `${ICON.pause} Stopp`;
    const top = el.querySelector('#modes').getBoundingClientRect().top + window.scrollY - 70;
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    if (P.mode === 'wait') runWait(); else runTime();
  }
  function stop() {
    running = false;
    if (clock) { clock.stop(); clock = null; }
    cancelAnimationFrame(raf);
    const g = el.querySelector('#go'); if (g) g.innerHTML = `${ICON.play} Start`;
  }

  function matches(e, p) {
    if (!p || !p.freq || p.clarity < 0.82) return false;
    const m = Math.round(69 + 12 * Math.log2(p.freq / Store.s.settings.a4));
    return e.notes.some(n => m === n.midi || Math.abs(m - n.midi) === 12);
  }
  function heardLabel(p) {
    const h = el.querySelector('#heard');
    if (!h) return;
    if (p && p.freq && p.clarity > 0.82) h.textContent = Music.midiName(Math.round(69 + 12 * Math.log2(p.freq / Store.s.settings.a4)));
  }
  let lastEv = -1;
  function showEvent(i) {
    if (i === lastEv) return;
    lastEv = i;
    const e = events[i], nx = events[i + 1];
    const marks = shapeMarks.concat(nx ? nx.notes.map(n => Object.assign(noteDot(n), { color: 'var(--card2)', label: String(n.f) })) : []).concat(e.notes.map(noteDot));
    el.querySelector('#fb').innerHTML = UI.fretboardSvg(marks, frets, fwin.from);
    el.querySelectorAll('.tn.now').forEach(n => n.classList.remove('now'));
    el.querySelectorAll(`.tn[data-i="${i}"]`).forEach(n => n.classList.add('now'));
    const bar = Math.floor((e.start - (piece.pickup || 0)) / bpb + 1e-6);
    el.querySelector('#posLbl').textContent = 'Takt ' + Math.max(1, bar + 1 + (piece.pickup ? 1 : 0));
    if (piece.chords) { const c = piece.chords[Math.max(0, Math.min(piece.chords.length - 1, bar))]; el.querySelector('#chordLbl').innerHTML = 'Akkord: <b style="color:var(--text)">' + esc(Music.displayChord(c)) + '</b>'; }
  }
  function mark(i, hit) {
    if (stats[i].judged) return;
    stats[i].judged = true; stats[i].hit = hit;
    el.querySelectorAll(`.tn[data-i="${i}"]`).forEach(n => { n.classList.remove('now'); n.classList.add(hit ? 'hit' : 'miss'); });
    const done = stats.filter(s => s.judged);
    el.querySelector('#score').textContent = `${done.filter(s => s.hit).length} / ${done.length} Töne`;
  }
  function playEvent(e, when = 0) { e.notes.forEach(n => AudioEngine.playMidi(n.midi, when, P.mode === 'listen' ? 0.55 : 0.22)); }

  /* Mitspielen (läuft im Tempo) und Anhören */
  function runTime() {
    const bpm = Math.round(piece.bpm * P.tempo / 100);
    const lead = bpb + (piece.pickup ? -piece.pickup + bpb : 0);
    let next = 0;
    clock = AudioEngine.createClock({ bpm, beatsPerBar: bpb, clicks: P.mode !== 'listen' || true, onSchedule: () => {} }).start();
    const t0 = clock.startTime;
    // Noten vorausplanen (Anhören / leise mitspielen)
    let scheduled = 0;
    const startPos = -lead;
    lastEv = -1;
    let lastDetect = 0;
    (function frame(ts) {
      raf = requestAnimationFrame(frame);
      const pos = (clock.now() - t0) * bpm / 60 + startPos;
      place(pos);
      while ((P.mode === 'listen' || P.sound) && scheduled < events.length && events[scheduled].start < pos + 0.4) {
        const e = events[scheduled];
        playEvent(e, Math.max(0, (e.start - pos) * 60 / bpm));
        scheduled++;
      }
      let cur = -1;
      for (let i = next; i < events.length; i++) { if (events[i].start <= pos + 0.05) cur = i; else break; }
      if (cur >= 0) showEvent(cur);
      if (P.mode !== 'listen' && (!ts || ts - lastDetect > 30)) {
        lastDetect = ts || 0;
        const p = AudioEngine.detectPitch();
        heardLabel(p);
        for (let i = next; i < events.length; i++) {
          const e = events[i];
          if (e.start - 0.3 > pos) break;
          const win = Math.max(0.5, Math.min(e.dur + 0.15, 1.2));
          if (!stats[i].judged && matches(e, p)) mark(i, true);
          if (!stats[i].judged && pos > e.start + win) mark(i, false);
        }
        while (next < events.length && stats[next].judged) next++;
      } else if (P.mode === 'listen') {
        while (next < events.length && events[next].start + events[next].dur <= pos) next++;
      }
      if (pos > total + 0.5) {
        if (P.mode !== 'listen') events.forEach((e, i) => { if (!stats[i].judged) mark(i, false); });
        if (P.loop) { stop(); begin(); } else finish();
      }
    })();
  }

  /* Warten-Modus: hält an jedem Ton an, bis er erkannt wurde */
  function runWait() {
    const bpm = Math.round(piece.bpm * P.tempo / 100);
    let pos = -1, i = 0, last = 0, hold = 0;
    lastEv = -1;
    (function frame(ts) {
      raf = requestAnimationFrame(frame);
      const dt = last ? (ts - last) / 1000 : 0;
      last = ts;
      if (i < events.length) {
        const target = events[i].start;
        if (pos < target) pos = Math.min(target, pos + dt * bpm / 60);
        showEvent(i);
        const p = AudioEngine.detectPitch();
        heardLabel(p);
        if (pos >= target - 0.05 && matches(events[i], p)) hold++; else hold = Math.max(0, hold - 1);
        if (hold >= 2) {
          hold = 0;
          if (P.sound) playEvent(events[i]);
          mark(i, true);
          i++;
        }
      } else {
        pos += dt * bpm / 60;
        if (pos > total + 0.3) { if (P.loop) { stop(); begin(); } else finish(); }
      }
      place(pos);
    })();
  }

  function finish() {
    stop();
    if (P.mode === 'listen') return;
    const hits = stats.filter(s => s.hit).length;
    const score = Math.round(100 * hits / events.length);
    Store.s.tabs = Store.s.tabs || {};
    const st = Store.s.tabs[piece.id] || { best: 0, plays: 0 };
    st.plays++; if (P.mode === 'time') st.best = Math.max(st.best, score);
    Store.s.tabs[piece.id] = st; Store.save();
    const xp = P.mode === 'wait' ? 8 + Math.round(events.length / 6) : 10 + Math.round(score / 4);
    Store.addXp(xp);
    UI.toast(P.mode === 'wait' ? `Geschafft! Alle ${events.length} Töne gefunden · +${xp} XP` : `${score} % getroffen · +${xp} XP`, 3000);
  }

  layout();
  return stop;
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
    <div class="lesson">Füge eine <b>Text-Tab</b> ein (6 Linien mit Zahlen, z. B. von Ultimate Guitar). Die App liest die Töne aus und berechnet den Rhythmus aus den Abständen. Passt das Tempo nicht, stell unten ein, wie lang ein Schritt ist.</div>
    <label class="small muted">Titel</label><input class="inp" id="tTitle" placeholder="z. B. Mein Zupfmuster">
    <textarea class="inp" id="tText" rows="10" placeholder="${esc(EX)}" style="font-family:ui-monospace,Menlo,monospace;font-size:13px;white-space:pre;overflow-x:auto"></textarea>
    <div class="row" style="gap:12px">
      <div class="grow"><label class="small muted">Tempo (BPM)</label><input class="inp" id="tBpm" type="number" value="70" min="30" max="200"></div>
      <div class="grow"><label class="small muted">Takt</label><select class="inp" id="tBpb">${[3, 4, 6].map(n => `<option value="${n}" ${n === 4 ? 'selected' : ''}>${n}/4</option>`).join('')}</select></div>
      <div class="grow"><label class="small muted">Ein Schritt ist</label><select class="inp" id="tStep"><option value="0.25">1/16</option><option value="0.5" selected>1/8</option><option value="1">1/4</option></select></div>
    </div>
    <div id="tPrev"></div>
    <button class="btn primary block" id="tSave">Speichern & üben</button>`;
  const $ = q => el.querySelector(q);
  function prev() {
    const r = Tabs.parseAscii($('#tText').value, +$('#tStep').value);
    $('#tPrev').innerHTML = r.events.length ? `<p class="small muted">${r.events.length} Töne erkannt · ${Math.round(r.total / +$('#tBpb').value)} Takte</p>` : ($('#tText').value.trim() ? '<p class="small" style="color:var(--warn)">Noch keine Tab erkannt. Es braucht 6 Zeilen mit „|“ und „-“.</p>' : '');
    return r;
  }
  $('#tText').oninput = prev; $('#tStep').onchange = prev;
  $('#tSave').onclick = () => {
    const r = prev();
    if (!r.events.length) { UI.toast('Keine Tab erkannt'); return; }
    const t = { id: 'tab-' + Date.now().toString(36), custom: true, title: $('#tTitle').value.trim() || 'Meine Tab', artist: 'Eigene Tab', level: 2,
      bpm: +$('#tBpm').value || 70, bpb: +$('#tBpb').value, step: +$('#tStep').value, ascii: $('#tText').value, color: '#7a5c8c' };
    Store.s.myTabs = Store.s.myTabs || [];
    Store.s.myTabs.unshift(t); Store.save();
    location.hash = '#/picking/' + t.id;
  };
};
