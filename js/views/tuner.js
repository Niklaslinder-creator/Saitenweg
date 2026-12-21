window.Views = window.Views || {};

Views.tuner = function (el) {
  const { ICON } = UI;
  let raf = 0, mode = 'guitar', lockedString = -1;
  const doneStrings = new Set();
  let inTuneSince = 0;

  function gaugeSvg() {
    let ticks = '';
    for (let c = -50; c <= 50; c += 5) {
      const a = (c / 50) * 60 * Math.PI / 180;
      const r1 = c % 25 === 0 ? 118 : 126, r2 = 136;
      const x1 = 160 + r1 * Math.sin(a), y1 = 170 - r1 * Math.cos(a);
      const x2 = 160 + r2 * Math.sin(a), y2 = 170 - r2 * Math.cos(a);
      ticks += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${c === 0 ? 'g-good' : 'g-tick'}" stroke-width="${c % 25 === 0 ? 3 : 2}" stroke-linecap="round"/>`;
    }
    return `<svg viewBox="0 0 320 190">
      <path d="M ${160 - 145 * Math.sin(Math.PI / 3)} ${170 - 145 * Math.cos(Math.PI / 3)} A 145 145 0 0 1 ${160 + 145 * Math.sin(Math.PI / 3)} ${170 - 145 * Math.cos(Math.PI / 3)}" class="g-track" stroke-width="10" fill="none" stroke-linecap="round"/>
      <path id="tzone" d="M ${160 - 145 * Math.sin(Math.PI / 30)} ${170 - 145 * Math.cos(Math.PI / 30)} A 145 145 0 0 1 ${160 + 145 * Math.sin(Math.PI / 30)} ${170 - 145 * Math.cos(Math.PI / 30)}" class="g-good" stroke-width="10" fill="none" stroke-linecap="round" opacity=".35"/>
      ${ticks}
      <text x="40" y="186" class="g-lbl" font-size="13" font-weight="700">♭ tiefer</text>
      <text x="280" y="186" class="g-lbl" font-size="13" font-weight="700" text-anchor="end">höher ♯</text>
      <g id="needle" style="transform-origin: 160px 170px">
        <line x1="160" y1="170" x2="160" y2="44" style="stroke:var(--accent)" stroke-width="4" stroke-linecap="round"/>
        <circle cx="160" cy="170" r="9" style="fill:var(--accent)"/>
      </g>
    </svg>`;
  }

  function layout() {
    el.innerHTML = `
      <div class="seg"><button data-m="guitar" class="${mode === 'guitar' ? 'on' : ''}">Gitarre</button><button data-m="chrom" class="${mode === 'chrom' ? 'on' : ''}">Chromatisch</button></div>
      <div class="tuning-row" id="tTunings">${Music.TUNINGS.map(t => `<button class="chip ${t.id === Music.tuning.id ? 'on' : ''}" data-t="${t.id}">${t.name}</button>`).join('')}</div>
      <div class="small muted center" id="tTuningInfo" style="margin-top:2px">${tuningInfo()}</div>
      <div class="tuner" id="tBox">
        <div class="gauge">${gaugeSvg()}</div>
        <div class="note-big" id="tNote">–</div>
        <div class="hz" id="tHz">Spiel eine Saite an</div>
        <div class="hint" id="tHint"></div>
        <div class="tuner-trace"><canvas id="tTrace"></canvas><span class="tt-lbl tt-hi">+30</span><span class="tt-lbl tt-lo">−30</span><span class="tt-lbl tt-now">jetzt</span></div>
        <div class="strings" id="tStrings">${stringButtons()}</div>
        <p class="small muted center" id="tInfo">Die App erkennt die Saite automatisch. Die Nadel läuft mit, solange die Saite klingt: Schlag einmal an und dreh langsam am Wirbel. Tippe auf eine Saite für den Referenzton.</p>
        <div class="tuner-level">
          <div class="meter gated"><i id="tLvl"></i><b id="tGate" title="Ab hier hört die App zu"></b></div>
          <div class="row small muted" style="margin-top:6px"><span class="grow">Lautstärke · ab dem Strich hört die App zu</span><span id="tLvlTxt">–</span></div>
          <div class="row small" style="margin-top:12px;gap:10px"><b class="muted">Empfindlichkeit</b><input type="range" id="tSens" min="0" max="1" step="0.05" value="${Store.s.settings.sensitivity}" class="grow"><span id="tSensV" class="muted" style="min-width:38px;text-align:right">${Math.round(Store.s.settings.sensitivity * 100)} %</span></div>
        </div>
      </div>`;
    el.querySelectorAll('.seg button').forEach(b => b.onclick = () => {
      mode = b.dataset.m;
      el.querySelectorAll('.seg button').forEach(x => x.classList.toggle('on', x === b));
      ['#tStrings', '#tTunings', '#tTuningInfo', '#tInfo'].forEach(q => el.querySelector(q).classList.toggle('hidden', mode !== 'guitar'));
      resetReading();
    });
    ['#tStrings', '#tTunings', '#tTuningInfo', '#tInfo'].forEach(q => el.querySelector(q).classList.toggle('hidden', mode !== 'guitar'));
    bindStrings();
    el.querySelectorAll('#tTunings .chip').forEach(c => c.onclick = () => {
      Store.s.settings.tuning = c.dataset.t; Store.save();
      Music.setTuning(c.dataset.t);
      doneStrings.clear(); lockedString = -1; resetReading();
      el.querySelectorAll('#tTunings .chip').forEach(x => x.classList.toggle('on', x === c));
      el.querySelector('#tStrings').innerHTML = stringButtons();
      el.querySelector('#tTuningInfo').innerHTML = tuningInfo();
      bindStrings();
      UI.toast('Stimmung: ' + Music.tuning.name);
    });
    el.querySelector('#tSens').oninput = e => {
      Store.s.settings.sensitivity = +e.target.value; Store.save();
      el.querySelector('#tSensV').textContent = Math.round(Store.s.settings.sensitivity * 100) + ' %';
    };
    const on = el.querySelector('#tTunings .chip.on');
    if (on) on.scrollIntoView({ inline: 'center', block: 'nearest' });
    setupTrace();
    loop();
  }

  function stringButtons() {
    return [0, 1, 2, 3, 4, 5].map(i => `<button class="string-btn ${doneStrings.has(i) ? 'done' : ''}" data-s="${i}" title="Tippen: Referenzton und Saite festhalten">${Music.stringLabel(i)}</button>`).join('');
  }
  function tuningInfo() {
    const t = Music.tuning;
    const names = t.midis.map(m => Music.midiName(m, t.shift < 0)).join(' · ');
    return t.shift ? `${names} · Griffe bleiben gleich, alles klingt ${t.shift === -1 ? 'einen Halbton' : 'einen Ganzton'} tiefer` : names;
  }
  function bindStrings() {
    el.querySelectorAll('.string-btn').forEach(b => {
      b.onclick = () => {
        const i = +b.dataset.s;
        AudioEngine.playMidi(Music.OPEN_STRINGS[i], 0, 0.7);
        lockedString = lockedString === i ? -1 : i;
        resetReading();
        el.querySelectorAll('.string-btn').forEach(x => x.classList.toggle('target', +x.dataset.s === lockedString));
      };
    });
  }

  /* ---------- Messung & Anzeige ----------
     Jedes Bild (60/s) wird gemessen. Die Werte werden über einen Median der letzten Messungen
     und eine weiche Glättung beruhigt, damit die Nadel ruhig, aber ohne Verzögerung mitläuft. */
  const R = { target: -1, sIdx: -1, cents: 0, f: 0, lastSeen: 0, cand: -1, candN: 0, ok: false, lastText: 0, lastRms: 0, attackUntil: 0 };
  // Nachführ-Filter: schätzt Tonhöhe und Drehgeschwindigkeit, damit die Nadel dem Wirbel ohne Nachhinken und ohne Sprünge folgt
  const KF = AudioEngine.pitchFilter({ accel: 400, tau: 0.3 });
  const trace = [];
  function resetReading() {
    Object.assign(R, { target: -1, sIdx: -1, cents: 0, f: 0, lastSeen: 0, cand: -1, candN: 0, ok: false });
    KF.reset();
    trace.length = 0; inTuneSince = 0;
    const n = el.querySelector('#tNote');
    if (n) { n.textContent = '–'; n.classList.remove('in-tune'); el.querySelector('#tHz').textContent = 'Spiel eine Saite an'; el.querySelector('#tHint').textContent = ''; }
    const box = el.querySelector('#tBox'); if (box) box.classList.remove('stale');
    const nd = el.querySelector('#needle'); if (nd) nd.style.transform = 'rotate(0deg)';
    el.querySelectorAll('.string-btn').forEach(b => b.classList.toggle('target', +b.dataset.s === lockedString));
  }

  function onPitch(p, now) {
    const a4 = Store.s.settings.a4;
    let mf = 69 + 12 * Math.log2(p.freq / a4);
    const recent = R.target >= 0 && now - R.lastSeen < 450;
    const cont = R.target >= 0 && now - R.lastSeen < 2000;   // gleiche Saite, nur kurz neu angeschlagen
    // Springt die Erkennung beim Ausklingen eine Oktave, bleibt sie bei der gleichen Saite
    if (mode === 'guitar' && cont && Math.abs(mf - R.target) > 6) for (const o of [-12, 12]) if (Math.abs(mf + o - R.target) < 0.8) { mf += o; break; }
    let target, sIdx = -1;
    if (mode === 'guitar') {
      const open = Music.OPEN_STRINGS;
      if (lockedString >= 0) sIdx = lockedString;
      else {
        let best = 1e9, bi = 0;
        open.forEach((m, i) => { const d = Math.abs(mf - m); if (d < best) { best = d; bi = i; } });
        if (!recent || R.sIdx < 0 || bi === R.sIdx) { sIdx = bi; R.cand = -1; R.candN = 0; }
        else {
          // andere Saite erst nach mehreren übereinstimmenden Messungen übernehmen (kein Flackern)
          if (R.cand === bi) R.candN++; else { R.cand = bi; R.candN = 1; }
          if (R.candN < 4) return;
          sIdx = bi;
        }
      }
      target = open[sIdx];
    } else {
      target = recent && Math.abs(mf - R.target) < 0.62 ? R.target : Math.round(mf);
    }
    const z = mf * 100;
    // Neu anfangen nur bei anderer Saite, langer Pause oder großem Sprung; sonst läuft die Anzeige nahtlos weiter
    if (!cont || sIdx !== R.sIdx || (KF.ready && Math.abs(z - KF.value) > 60)) KF.reset();
    if (target !== R.target || sIdx !== R.sIdx) { R.target = target; R.sIdx = sIdx; R.lastText = 0; }
    // Wie verlässlich ist diese Messung? Nah am Rauschen und direkt nach dem Anschlag (Ton ist kurz zu hoch) weniger
    const snr = p.rms / Math.max(1e-5, p.floor);
    // (Werte mit simuliertem Nachstimmen abgestimmt: ruhig, ohne Überschwingen, ca. 0,15 s Verzögerung)
    let sigma = 3 * (1 + 30 / Math.pow(Math.max(0.5, snr - 2), 2)) + (1 - p.clarity) * 20;
    if (now < R.attackUntil) sigma = Math.max(6, sigma * 10);
    KF.update(z, sigma, now);
    R.cents = KF.value - target * 100;
    R.f = a4 * Math.pow(2, (target + R.cents / 100 - 69) / 12);
    R.lastSeen = now;
    trace.push({ t: now, c: R.cents });
  }

  function render(now, t) {
    const age = now - R.lastSeen;
    const box = el.querySelector('#tBox');
    if (R.target < 0) { drawTrace(now); return; }
    if (age > 8000) { resetReading(); drawTrace(now); return; }
    box.classList.toggle('stale', age > 700);
    const shown = Math.max(-50, Math.min(50, R.cents));
    el.querySelector('#needle').style.transform = `rotate(${(shown / 50) * 60}deg)`;
    // In-Stimmung mit Hysterese: rein bei < 4 Cent, raus bei > 6 Cent
    if (age < 300) R.ok = R.ok ? Math.abs(R.cents) < 6 : Math.abs(R.cents) < 4;
    const ok = R.ok && age < 700;
    const noteEl = el.querySelector('#tNote');
    noteEl.classList.toggle('in-tune', ok);
    el.querySelector('.gauge').classList.toggle('ok', ok);
    // Text nur ~8x pro Sekunde erneuern, sonst flackern die Zahlen
    if (now - R.lastText > 120) {
      R.lastText = now;
      const label = mode === 'guitar' ? Music.pcName(R.target % 12, Music.tuning.shift < 0) : Music.pcName(R.target % 12);
      noteEl.innerHTML = `${label}<sub>${Math.floor(R.target / 12) - 1}</sub>`;
      const cr = Math.round(R.cents);
      el.querySelector('#tHz').textContent = `${R.f.toFixed(1)} Hz · ${cr > 0 ? '+' : ''}${cr} Cent`;
      const hint = el.querySelector('#tHint');
      if (age > 700) hint.innerHTML = '<span class="muted">Saite nochmal anschlagen</span>';
      else if (Math.abs(R.cents) > 300) hint.innerHTML = '<span style="color:var(--warn)">Weit weg – stimmst du die richtige Saite?</span>';
      else if (ok) hint.innerHTML = '<span style="color:var(--good)">Perfekt gestimmt ✓</span>';
      else if (R.cents < 0) hint.innerHTML = `<span style="color:var(--blue)">${R.cents < -15 ? 'Zu tief' : 'Etwas zu tief'} – Saite spannen ↑</span>`;
      else hint.innerHTML = `<span style="color:var(--bad)">${R.cents > 15 ? 'Zu hoch' : 'Etwas zu hoch'} – Saite lockern ↓</span>`;
    }
    if (mode === 'guitar') {
      el.querySelectorAll('.string-btn').forEach(b => b.classList.toggle('target', +b.dataset.s === R.sIdx));
      if (ok) {
        if (!inTuneSince) inTuneSince = now;
        if (now - inTuneSince > 900 && !doneStrings.has(R.sIdx)) {
          doneStrings.add(R.sIdx);
          el.querySelector(`.string-btn[data-s="${R.sIdx}"]`).classList.add('done');
          UI.vibrate(30);
          if (doneStrings.size === 6) {
            UI.toast(`Alle Saiten gestimmt (${Music.tuning.name})! 🎸 +10 XP`);
            Store.addXp(10);
            Store.s.tuned++; Store.save();
          }
        }
      } else inTuneSince = 0;
    }
    drawTrace(now);
  }

  /* Verlauf der letzten Sekunden: zeigt, ob du beim Drehen in die richtige Richtung gehst */
  let cv = null, g2 = null, colors = null;
  const SPAN = 4000;
  function setupTrace() {
    cv = el.querySelector('#tTrace');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = cv.parentElement.clientWidth || 340, h = 64;
    cv.width = w * dpr; cv.height = h * dpr; cv.style.width = w + 'px'; cv.style.height = h + 'px';
    g2 = cv.getContext('2d'); g2.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cs = getComputedStyle(document.documentElement);
    colors = { good: cs.getPropertyValue('--good').trim(), accent: cs.getPropertyValue('--accent').trim(), line: cs.getPropertyValue('--line').trim(), soft: cs.getPropertyValue('--good-soft').trim() };
    cv.dataset.w = w; cv.dataset.h = h;
  }
  function drawTrace(now) {
    if (!g2) return;
    const w = +cv.dataset.w, h = +cv.dataset.h, mid = h / 2, yOf = c => mid - Math.max(-30, Math.min(30, c)) / 30 * (mid - 3);
    while (trace.length && now - trace[0].t > SPAN) trace.shift();
    g2.clearRect(0, 0, w, h);
    g2.fillStyle = colors.soft; g2.fillRect(0, yOf(5), w, yOf(-5) - yOf(5));
    g2.strokeStyle = colors.line; g2.lineWidth = 1;
    g2.beginPath(); g2.moveTo(0, mid); g2.lineTo(w, mid); g2.stroke();
    g2.lineWidth = 2.5; g2.lineCap = 'round'; g2.lineJoin = 'round';
    let prev = null;
    for (const pt of trace) {
      const x = w - (now - pt.t) / SPAN * w, y = yOf(pt.c);
      if (prev && pt.t - prev.t < 150) {
        g2.strokeStyle = Math.abs(pt.c) < 5 ? colors.good : colors.accent;
        g2.beginPath(); g2.moveTo(prev.x, prev.y); g2.lineTo(x, y); g2.stroke();
      }
      prev = { t: pt.t, x, y };
    }
    if (prev && now - prev.t < 150) { g2.fillStyle = Math.abs(trace[trace.length - 1].c) < 5 ? colors.good : colors.accent; g2.beginPath(); g2.arc(prev.x, prev.y, 3.5, 0, 7); g2.fill(); }
  }

  function updateMeter(p) {
    const db = v => 20 * Math.log10(Math.max(1e-6, v));
    const pos = v => Math.max(0, Math.min(100, (db(v) + 72) / 57 * 100));   // −72 dB … −15 dB
    const lvl = el.querySelector('#tLvl');
    if (!lvl) return;
    lvl.style.width = pos(p.rms) + '%';
    lvl.classList.toggle('below', p.rms < p.gate);
    el.querySelector('#tGate').style.left = pos(p.gate) + '%';
    const txt = el.querySelector('#tLvlTxt');
    if (txt && (!txt._t || performance.now() - txt._t > 250)) { txt._t = performance.now(); txt.textContent = p.freq && p.held ? 'klingt aus – hört noch zu' : p.freq ? 'hört zu' : p.rms < p.gate ? 'wartet auf einen Ton' : 'Geräusch, kein klarer Ton'; }
  }

  function loop() {
    raf = requestAnimationFrame(loop);
    // langes Messfenster: ruhigere Werte, wichtig beim Nachstimmen während die Saite ausklingt
    const p = AudioEngine.detectPitch({ long: true });
    if (!p) return;
    const now = performance.now();
    updateMeter(p);
    // neuer Anschlag? (Pegel springt hoch) -> die ersten Messungen danach vorsichtig behandeln
    if (p.rms > p.gate && p.rms > R.lastRms * 1.35) R.attackUntil = now + 500;
    R.lastRms = R.lastRms * 0.7 + p.rms * 0.3;
    if (p.freq && (p.clarity >= 0.7 || (p.held && p.clarity >= 0.5))) onPitch(p, now);
    render(now);
  }

  UI.micGate(el, 'Damit das Stimmgerät hören kann, was du spielst. Der Ton bleibt auf deinem Gerät, es wird nichts aufgenommen oder gesendet.', layout);
  return () => cancelAnimationFrame(raf);
};
