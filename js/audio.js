/* Audio: Mikrofon, Tonerkennung (YIN), Akkorderkennung (Chroma), Gitarrenklang, Metronom.
   Alles läuft lokal im Browser über die Web Audio API. */
window.AudioEngine = (function () {
  let ctx = null;
  let micStream = null, micSource = null, hpFilter = null, lpFilter = null, pitchAn = null, onsetAn = null, chromaAn = null;
  let timeBuf = null, onsetBuf = null, freqBuf = null;
  const pluckCache = new Map();

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC({ latencyHint: 'interactive' });
    }
    if (ctx.state !== 'running' && ctx.state !== 'closed') ctx.resume().catch(() => {});
    return ctx;
  }
  // iOS unterbricht den Ton z. B. nach dem Sperren des Bildschirms: bei der nächsten Berührung fortsetzen
  ['pointerdown', 'touchend', 'keydown'].forEach(ev => window.addEventListener(ev, () => { if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {}); }, { passive: true }));
  document.addEventListener('visibilitychange', () => { if (!document.hidden && ctx && ctx.state !== 'running') ctx.resume().catch(() => {}); });

  async function startMic() {
    ensure();
    if (micActive()) return true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Dein Browser erlaubt hier keinen Mikrofonzugriff. Öffne die App über https:// oder localhost.');
    }
    micStream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    micSource = ctx.createMediaStreamSource(micStream);
    // Hochpass gegen Rumpeln, Trittschall und Gleichanteil (tiefster Gitarrenton Drop C ≈ 65 Hz)
    hpFilter = ctx.createBiquadFilter();
    hpFilter.type = 'highpass'; hpFilter.frequency.value = 45; hpFilter.Q.value = 0.6;
    micSource.connect(hpFilter);
    // Tiefpass nur für die Tonhöhe: Gitarren-Grundtöne liegen unter 1,4 kHz, das Rauschen darüber fliegt raus
    lpFilter = ctx.createBiquadFilter();
    lpFilter.type = 'lowpass'; lpFilter.frequency.value = 2000; lpFilter.Q.value = 0.707;
    hpFilter.connect(lpFilter);
    pitchAn = ctx.createAnalyser();
    pitchAn.fftSize = 4096;
    onsetAn = ctx.createAnalyser();
    onsetAn.fftSize = 4096;
    chromaAn = ctx.createAnalyser();
    chromaAn.fftSize = 16384;
    chromaAn.smoothingTimeConstant = 0.6;
    lpFilter.connect(pitchAn);
    hpFilter.connect(onsetAn);
    hpFilter.connect(chromaAn);
    timeBuf = new Float32Array(pitchAn.fftSize);
    onsetBuf = new Float32Array(onsetAn.fftSize);
    freqBuf = new Float32Array(chromaAn.frequencyBinCount);
    return true;
  }
  function stopMic() {
    if (micStream) micStream.getTracks().forEach(t => t.stop());
    micStream = null; micSource = null; hpFilter = null; lpFilter = null; pitchAn = null; onsetAn = null; chromaAn = null;
    det.trackF = 0; det.cache = null;
  }
  // Mikrofon gilt nur als aktiv, solange die Spur wirklich läuft (iOS beendet sie z. B. im Hintergrund)
  function micActive() {
    if (micStream && !micStream.getAudioTracks().some(t => t.readyState === 'live')) stopMic();
    return !!micStream;
  }

  /* ---------- Pegel & Rauschboden ----------
     Statt einer festen Schwelle misst die App laufend das Grundrauschen im Raum.
     Ein neuer Ton muss sich nur deutlich davon abheben. Ein Ton, der schon erkannt wurde,
     wird beim Ausklingen bis fast ins Rauschen weiterverfolgt (Hysterese). */
  const det = { nf: 0.0015, lastT: 0, trackF: 0, trackT: -1, cache: null, cacheT: -1 };
  function levels() {
    const s = Store.s.settings.sensitivity;           // 0..1
    const abs = 0.0035 - s * 0.003;                   // absolute Untergrenze: 0.0035 .. 0.0005
    const k = 4.5 - s * 2.5;                          // Abstand zum Rauschen: 4.5x .. 2x
    return { on: Math.max(abs, det.nf * k), hold: Math.max(abs * 0.4, det.nf * 2) };
  }
  function gate() { return levels().on; }
  // alte, feste Schwelle: nur noch für die Anschlag-Erkennung im Rhythmus-Trainer
  function legacyGate() { return 0.02 - Store.s.settings.sensitivity * 0.017; }
  function updateNoise(rms, pitched, now) {
    const dt = Math.min(0.25, Math.max(0, now - det.lastT));
    det.lastT = now;
    if (rms < det.nf) det.nf += (rms - det.nf) * Math.min(1, dt * 6);   // schnell nach unten
    else if (!pitched) det.nf *= Math.exp(dt * 0.2);                     // langsam nach oben (~20 %/s)
    det.nf = Math.min(0.004, Math.max(0.0002, det.nf));
  }

  /* ---------- YIN-Tonhöhenerkennung ----------
     Rechnet auf halber Abtastrate (4x schneller, dadurch flüssige 60 Bilder/s) und verfeinert
     das Ergebnis danach auf voller Rate. Gibt {freq, clarity} oder null zurück. */
  let dsBuf = null, dBuf = null;
  function yin(buf, sr, minF, maxF) {
    const n = buf.length >> 1, sr2 = sr / 2;
    if (!dsBuf || dsBuf.length !== n) { dsBuf = new Float32Array(n); dBuf = new Float32Array(n); }
    const x = dsBuf;
    // Tiefpass [1 2 1]/4 und jeden zweiten Wert nehmen; Gleichanteil abziehen
    let mean = 0;
    for (let i = 0; i < buf.length; i++) mean += buf[i];
    mean /= buf.length;
    x[0] = buf[0] - mean;
    for (let i = 1; i < n; i++) x[i] = 0.25 * buf[2 * i - 1] + 0.5 * buf[2 * i] + 0.25 * buf[2 * i + 1] - mean;
    const tauMin = Math.max(2, Math.floor(sr2 / maxF));
    const tauMax = Math.min(Math.ceil(sr2 / minF), (n >> 1) - 2);
    const W = n - tauMax - 1;
    const d = dBuf;
    d[0] = 1;
    let run = 0;
    for (let tau = 1; tau <= tauMax + 1; tau++) {
      let sum = 0;
      for (let i = 0; i < W; i++) { const v = x[i] - x[i + tau]; sum += v * v; }
      run += sum;
      d[tau] = run ? sum * tau / run : 1;   // kumulative mittlere Normierung
    }
    const TH = 0.15;
    let tau = -1;
    for (let t = tauMin; t <= tauMax; t++) {
      if (d[t] < TH) { while (t + 1 <= tauMax && d[t + 1] < d[t]) t++; tau = t; break; }
    }
    if (tau < 0) {
      // keine klare Periode: bestes Minimum nehmen ...
      let min = 1e9;
      for (let t = tauMin; t <= tauMax; t++) if (d[t] < min) { min = d[t]; tau = t; }
      if (min > 0.45) return null;
      // ... aber prüfen, ob ein Bruchteil davon fast genauso gut passt (sonst Oktavfehler nach unten)
      for (let k = 4; k >= 2; k--) {
        const c = Math.round(tau / k);
        if (c - 2 < tauMin) continue;
        let m = c;
        for (let t = c - 2; t <= c + 2; t++) if (d[t] < d[m]) m = t;
        if (d[m] < min + 0.1 && d[m] <= d[m - 1] && d[m] <= d[m + 1]) { tau = m; break; }
      }
    }
    const clarity = 1 - d[tau];
    // parabolische Interpolation auf halber Rate
    let t2 = tau;
    { const a = d[tau - 1], b = d[tau], c = d[tau + 1], den = a + c - 2 * b; if (den > 0) t2 = tau + (a - c) / (2 * den); }
    // Verfeinern auf voller Rate: rohe Differenzfunktion um 2*t2 herum
    const c0 = Math.round(t2 * 2), Wf = buf.length - c0 - 4;
    if (Wf < 256) return { freq: sr2 / t2, clarity };
    const df = [];
    for (let t = c0 - 3; t <= c0 + 3; t++) {
      let sum = 0;
      for (let i = 0; i < Wf; i++) { const v = buf[i] - buf[i + t]; sum += v * v; }
      df.push(sum);
    }
    let m = 1;
    for (let j = 2; j <= 5; j++) if (df[j] < df[m]) m = j;
    let off = 0;
    { const a = df[m - 1], b = df[m], c = df[m + 1], den = a + c - 2 * b; if (den > 0) off = (a - c) / (2 * den); }
    const period = c0 - 3 + m + Math.max(-0.5, Math.min(0.5, off));
    return { freq: sr / period, clarity };
  }

  /* Tonhöhe des Mikrofons. Gibt {freq, clarity, rms, held, gate} zurück (freq 0 = kein klarer Ton).
     held = true: leiser, ausklingender Ton, der vorher schon sicher erkannt wurde. */
  function detectPitch() {
    if (!pitchAn) return null;
    const pnow = performance.now();
    if (det.cache && pnow - det.cacheT < 6) return det.cache;   // mehrfacher Aufruf im selben Bild
    pitchAn.getFloatTimeDomainData(timeBuf);
    const buf = timeBuf, sr = ctx.sampleRate, now = ctx.currentTime;
    let rms = 0;
    for (let i = 0; i < buf.length; i++) rms += buf[i] * buf[i];
    rms = Math.sqrt(rms / buf.length);
    const L = levels();
    const tracking = det.trackF > 0 && now - det.trackT < 0.3;
    let freq = 0, clarity = 0, held = false;
    if (rms >= (tracking ? L.hold : L.on)) {
      const r = yin(buf, sr, 55, 1400);
      if (r) {
        const near = tracking && Math.abs(1200 * Math.log2(r.freq / det.trackF)) < 70;
        if (rms >= L.on && r.clarity >= 0.55) { freq = r.freq; clarity = r.clarity; held = near && rms < L.on * 1.5; }
        else if (near && r.clarity >= 0.5) { freq = r.freq; clarity = r.clarity; held = true; }
        if (freq && (clarity >= 0.75 || held)) {
          det.trackF = near ? det.trackF * 0.6 + freq * 0.4 : freq;
          det.trackT = now;
        }
      }
    }
    updateNoise(rms, freq > 0 && clarity >= 0.7, now);
    det.cache = { freq, clarity, rms, held, gate: L.on, floor: det.nf };
    det.cacheT = pnow;
    return det.cache;
  }

  /* Chroma-Vektor (12 Tonklassen) aus dem Spektrum */
  function chroma() {
    if (!chromaAn) return null;
    chromaAn.getFloatFrequencyData(freqBuf);
    const sr = ctx.sampleRate, n = chromaAn.fftSize;
    const binHz = sr / n;
    const lo = Math.floor(75 / binHz), hi = Math.ceil(2000 / binHz);
    const c = new Float32Array(12);
    let energy = 0;
    // Rauschboden schätzen
    let mean = 0;
    for (let i = lo; i < hi; i++) mean += freqBuf[i];
    mean /= (hi - lo);
    const floor = mean + 12; // nur Spitzen deutlich über Durchschnitt
    for (let i = lo + 1; i < hi - 1; i++) {
      const v = freqBuf[i];
      if (v < floor || v < freqBuf[i - 1] || v < freqBuf[i + 1]) continue;
      const f = i * binHz;
      const m = 69 + 12 * Math.log2(f / Store.s.settings.a4);
      const pc = ((Math.round(m) % 12) + 12) % 12;
      const mag = Math.pow(10, (v - floor) / 20);
      // tiefere Töne leicht bevorzugen, hohe Obertöne dämpfen
      const w = f < 400 ? 1 : 400 / f;
      c[pc] += mag * w;
      energy += mag;
    }
    let max = 0;
    for (let i = 0; i < 12; i++) if (c[i] > max) max = c[i];
    if (max > 0) for (let i = 0; i < 12; i++) c[i] /= max;
    return { c, energy };
  }

  function chordScore(c, pcs) {
    // Kosinus-Ähnlichkeit zwischen Chroma und Akkord-Schablone
    let dot = 0, nc = 0, nt = 0;
    for (let i = 0; i < 12; i++) {
      const t = pcs.includes(i) ? (i === pcs[0] ? 1.1 : 1) : 0;
      dot += c[i] * t; nc += c[i] * c[i]; nt += t * t;
    }
    return nc ? dot / Math.sqrt(nc * nt) : 0;
  }

  const COMPARE = ['C', 'D', 'E', 'F', 'G', 'A', 'B', 'Cm', 'Dm', 'Em', 'Fm', 'Gm', 'Am', 'Bm', 'F#m', 'C#m', 'Bb', 'Eb'];

  /* Bewertet, ob gerade der Zielakkord klingt. Gibt {score, best, ok, level} zurück. */
  function matchChord(target) {
    const ch = chroma();
    const p = detectPitch();
    const level = p ? p.rms : 0;
    if (!ch || level < gate()) return { score: 0, best: null, ok: false, level };
    const tp0 = Music.parseChord(target);
    if (!tp0) return { score: 0, best: null, ok: false, level };
    // Bei "Halbton tiefer" usw. klingt ein C-Griff wie H: Zielakkord entsprechend verschieben
    const sh = Music.tuningShift();
    const tp = sh ? Object.assign({}, tp0, { root: (tp0.root + sh + 12) % 12, pcs: tp0.pcs.map(pc => (pc + sh + 12) % 12) }) : tp0;
    const ts = chordScore(ch.c, tp.pcs);
    let best = target, bestScore = ts, bestPcs = tp.pcs;
    for (const name of COMPARE) {
      if (name === target) continue;
      const pp = Music.parseChord(name);
      // Vergleichsakkorde ebenfalls in "Griffnamen" denken
      const pcs = sh ? pp.pcs.map(pc => (pc + sh + 12) % 12) : pp.pcs;
      const s = chordScore(ch.c, pcs);
      if (s > bestScore) { bestScore = s; best = name; bestPcs = pcs; }
    }
    // Ein "Konkurrent", dessen Töne alle im Zielakkord stecken (z. B. Am in Fmaj7), zählt nicht gegen dich
    const subset = bestPcs.every(pc => tp.pcs.includes(pc));
    const ok = ts > 0.72 && (best === target || subset || ts >= bestScore - 0.04);
    return { score: ts, best, ok, level, chroma: ch.c };
  }

  /* Karplus-Strong-Gitarrenklang */
  function pluckBuffer(midi) {
    if (pluckCache.has(midi)) return pluckCache.get(midi);
    const sr = ctx.sampleRate, f = Music.midiToFreq(midi);
    const len = Math.floor(sr * 2.2);
    const buf = ctx.createBuffer(1, len, sr);
    const out = buf.getChannelData(0);
    const N = Math.max(2, Math.round(sr / f));
    const ring = new Float32Array(N);
    for (let i = 0; i < N; i++) ring[i] = Math.random() * 2 - 1;
    // leichte Tiefpass-Vorfilterung für weicheren Anschlag
    for (let i = 1; i < N; i++) ring[i] = 0.5 * (ring[i] + ring[i - 1]);
    const decay = 0.996 + Math.min(0.003, (f - 80) / 200000);
    let idx = 0;
    for (let i = 0; i < len; i++) {
      const nxt = (idx + 1) % N;
      const v = ring[idx];
      out[i] = v * 0.5;
      ring[idx] = decay * 0.5 * (v + ring[nxt]);
      idx = nxt;
    }
    pluckCache.set(midi, buf);
    return buf;
  }
  function playMidi(midi, when = 0, gain = 0.6) {
    ensure();
    const src = ctx.createBufferSource();
    src.buffer = pluckBuffer(midi);
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(g).connect(ctx.destination);
    src.start(ctx.currentTime + when);
  }
  function strum(midis, down = true) {
    ensure();
    const list = down ? midis : midis.slice().reverse();
    list.forEach((m, i) => playMidi(m, i * 0.03, 0.45));
  }

  function click(time, accent, force) {
    if (!Store.s.settings.clickSound && !force) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = accent ? 1600 : 1000;
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(accent ? 0.5 : 0.3, time + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.05);
    o.connect(g).connect(ctx.destination);
    o.start(time); o.stop(time + 0.06);
  }

  /* Anschlag zu einem genauen Zeitpunkt: dir 'D' (ab), 'U' (auf, nur hohe Saiten), 'x' (abgedämpft) */
  let noiseBuf = null;
  function strumAt(midis, dir, when, gain = 0.4) {
    ensure();
    const t = Math.max(when, ctx.currentTime);
    if (dir === 'x' || dir === 'X') {
      if (!noiseBuf) {
        noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.06), ctx.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
      }
      const src = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
      src.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = 1800; g.gain.value = gain * 1.2;
      src.connect(f).connect(g).connect(ctx.destination); src.start(t);
      return;
    }
    const list = dir === 'U' ? midis.slice(-4).reverse() : midis;
    list.forEach((m, i) => playMidi(m, t - ctx.currentTime + i * (dir === 'U' ? 0.012 : 0.016), gain * (dir === 'U' ? 0.7 : 1)));
  }

  /* Präziser Taktgeber mit Unterteilung.
     onSchedule(tick, time) wird vorab aufgerufen (für Klänge), onBeat(tick, time) genau im Moment (für die Anzeige).
     Ein "tick" ist eine Unterteilung (subdiv pro Schlag, z. B. 2 = Achtel). */
  function createClock({ bpm, beatsPerBar = 4, subdiv = 1, onBeat, onSchedule, clicks = true }) {
    ensure();
    let next = ctx.currentTime + 0.12, tick = 0, timer = null, running = false;
    const startTime = next;
    function run() {
      while (next < ctx.currentTime + 0.12) {
        const k = tick, t = next;
        if (clicks && k % subdiv === 0) click(t, (k / subdiv) % beatsPerBar === 0);
        if (onSchedule) onSchedule(k, t);
        const delay = Math.max(0, (t - ctx.currentTime) * 1000);
        setTimeout(() => { if (running && onBeat) onBeat(k, t); }, delay);
        tick++;
        next += 60 / clock.bpm / subdiv;
      }
    }
    const clock = {
      bpm, startTime,
      start() { running = true; run(); timer = setInterval(run, 25); return clock; },
      stop() { running = false; clearInterval(timer); },
      get running() { return running; },
      now() { return ctx.currentTime; },
    };
    return clock;
  }

  /* Anschlag-Erkennung (Onsets): sucht in kleinen Blöcken (128 Samples ≈ 3 ms) nach plötzlichen Lautstärkesprüngen.
     Liefert [{ t (AudioContext-Zeit), level }]. Vor einer Messung resetOnsets() aufrufen. */
  let onset = { lastT: 0, avg: 0, lastOnset: -1, warm: true };
  function resetOnsets() { onset = { lastT: ctx ? ctx.currentTime : 0, avg: 0, lastOnset: -1, warm: true }; }
  function pollOnsets(minLevel) {
    if (!onsetAn) return [];
    if (minLevel === undefined) minLevel = legacyGate() * 0.5;
    onsetAn.getFloatTimeDomainData(onsetBuf);
    const N = onsetBuf.length, sr = ctx.sampleRate, now = ctx.currentTime, B = 128, out = [];
    for (let i = 0; i + B <= N; i += B) {
      const tEnd = now - (N - i - B) / sr;
      if (tEnd <= onset.lastT + 1e-5) continue;
      onset.lastT = tEnd;
      // Energie der ersten Differenz (betont den Anschlag-Transienten gegenüber dem Nachklingen)
      let e = 0;
      for (let k = Math.max(1, i); k < i + B; k++) { const v = onsetBuf[k] - onsetBuf[k - 1]; e += v * v; }
      e = Math.sqrt(e / B);
      if (!onset.warm && e > minLevel && e > onset.avg * 1.5 && tEnd - onset.lastOnset > 0.07) {
        out.push({ t: tEnd - B / sr, level: e });
        onset.lastOnset = tEnd;
      }
      onset.avg = onset.avg * 0.95 + e * 0.05;
    }
    onset.warm = false;
    return out;
  }

  return { ensure, startMic, stopMic, micActive, detectPitch, gate, levels, chroma, matchChord, chordScore, playMidi, strum, strumAt, createClock, click, resetOnsets, pollOnsets, get ctx() { return ctx; }, get stream() { return micStream; } };
})();
