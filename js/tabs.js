/* Fingerpicking & Tabs.
   Kompaktes Format für eingebaute Stücke: Token = "Saite.Bund" (Saite 1 = hohe e … 6 = tiefe E),
   mehrere gleichzeitig mit "+", Dauer in Rastereinheiten mit ":n" (Standard 1), Pause "-", Taktstrich "|". */
window.TABS = [
  {
    id: 'pima', title: 'Zupfmuster p-i-m-a', artist: 'Übung', level: 1, bpm: 70, bpb: 4, unit: 0.5,
    desc: 'Daumen (p) auf dem Bass, dann Zeige- (i), Mittel- (m) und Ringfinger (a) auf G-, H- und e-Saite.',
    chords: ['C', 'Am', 'Fmaj7', 'G', 'C', 'Am', 'Fmaj7', 'G'],
    src: `5.3 3.0 2.1 1.0 2.1 3.0 2.1 3.0 | 5.0 3.2 2.1 1.0 2.1 3.2 2.1 3.2 | 4.3 3.2 2.1 1.0 2.1 3.2 2.1 3.2 | 6.3 3.0 2.0 1.3 2.0 3.0 2.0 3.0 |
          5.3 3.0 2.1 1.0 2.1 3.0 2.1 3.0 | 5.0 3.2 2.1 1.0 2.1 3.2 2.1 3.2 | 4.3 3.2 2.1 1.0 2.1 3.2 2.1 3.2 | 6.3 3.0 2.0 1.3 2.0 3.0 2.0 3.0`,
  },
  {
    id: 'travis', title: 'Travis-Picking', artist: 'Übung', level: 2, bpm: 72, bpb: 4, unit: 0.5,
    desc: 'Wechselbass mit dem Daumen, dazwischen Zeige- und Mittelfinger. Auf Schlag 1 zupfen Daumen und Mittelfinger gleichzeitig.',
    chords: ['C', 'G', 'Am', 'Em', 'C', 'G', 'Am', 'Em'],
    src: `5.3+1.0 2.1 4.2 3.0 5.3 2.1 4.2 3.0 | 6.3+1.3 2.0 4.0 3.0 6.3 2.0 4.0 3.0 | 5.0+1.0 2.1 4.2 3.2 5.0 2.1 4.2 3.2 | 6.0+1.0 2.0 4.2 3.0 6.0 2.0 4.2 3.0 |
          5.3+1.0 2.1 4.2 3.0 5.3 2.1 4.2 3.0 | 6.3+1.3 2.0 4.0 3.0 6.3 2.0 4.0 3.0 | 5.0+1.0 2.1 4.2 3.2 5.0 2.1 4.2 3.2 | 6.0+1.0 2.0 4.2 3.0 6.0+2.0+3.0:4`,
  },
  {
    id: 'rising-sun-arp', title: 'House of the Rising Sun (Zupfversion)', artist: 'Traditional', level: 2, bpm: 66, bpb: 3, unit: 0.5,
    desc: 'Das berühmte Arpeggio: Bass, dann die Saiten hoch und wieder runter. Im 6/8-Gefühl.',
    lyr: [[0, 'There is a house in New Orleans'], [12, 'They call the Rising Sun'], [24, 'And it\'s been the ruin of many a poor boy'], [36, 'And God, I know I\'m one']],
    chords: ['Am', 'C', 'D', 'Fmaj7', 'Am', 'C', 'E', 'E', 'Am', 'C', 'D', 'Fmaj7', 'Am', 'E', 'Am', 'E'],
    src: `5.0 4.2 3.2 2.1 1.0 2.1 | 5.3 4.2 3.0 2.1 1.0 2.1 | 4.0 3.2 2.3 1.2 2.3 3.2 | 4.3 3.2 2.1 1.0 2.1 3.2 |
          5.0 4.2 3.2 2.1 1.0 2.1 | 5.3 4.2 3.0 2.1 1.0 2.1 | 6.0 5.2 4.2 3.1 2.0 3.1 | 6.0 5.2 4.2 3.1 2.0 3.1 |
          5.0 4.2 3.2 2.1 1.0 2.1 | 5.3 4.2 3.0 2.1 1.0 2.1 | 4.0 3.2 2.3 1.2 2.3 3.2 | 4.3 3.2 2.1 1.0 2.1 3.2 |
          5.0 4.2 3.2 2.1 1.0 2.1 | 6.0 5.2 4.2 3.1 2.0 3.1 | 5.0 4.2 3.2 2.1 1.0 2.1 | 6.0 5.2 4.2 3.1 2.0 3.1`,
  },
  {
    id: 'ode', title: 'Ode an die Freude', artist: 'L. v. Beethoven', level: 1, bpm: 90, bpb: 4, unit: 0.5,
    desc: 'Melodie auf der e- und H-Saite in der ersten Lage. Perfekt für Einzeltöne.',
    lyr: ['Freu-de, schö-ner Göt-ter-fun-ken,', 'Toch-ter aus E-ly-si-um,', 'wir be-tre-ten feu-er-trun-ken,', 'Himm-li-sche, dein Hei-lig-tum.'],   // Schiller, 1785
    src: `1.0:2 1.0:2 1.1:2 1.3:2 | 1.3:2 1.1:2 1.0:2 2.3:2 | 2.1:2 2.1:2 2.3:2 1.0:2 | 1.0:3 2.3:1 2.3:4 |
          1.0:2 1.0:2 1.1:2 1.3:2 | 1.3:2 1.1:2 1.0:2 2.3:2 | 2.1:2 2.1:2 2.3:2 1.0:2 | 2.3:3 2.1:1 2.1:4`,
  },
  {
    id: 'greensleeves', title: 'Greensleeves', artist: 'Traditional (16. Jh.)', level: 2, bpm: 80, bpb: 3, unit: 0.5, pickup: 1,
    desc: 'Die bekannte Moll-Melodie in der ersten Lage, mit Auftakt.',
    lyr: ['A-las, my love, _ you do me wrong, _', 'to cast me off dis-cour-teous-ly, _', 'for I have loved _ you well and long, _', 'de-light-ing in your com-pa-ny.'],
    src: `3.2:2 | 2.1:4 2.3:2 | 1.0:3 1.1:1 1.0:2 | 2.3:4 2.0:2 | 3.0:3 3.2:1 2.0:2 | 2.1:4 3.2:2 | 3.2:3 3.1:1 3.2:2 | 2.0:4 3.1:2 | 4.2:4 3.2:2 |
          2.1:4 2.3:2 | 1.0:3 1.1:1 1.0:2 | 2.3:4 2.0:2 | 3.0:3 3.2:1 2.0:2 | 2.1:3 2.0:1 3.2:2 | 3.1:3 4.4:1 3.1:2 | 3.2:6`,
  },
  {
    id: 'elise', instrumental: true, title: 'Für Elise (Anfang)', artist: 'L. v. Beethoven', level: 3, bpm: 60, bpb: 3, unit: 0.5, pickup: 1,
    desc: 'Eine Oktave tiefer als am Klavier, passend für die Gitarre. Achte auf das Dis im 4. Bund der H-Saite.',
    src: `1.0 2.4 | 1.0 2.4 1.0 2.0 2.3 2.1 | 3.2:3 5.3 4.2 3.2 | 2.0:3 4.2 3.1 2.0 | 2.1:3 4.2 1.0 2.4 |
          1.0 2.4 1.0 2.0 2.3 2.1 | 3.2:3 5.3 4.2 3.2 | 2.0:3 4.2 2.1 2.0 | 3.2:6`,
  },
  {
    id: 'romanze', instrumental: true, title: 'Spanische Romanze (Anfang)', artist: 'Anonym', level: 3, bpm: 56, bpb: 3, unit: 1 / 3,
    desc: 'Triolen: Melodie auf der e-Saite (Ringfinger), dann leere H- und G-Saite. Bass mit dem Daumen auf Schlag 1. Vereinfachte Begleitung.',
    chords: ['Em', 'Em', 'Em', 'Em', 'Em', 'Em', 'Am', 'Am', 'Em'],
    src: `1.7+6.0 2.0 3.0 1.7 2.0 3.0 1.7 2.0 3.0 | 1.7+6.0 2.0 3.0 1.5 2.0 3.0 1.3 2.0 3.0 | 1.3+6.0 2.0 3.0 1.2 2.0 3.0 1.0 2.0 3.0 | 1.0+6.0 2.0 3.0 1.3 2.0 3.0 1.7 2.0 3.0 |
          1.12+6.0 2.0 3.0 1.12 2.0 3.0 1.12 2.0 3.0 | 1.12+6.0 2.0 3.0 1.10 2.0 3.0 1.8 2.0 3.0 | 1.8+5.0 2.0 3.0 1.7 2.0 3.0 1.5 2.0 3.0 | 1.5+5.0 2.0 3.0 1.7 2.0 3.0 1.8 2.0 3.0 |
          1.7+2.0+3.0+6.0:9`,
  },
];

window.Tabs = (function () {
  const midiOf = (s, f) => Music.OPEN_STRINGS[6 - s] + f;

  /* Kompaktformat → Ereignisse [{start, dur, notes:[{s, f}]}] (Zeiten in Schlägen) */
  function parseCompact(piece) {
    const ev = [];
    let t = 0;
    const bars = [];
    piece.src.split('|').forEach(chunk => {
      bars.push(t);
      chunk.trim().split(/\s+/).filter(Boolean).forEach(tok => {
        const [body, len] = tok.split(':');
        const d = (len ? +len : 1) * piece.unit;
        if (body !== '-') {
          const notes = body.split('+').map(n => { const [s, f] = n.split('.').map(Number); return { s, f }; });
          ev.push({ start: t, dur: d, notes });
        }
        t += d;
      });
    });
    return { events: ev, total: t, bars };
  }

  /* ASCII-Tab (e|---0---) → Ereignisse.
     stepBeats = Dauer des häufigsten Abstands zwischen zwei Tönen (0.5 = Achtel, 0.25 = Sechzehntel).
     Taktstriche zählen als Takte: Jeder Takt bekommt eine ganze Zahl von Schritten. So holpert der Rhythmus
     an den Taktstrichen nicht, auch wenn vor oder nach dem Strich ein Füllstrich steht (z. B. |-0-1-2-3-|). */
  // Tab-Zeile: Taktstrich, mindestens drei Striche (auch einzeln, z. B. e|0-2-3-5-|) und keine Wörter
  function isTabRow(l) {
    l = cutTail(l);
    return /[|]/.test(l) && (l.match(/[-–]/g) || []).length >= 3 && !/[a-zA-Z]{4,}/.test(l.replace(/^\s*[a-zA-Z]{1,2}/, '')) && !/^\s*P\.?M\b/i.test(l);
  }
  // Text hinter dem letzten Taktstrich (z. B. "x2") gehört nicht zu den Tönen
  function cutTail(l) { const k = l.lastIndexOf('|'); return k > 3 && !/[-–]/.test(l.slice(k)) ? l.slice(0, k + 1) : l; }
  /* Zählzeiten über einer Tab ("1   &   2   &"): Stehen sie in jedem Takt genau gleich weit auseinander, ist damit
     die Breite eines Schlags bekannt und der Rhythmus eindeutig → [{phase, unit (Spalten je Achtel), n}] je Takt, sonst null. */
  function countGrid(line, segs) {
    if (!line || !/^[\s\d&+uea.|]+$/.test(line) || !/1\s*(?:e\s*)?[&+u]/.test(line) || !segs.length) return null;
    const list = segs.map(sg => {
      const pts = [];
      for (let c = 0; c < sg.w; c++) { const ch = line[sg.c0 + c]; if (ch && /[\d&+u]/.test(ch)) pts.push({ c, d: /\d/.test(ch) ? +ch : 0 }); }
      return pts;
    });
    let d = 0;
    list.forEach(p => { const k = p.filter(x => x.d); if (!d && k.length > 1) d = k[1].c - k[0].c; });
    list.forEach(p => { if (!d && p.length > 1 && !p[1].d) d = (p[1].c - p[0].c) * 2; });
    if (d < 2) return null;
    const ok = list.every(p => p.length && p[0].d === 1 && p[0].c < d && p.filter(x => x.d).every((x, i) => x.d === (i % 9) + 1 && x.c === p[0].c + i * d));
    return ok ? list.map((p, i) => ({ phase: p[0].c, unit: d / 2, n: Math.max(1, Math.min(p.filter(x => x.d).length * 2, Math.round((segs[i].w - p[0].c) / (d / 2)))) })) : null;
  }
  function parseAscii(text, stepBeats = 0.5) {
    const rows = String(text || '').replace(/\r/g, '').split('\n');
    const blocks = [], blockRows = [];   // blockRows: Zeilen der Tab im Text (für Liedtext darunter)
    for (let i = 0; i < rows.length; i++) {
      if (!isTabRow(rows[i])) continue;
      const blk = [], from = i;
      while (i < rows.length && isTabRow(rows[i]) && blk.length < 6) blk.push(rows[i++]);
      i--;
      if (blk.length === 6) { blocks.push(blk); blockRows.push({ from, to: i }); }
    }
    // 1) In Takte (Segmente zwischen Taktstrichen) zerlegen; Spalten ohne Taktstriche zählen
    const segs = [];
    blocks.forEach((blk, block) => {
      const k0 = blk[0].indexOf('|'), left = k0 >= 0 && k0 < 4 ? k0 + 1 : 0;   // Spalte im Text, an der die Tab beginnt
      const lines = blk.map(cutTail).map(l => { const k = l.indexOf('|'); return (k >= 0 && k < 4 ? l.slice(k + 1) : l.replace(/^\s*[a-zA-Z]?\s*/, '')).replace(/–/g, '-'); });
      const L = Math.max(...lines.map(l => l.length));
      let seg = { w: 0, cols: [], block, c0: left };
      const close = c => { if (seg.w > 0) segs.push(seg); seg = { w: 0, cols: [], block, c0: left + c + 1 }; };
      for (let c = 0; c < L; c++) {
        const chars = lines.map(l => l[c] || '-');
        if (chars.every(ch => ch === '|' || ch === ' ')) { if (chars.some(ch => ch === '|')) close(c); continue; }
        const notes = [];
        lines.forEach((l, r) => {
          const ch = l[c];
          if (ch && /\d/.test(ch) && !(c > 0 && /\d/.test(l[c - 1]))) {
            let f = ch;
            if (/\d/.test(l[c + 1] || '') && +(ch + l[c + 1]) <= 24) f += l[c + 1];
            notes.push({ s: r + 1, f: +f });
          }
        });
        if (notes.length) seg.cols.push({ c: seg.w, notes });
        seg.w++;
      }
      close(L);
    });
    const grids = blocks.map((b, k) => countGrid(rows[blockRows[k].from - 1], segs.filter(sg => sg.block === k)));
    if (grids.length && grids.every(Boolean)) grids.forEach((g, k) => segs.filter(sg => sg.block === k).forEach((sg, i) => { sg.grid = g[i]; }));
    // leere Takte am Anfang und Ende weglassen
    while (segs.length && !segs[0].cols.length) segs.shift();
    while (segs.length && !segs[segs.length - 1].cols.length) segs.pop();
    if (!segs.length) return { events: [], total: 0, bars: [], segSteps: [], segs: [] };
    // 2) Raster: häufigster Abstand zwischen zwei Tönen innerhalb eines Taktes
    const gaps = {};
    segs.forEach(sg => { for (let i = 1; i < sg.cols.length; i++) { const g = sg.cols[i].c - sg.cols[i - 1].c; gaps[g] = (gaps[g] || 0) + 1; } });
    if (!Object.keys(gaps).length) { // höchstens ein Ton pro Takt: Abstände über die Taktstriche hinweg
      let off = 0, prev = null;
      segs.forEach(sg => { sg.cols.forEach(cl => { const g = off + cl.c - (prev === null ? off + cl.c : prev); if (g > 0) gaps[g] = (gaps[g] || 0) + 1; prev = off + cl.c; }); off += sg.w; });
    }
    const unit = +(Object.entries(gaps).sort((a, b) => b[1] - a[1] || a[0] - b[0])[0] || [1])[0] || 1;
    // Versatz: Töne stehen meist auf Spalte phase + k·unit (z. B. 1 bei |-0-1-2-|)
    const ph = {};
    segs.forEach(sg => sg.cols.forEach(cl => { const m = cl.c % unit; ph[m] = (ph[m] || 0) + 1; }));
    const phase = +Object.entries(ph).sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
    // 3) Zeiten: jeder Takt eine ganze Zahl von Schritten
    const ev = [], bars = [], segSteps = [];
    let t = 0;
    segs.forEach(sg => {
      bars.push(t * stepBeats);
      let lastU = -1;
      sg.cols.forEach(cl => {
        const u = Math.max(0, sg.grid ? (cl.c - sg.grid.phase) / sg.grid.unit : (cl.c - phase) / unit);
        const prev = ev[ev.length - 1];
        const start = (t + u) * stepBeats;
        if (prev && Math.abs(prev.start - start) < 1e-6) prev.notes.push(...cl.notes.filter(n => !prev.notes.some(p => p.s === n.s)));
        else ev.push({ start, notes: cl.notes });
        lastU = u;
      });
      let n = Math.max(1, Math.floor((sg.w - phase) / unit + 0.3), Math.floor(lastU) + 1);
      // |-0-1-2-3-4-5-6--| (16 Spalten, letzter Platz leer) sind 8 Schritte, nicht 7
      const m = sg.w / unit;
      if (n % 4 && n % 3 && m === n + 1 && (m % 4 === 0 || m % 3 === 0)) n = m;
      if (sg.grid) n = Math.max(sg.grid.n, Math.floor(lastU) + 1);
      segSteps.push(n);
      t += n;
    });
    const total = t * stepBeats;
    ev.forEach((e, i) => { e.dur = (i + 1 < ev.length ? ev[i + 1].start : total) - e.start; });
    return { events: ev, total, bars, segSteps, unitCols: unit, phase, step: stepBeats, segs, blocks: blockRows };
  }

  /* Takte als [Anfang, Ende] in Schlägen: aus den Taktstrichen der Tab, sonst nach Taktart.
     Sehr lange Abschnitte (Tab ohne Taktstriche) werden in Takte der Taktart geteilt. */
  function barBounds(r, bpb) {
    const total = r.total;
    let starts = (r.bars || []).filter(b => b > -1e-6 && b < total - 1e-6).sort((a, b) => a - b);
    if (!starts.length || starts[0] > 1e-6) starts.unshift(0);
    starts = starts.filter((b, i) => i === 0 || b - starts[i - 1] > 0.24);
    const out = [];
    starts.forEach((b, i) => {
      const e = i + 1 < starts.length ? starts[i + 1] : total;
      if (e - b > 2 * bpb + 0.01) { for (let x = b; x < e - 1e-6; x += bpb) out.push([x, Math.min(e, x + bpb)]); }
      else out.push([b, e]);
    });
    return out;
  }

  /* Notenwert eines Schritts aus der Taktlänge erraten: 16 Schritte pro 4/4-Takt = Sechzehntel usw.
     Gibt null zurück, wenn die Tab keine eindeutigen Takte hat. */
  function guessStep(r, bpb) {
    const ss = (r.segSteps || []).slice();
    if (ss.length > 2) { ss.pop(); }               // letzter Takt ist oft unvollständig
    if (ss.length < 2) return null;
    const cnt = {};
    ss.forEach(n => { cnt[n] = (cnt[n] || 0) + 1; });
    const [n, c] = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
    if (c < ss.length * 0.6) return null;
    const step = bpb / +n;
    const ok = [0.25, 0.5, 1, 1 / 3, 1 / 6].find(x => Math.abs(x - step) < 1e-6);
    return ok ? { step: ok, perBar: +n } : null;
  }

  /* Wie guessStep, aber immer mit Ergebnis: sonst der Notenwert, mit dem ein typischer Takt der Tab
     am besten in einen Takt des Liedes passt (auch bei nur einem Takt oder ungleich breiten Takten). */
  function autoStep(r, bpb) {
    const g = guessStep(r, bpb);
    if (g && g.step >= 0.25) return g.step;
    const ss = (r.segSteps || []).slice();
    if (ss.length > 2) ss.pop();
    if (!ss.length) return 0.5;
    const n = ss.sort((a, b) => a - b)[ss.length >> 1];
    return [0.5, 0.25, 1, 1 / 3].map(x => [x, Math.abs(Math.log(x * n / bpb))]).sort((a, b) => a[1] - b[1])[0][0];
  }

  /* Bünde um n Halbtöne verschieben (anderes Capo oder andere Tonart). Reicht das Griffbrett nach unten nicht,
     wandert ein Ton auf die nächsttiefere Saite, sonst eine Oktave höher (die Erkennung nimmt beide Oktaven). */
  function shiftNotes(notes, n) {
    if (!n) return notes.map(x => ({ s: x.s, f: x.f }));
    const used = new Set(notes.filter(x => x.f + n >= 0).map(x => x.s));
    return notes.map(x => {
      let s = x.s, f = x.f + n;
      if (f < 0) {
        const up = s < 6 ? Music.OPEN_STRINGS[6 - s] - Music.OPEN_STRINGS[5 - s] : 0;
        if (s < 6 && !used.has(s + 1) && f + up >= 0) { s++; f += up; used.add(s); } else f += 12;
      }
      return { s, f };
    });
  }

  /* Tab-Teil für ein Lied vorbereiten: Notenwert erkennen und jeden Takt der Tab an die Takte des Liedes anpassen,
     damit danach die Akkorde wieder genau auf der Eins einsetzen. Kurzer erster Takt = Auftakt (Pause davor),
     etwas zu kurzer Takt = am Ende aufgefüllt, etwas zu breiter Takt = gekürzt bzw. gestaucht. */
  function forSong(ascii, { bpb = 4, step = 0, shift = 0 } = {}) {
    const st = step || autoStep(parseAscii(ascii, 0.5), bpb);
    const r = parseAscii(ascii, st);
    if (!r.events.length) return null;
    const N = r.bars.length, len = r.bars.map((b, i) => (i + 1 < N ? r.bars[i + 1] : r.total) - b);
    const typical = len.slice().sort((a, b) => a - b)[N >> 1];
    const bars = [], events = [];
    let t = 0;
    len.forEach((l, i) => {
      const x0 = r.bars[i], whole = Math.max(1, Math.round(l / bpb)) * bpb;
      let scale = 1, off = 0, L = l;
      if (i === 0 && N > 1 && l < bpb * 0.7 && typical > bpb * 0.9) { off = bpb - l; L = bpb; }
      else if (l < whole && whole - l <= bpb * 0.3 + 1e-6) L = whole;
      else if (l > whole && l - whole <= bpb * 0.3 + 1e-6) {
        const lastAt = Math.max(-1, ...r.events.filter(e => e.start < x0 + l - 1e-6).map(e => e.start - x0));
        if (lastAt > whole - st / 2 - 1e-6) scale = whole / l;
        L = whole;
      }
      bars.push(t);
      r.events.forEach(e => { if (e.start >= x0 - 1e-6 && e.start < x0 + l - 1e-6) events.push({ start: t + off + (e.start - x0) * scale, notes: shiftNotes(e.notes, shift) }); });
      t += L;
    });
    const total = Math.ceil(t / bpb - 1e-6) * bpb;
    events.forEach((e, i) => {
      e.dur = (i + 1 < events.length ? events[i + 1].start : total) - e.start;
      e.notes.forEach(n => { n.midi = midiOf(n.s, n.f); });
    });
    const segs = r.segs.map((s, i) => ({ block: s.block, c0: s.c0, w: s.w, firstInBlock: !i || r.segs[i - 1].block !== s.block, lastInBlock: i === r.segs.length - 1 || r.segs[i + 1].block !== s.block }));
    // Taktstriche zum Zeichnen: lange Abschnitte ohne Taktstrich in Takte teilen
    const grid = bars.flatMap((b, i) => {
      const L = (i + 1 < N ? bars[i + 1] : total) - b, k = L / bpb;
      return Number.isInteger(+k.toFixed(6)) ? Array.from({ length: Math.round(k) }, (_, j) => b + j * bpb) : [b];
    });
    return { events, total, bars, grid, step: st, segs };
  }

  /* Passt der gehörte Ton zu einem der Töne dieses Ereignisses? (Oktave egal, capo = Bund des Capos) */
  function matches(e, p, capo = 0) {
    if (!p || !p.freq || p.clarity < 0.82) return false;
    const m = Math.round(69 + 12 * Math.log2(p.freq / Store.s.settings.a4)) - capo;
    return e.notes.some(n => m === n.midi || Math.abs(m - n.midi) === 12);
  }
  const noteText = e => e.notes.map(n => `${Music.stringLabel(6 - n.s)}-Saite ${n.f === 0 ? 'leer' : 'Bund ' + n.f}`).join(' + ');

  function load(piece) {
    const r = piece.ascii ? parseAscii(piece.ascii, piece.step || 0.5) : parseCompact(piece);
    r.events.forEach(e => e.notes.forEach(n => { n.midi = midiOf(n.s, n.f); }));
    r.maxFret = Math.max(0, ...r.events.flatMap(e => e.notes.map(n => n.f)));
    r.minFret = Math.min(...r.events.flatMap(e => e.notes.map(n => n.f)).filter(f => f > 0), 99);
    return r;
  }

  /* Ereignisse als Text-Tab (für die Übersicht), Takte wie in der Tab */
  function toAscii(r, bpb, perLine = 2) {
    if (r.maxFret === undefined) r.maxFret = Math.max(0, ...r.events.flatMap(e => e.notes.map(n => n.f)));
    const step = Math.min(...r.events.map(e => e.dur).filter(d => d > 1e-6), 0.5);
    const cell = r.maxFret >= 10 ? 3 : 2;
    const names = [1, 2, 3, 4, 5, 6].map(s => Music.stringLabel(6 - s).padEnd(1));
    const bounds = barBounds(r, bpb);
    const lines = [];
    for (let b0 = 0; b0 < bounds.length; b0 += perLine) {
      const rows = names.map(n => n + '|');
      bounds.slice(b0, b0 + perLine).forEach(([x0, x1]) => {
        const cells = Math.max(1, Math.round((x1 - x0) / step));
        for (let k = 0; k < cells; k++) {
          const t = x0 + k * step;
          const e = r.events.find(e => e.start >= t - step / 2 && e.start < t + step / 2);
          for (let s = 1; s <= 6; s++) {
            const n = e && e.notes.find(n => n.s === s);
            rows[s - 1] += n ? String(n.f).padEnd(cell, '-') : '-'.repeat(cell);
          }
        }
        for (let s = 0; s < 6; s++) rows[s] += '|';
      });
      lines.push(rows.join('\n'));
    }
    return lines.join('\n\n');
  }

  return { load, parseAscii, parseCompact, toAscii, cutTail, barBounds, guessStep, autoStep, forSong, matches, noteText, midiOf };
})();
