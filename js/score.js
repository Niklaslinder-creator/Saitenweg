/* Guitar Pro (.gp3 bis .gp8, .gpx) und MusicXML → Text mit Tab, Akkordnamen und Liedtext.
   Gelesen werden die Dateien mit alphaTab (vendor/alphatab, MPL-2.0), alles auf dem Gerät.

   Der Rhythmus steht in diesen Dateien exakt. Damit er im Text-Tab nicht verloren geht, bekommt jede Tab-Zeile
   oben Zählzeiten („1   &   2   &“). js/tabs.js liest daraus, wie viele Spalten ein Schlag breit ist. */
window.Score = (function () {
  const Q = 960;   // Ticks je Viertel
  let lib = null;
  function load() {
    if (window.alphaTab) return Promise.resolve(window.alphaTab);
    return lib || (lib = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = new URL('vendor/alphatab/alphaTab.min.js', location.href).href;
      s.onload = () => res(window.alphaTab);
      s.onerror = () => { lib = null; s.remove(); rej(new Error('Der Leser für Guitar Pro und MusicXML konnte nicht geladen werden. Beim ersten Mal braucht es Internet.')); };
      document.head.appendChild(s);
    }));
  }

  /* Wiederholungen und Klammern (1., 2.) ausschreiben → Reihenfolge der Takte */
  function playOrder(bars) {
    const out = [];
    let start = 0, pass = 1, i = 0, guard = 0;
    while (i < bars.length && guard++ < 2000) {
      const b = bars[i];
      if (b.isRepeatStart && i !== start) { start = i; pass = 1; }
      // Klammer, die nicht zu diesem Durchgang gehört, überspringen
      if (!b.alternateEndings || (b.alternateEndings >> (pass - 1)) & 1) {
        out.push(i);
        if (b.repeatCount > 1) {
          if (pass < b.repeatCount) { pass++; i = start; continue; }
          pass = 1; start = i + 1;
        }
      }
      i++;
    }
    return out;
  }

  const isGuitar = st => st.isStringed && !st.isPercussion && st.stringTuning.tunings.length >= 6;
  const plays = st => st.bars.reduce((n, b) => n + b.voices.reduce((k, v) => k + v.beats.reduce((x, be) => x + be.notes.length, 0), 0), 0);

  /* Noten ohne Tab (z. B. MusicXML mit Melodie): tiefstmöglicher Griff auf freien Saiten */
  function finger(midis, open, up) {
    const used = new Set(), out = [];
    midis.sort((a, b) => b - a).forEach(m => {
      m += up;
      const s = open.map((o, i) => ({ s: i + 1, f: m - o })).filter(x => x.f >= 0 && x.f <= 19 && !used.has(x.s)).sort((a, b) => a.f - b.f)[0];
      if (s) { used.add(s.s); out.push(s); }
    });
    return out;
  }

  /* Töne einer Stimme: je Takt [{t (Ticks im Takt), notes: [{s, f, x (abgedämpft), h (Bindung)}], chord, lyr}] */
  function barsOf(staff, auto) {
    const open = auto ? [64, 59, 55, 50, 45, 40] : null, n = auto ? 0 : staff.stringTuning.tunings.length;
    let up = 0;
    if (auto) {
      // ganze Oktaven verschieben, bis die Melodie auf den hohen Saiten liegt
      const m = [];
      staff.bars.forEach(b => b.voices.forEach(v => v.beats.forEach(be => be.notes.forEach(x => m.push(x.realValue)))));
      m.sort((a, b) => a - b);
      const lo = m[Math.floor(m.length * 0.03)], hi = m[Math.floor(m.length * 0.97)];
      while (lo + up < 40) up += 12;
      while (hi + up > 76 && lo + up - 12 >= 40) up -= 12;
    }
    return staff.bars.map(b => {
      const at = new Map();
      b.voices.forEach(v => v.beats.forEach(be => {
        if (be.graceType) return;   // Vorschläge haben keine eigene Zeit
        const t = Math.max(0, Math.round(be.playbackStart));
        const e = at.get(t) || { t, notes: [], chord: '', lyr: '' };
        if (auto) e.notes.push(...finger(be.notes.filter(x => !x.isTieDestination).map(x => x.realValue), open.filter((_, i) => !e.notes.some(q => q.s === i + 1)), up));
        else be.notes.forEach(x => {
          const s = n + 1 - x.string;
          if (x.isTieDestination || s > 6 || s < 1 || x.fret < 0 || x.fret > 24 || e.notes.some(q => q.s === s)) return;
          const o = x.isHammerPullOrigin && x.hammerPullDestination;
          e.notes.push({ s, f: x.fret, x: x.isDead, h: o ? (o.fret > x.fret ? 'h' : 'p') : '' });
        });
        if (be.chord && be.chord.name) e.chord = be.chord.name;
        if (be.lyrics && be.lyrics[0]) e.lyr = be.lyrics[0].trim();
        at.set(t, e);
      }));
      return [...at.values()].sort((a, b) => a.t - b.t);
    });
  }

  /* MusicXML: Silben mitten im Wort bekommen einen Bindestrich (alphaTab gibt nur den Text der Silbe weiter) */
  function joinSyllables(bytes) {
    const d = new DOMParser().parseFromString(new TextDecoder(bytes[0] === 0xFF ? 'utf-16le' : bytes[0] === 0xFE ? 'utf-16be' : 'utf-8').decode(bytes), 'application/xml');
    if (d.querySelector('parsererror')) return bytes;
    d.querySelectorAll('lyric').forEach(l => { const s = l.querySelector('syllabic'), t = l.querySelector('text'); if (s && t && /^(begin|middle)$/.test(s.textContent.trim()) && !/-\s*$/.test(t.textContent)) t.textContent = t.textContent.trim() + '-'; });
    return new TextEncoder().encode('<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(d.documentElement));
  }

  /* opt: { track (Nummer der Spur), name (Dateiname), say } */
  async function read(bytes, opt = {}) {
    if (opt.say) opt.say('Noten werden gelesen …', 0.2);
    const at = await load();
    if (opt.xml) bytes = joinSyllables(bytes);
    let sc;
    try { sc = at.importer.ScoreLoader.loadScoreFromBytes(bytes, new at.Settings()); }
    catch (e) { console.warn(e); throw new Error(`„${opt.name || 'Die Datei'}“ konnte ich nicht lesen. Es gehen Guitar Pro (.gp, .gpx, .gp3 bis .gp5) und MusicXML.`); }
    const notes = [];
    // Spuren: Gitarren mit Tab zuerst; gibt es keine, jede andere Stimme mit Tönen
    const all = sc.tracks.flatMap((t, i) => t.staves.map((st, k) => ({ i: i * 10 + k, st, name: (t.name || `Spur ${i + 1}`).trim() + (k ? ` (${k + 1})` : ''), n: plays(st) }))).filter(x => x.n && !x.st.isPercussion);
    let list = all.filter(x => isGuitar(x.st));
    const auto = !list.length;
    if (auto) list = all.filter(x => !(x.st.isStringed && x.st.stringTuning.tunings.length < 6));
    if (!list.length) throw new Error(all.length ? 'In der Datei ist keine Gitarrenspur mit 6 Saiten.' : 'In der Datei stehen keine Töne.');
    const score = x => x.n * (/bass/i.test(x.name) ? 0.2 : 1) * (/guit|git|acoust|akust|nylon|steel|finger|picking/i.test(x.name) ? 1.5 : 1) * (/voc|voice|gesang|sing/i.test(x.name) && !auto ? 0.4 : 1);
    const best = list.slice().sort((a, b) => score(b) - score(a))[0];
    const tr = list.find(x => x.i === opt.track) || best, st = tr.st;
    if (auto) notes.push('Die Datei enthält Noten, aber keine Tab. Die Bünde hat die App selbst gewählt, so tief wie möglich.');
    if (!auto && st.stringTuning.tunings.length > 6) notes.push('Die Spur ist für 7 oder mehr Saiten geschrieben, die tiefste Saite fehlt hier.');

    const bars = barsOf(st, auto), order = playOrder(sc.masterBars);
    // Liedtext und Akkordnamen stehen oft in einer anderen Spur (Gesang)
    const spare = what => { if (bars.some(b => b.some(e => e[what]))) return null; const o = sc.tracks.flatMap(t => t.staves).find(s => s !== st && s.bars.some(b => b.voices.some(v => v.beats.some(be => what === 'lyr' ? be.lyrics && be.lyrics[0] : be.chord && be.chord.name)))); return o ? barsOf(o, true) : null; };
    const lyrB = spare('lyr') || bars, chB = spare('chord') || bars;

    // Raster: so viele Zellen je Viertel, dass jeder Ton genau auf einer Spalte liegt
    const res = evs => [2, 4, 3, 6, 8, 12].find(k => evs.every(e => { const x = e.t / Q * k; return Math.abs(x - Math.round(x)) < 0.04; })) || 12;
    const lines = [], NAMES = ['e', 'B', 'G', 'D', 'A', 'E'];
    const num = sc.masterBars[0];
    const tune = auto ? null : st.stringTuning.tunings.slice(0, 6);
    if (st.capo) lines.push(`Capo: ${st.capo}`);
    if (tune) {
      const t = Music.TUNINGS.find(x => x.midis.every((m, i) => m === tune[5 - i]));
      if (t && t.id !== 'standard') lines.push(`Tuning: ${tune.slice().reverse().map(m => Music.SHARP[m % 12]).join(' ')}`);
      if (!t) notes.push(`Die Stimmung ${tune.slice().reverse().map(m => Music.SHARP[m % 12]).join(' ')} kennt die App nicht, gerechnet wird mit der Standardstimmung.`);
    }
    if (sc.tempo) lines.push(`Tempo: ${Math.round(sc.tempo)} bpm`);
    // häufigste Taktlänge in Vierteln (6/8 = 3 Viertel)
    const lens = {};
    order.forEach(i => { const l = sc.masterBars[i].calculateDuration() / Q; lens[l] = (lens[l] || 0) + 1; });
    const bpb = +Object.entries(lens).sort((a, b) => b[1] - a[1])[0][0];
    if ([2, 3, 6].includes(bpb)) lines.push(`Time: ${bpb}/4`);
    if (num && num.timeSignatureDenominator === 8 && bpb === 3) notes.push(`Der ${num.timeSignatureNumerator}/8-Takt wird als 3 Schläge gezählt.`);
    else if (![2, 3, 4, 6].includes(bpb)) notes.push(`Der Takt ist ${num.timeSignatureNumerator}/${num.timeSignatureDenominator}. Beim Mitspielen zählt die App trotzdem in 4/4.`);

    let row = null, nBars = 0;
    const flush = () => {
      if (!row) return;
      const chordRow = row.ch.reduce((s, c) => (s && s.length >= c.x ? s + ' ' : s.padEnd(c.x)) + c.t, '');
      const lyr = row.ly.reduce((s, c) => (s && s.length >= c.x ? s + (/-$/.test(s) ? '' : ' ') : s.padEnd(c.x)) + c.t, '');
      if (chordRow.trim()) lines.push(chordRow.trimEnd());
      lines.push(row.cnt.trimEnd(), ...row.str);
      if (lyr.trim()) lines.push(lyr);
      lines.push('');
      row = null;
    };
    let lastChord = '';
    order.forEach((i, at) => {
      const mb = sc.masterBars[i], evs = bars[i] || [], beats = mb.calculateDuration() / Q;
      if (mb.section && !(at && order[at - 1] === i)) {
        const nm = (mb.section.text || mb.section.marker || '').trim();
        if (nm) { flush(); lines.push(`[${nm.replace(/[[\]]/g, '')}]`); lastChord = ''; }
      }
      const k = res(evs), wide = evs.some(e => e.notes.some(n => n.f > 9)) ? 3 : 2;
      const cell = k === 2 ? wide + 1 : wide, per = k * cell, W = Math.max(1, Math.round(beats * per));
      // Zeile voll, oder andere Rasterbreite: neue Zeile (die Zählzeiten gelten je Zeile)
      if (row && (row.per !== per || row.str[0].length + W > 74)) flush();
      if (!row) row = { per, cnt: '  ', str: NAMES.map(n => n + '|'), ch: [], ly: [] };
      const x0 = row.str[0].length, col = t => Math.round(t / Q * k) * cell;
      const g = NAMES.map(() => new Array(W).fill('-'));
      evs.forEach(e => e.notes.forEach(n => {
        const c = col(e.t), t = n.x ? 'x' : String(n.f);
        if (c >= W) return;
        for (let q = 0; q < t.length && c + q < W; q++) g[n.s - 1][c + q] = t[q];
        if (n.h && c + t.length < W) g[n.s - 1][c + t.length] = n.h;
      }));
      row.str = row.str.map((s, q) => s + g[q].join('') + '|');
      const cnt = new Array(W + 1).fill(' ');
      for (let b = 0; b < beats; b++) { cnt[Math.round(b * per)] = String((b % 9) + 1); if ((b + 0.5) * per < W) cnt[Math.round((b + 0.5) * per)] = '&'; }
      row.cnt = row.cnt.padEnd(x0) + cnt.join('');
      (chB[i] || []).forEach(e => { if (!e.chord) return; const c = e.chord.replace(/♯/g, '#').replace(/♭/g, 'b').replace(/\s+/g, ''); if (c !== lastChord && Sheet.normalize(c, false)) row.ch.push({ x: x0 + col(e.t), t: c }); lastChord = c; });
      // bei einer Wiederholung gilt der Text nur für den ersten Durchgang
      if (order.indexOf(i) === at) (lyrB[i] || []).forEach(e => { if (e.lyr) row.ly.push({ x: x0 + col(e.t), t: e.lyr }); });
      nBars++;
    });
    flush();
    return { text: lines.join('\n').trim(), title: (sc.title || '').trim(), artist: (sc.artist || sc.words || sc.music || '').trim(), bars: nBars, notes,
      tracks: list.map(x => ({ i: x.i, name: x.name, n: x.n })), track: tr.i };
  }

  return { read, _internal: { playOrder } };
})();
