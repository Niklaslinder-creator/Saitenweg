window.Views = window.Views || {};

/* ---------- Schwere Stelle üben ----------
   Ein kurzer Ausschnitt aus einem Akkord-Lied läuft in Schleife. Nach jedem sauberen Durchgang wird er etwas schneller,
   bis das Originaltempo erreicht ist. Aufruf: ?t=C>F (gemerkte schwere Stelle) oder ?from=12 (selbst gewählt). */
Views.songDrill = function (el, [id], ctx) {
  const { esc, ICON } = UI;
  const s = findSong(id);
  if (!s) { el.innerHTML = '<p>Lied nicht gefunden.</p>'; return; }
  ctx.setTitle('Stelle üben');
  const prefs = songPrefs(s), bpb = s.bpb || 4, capo = prefs.v.capo || 0, orig = s.bpm || 90;
  const map = Sheet.mapper(s, prefs.v);
  Lyrics.attach(s, prefs);
  const { events, flat } = songTimeline(s, prefs);
  const rhythm = currentRhythm(s, prefs);
  const strums = Strum.track(events, sec => Strum.partFor(rhythm, sec, bpb), bpb); // Takt für Takt, was geschlagen wird
  const L = Strum.ticks(rhythm, bpb); // Ticks pro Schlag
  const P = Object.assign({ ramp: true, accomp: prefs.accomp }, JSON.parse(sessionStorage.getItem('drillOpt') || '{}'));
  const saveP = () => sessionStorage.setItem('drillOpt', JSON.stringify(P));
  const isChord = i => !!events[i] && !events[i].tab;
  const $ = q => el.querySelector(q);

  /* ---- Welcher Ausschnitt? ---- */
  const q = ctx.query || {};
  const spots = Spots.list(events, s.id, bpb);
  const at = q.t ? events.findIndex((e, i) => Spots.change(events, i) === q.t) : -1;
  let win = null, tag = '';
  if (at > 0) { win = Spots.around(events, at, bpb); tag = q.t; }
  else if (q.from === undefined && spots.length) { win = { a: spots[0].a, b: spots[0].b }; tag = spots[0].key; }
  else {
    // Selbst gewählt: vier Takte ab dem Teil, der im Lied markiert ist (Tab-Teile haben ihren eigenen Übe-Modus)
    let a = events.findIndex((e, i) => i >= (+q.from || 0) && !e.tab);
    if (a < 0) a = events.findIndex(e => !e.tab);
    if (a >= 0) { let b = a; while (isChord(b + 1) && events[b + 1].start + events[b + 1].beats - events[a].start <= 4 * bpb + 1e-6) b++; if (b === a && isChord(b + 1)) b++; win = { a, b }; }
  }
  if (!win || win.a === win.b) { el.innerHTML = '<div class="card center"><p>Dieses Lied hat keine Akkordwechsel zum Üben.</p></div>'; return; }

  const keys = () => Spots.keysIn(events, win.a, win.b);
  const bestT = () => { const r = Spots.of(s.id), k = tag && keys().includes(tag) ? [tag] : keys(); return k.length ? Math.min(...k.map(x => (r[x] || {}).t || 0)) : 0; };
  const startPct = () => { const t = bestT(); return t ? Math.max(50, Math.min(100, t - 5)) : Math.max(40, Math.min(70, prefs.tempo)); };
  let pct = Math.round(startPct() / 5) * 5;
  let clock = null, raf = 0, running = false, starting = false, runId = 0, retried = false, useMic = false;
  let stats = [], log = [], clean = 0, bad = 0, wins = 0;
  const bpmOf = p => Math.round(orig * p / 100);

  /* ---- Oberfläche ---- */
  const list = () => events.slice(win.a, win.b + 1);
  const total = () => events[win.b].start + events[win.b].beats - events[win.a].start;
  const bars = () => { const n = total() / bpb; return `${String(Math.round(n * 10) / 10).replace('.', ',')} ${n === 1 ? 'Takt' : 'Takte'}`; };
  const title = () => tag && keys().includes(tag) ? Spots.label(tag) : list().map(e => Music.displayChord(e.chord)).filter((c, i, a) => c !== a[i - 1]).slice(0, 4).join(' → ') + (win.b - win.a > 3 ? ' …' : '');

  function render() {
    stop();
    const others = spots.filter(x => !(tag && x.inside.includes(tag)));
    el.innerHTML = `
      <div class="drillhead"><h2 id="dTitle"></h2><p class="small muted" id="dSub"></p></div>
      <div class="player-chord"><div id="cur"></div><div class="player-next"><div class="small muted center">Danach</div><div id="nxt"></div></div></div>
      <div class="dgrid" id="grid"></div>
      <div class="lyric2 dlyr" id="lyr"></div>
      <div id="patMini" class="patmini"></div>
      <div class="row small" style="margin-top:10px"><span class="muted">Erkannt:</span><b id="heard">–</b><span class="grow"></span><span class="muted" id="score"></span></div>
      <div class="dlog" id="log" aria-hidden="true"></div>
      <p class="dmsg" id="msg" role="status"></p>
      <button class="btn primary block" id="go"></button>
      <div class="card tempo" style="margin-top:14px">
        <div class="row"><b class="grow">Tempo</b><span class="muted small">Original: ${orig} BPM</span></div>
        <div class="row" style="margin-top:8px;justify-content:center;gap:18px">
          <button class="btn round" id="tMinus" aria-label="Langsamer">−</button>
          <div class="center" style="min-width:110px"><div class="bpm" id="tv"></div><div class="small muted" id="tp"></div></div>
          <button class="btn round" id="tPlus" aria-label="Schneller">+</button></div>
        <div class="setting" style="margin-top:6px"><div><b>Von allein schneller</b><div class="small muted">${prefs.mic ? 'Nach jedem sauberen Durchgang 5 % mehr, klappt es zweimal nicht, wieder etwas langsamer' : 'Alle zwei Durchgänge 5 % mehr'}</div></div><label class="switch"><input type="checkbox" id="ramp" ${P.ramp ? 'checked' : ''}><i></i></label></div>
        <div class="setting"><div><b>Begleitung</b><div class="small muted">App spielt das Anschlagmuster mit</div></div><label class="switch"><input type="checkbox" id="acc" ${P.accomp ? 'checked' : ''}><i></i></label></div>
      </div>
      <div class="card">
        <b>Ausschnitt</b>
        <div class="row" style="margin-top:10px"><span class="grow">Anfang</span><button class="btn small" data-w="a-">← früher</button><button class="btn small" data-w="a+">später →</button></div>
        <div class="row" style="margin-top:8px"><span class="grow">Ende</span><button class="btn small" data-w="b-">← früher</button><button class="btn small" data-w="b+">später →</button></div>
      </div>
      ${others.length ? `<h2>Weitere schwere Stellen</h2>${others.slice(0, 4).map(x => Spots.row(s.id, x, x.sec || 'Akkordwechsel')).join('')}` : ''}
      <a class="btn ghost block" href="#/songs/${s.id}/play">Ganzes Lied spielen</a>`;
    $('#go').onclick = () => { if (running || starting) { stop(); idle(); } else begin(); };
    $('#tMinus').onclick = () => setPct(pct - 5);
    $('#tPlus').onclick = () => setPct(pct + 5);
    $('#ramp').onchange = e => { P.ramp = e.target.checked; saveP(); };
    $('#acc').onchange = e => { P.accomp = e.target.checked; saveP(); };
    el.querySelectorAll('[data-w]').forEach(b => b.onclick = () => {
      const [k, d] = b.dataset.w, w = Object.assign({}, win);
      w[k] += d === '+' ? 1 : -1;
      if (w.a >= w.b || !isChord(w.a) || !isChord(w.b)) return;
      stop(); win = w; reset(); draw();
    });
    draw();
  }
  function reset() { log = []; clean = bad = wins = 0; }
  function draw() {
    const l = list(), n = total(), row = Math.min(n, 4 * bpb), sec = events[win.a].sec;
    $('#dTitle').textContent = title();
    $('#dSub').textContent = [s.title, sec, bars()].filter(Boolean).join(' · ');
    $('#grid').innerHTML = l.map((e, i) => `<div class="dcell" style="flex-basis:calc(${100 * Math.min(1, e.beats / row)}% - 6px)" data-i="${i}"><i></i><span>${esc(Music.displayChord(e.chord))}</span></div>`).join('');
    el.querySelectorAll('[data-w]').forEach(b => {
      const [k, d] = b.dataset.w, w = Object.assign({}, win);
      w[k] += d === '+' ? 1 : -1;
      b.disabled = w.a >= w.b || !isChord(w.a) || !isChord(w.b);
    });
    $('#score').textContent = '';
    drawLog(); showTempo(); idle();
  }
  function idle() {
    el.querySelectorAll('.dcell').forEach(c => { c.classList.remove('now', 'hit', 'miss'); c.firstChild.style.width = '0'; });
    showEvent(0);
    $('#heard').textContent = '–';
    setGo();
  }
  function setGo() { const b = $('#go'); if (b) b.innerHTML = running || starting ? `${ICON.pause} Stopp` : `${ICON.play} ${log.length ? 'Weiter üben' : 'Start'}`; }
  function showTempo() { $('#tv').innerHTML = bpmOf(pct) + ' <small>BPM</small>'; $('#tp').textContent = pct + ' % vom Original'; }
  function setPct(v) {
    pct = Math.max(40, Math.min(120, v));
    clean = bad = 0;
    if (clock) clock.bpm = bpmOf(pct);
    showTempo();
  }
  const say = (txt, cls = '') => { const m = $('#msg'); m.textContent = txt; m.className = 'dmsg ' + cls; };
  function drawLog() { $('#log').innerHTML = log.slice(-12).map(x => `<i class="${x >= 0.8 ? 'hit' : x >= 0.5 ? 'mid' : 'miss'}"></i>`).join(''); }

  let shownPat = null, cells = [];
  function showPattern(beat) {
    const { k, cell } = Strum.barAt(strums, beat), h = Strum.barHtml(strums, k, bpb);
    if (h !== shownPat || !$('#patMini').firstChild) { shownPat = h; $('#patMini').innerHTML = h; cells = $('#patMini').querySelectorAll('.strum:first-child .sc'); }
    return cell;
  }
  function showEvent(i) {
    const l = list(), e = l[i], nx = l[(i + 1) % l.length];
    $('#cur').innerHTML = UI.chordDiagram(e.chord, true);
    $('#nxt').innerHTML = UI.chordDiagram(nx.chord);
    $('#lyr').innerHTML = Sheet.lineHtml(flat[e.li].line, map, 'd' + e.li);
    const cc = $(`#lyr .cc[data-k="${e.k}"]`);
    if (cc) cc.classList.add('now');
    showPattern(e.start);
  }

  /* ---- Ablauf ---- */
  async function begin() {
    const my = ++runId;
    starting = true; setGo(); say('');
    useMic = prefs.mic;
    if (useMic) {
      try { await AudioEngine.startMic(); }
      catch (e) { useMic = false; if (my === runId) UI.toast('Kein Mikrofon – die Stelle läuft ohne Wertung.', 3000); }
    }
    if (my !== runId) return;
    const ok = await AudioEngine.ready();
    if (my !== runId) return;
    starting = false;
    if (!ok) { setGo(); UI.toast('Der Ton startet nicht. Tippe nochmal auf Start. Hilft das nicht: App schließen und neu öffnen.', 5000); return; }
    running = true; setGo();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    run(my);
  }
  function stop() {
    runId++;
    running = starting = false;
    if (clock) { clock.stop(); clock = null; }
    cancelAnimationFrame(raf);
    document.querySelectorAll('.count-in').forEach(n => n.remove());
    setGo();
  }

  function run(my) {
    const l = list(), base = events[win.a].start, N = Math.round(total() * L), ci = Strum.countIn(bpmOf(pct), bpb), lead = ci.beats * L;
    const starts = l.map(e => e.start - base);
    const idxAt = pos => { let i = 0; while (i + 1 < l.length && starts[i + 1] <= pos + 1e-6) i++; return i; };
    const grid = el.querySelectorAll('.dcell'), ticks = [];
    const countEl = document.createElement('div');
    countEl.className = 'count-in'; countEl.style.display = 'none';
    document.body.appendChild(countEl);
    const ck = clock = AudioEngine.createClock({
      bpm: bpmOf(pct), beatsPerBar: bpb, subdiv: L, clicks: false,   // Klick selbst gesetzt, die Stelle kann mitten im Takt enden
      onSchedule: (k, t) => {
        ticks.push({ k, t, spt: 60 / ck.bpm / L });
        if (ticks.length > 40) ticks.shift();
        const every = L * Strum.clickEvery(ck.bpm, bpb);
        if (k < lead) { if (k % L === 0 && ci.label(k / L)) AudioEngine.click(t, (k / L) % bpb === 0); return; }
        const p = (k - lead) % N;
        if (p % every === 0) AudioEngine.click(t, (p / L) % bpb === 0);
        if (!P.accomp) return;
        const e = l[idxAt(p / L)], { bar, i } = Strum.barAt(strums, base + p / L);
        if (i >= 0) Strum.play(bar.p[i], chordMidis(Strum.chordAt(events, e, bar, i)).map(m => m + capo), t, 0.32, /[Bb]/.test(bar.p));
      },
      onBeat: k => {
        if (my !== runId) return;
        if (k < lead) { const n = k % L === 0 && ci.label(k / L); if (n) { countEl.textContent = n; countEl.style.display = 'grid'; } }
        else countEl.style.display = 'none';
        const cell = showPattern(k < lead ? base + (k % (bpb * L)) / L : base + ((k - lead) % N) / L);
        cells.forEach((c, i) => c.classList.toggle('on', i === cell));
      },
    });
    ck.start();
    // Position in Ticks seit dem Einsatz, auch bei Tempowechsel genau
    const G = now => { for (let j = ticks.length - 1; j >= 0; j--) if (ticks[j].t <= now) return ticks[j].k - lead + Math.min(1.5, (now - ticks[j].t) / ticks[j].spt); return -lead; };

    let pass = 0, last = -1, lastA = -1, lastMove = performance.now();
    const fresh = () => { stats = l.map(() => ({ frames: 0, good: 0 })); grid.forEach(c => c.classList.remove('hit', 'miss', 'now')); last = -1; };
    fresh();
    showEvent(0);
    (function frame() {
      if (my !== runId) return;
      raf = requestAnimationFrame(frame);
      const now = ck.now(), pnow = performance.now();
      // Steht die Uhr, hängt der Ton (iPhone nach App-Wechsel): einmal von selbst neu starten
      if (now !== lastA) { if (retried && pass > 0) retried = false; lastA = now; lastMove = pnow; }
      else if (!document.hidden && pnow - lastMove > 900) { stalled(); return; }
      const g = G(now);
      if (g < 0) return;
      const p = Math.floor(g / N + 1e-9);
      if (p > pass) {
        if (last >= 0) judge(last);
        pass = p;
        if (endPass()) return;
        fresh();
      }
      const pos = (g - pass * N) / L, i = idxAt(pos), e = l[i];
      if (i !== last) {
        if (last >= 0) judge(last);
        last = i; showEvent(i); grid[i].classList.add('now');
      }
      grid.forEach((c, k) => { c.firstChild.style.width = k === i ? Math.min(100, 100 * (pos - starts[i]) / e.beats) + '%' : '0'; });
      if (useMic) {
        const r = AudioEngine.matchChord(Sheet.transpose(e.chord, capo, false));
        if (pos - starts[i] > 0.5) { stats[i].frames++; if (r.ok) stats[i].good++; }
        const heard = r.ok ? e.chord : r.best ? Sheet.transpose(r.best, -capo, false) : null;
        $('#heard').textContent = heard ? Music.displayChord(heard) : '–';
        $('#heard').style.color = r.ok ? 'var(--good)' : 'var(--muted)';
      }
    })();
    function judge(i) {
      grid[i].classList.remove('now');
      if (!useMic) return;
      const st = stats[i];
      st.hit = st.frames > 0 && st.good / st.frames >= 0.25;
      grid[i].classList.add(st.hit ? 'hit' : 'miss');
      Store.recordChord(l[i].chord, st.hit);
    }
  }
  function stalled() {
    const again = !retried;
    stop(); idle();
    if (again) { retried = true; UI.toast('Der Ton hing kurz – ich starte neu …', 2200); setTimeout(() => { if (el.isConnected && $('#go') && !running && !starting) begin(); }, 80); }
    else UI.toast('Der Ton hängt. Tippe nochmal auf Start.', 5000);
  }

  /* Ende eines Durchgangs: werten und Tempo anpassen. true = Stelle geschafft, Schleife ist angehalten */
  function endPass() {
    if (!useMic) {
      log.push(1); $('#score').textContent = `Durchgang ${log.length}`;
      if (P.ramp && ++clean >= 2 && pct < 100) { setPct(pct + 5); say(`Jetzt ${bpmOf(pct)} BPM`); }
      return false;
    }
    const n = stats.length, hits = stats.filter(x => x.hit).length, q = hits / n;
    log.push(q); drawLog();
    $('#score').textContent = `Durchgang ${log.length}: ${hits} von ${n}`;
    if (q >= 0.6) Store.addXp(2);
    if (q >= 0.8) {
      bad = 0; clean++;
      if (pct >= 100 && ++wins >= 2) { solved(); return true; }
      Spots.drilled(s.id, keys(), pct);
      if (pct >= 100) say('Sauber im Originaltempo! Noch einmal, dann sitzt es.', 'good');
      else if (P.ramp) { setPct(pct + 5); say(`Sauber! Jetzt ${bpmOf(pct)} BPM`, 'good'); }
      else say('Sauber!', 'good');
    } else {
      clean = wins = 0;
      if (q < 0.5 && ++bad >= 2 && P.ramp && pct > 50) { setPct(pct - 5); say(`Etwas langsamer: ${bpmOf(pct)} BPM`); }
      else say('Gleich nochmal, in Ruhe umgreifen.');
    }
    return false;
  }
  function solved() {
    stop();
    Spots.drilled(s.id, keys(), pct, true);
    Store.addXp(15);
    wins = 0; idle();
    const next = Spots.list(events, s.id, bpb)[0];
    el.insertAdjacentHTML('afterbegin', `<div class="card hero center fade-in" id="done" style="padding:22px 16px">
      <h2 style="margin:0 0 6px">Die Stelle sitzt!</h2><p class="muted" style="margin:0 0 14px">${esc(title())} klappt jetzt im Originaltempo. <b style="color:var(--accent2)">+15 XP</b></p>
      <div class="row">${next ? `<a class="btn grow" href="${Spots.link(s.id, next.key)}">Nächste Stelle</a>` : ''}<a class="btn primary grow" href="#/songs/${s.id}/play">Ganzes Lied spielen</a></div></div>`);
    say('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  render();
  return stop;
};
