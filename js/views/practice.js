window.Views = window.Views || {};

Views.practice = function (el) {
  const { ICON } = UI;
  const nb = Store.s.noteGame.best;
  const item = (href, ic, cls, title, sub, style = '') => `<a class="list-item" href="${href}"><div class="ic ${cls}" ${style ? `style="${style}"` : ''}>${ic}</div>
      <div class="meta"><b>${title}</b><span>${sub}</span></div></a>`;
  el.innerHTML = `
    ${Routine.html(true)}
    <h2>Akkorde & Rhythmus</h2>
    ${item('#/practice/chord-trainer', ICON.chord, 'blue', 'Akkord-Trainer', 'Akkord wird angezeigt, du greifst ihn, die App erkennt ihn')}
    ${item('#/practice/changes', ICON.swap, '', 'Akkordwechsel', 'Wie viele Wechsel schaffst du in 30 oder 60 Sekunden?')}
    ${item('#/practice/rhythm', ICON.metro, 'green', 'Rhythmus-Trainer', 'Anschlagmuster zum Klick, die App misst dein Timing')}
    <h2>Melodie, Griffbrett & Noten</h2>
    ${item('#/scales', ICON.key, 'green', 'Tonleitern & Tonfolgen', 'Dur, Moll, Pentatonik, Blues und Fingerübungen')}
    ${item('#/practice/echo', ICON.ear, '', 'Tonfolgen-Echo', 'Die App spielt vor, du spielst nach' + (Store.s.echoBest ? ` · Rekord ${Store.s.echoBest} Töne` : ''))}
    ${item('#/practice/note-finder', ICON.note, 'green', 'Noten-Finder', 'Finde Töne auf dem Griffbrett' + (nb ? ` · Rekord ${nb}` : ''))}
    ${item('#/practice/note-reading', ICON.book, 'yellow', 'Noten spielen', 'Note im Notensystem lesen und auf der Gitarre spielen')}
    ${item('#/practice/fretmap', ICON.key, 'blue', 'Griffbrett-Karte', 'Tonleitern und Akkordtöne auf dem ganzen Hals')}
    <h2>Werkzeuge</h2>
    ${item('#/practice/detect', ICON.ear, 'green', 'Was spiele ich?', 'Die App erkennt Akkorde und Töne live')}
    ${item('#/practice/record', ICON.mic, '', 'Aufnehmen & anhören', 'Nimm dich auf und hör, wie es wirklich klingt', 'color:#d9534a;background:rgba(217,83,74,.14)')}
    ${item('#/practice/metronome', ICON.metro, 'yellow', 'Metronom', 'Im Takt üben, mit Tap-Tempo')}
    ${item('#/practice/library', ICON.book, '', 'Akkord-Bibliothek', 'Alle Griffbilder zum Nachschlagen und Anhören')}
  `;
};

Views.practiceItem = function (el, [id], ctx) {
  const fn = PRACTICE[id];
  if (!fn) { el.innerHTML = '<p>Nicht gefunden.</p>'; return; }
  return fn(el, ctx);
};

const PRACTICE = {};

/* ---------- Akkord-Trainer ---------- */
PRACTICE['chord-trainer'] = function (el, ctx) {
  ctx.setTitle('Akkord-Trainer');
  let raf = 0, level = +(sessionStorage.getItem('ctLevel') || 1), current = null, holdFrames = 0, count = 0, streak = 0, locked = false;
  const fixed = ctx.query && ctx.query.chords ? ctx.query.chords.split(',').filter(c => getChord(c)) : null;
  const pool = () => fixed && fixed.length ? fixed : Object.keys(CHORDS).filter(c => CHORDS[c].level <= level && !/5$/.test(c));
  const goalChips = () => fixed ? fixed.map(c => { const h = Math.min(3, (Store.s.chords[c] || {}).hits || 0); return `<span class="chip ${h >= 3 ? 'on' : ''}">${Music.displayChord(c)} ${h >= 3 ? '✓' : h + '/3'}</span>`; }).join('') : '';

  function nextChord() {
    const all = pool();
    const p = all.length > 1 ? all.filter(c => c !== current) : all;
    // schwächere Akkorde etwas häufiger
    const weighted = [];
    p.forEach(c => { const st = Store.s.chords[c]; const rate = st && st.tries ? st.hits / st.tries : 0.5; const w = 1 + Math.round((1 - rate) * 3); for (let i = 0; i < w; i++) weighted.push(c); });
    current = Music.pick(weighted);
    holdFrames = 0; locked = false;
    el.querySelector('#ctChord').innerHTML = UI.chordDiagram(current, true);
    el.querySelector('#ctFb').innerHTML = '<span class="muted">Greif den Akkord und schlag alle Saiten an</span>';
  }

  function layout() {
    el.innerHTML = `
      ${fixed ? `<div class="lesson">Ziel: Spiele jeden Akkord <b>3× sauber</b>. Tipp: Setz die Finger, prüf jede Saite einzeln, dann alle zusammen anschlagen.</div><div class="chips" id="ctGoal" data-done="${fixed.every(c => ((Store.s.chords[c] || {}).hits || 0) >= 3) ? 1 : 0}" style="justify-content:center;margin-bottom:12px">${goalChips()}</div>`
        : `<div class="seg">${[1, 2, 3].map(l => `<button data-l="${l}" class="${l === level ? 'on' : ''}">${['Leicht', 'Mittel', 'Mit Barré'][l - 1]}</button>`).join('')}</div>`}
      <div class="card target-card" id="ctCard"><div id="ctChord"></div></div>
      <div class="meter"><i id="ctMeter"></i></div>
      <div class="feedback" id="ctFb"></div>
      <div class="row"><button class="btn ghost grow" id="ctHear">${UI.ICON.sound} Anhören</button><button class="btn grow" id="ctSkip">Überspringen</button></div>
      <div class="spacer"></div>
      <div class="row center" style="justify-content:space-around">
        <div class="stat"><b id="ctCount">0</b><span>geschafft</span></div>
        <div class="stat"><b id="ctStreak">0</b><span>in Folge</span></div>
      </div>`;
    el.querySelectorAll('.seg button').forEach(b => b.onclick = () => {
      level = +b.dataset.l; sessionStorage.setItem('ctLevel', level);
      el.querySelectorAll('.seg button').forEach(x => x.classList.toggle('on', x === b));
      nextChord();
    });
    el.querySelector('#ctHear').onclick = () => AudioEngine.strum(chordMidis(current));
    el.querySelector('#ctSkip').onclick = () => { Store.recordChord(current, false); streak = 0; el.querySelector('#ctStreak').textContent = 0; nextChord(); };
    nextChord();
    loop();
  }

  let lastT = 0;
  function loop(t = 0) {
    raf = requestAnimationFrame(loop);
    if (t - lastT < 50 || locked) return;
    lastT = t;
    const r = AudioEngine.matchChord(current);
    el.querySelector('#ctMeter').style.width = Math.max(0, (r.score - 0.4) / 0.6 * 100) + '%';
    el.querySelector('#ctMeter').style.background = r.ok ? 'var(--good)' : 'var(--warn)';
    if (r.ok) holdFrames++; else holdFrames = Math.max(0, holdFrames - 1);
    if (r.level > 0 && !r.ok && r.best && holdFrames === 0) {
      el.querySelector('#ctFb').innerHTML = `<span class="muted">Klingt eher nach <b style="color:var(--warn)">${Music.displayChord(r.best)}</b> – prüf die Finger</span>`;
    }
    if (holdFrames >= 5) {
      locked = true;
      count++; streak++;
      Store.recordChord(current, true);
      Store.addXp(3 + Math.min(streak, 5));
      UI.vibrate(40);
      el.querySelector('#ctCount').textContent = count;
      el.querySelector('#ctStreak').textContent = streak;
      el.querySelector('#ctFb').innerHTML = `<span style="color:var(--good);font-size:19px">✓ ${Music.displayChord(current)} sauber erkannt!</span>`;
      if (fixed) {
        const wasDone = el.querySelector('#ctGoal').dataset.done === '1';
        el.querySelector('#ctGoal').innerHTML = goalChips();
        const allDone = fixed.every(c => ((Store.s.chords[c] || {}).hits || 0) >= 3);
        if (allDone && !wasDone) { el.querySelector('#ctGoal').dataset.done = '1'; setTimeout(() => UI.toast('Schritt geschafft! 🎉 Weiter auf deinem Weg.', 2600), 400); }
      }
      const card = el.querySelector('#ctCard');
      card.classList.remove('flash-good'); void card.offsetWidth; card.classList.add('flash-good');
      setTimeout(nextChord, 1100);
    }
  }

  UI.micGate(el, 'Die App hört, ob dein Akkord richtig klingt. Es wird nichts aufgenommen oder gesendet.', layout);
  return () => cancelAnimationFrame(raf);
};

/* ---------- Akkordwechsel 1 Minute ---------- */
PRACTICE['changes'] = function (el, ctx) {
  ctx.setTitle('Akkordwechsel');
  const all = Object.keys(CHORDS).filter(c => !/5$/.test(c));
  let pair = ctx.query && ctx.query.pair ? ctx.query.pair.split(',') : JSON.parse(sessionStorage.getItem('chPair') || '["C","G"]');
  let raf = 0, running = false, endAt = 0, changes = 0, expect = 0, hold = 0, useMic = true, started = false;
  let dur = +(sessionStorage.getItem('chDur') || 60);

  function setup() {
    const key = pair.join('-');
    const best = Store.s.changes[key] || 0;
    el.innerHTML = `
      <div class="lesson">Die <b>„One Minute Changes“</b> sind eine der besten Übungen für Anfänger: Wechsle 60 Sekunden lang zwischen zwei Akkorden hin und her. Jeder saubere Wechsel zählt.</div>
      <div class="row" style="justify-content:center;gap:24px">
        <div>${UI.chordDiagram(pair[0])}</div><div style="font-size:28px;color:var(--muted)">⇄</div><div>${UI.chordDiagram(pair[1])}</div>
      </div>
      <h2>Akkord 1</h2><div class="chips" id="c0">${all.map(c => `<span class="chip ${c === pair[0] ? 'on' : ''}" data-c="${c}">${Music.displayChord(c)}</span>`).join('')}</div>
      <h2>Akkord 2</h2><div class="chips" id="c1">${all.map(c => `<span class="chip ${c === pair[1] ? 'on' : ''}" data-c="${c}">${Music.displayChord(c)}</span>`).join('')}</div>
      <h2>Dauer</h2>
      <div class="seg">${[30, 60].map(d => `<button data-d="${d}" class="${d === dur ? 'on' : ''}">${d} Sekunden</button>`).join('')}</div>
      <div class="setting"><div><b>Automatisch zählen (Mikrofon)</b><div class="small muted">Die App hört, wann du wechselst. Nur wenn aus: Wechsel per Tippen zählen.</div></div><label class="switch"><input type="checkbox" id="mic" checked><i></i></label></div>
      <div class="spacer"></div>
      <button class="btn primary block" id="go">Start · ${dur} Sekunden</button>
      <p class="center muted small">${best ? `Dein Rekord für ${Music.displayChord(pair[0])} ⇄ ${Music.displayChord(pair[1])}: <b style="color:var(--text)">${best}</b>` : 'Noch kein Rekord für diese Kombination'}</p>`;
    [0, 1].forEach(k => el.querySelectorAll(`#c${k} .chip`).forEach(ch => ch.onclick = () => {
      if (ch.dataset.c === pair[1 - k]) return;
      pair[k] = ch.dataset.c; sessionStorage.setItem('chPair', JSON.stringify(pair)); setup();
    }));
    el.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { dur = +b.dataset.d; sessionStorage.setItem('chDur', dur); setup(); });
    el.querySelector('#go').onclick = async () => {
      useMic = el.querySelector('#mic').checked;
      if (useMic) {
        try { await AudioEngine.startMic(); }
        catch (e) { UI.toast('Kein Mikrofon-Zugriff – erlaube das Mikrofon im Browser. Jetzt wird per Tippen gezählt.', 4000); useMic = false; }
      }
      AudioEngine.ensure();
      run();
    };
  }

  function run() {
    changes = 0; expect = 0; hold = 0; running = true; started = false;
    endAt = performance.now() + dur * 1000;
    el.innerHTML = `
      <div class="timer-big" id="tm">${dur}</div>
      <div class="row" style="justify-content:center;gap:24px;margin:8px 0">
        <div id="d0" class="card" style="margin:0;padding:8px">${UI.chordDiagram(pair[0])}</div>
        <div id="d1" class="card" style="margin:0;padding:8px;opacity:.45">${UI.chordDiagram(pair[1])}</div>
      </div>
      <div class="center"><div class="muted small">Wechsel</div><div style="font-size:64px;font-weight:800" id="cnt">0</div></div>
      ${useMic ? `<div class="meter"><i id="mt"></i></div><p class="small muted center">🎤 Die App zählt automatisch. Spiel einfach – erst ${Music.displayChord(pair[0])}, dann ${Music.displayChord(pair[1])}, immer im Wechsel.</p>` : '<button class="btn primary block" id="tap" style="padding:28px;font-size:20px">Gewechselt! (tippen)</button>'}
      <div class="spacer"></div><button class="btn ghost block" id="ab">Abbrechen</button>`;
    el.querySelector('#ab').onclick = () => { running = false; cancelAnimationFrame(raf); setup(); };
    if (!useMic) el.querySelector('#tap').onclick = () => { changes++; el.querySelector('#cnt').textContent = changes; UI.vibrate(15); };
    let lastT = 0;
    (function loop(t = 0) {
      raf = requestAnimationFrame(loop);
      const left = Math.max(0, Math.ceil((endAt - performance.now()) / 1000));
      el.querySelector('#tm').textContent = left;
      if (left <= 0) { finish(); return; }
      if (!useMic || t - lastT < 50) return;
      lastT = t;
      const target = pair[expect];
      const r = AudioEngine.matchChord(target);
      el.querySelector('#mt').style.width = Math.max(0, (r.score - 0.4) / 0.6 * 100) + '%';
      if (r.ok) hold++; else hold = 0;
      if (hold >= 3) {
        hold = 0;
        // Der allererste erkannte Akkord ist der Start, jeder weitere ist ein Wechsel
        if (started) changes++; else started = true;
        expect = 1 - expect;
        el.querySelector('#cnt').textContent = changes;
        el.querySelector('#d0').style.opacity = expect === 0 ? 1 : .45;
        el.querySelector('#d1').style.opacity = expect === 1 ? 1 : .45;
        UI.vibrate(15);
      }
    })();
  }

  function finish() {
    running = false; cancelAnimationFrame(raf);
    const key = pair.join('-');
    const perMin = Math.round(changes * 60 / dur);
    const prev = Store.s.changes[key] || 0;
    const rec = perMin > prev;
    if (rec) { Store.s.changes[key] = perMin; Store.save(); }
    Store.addXp(5 + changes);
    el.innerHTML = `<div class="card hero center fade-in" style="padding:28px 16px">
      <div class="muted">${Music.displayChord(pair[0])} ⇄ ${Music.displayChord(pair[1])}</div>
      <div style="font-size:72px;font-weight:800">${changes}</div><div class="muted">Wechsel in ${dur} Sekunden${dur !== 60 ? ` · hochgerechnet ${perMin} pro Minute` : ''}</div>
      <h2>${rec ? 'Neuer Rekord! 🏆' : prev ? `Rekord: ${prev}` : ''}</h2>
      <p class="muted small">Ziel für flüssiges Spielen: etwa 30 Wechsel pro Minute.</p>
      <div style="color:var(--accent2);font-weight:800">+${5 + changes} XP</div><div class="spacer"></div>
      <div class="row"><button class="btn ghost grow" id="back">Andere Akkorde</button><button class="btn primary grow" id="again">Nochmal</button></div></div>`;
    el.querySelector('#back').onclick = setup;
    el.querySelector('#again').onclick = run;
  }

  setup();
  return () => { running = false; cancelAnimationFrame(raf); };
};

/* ---------- Noten-Finder ---------- */
PRACTICE['note-finder'] = function (el, ctx) {
  ctx.setTitle('Noten-Finder');
  let raf = 0, mode = sessionStorage.getItem('nfMode') || 'string', target = null, hold = 0, score = 0, endAt = 0, locked = false, maxFret = +(sessionStorage.getItem('nfFret') || 5);

  const boardFrets = () => Math.max(5, maxFret);
  function newTarget() {
    const s = Math.floor(Math.random() * 6);
    const f = Math.floor(Math.random() * (maxFret + 1));
    const midi = Music.OPEN_STRINGS[s] + f;
    target = { s, f, midi, pc: midi % 12 };
    hold = 0; locked = false;
    const name = Music.pcName(target.pc);
    el.querySelector('#nfBig').textContent = name;
    el.querySelector('#nfSub').textContent = mode === 'string' ? `auf der ${Music.stringLabel(s)}-Saite (Bund 0–${maxFret})` : 'irgendwo auf dem Griffbrett';
    el.querySelector('#nfBoard').innerHTML = UI.fretboardSvg([], boardFrets());
  }

  function setup() {
    el.innerHTML = `
      <div class="lesson">Die App zeigt dir einen Ton. Finde ihn auf der Gitarre und spiel ihn an. Je schneller, desto mehr Punkte. Eine Runde dauert <b>60 Sekunden</b>.</div>
      <div class="seg"><button data-m="string" class="${mode === 'string' ? 'on' : ''}">Auf bestimmter Saite</button><button data-m="any" class="${mode === 'any' ? 'on' : ''}">Irgendwo</button></div>
      <div class="card"><div class="row"><b class="grow">Bis Bund</b><span id="fv">${maxFret}</span></div><input type="range" id="fr" min="3" max="12" value="${maxFret}" style="margin-top:12px"></div>
      <button class="btn primary block" id="go">Runde starten</button>
      <p class="center small muted">${Store.s.noteGame.best ? 'Rekord: ' + Store.s.noteGame.best + ' Punkte' : ''}</p>`;
    el.querySelectorAll('.seg button').forEach(b => b.onclick = () => { mode = b.dataset.m; sessionStorage.setItem('nfMode', mode); setup(); });
    el.querySelector('#fr').oninput = e => { maxFret = +e.target.value; sessionStorage.setItem('nfFret', maxFret); el.querySelector('#fv').textContent = maxFret; };
    el.querySelector('#go').onclick = () => UI.micGate(el, 'Damit die App hören kann, welchen Ton du spielst.', run);
  }

  function run() {
    score = 0; endAt = performance.now() + 60000;
    el.innerHTML = `
      <div class="row"><div class="stat grow"><b id="nfScore">0</b><span>Punkte</span></div><div class="timer-big" style="font-size:36px" id="nfTime">60</div></div>
      <div class="card target-card" id="nfCard"><div class="sub">Spiele</div><div class="big" id="nfBig">–</div><div class="sub" id="nfSub"></div></div>
      <div class="feedback" id="nfFb"></div>
      <div class="fretboard" id="nfBoard"></div>
      <div class="spacer"></div><div class="row"><button class="btn ghost grow" id="nfSkip">Weiter</button><button class="btn ghost grow" id="nfHelp">Zeig mir wo</button></div>`;
    el.querySelector('#nfSkip').onclick = newTarget;
    el.querySelector('#nfHelp').onclick = () => {
      const marks = [];
      for (let s = 0; s < 6; s++) for (let f = 0; f <= boardFrets(); f++) if ((Music.OPEN_STRINGS[s] + f) % 12 === target.pc && (mode === 'any' || s === target.s)) marks.push({ s, f, color: 'var(--blue)', label: Music.pcName(target.pc) });
      el.querySelector('#nfBoard').innerHTML = UI.fretboardSvg(marks, boardFrets());
    };
    newTarget();
    let lastT = 0, tStart = performance.now();
    const origNew = newTarget;
    (function loop(t = 0) {
      raf = requestAnimationFrame(loop);
      const left = Math.max(0, Math.ceil((endAt - performance.now()) / 1000));
      el.querySelector('#nfTime').textContent = left;
      if (left <= 0) return finish();
      if (t - lastT < 40 || locked) return;
      lastT = t;
      const p = AudioEngine.detectPitch();
      if (!p || !p.freq || p.clarity < 0.85) { hold = Math.max(0, hold - 1); return; }
      const m = Math.round(69 + 12 * Math.log2(p.freq / Store.s.settings.a4));
      const fb = el.querySelector('#nfFb');
      const okNote = mode === 'any' ? (m % 12 === target.pc) : (m === target.midi);
      if (okNote) hold++;
      else { hold = 0; fb.innerHTML = `<span class="muted">Gehört: <b style="color:var(--warn)">${Music.midiName(m)}</b>${mode === 'string' && m % 12 === target.pc ? ' – richtiger Ton, aber falsche Oktave/Saite' : ''}</span>`; }
      if (hold >= 4) {
        locked = true;
        const secs = (performance.now() - tStart) / 1000;
        const pts = Math.max(1, Math.round(10 - secs));
        score += pts;
        el.querySelector('#nfScore').textContent = score;
        fb.innerHTML = `<span style="color:var(--good)">✓ Richtig! +${pts}</span>`;
        const marks = [{ s: target.s, f: target.f, color: 'var(--good)', label: Music.pcName(target.pc) }];
        el.querySelector('#nfBoard').innerHTML = UI.fretboardSvg(mode === 'string' ? marks : [], boardFrets());
        const card = el.querySelector('#nfCard'); card.classList.remove('flash-good'); void card.offsetWidth; card.classList.add('flash-good');
        UI.vibrate(30);
        setTimeout(() => { tStart = performance.now(); fb.innerHTML = ''; origNew(); }, 900);
      }
    })();
  }

  function finish() {
    cancelAnimationFrame(raf);
    const rec = score > Store.s.noteGame.best;
    if (rec) { Store.s.noteGame.best = score; Store.save(); }
    const xp = 5 + Math.round(score / 2);
    Store.addXp(xp);
    el.innerHTML = `<div class="card hero center fade-in" style="padding:28px 16px">
      <div style="font-size:72px;font-weight:800">${score}</div><div class="muted">Punkte</div>
      <h2>${rec ? 'Neuer Rekord! 🏆' : 'Gut gemacht!'}</h2>
      <div style="color:var(--accent2);font-weight:800">+${xp} XP</div><div class="spacer"></div>
      <div class="row"><button class="btn ghost grow" id="back">Einstellungen</button><button class="btn primary grow" id="again">Nochmal</button></div></div>`;
    el.querySelector('#back').onclick = setup;
    el.querySelector('#again').onclick = run;
  }

  setup();
  return () => cancelAnimationFrame(raf);
};

/* ---------- Metronom ---------- */
PRACTICE['metronome'] = function (el, ctx) {
  ctx.setTitle('Metronom');
  let bpm = +(sessionStorage.getItem('mBpm') || 80), bpb = 4, clock = null, taps = [];
  function render() {
    el.innerHTML = `
      <div class="metro-pend"><div class="arm" id="arm"></div></div>
      <div class="beat-dots" id="dots">${Array.from({ length: bpb }, (_, i) => `<i class="${i === 0 ? 'first' : ''}"></i>`).join('')}</div>
      <div class="metro-bpm" id="bpm">${bpm}</div><div class="center muted">BPM · ${tempoName(bpm)}</div>
      <div class="spacer"></div>
      <div class="row"><button class="btn" id="m5">−5</button><button class="btn" id="m1">−1</button><input class="grow" type="range" id="rng" min="40" max="220" value="${bpm}"><button class="btn" id="p1">+1</button><button class="btn" id="p5">+5</button></div>
      <div class="spacer"></div>
      <div class="seg">${[2, 3, 4, 6].map(n => `<button data-b="${n}" class="${n === bpb ? 'on' : ''}">${n}/4</button>`).join('')}</div>
      <div class="row"><button class="btn ghost grow" id="tap">Tap-Tempo</button><button class="btn primary grow" id="go">${clock ? 'Stopp' : 'Start'}</button></div>`;
    const set = v => { bpm = Math.max(40, Math.min(220, v)); sessionStorage.setItem('mBpm', bpm); if (clock) clock.bpm = bpm; el.querySelector('#bpm').textContent = bpm; el.querySelector('#rng').value = bpm; el.querySelector('.metro-bpm + div').textContent = 'BPM · ' + tempoName(bpm); };
    el.querySelector('#m5').onclick = () => set(bpm - 5);
    el.querySelector('#m1').onclick = () => set(bpm - 1);
    el.querySelector('#p1').onclick = () => set(bpm + 1);
    el.querySelector('#p5').onclick = () => set(bpm + 5);
    el.querySelector('#rng').oninput = e => set(+e.target.value);
    el.querySelectorAll('.seg button').forEach(b => b.onclick = () => { bpb = +b.dataset.b; const was = !!clock; stop(); render(); if (was) start(); });
    el.querySelector('#tap').onclick = () => {
      const now = performance.now();
      taps = taps.filter(t => now - t < 3000); taps.push(now);
      if (taps.length >= 2) { const iv = (taps[taps.length - 1] - taps[0]) / (taps.length - 1); set(Math.round(60000 / iv)); }
    };
    el.querySelector('#go').onclick = () => { if (clock) { stop(); render(); } else { start(); el.querySelector('#go').textContent = 'Stopp'; } };
  }
  function start() {
    const prev = Store.s.settings.clickSound; Store.s.settings.clickSound = true;
    let practicedBeats = 0;
    clock = AudioEngine.createClock({ bpm, beatsPerBar: bpb, onBeat: b => {
      el.querySelectorAll('#dots i').forEach((d, i) => d.classList.toggle('on', i === b % bpb));
      const arm = el.querySelector('#arm'); if (arm) arm.style.transform = `rotate(${b % 2 ? 25 : -25}deg)`;
      if (++practicedBeats % (bpm * 2) === 0) Store.addXp(5); // ca. alle 2 Minuten
    } }).start();
    clock._restore = prev;
  }
  function stop() { if (clock) { clock.stop(); Store.s.settings.clickSound = clock._restore; clock = null; } }
  function tempoName(b) { return b < 60 ? 'Largo' : b < 76 ? 'Adagio' : b < 108 ? 'Andante/Moderato' : b < 140 ? 'Allegro' : 'Presto'; }
  AudioEngine.ensure();
  render();
  return stop;
};

/* ---------- Akkord-Bibliothek ---------- */
PRACTICE['library'] = function (el, ctx) {
  ctx.setTitle('Akkord-Bibliothek');
  const groups = { 1: 'Grundakkorde', 2: 'Septakkorde & Farben', 3: 'Barré-Akkorde' };
  el.innerHTML = Object.entries(groups).map(([lv, name]) => `<h2>${name}</h2>
    <div class="row wrap" style="gap:10px;justify-content:flex-start">${Object.keys(CHORDS).filter(c => CHORDS[c].level == lv).map(c =>
      `<button class="card" data-c="${c}" style="margin:0;padding:8px 4px;cursor:pointer">${UI.chordDiagram(c)}</button>`).join('')}</div>`).join('') +
    '<p class="small muted center">Tippen zum Anhören. Zahlen = Finger (1 Zeige- bis 4 kleiner Finger), × = nicht anschlagen, ○ = leere Saite.</p>';
  el.querySelectorAll('[data-c]').forEach(b => b.onclick = () => AudioEngine.strum(chordMidis(b.dataset.c)));
};

/* ---------- Noten spielen (Notenlesen mit Mikrofon) ---------- */
PRACTICE['note-reading'] = function (el, ctx) {
  ctx.setTitle('Noten spielen');
  const RANGES = [
    { name: 'Im System', lo: Notation.diaOf('E', 4), hi: Notation.diaOf('F', 5) },
    { name: 'Mit Hilfslinien', lo: Notation.diaOf('C', 4), hi: Notation.diaOf('A', 5) },
    { name: 'Ganzer Bereich', lo: Notation.diaOf('E', 3), hi: Notation.diaOf('C', 6) },
  ];
  let lv = +(sessionStorage.getItem('nrLv') || 0), raf = 0, target = null, hold = 0, score = 0, streak = 0, endAt = 0, locked = false, tStart = 0;

  function setup() {
    el.innerHTML = `
      <div class="lesson">Die App zeigt dir eine Note. Spiel sie auf der Gitarre – in der richtigen Oktave. Merke: Gitarrennoten klingen eine Oktave tiefer als notiert. Eine Runde dauert <b>60 Sekunden</b>.</div>
      <div class="seg">${RANGES.map((r, i) => `<button data-l="${i}" class="${i === lv ? 'on' : ''}">${r.name}</button>`).join('')}</div>
      <div class="staffbox card">${Notation.staff([{ dia: RANGES[lv].lo }, { dia: RANGES[lv].hi }])}</div>
      <p class="small muted center">Tonumfang: ${Notation.letterName(RANGES[lv].lo)} bis ${Notation.letterName(RANGES[lv].hi)}</p>
      <button class="btn primary block" id="go">Runde starten</button>
      <p class="center small muted">${Store.s.noteRead ? 'Rekord: ' + Store.s.noteRead + ' Punkte' : ''}</p>`;
    el.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { lv = +b.dataset.l; sessionStorage.setItem('nrLv', lv); setup(); });
    el.querySelector('#go').onclick = () => UI.micGate(el, 'Damit die App hören kann, welchen Ton du spielst.', run);
  }
  function newTarget() {
    const r = RANGES[lv];
    let dia;
    do { dia = r.lo + Math.floor(Math.random() * (r.hi - r.lo + 1)); } while (target && dia === target.dia);
    target = { dia, midi: Notation.soundingMidi(dia) + Music.tuningShift() };
    hold = 0; locked = false; tStart = performance.now();
    el.querySelector('#nrStaff').innerHTML = Notation.staff([{ dia }]);
    el.querySelector('#nrBoard').innerHTML = '';
    el.querySelector('#nrFb').innerHTML = '';
  }
  function run() {
    score = 0; streak = 0; endAt = performance.now() + 60000;
    el.innerHTML = `
      <div class="row"><div class="stat grow"><b id="nrScore">0</b><span>Punkte</span></div><div class="timer-big" style="font-size:36px" id="nrTime">60</div></div>
      <div class="card staffbox" id="nrCard"><div id="nrStaff"></div></div>
      <div class="feedback" id="nrFb"></div>
      <div class="fretboard" id="nrBoard"></div>
      <div class="spacer"></div>
      <div class="row"><button class="btn ghost grow" id="nrSkip">Weiter</button><button class="btn ghost grow" id="nrHelp">Zeig mir wo</button><button class="btn ghost" id="nrHear">${UI.ICON.sound}</button></div>`;
    el.querySelector('#nrSkip').onclick = () => { streak = 0; newTarget(); };
    el.querySelector('#nrHear').onclick = () => AudioEngine.playMidi(target.midi);
    el.querySelector('#nrHelp').onclick = () => {
      const pos = Notation.positions(Notation.soundingMidi(target.dia), 12);
      const w = UI.fretWindow(pos.map(p => p.f).filter(f => f <= 9).length ? pos.map(p => p.f).filter(f => f <= 9) : pos.map(p => p.f));
      el.querySelector('#nrBoard').innerHTML = UI.fretboardSvg(pos.map(p => ({ s: 6 - p.s, f: p.f, color: 'var(--blue)', label: Notation.letterName(target.dia) })), w.frets, w.from);
      streak = 0;
    };
    newTarget();
    let lastT = 0;
    (function loop(t = 0) {
      raf = requestAnimationFrame(loop);
      const left = Math.max(0, Math.ceil((endAt - performance.now()) / 1000));
      el.querySelector('#nrTime').textContent = left;
      if (left <= 0) return finish();
      if (t - lastT < 40 || locked) return;
      lastT = t;
      const p = AudioEngine.detectPitch();
      if (!p || !p.freq || p.clarity < 0.85) { hold = Math.max(0, hold - 1); return; }
      const m = Math.round(69 + 12 * Math.log2(p.freq / Store.s.settings.a4));
      const fb = el.querySelector('#nrFb');
      if (m === target.midi) hold++;
      else { hold = 0; fb.innerHTML = `<span class="muted">Gehört: <b style="color:var(--warn)">${Music.midiName(m)}</b>${(m - target.midi) % 12 === 0 ? ' – richtiger Ton, aber falsche Oktave' : ''}</span>`; }
      if (hold >= 4) {
        locked = true; streak++;
        const secs = (performance.now() - tStart) / 1000;
        const pts = Math.max(1, Math.round(10 - secs)) + Math.min(5, streak - 1);
        score += pts;
        el.querySelector('#nrScore').textContent = score;
        fb.innerHTML = `<span style="color:var(--good)">✓ ${Notation.letterName(target.dia)} – richtig! +${pts}</span>`;
        el.querySelector('#nrStaff').innerHTML = Notation.staff([{ dia: target.dia, cls: 'st-good' }]);
        const card = el.querySelector('#nrCard'); card.classList.remove('flash-good'); void card.offsetWidth; card.classList.add('flash-good');
        UI.vibrate(30);
        setTimeout(newTarget, 800);
      }
    })();
  }
  function finish() {
    cancelAnimationFrame(raf);
    const rec = score > (Store.s.noteRead || 0);
    if (rec) { Store.s.noteRead = score; Store.save(); }
    const xp = 5 + Math.round(score / 2);
    Store.addXp(xp);
    el.innerHTML = `<div class="card hero center fade-in" style="padding:28px 16px">
      <div style="font-size:72px;font-weight:700;font-family:var(--serif)">${score}</div><div class="muted">Punkte</div>
      <h2>${rec ? 'Neuer Rekord! 🏆' : 'Gut gelesen!'}</h2>
      <div style="color:var(--accent);font-weight:800">+${xp} XP</div><div class="spacer"></div>
      <div class="row"><button class="btn ghost grow" id="back">Bereich wählen</button><button class="btn primary grow" id="again">Nochmal</button></div></div>`;
    el.querySelector('#back').onclick = setup;
    el.querySelector('#again').onclick = run;
  }
  setup();
  return () => cancelAnimationFrame(raf);
};
