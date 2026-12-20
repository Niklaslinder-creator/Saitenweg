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
    chords: ['Am', 'C', 'D', 'Fmaj7', 'Am', 'C', 'E', 'E', 'Am', 'C', 'D', 'Fmaj7', 'Am', 'E', 'Am', 'E'],
    src: `5.0 4.2 3.2 2.1 1.0 2.1 | 5.3 4.2 3.0 2.1 1.0 2.1 | 4.0 3.2 2.3 1.2 2.3 3.2 | 4.3 3.2 2.1 1.0 2.1 3.2 |
          5.0 4.2 3.2 2.1 1.0 2.1 | 5.3 4.2 3.0 2.1 1.0 2.1 | 6.0 5.2 4.2 3.1 2.0 3.1 | 6.0 5.2 4.2 3.1 2.0 3.1 |
          5.0 4.2 3.2 2.1 1.0 2.1 | 5.3 4.2 3.0 2.1 1.0 2.1 | 4.0 3.2 2.3 1.2 2.3 3.2 | 4.3 3.2 2.1 1.0 2.1 3.2 |
          5.0 4.2 3.2 2.1 1.0 2.1 | 6.0 5.2 4.2 3.1 2.0 3.1 | 5.0 4.2 3.2 2.1 1.0 2.1 | 6.0 5.2 4.2 3.1 2.0 3.1`,
  },
  {
    id: 'ode', title: 'Ode an die Freude', artist: 'L. v. Beethoven', level: 1, bpm: 90, bpb: 4, unit: 0.5,
    desc: 'Melodie auf der e- und H-Saite in der ersten Lage. Perfekt für Einzeltöne.',
    src: `1.0:2 1.0:2 1.1:2 1.3:2 | 1.3:2 1.1:2 1.0:2 2.3:2 | 2.1:2 2.1:2 2.3:2 1.0:2 | 1.0:3 2.3:1 2.3:4 |
          1.0:2 1.0:2 1.1:2 1.3:2 | 1.3:2 1.1:2 1.0:2 2.3:2 | 2.1:2 2.1:2 2.3:2 1.0:2 | 2.3:3 2.1:1 2.1:4`,
  },
  {
    id: 'greensleeves', title: 'Greensleeves', artist: 'Traditional (16. Jh.)', level: 2, bpm: 80, bpb: 3, unit: 0.5, pickup: 1,
    desc: 'Die bekannte Moll-Melodie in der ersten Lage, mit Auftakt.',
    src: `3.2:2 | 2.1:4 2.3:2 | 1.0:3 1.1:1 1.0:2 | 2.3:4 2.0:2 | 3.0:3 3.2:1 2.0:2 | 2.1:4 3.2:2 | 3.2:3 3.1:1 3.2:2 | 2.0:4 3.1:2 | 4.2:4 3.2:2 |
          2.1:4 2.3:2 | 1.0:3 1.1:1 1.0:2 | 2.3:4 2.0:2 | 3.0:3 3.2:1 2.0:2 | 2.1:3 2.0:1 3.2:2 | 3.1:3 4.4:1 3.1:2 | 3.2:6`,
  },
  {
    id: 'elise', title: 'Für Elise (Anfang)', artist: 'L. v. Beethoven', level: 3, bpm: 60, bpb: 3, unit: 0.5, pickup: 1,
    desc: 'Eine Oktave tiefer als am Klavier, passend für die Gitarre. Achte auf das Dis im 4. Bund der H-Saite.',
    src: `1.0 2.4 | 1.0 2.4 1.0 2.0 2.3 2.1 | 3.2:3 5.3 4.2 3.2 | 2.0:3 4.2 3.1 2.0 | 2.1:3 4.2 1.0 2.4 |
          1.0 2.4 1.0 2.0 2.3 2.1 | 3.2:3 5.3 4.2 3.2 | 2.0:3 4.2 2.1 2.0 | 3.2:6`,
  },
  {
    id: 'romanze', title: 'Spanische Romanze (Anfang)', artist: 'Anonym', level: 3, bpm: 56, bpb: 3, unit: 1 / 3,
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

  /* ASCII-Tab (e|---0---) → Ereignisse. stepBeats = Dauer eines typischen Abstands. */
  const LINE_RE = /^\s*([eEBGDAbgdaHh]?)\s*[|:]?(.*[-–].*)$/;
  function isTabRow(l) { return /[-–]{2,}/.test(l) && /[|]/.test(l) && !/[a-zA-Z]{4,}/.test(l.replace(/^\s*[a-zA-Z]{1,2}/, '')); }
  function parseAscii(text, stepBeats = 0.5) {
    const rows = text.replace(/\r/g, '').split('\n');
    const blocks = [];
    for (let i = 0; i < rows.length; i++) {
      if (!isTabRow(rows[i])) continue;
      const blk = [];
      while (i < rows.length && isTabRow(rows[i]) && blk.length < 6) blk.push(rows[i++]);
      i--;
      if (blk.length === 6) blocks.push(blk);
    }
    const ev = [];
    const bars = [];
    let col0 = 0;
    const colsUsed = [];
    blocks.forEach(blk => {
      // Präfix bis zum ersten "|" entfernen
      const lines = blk.map(l => { const k = l.indexOf('|'); return (k >= 0 && k < 4 ? l.slice(k + 1) : l.replace(/^\s*[a-zA-Z]?\s*/, '')).replace(/–/g, '-'); });
      const L = Math.max(...lines.map(l => l.length));
      let eff = 0; // Spalte ohne Taktstriche
      for (let c = 0; c < L; c++) {
        const chars = lines.map(l => l[c] || '-');
        if (chars.every(ch => ch === '|' || ch === ' ')) { if (chars.some(ch => ch === '|')) bars.push(col0 + eff); continue; }
        const notes = [];
        lines.forEach((l, r) => {
          const ch = l[c];
          if (ch && /\d/.test(ch) && !(c > 0 && /\d/.test(l[c - 1]))) {
            let f = ch;
            if (/\d/.test(l[c + 1] || '') && +(ch + l[c + 1]) <= 24) f += l[c + 1];
            notes.push({ s: r + 1, f: +f });
          }
        });
        if (notes.length) { ev.push({ col: col0 + eff, notes }); colsUsed.push(col0 + eff); }
        eff++;
      }
      col0 += eff;
    });
    if (!ev.length) return { events: [], total: 0, bars: [] };
    // häufigster Abstand = ein Raster-Schritt
    const gaps = {};
    for (let i = 1; i < ev.length; i++) { const g = ev[i].col - ev[i - 1].col; if (g > 0) gaps[g] = (gaps[g] || 0) + 1; }
    const unitCols = +Object.entries(gaps).sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] || 1;
    const scale = stepBeats / unitCols;
    const first = ev[0].col;
    const events = ev.map((e, i) => ({ start: (e.col - first) * scale, notes: e.notes }));
    events.forEach((e, i) => { e.dur = i + 1 < events.length ? events[i + 1].start - e.start : stepBeats * 2; });
    const total = events[events.length - 1].start + events[events.length - 1].dur;
    return { events, total, bars: [...new Set(bars)].map(b => (b - first) * scale).filter(b => b >= 0 && b <= total) };
  }

  function load(piece) {
    const r = piece.ascii ? parseAscii(piece.ascii, piece.step || 0.5) : parseCompact(piece);
    r.events.forEach(e => e.notes.forEach(n => { n.midi = midiOf(n.s, n.f); }));
    r.maxFret = Math.max(0, ...r.events.flatMap(e => e.notes.map(n => n.f)));
    r.minFret = Math.min(...r.events.flatMap(e => e.notes.map(n => n.f)).filter(f => f > 0), 99);
    return r;
  }

  /* Ereignisse als Text-Tab (für die Übersicht) */
  function toAscii(r, bpb, perLine = 2) {
    if (r.maxFret === undefined) r.maxFret = Math.max(0, ...r.events.flatMap(e => e.notes.map(n => n.f)));
    const step = Math.min(...r.events.map(e => e.dur).filter(d => d > 0), 0.5);
    const cell = r.maxFret >= 10 ? 3 : 2;
    const names = [1, 2, 3, 4, 5, 6].map(s => Music.stringLabel(6 - s).padEnd(1));
    const barLen = bpb;
    const nBars = Math.ceil(r.total / barLen - 1e-6);
    const lines = [];
    for (let b0 = 0; b0 < nBars; b0 += perLine) {
      const rows = names.map(n => n + '|');
      for (let b = b0; b < Math.min(nBars, b0 + perLine); b++) {
        const cells = Math.round(barLen / step);
        for (let k = 0; k < cells; k++) {
          const t = b * barLen + k * step;
          const e = r.events.find(e => Math.abs(e.start - t) < step / 2);
          for (let s = 1; s <= 6; s++) {
            const n = e && e.notes.find(n => n.s === s);
            rows[s - 1] += n ? String(n.f).padEnd(cell, '-') : '-'.repeat(cell);
          }
        }
        for (let s = 0; s < 6; s++) rows[s] += '|';
      }
      lines.push(rows.join('\n'));
    }
    return lines.join('\n\n');
  }

  return { load, parseAscii, parseCompact, toAscii, midiOf };
})();
