/* Audio: Mikrofon, Tonerkennung (YIN), Akkorderkennung (Chroma), Gitarrenklang, Metronom.
   Alles läuft lokal im Browser über die Web Audio API. */
window.AudioEngine = (function () {
  let ctx = null;
  let micStream = null, micSource = null, pitchAn = null, chromaAn = null;
  let timeBuf = null, freqBuf = null;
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
    pitchAn = ctx.createAnalyser();
    pitchAn.fftSize = 4096;
    chromaAn = ctx.createAnalyser();
    chromaAn.fftSize = 16384;
    chromaAn.smoothingTimeConstant = 0.6;
    micSource.connect(pitchAn);
    micSource.connect(chromaAn);
    timeBuf = new Float32Array(pitchAn.fftSize);
    freqBuf = new Float32Array(chromaAn.frequencyBinCount);
    return true;
  }
  function stopMic() {
    if (micStream) micStream.getTracks().forEach(t => t.stop());
    micStream = null; micSource = null; pitchAn = null; chromaAn = null;
  }
  // Mikrofon gilt nur als aktiv, solange die Spur wirklich läuft (iOS beendet sie z. B. im Hintergrund)
  function micActive() {
    if (micStream && !micStream.getAudioTracks().some(t => t.readyState === 'live')) stopMic();
    return !!micStream;
  }

  function gate() {
    // Empfindlichkeit 0..1 -> RMS-Schwelle
    const s = Store.s.settings.sensitivity;
    return 0.02 - s * 0.017; // 0.02 (unempfindlich) .. 0.003 (sehr empfindlich)
  }

  /* YIN-Tonhöhenerkennung. Gibt {freq, clarity, rms} oder null zurück. */
  function detectPitch() {
    if (!pitchAn) return null;
    pitchAn.getFloatTimeDomainData(timeBuf);
    const buf = timeBuf, sr = ctx.sampleRate;
    let rms = 0;
    for (let i = 0; i < buf.length; i++) rms += buf[i] * buf[i];
    rms = Math.sqrt(rms / buf.length);
    if (rms < gate()) return { freq: 0, clarity: 0, rms };

    const tauMin = Math.floor(sr / 1400);
    const tauMax = Math.min(Math.floor(sr / 60), Math.floor(buf.length / 2));
    const W = buf.length - tauMax;
    const d = new Float32Array(tauMax + 1);
    for (let tau = 1; tau <= tauMax; tau++) {
      let sum = 0;
      for (let i = 0; i < W; i++) { const x = buf[i] - buf[i + tau]; sum += x * x; }
      d[tau] = sum;
    }
    // kumulative mittlere Normierung
    let run = 0;
    d[0] = 1;
    for (let tau = 1; tau <= tauMax; tau++) { run += d[tau]; d[tau] = d[tau] * tau / (run || 1); }
    const TH = 0.15;
    let tau = -1;
    for (let t = tauMin; t <= tauMax; t++) {
      if (d[t] < TH) {
        while (t + 1 <= tauMax && d[t + 1] < d[t]) t++;
        tau = t; break;
      }
    }
    if (tau < 0) {
      // kein Wert unter Schwelle: globales Minimum nehmen, aber als unklar markieren
      let min = 1e9;
      for (let t = tauMin; t <= tauMax; t++) if (d[t] < min) { min = d[t]; tau = t; }
      if (min > 0.35) return { freq: 0, clarity: 0, rms };
    }
    // parabolische Interpolation
    let better = tau;
    if (tau > 1 && tau < tauMax) {
      const a = d[tau - 1], b = d[tau], c = d[tau + 1];
      const den = a + c - 2 * b;
      if (den) better = tau + (a - c) / (2 * den);
    }
    return { freq: sr / better, clarity: 1 - d[tau], rms };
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
    if (!ch || level < gate() * 1.3) return { score: 0, best: null, ok: false, level };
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
    if (!pitchAn) return [];
    if (minLevel === undefined) minLevel = gate() * 0.5;
    pitchAn.getFloatTimeDomainData(timeBuf);
    const N = timeBuf.length, sr = ctx.sampleRate, now = ctx.currentTime, B = 128, out = [];
    for (let i = 0; i + B <= N; i += B) {
      const tEnd = now - (N - i - B) / sr;
      if (tEnd <= onset.lastT + 1e-5) continue;
      onset.lastT = tEnd;
      // Energie der ersten Differenz (betont den Anschlag-Transienten gegenüber dem Nachklingen)
      let e = 0;
      for (let k = Math.max(1, i); k < i + B; k++) { const v = timeBuf[k] - timeBuf[k - 1]; e += v * v; }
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

  return { ensure, startMic, stopMic, micActive, detectPitch, chroma, matchChord, chordScore, playMidi, strum, strumAt, createClock, click, resetOnsets, pollOnsets, get ctx() { return ctx; }, get stream() { return micStream; } };
})();
