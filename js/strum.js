/* Anschlagmuster (Strumming Patterns).
   Ein Muster ist ein Raster pro Takt: Länge = Schläge × Unterteilung (2 = Achtel, 3 = Triolen, 4 = Sechzehntel).
   Mehrere Takte trennt „|“, z. B. 'D-D-D-DU|DUDUD-DU'. Wie sie sich auf die Akkorde verteilen, steht bei track().
   D = Abschlag, U = Aufschlag, x = abgedämpft (Chuck), B = Basston, b = Wechselbass, - = Pause (Hand schwingt weiter). */
window.Strum = (function () {
  const PATTERNS = [
    { id: 'pop', bpb: 4, p: 'D-DU-UDU', name: 'Pop/Folk-Klassiker', desc: 'Das Muster für hunderte Songs' },
    { id: 'down4', bpb: 4, p: 'D-D-D-D-', name: 'Vier Abschläge', desc: 'Einfach und solide' },
    { id: 'du8', bpb: 4, p: 'DUDUDUDU', name: 'Durchgehend ab-auf', desc: 'Gleichmäßige Achtel' },
    { id: 'rock8', bpb: 4, p: 'DDDDDDDD', name: 'Rock-Achtel', desc: 'Nur Abschläge, treibend' },
    { id: 'ballad', bpb: 4, p: 'D---D-DU', name: 'Ballade', desc: 'Ruhig, viel Raum' },
    { id: 'ballad2', bpb: 4, p: 'D-DU-UD-', name: 'Ballade 2', desc: 'Weich mit Synkope' },
    { id: 'country', bpb: 4, p: 'D-DUD-DU', name: 'Country', desc: 'Federnder Groove' },
    { id: 'chuck', bpb: 4, p: 'D-xU-UxU', name: 'Mit Dämpfer', desc: 'x = Saiten mit der Hand abdämpfen' },
    { id: 'offbeat', bpb: 4, p: '-U-U-U-U', name: 'Offbeat/Reggae', desc: 'Nur auf das „und“' },
    { id: 'boom', bpb: 4, p: 'B-D-b-D-', name: 'Bass-Schlag', desc: 'Basston, Schlag, Wechselbass, Schlag' },
    { id: 'boom2', bpb: 4, p: 'B-DUb-DU', name: 'Boom-Chicka', desc: 'Basston, dann ab-auf (Country, Folk)' },
    { id: 'six16', bpb: 4, p: 'D-D-D-DU-UD-DU-U', name: '16tel-Groove', desc: 'Sechzehntel: schnelles Pendeln, viele Aufschläge' },
    { id: 'funk16', bpb: 4, p: 'D-DUxUDUD-DUxUDU', name: '16tel mit Dämpfer', desc: 'Sechzehntel mit Chuck auf 2 und 4' },
    { id: 'waltz', bpb: 3, p: 'D-D-D-', name: 'Walzer', desc: 'Drei Abschläge' },
    { id: 'waltz2', bpb: 3, p: 'D-DUDU', name: 'Walzer mit Aufschlägen', desc: 'Klassisch im 3/4' },
    { id: 'waltzb', bpb: 3, p: 'B-D-D-', name: 'Walzer mit Basston', desc: 'Bass, Schlag, Schlag' },
    { id: 'six8', bpb: 3, p: 'D-DUD-', name: '6/8-Gefühl', desc: 'Wiegend' },
    { id: 'march2', bpb: 2, p: 'D-DU', name: 'Zweier', desc: 'Für 2/4-Takt' },
    { id: 'polka', bpb: 2, p: 'B-D-', name: 'Polka', desc: 'Bass und Schlag im 2/4-Takt' },
    { id: 'six', bpb: 6, p: 'D-D-DUD-D-DU', name: 'Sechser', desc: 'Für 6/4-Takt' },
  ];
  const SUB_COUNT = { 1: [''], 2: ['', '+'], 3: ['', '+', 'a'], 4: ['', 'e', '+', 'a'] };
  const VALID = /^[DUxXBb-]+$/;

  const barsOf = p => String(p || '').split('|');
  const subOf = pat => Math.max(1, Math.round(barsOf(pat.p)[0].length / (pat.bpb || 4)));
  function forBpb(bpb) { return PATTERNS.filter(p => p.bpb === bpb); }
  function get(id, bpb) { return PATTERNS.find(p => p.id === id && (!bpb || p.bpb === bpb)) || forBpb(bpb || 4)[0] || PATTERNS[0]; }
  function defaultFor(bpb) { return bpb === 3 ? 'waltz2' : bpb === 2 ? 'march2' : bpb === 6 ? 'six' : 'pop'; }
  /* Alle Takte eines Musters haben dieselbe Unterteilung */
  function valid(p, bpb) {
    if (!p || !bpb) return false;
    const bars = barsOf(p), sub = bars[0].length / bpb;
    return Number.isInteger(sub) && sub >= 1 && sub <= 4 && bars.every(b => VALID.test(b) && b.length === bars[0].length);
  }

  /* Text → Raster. Zwei Schreibweisen:
     1. Raster mit Pausen: "D-DU-UDU", "D . D U . U D U" (jedes Zeichen ein Achtel bzw. Sechzehntel)
     2. Gruppen wie in vielen Chord-Sheets: "D DU UDU", "↓ ↓↑ ↑↓↑", "down down-up up-down-up".
        Dann gilt die Pendel-Regel: Abschläge fallen auf den Schlag, Aufschläge auf das „und“. */
  function fromText(str, bpb = 4, sub0) {
    if (!str) return null;
    // Mehrere ganze Takte als Raster, z. B. "D-D-D-DU | DUDUD-DU"
    const many = String(str).split('|').map(x => x.replace(/[\s]/g, '').replace(/[._]/g, '-')).filter(Boolean);
    if (many.length > 1 && many.every(x => /-/.test(x) && x.length >= bpb * 2) && valid(many.join('|'), bpb)) return many.join('|');
    let s = String(str).trim()
      .replace(/[↓⬇⇓]/g, 'D').replace(/[↑⬆⇑]/g, 'U').replace(/[✕×✖]/g, 'x');
    const words = /\b(?:down|up|ab|auf|runter|hoch|chuck|mute|bass)\b/i.test(s);
    s = s.replace(/\b(?:down|ab|runter)\b/gi, 'D').replace(/\b(?:up|auf|hoch)\b/gi, 'U')
      .replace(/\b(?:chuck|mute)\b/gi, 'x').replace(/\bbass\b/gi, 'B')
      .replace(/d/g, 'D').replace(/u/g, 'U').replace(/X/g, 'x');
    if (words) s = s.replace(/([DUxBb])\s*-\s*(?=[DUxBb])/g, '$1');
    s = s.replace(/[|,;]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!s) return null;
    // Raster-Schreibweise: enthält Pausenzeichen
    if (/[-._]/.test(s)) {
      const p = s.replace(/[._]/g, '-').replace(/\s+/g, '');
      if (!VALID.test(p)) return null;
      for (const sub of sub0 ? [sub0] : [2, 4, 3, 1]) if (p.length === bpb * sub) return p;
      // Mehrere Takte geschrieben? Nur den ersten nehmen
      for (const sub of [2, 4]) if (p.length % (bpb * sub) === 0) return p.slice(0, bpb * sub);
      // Zu kurz: auffüllen
      if (p.length < bpb * 2) return p.padEnd(bpb * 2, '-');
      if (p.length < bpb * 4) return p.padEnd(bpb * 4, '-');
      return null;
    }
    const strokes = s.replace(/\s+/g, '');
    if (!VALID.test(strokes)) return null;
    for (const sub of sub0 ? [sub0] : [2, 4]) {
      const r = pendulum(strokes, bpb * sub);
      if (r) return r;
    }
    return null;
  }
  function pendulum(strokes, slots) {
    let out = '';
    for (const c of strokes) {
      const wantDown = c !== 'U';
      // Abschläge (auch Dämpfer und Basstöne) auf gerade Positionen, Aufschläge auf ungerade
      while (out.length < slots && (out.length % 2 === 0) !== wantDown) out += '-';
      if (out.length >= slots) return null;
      out += c;
    }
    return out.padEnd(slots, '-');
  }

  /* Raster → lesbare Pfeile, z. B. "↓ – ↓↑ – ↑↓↑" */
  const GLYPH = { D: '↓', U: '↑', x: '✕', X: '✕', B: 'B', b: 'b', '-': '' };
  function arrows(p) {
    return p.split('').map(c => c === '-' ? '·' : GLYPH[c] || c).join(' ');
  }

  /* Leichtere Varianten automatisch ableiten (Achtel, nur Abschläge, Viertel) */
  function easier(p, bpb) {
    p = barsOf(p)[0];
    const sub = p.length / bpb;
    let q = p;
    if (sub === 4) q = p.split('').filter((c, i) => i % 2 === 0).map((c, j) => j % 2 && c === 'D' ? 'U' : c).join('');
    else if (sub === 3) q = Array.from({ length: bpb }, (_, k) => p[k * 3] + p[k * 3 + 2]).join('');
    else if (sub === 1) q = p.split('').map(c => c + '-').join('');
    const downs = q.split('').map(c => c === 'U' ? '-' : c === 'x' ? 'D' : c).join('');
    const quarters = Array.from({ length: bpb }, (_, k) => /[Bb]/.test(q[k * 2]) ? q[k * 2] : 'D').join('-') + '-';
    const out = [];
    [q, downs, quarters].forEach(x => { if (x !== p && !out.includes(x) && /[DUBbx]/.test(x)) out.push(x); });
    return out;
  }

  /* Muster zeichnen, mehrere Takte untereinander. active = laufendes Feld, durchgezählt über alle Takte */
  function html(pat, active = -1) {
    const sub = pat.sub || subOf(pat), counts = [];
    for (let b = 0; b < pat.bpb; b++) SUB_COUNT[sub].forEach((c, k) => counts.push(k === 0 ? String(b + 1) : c));
    const cls = c => c === '-' ? 'rest' : c === 'U' ? 'up' : c === 'x' || c === 'X' ? 'mute' : c === 'B' || c === 'b' ? 'bass' : 'down';
    let i = -1;
    const rows = barsOf(pat.p).map(p => `<div class="strum ${sub >= 4 ? 'dense' : ''}">${p.split('').map((c, k) => (i++, `<div class="sc ${cls(c)} ${i === active ? 'on' : ''} ${sub > 1 && k % sub === 0 ? 'beat' : ''}" data-i="${i}">
      <span class="g">${GLYPH[c] || ''}</span><span class="n">${counts[k] || ''}</span></div>`)).join('')}${'<i></i>'.repeat(pat.pad || 0)}</div>`);
    return rows.length > 1 ? `<div class="strumbars">${rows.join('')}</div>` : rows[0];
  }

  /* Einen Anschlag spielen: Basstöne zupfen, sonst schlagen. Bei Mustern mit Basston klingen
     die Schläge nur auf den hohen Saiten. */
  function play(c, midis, t, gain, withBass) {
    if (!midis || !midis.length || c === '-') return;
    if (c === 'B' || c === 'b') {
      AudioEngine.playMidi(c === 'B' ? midis[0] : altBass(midis), Math.max(0, t - AudioEngine.ctx.currentTime), gain * 1.5);
      return;
    }
    AudioEngine.strumAt(withBass && c === 'D' && midis.length > 4 ? midis.slice(2) : midis, c, t, gain);
  }
  function altBass(midis) {
    const root = midis[0] % 12;
    const fifth = midis.slice(1, 4).find(m => (m - root + 120) % 12 === 7);
    return fifth || midis[1] || midis[0];
  }

  /* Muster in Schleife abspielen. getMidis(barIndex) liefert die Töne des Akkords, onStep(Feld, Takt) zählt die Felder
     über alle Takte des Musters. */
  function player({ pattern, bpm, getMidis, onStep }) {
    const cells = barsOf(pattern.p).join(''), slots = cells.length, sub = subOf(pattern), bar = pattern.bpb * sub;
    const clock = AudioEngine.createClock({
      bpm, beatsPerBar: pattern.bpb, subdiv: sub, clickEvery: clickEvery(bpm, pattern.bpb),
      onSchedule: (k, t) => play(cells[k % slots], getMidis(Math.floor(k / bar)), t, 0.38, /[Bb]/.test(cells)),
      onBeat: k => onStep && onStep(k % slots, Math.floor(k / bar)),
    });
    return clock.start();
  }

  /* Schnelle Lieder (ab 160 BPM): Klick nur auf 1 und 3 (3/4-Takt: nur auf die 1), zwei Takte einzählen */
  const isFast = bpm => bpm >= 160;
  const clickEvery = (bpm, bpb) => !isFast(bpm) ? 1 : bpb % 2 ? bpb : 2;
  function countIn(bpm, bpb) {
    const every = clickEvery(bpm, bpb), beats = bpb * (isFast(bpm) ? 2 : 1);
    // Zahl beim Einzählen: erst ruhig „1, 2“, im letzten Takt jeder Schlag
    return { beats, label: b => b >= beats - bpb ? String(b % bpb + 1) : b % every ? null : String(b / every + 1) };
  }

  /* ---------- Muster auf ein Lied legen ----------
     Regel (für jedes Lied, auch selbst eingefügte): Eine Zeile Muster gehört immer zu genau EINEM Akkord.
     Jeder Akkord fängt auf der 1 mit seinem eigenen Muster an, nie wechselt der Akkord mitten in einer Zeile.
     events = Zeitleiste (Sheet.timeline), patFor(Teil, Akkord) = Muster dieses Akkords (partFor).
     Ergebnis: Zeilen {start, len, sub, p, chord, n, sec, tab}, p = was gespielt wird, n = wievielte Zeile des Akkords.
     - Ein Akkord über mehrere Takte bekommt mehrere Zeilen. Mehrtaktige Muster laufen dabei weiter und beginnen
       beim nächsten Akkord von vorn.
     - cyc: Muster einer Aufnahme, das über mehrere Akkorde läuft (Wonderwall): jeder Akkord bekommt den Takt, der in der
       Aufnahme auf ihn fällt. Auch dort steht am Anfang jedes Akkords ein Schlag.
     - Kurze Akkorde (halber Takt) bekommen eine kurze Zeile mit dem Anfang des Musters. */
  function track(events, patFor, bpb) {
    const out = [], eps = 1e-6, bars = events.map(e => e.tab ? 0 : Math.ceil(e.beats / bpb - eps));
    let from = 0;   // Anfang des Liedteils
    events.forEach((e, i) => {
      if (i && (events[i - 1].si !== e.si || !!events[i - 1].tab !== !!e.tab)) from = e.start;
      const pat = patFor(e.sec, e.chord), rows = barsOf(pat.p), sub = subOf(pat), end = e.start + e.beats;
      // Ein Muster, das länger ist als jeder Akkord des Teils, käme sonst nie bis zum Ende: dann läuft es über die Akkorde weiter
      const cyc = !e.tab && !pat.own && (pat.cyc || (rows.length > 1 && events.every((x, k) => x.si !== e.si || bars[k] < rows.length)));
      for (let n = 0, at = e.start; at < end - eps; n++) {
        const inBar = cyc ? ((at - from) % bpb + eps) % bpb - eps : 0, len = Math.min(bpb - inBar, end - at);
        const full = rows[(cyc ? Math.floor((at - from) / bpb + eps) : n) % rows.length], c0 = Math.round(inBar * sub);
        let p = full.slice(c0, c0 + Math.max(1, Math.round(len * sub)));
        if (!n && rows[0][0] !== '-') p = p[0] === '-' ? rows[0].slice(0, p.length) : p.replace(/^b/, 'B');   // neuer Akkord: Schlag auf die 1, Basston = Grundton
        out.push({ start: at, len, sub, p, chord: e.chord, n, ev: i, sec: e.sec, tab: !!e.tab });
        at += len;
      }
    });
    return out;
  }
  /* Zeile und Feld zu einem Schlag. i ist nur ganzzahlig, wenn dort ein Feld beginnt. */
  function rowAt(trk, sb) {
    let a = 0, b = trk.length - 1;
    while (a < b) { const m = (a + b + 1) >> 1; if (trk[m].start <= sb + 1e-6) a = m; else b = m - 1; }
    const row = trk[a], x = (sb - row.start) * row.sub, i = Math.round(x);
    return { row, k: a, i: Math.abs(x - i) < 1e-4 ? i : -1, cell: Math.floor(x + 1e-4), beat: Math.floor(sb - row.start + 1e-6) };
  }
  /* Gemeinsames Raster aller Muster eines Liedes: Ticks pro Schlag */
  function ticks(opt, bpb) {
    const gcd = (a, b) => b ? gcd(b, a % b) : a;
    return opt.parts.map(pt => pt.p).concat(Object.values(opt.chords || {})).map(p => subOf({ p, bpb })).reduce((a, b) => a * b / gcd(a, b), 1);
  }
  /* Eine Zeile zeichnen: links der Akkord, daneben sein Muster, gezählt ab 1. Kurze Zeilen bleiben links, Felder überall gleich breit. */
  function rowHtml(row, bpb, label) {
    let beats = row.len, sub = row.sub;
    if (sub === 4 && beats * 2 <= bpb) { beats *= 2; sub = 2; }   // halber Takt mit Sechzehnteln: als vier Schläge mit „und“ zählen
    const pad = Math.max(0, Math.round((bpb - beats) * sub));
    return `<div class="patrow"><b class="patch">${label === undefined ? Music.displayChord(row.chord || '') : label}</b>${html({ p: row.p, bpb: beats, sub, pad })}</div>`;
  }
  /* Anzeige beim Mitspielen: der laufende Akkord mit seinem Muster, darunter blass die nächste Zeile */
  function nowHtml(trk, k, bpb) {
    const nx = trk[k + 1];
    return `<div class="patnow">${rowHtml(trk[k], bpb, trk[k].tab ? '' : undefined)}</div><div class="patnext">${nx && !nx.tab ? rowHtml(nx, bpb) : ''}</div>`;
  }
  /* Übersicht für die Liedseite: welche Akkorde welches Muster haben.
     [{rows: [Zeilen], chords: [{c, x}], short}], x = wie oft hintereinander (0 = unterschiedlich) */
  function groups(trk) {
    const evs = new Map(), out = new Map();
    trk.forEach(r => { if (!r.tab) evs.set(r.ev, (evs.get(r.ev) || []).concat(r)); });
    evs.forEach(rows => {
      let x = 1, base = rows;
      for (let n = 1; n < rows.length; n++) if (rows.length % n === 0 && rows.every((r, i) => r.p === rows[i % n].p)) { base = rows.slice(0, n); x = rows.length / n; break; }
      // Gleiches Muster, nur länger gehalten: zusammenfassen
      const key = base.map(r => r.p).join('|'), g = out.get(key) || out.set(key, { rows: base, chords: [] }).get(key);
      const c = g.chords.find(y => y.c === rows[0].chord);
      if (!c) g.chords.push({ c: rows[0].chord, x, n: 1 }); else { c.n++; if (c.x !== x) c.x = 0; }
    });
    // Beginnt ein Akkord mitten im Takt und klingt weiter, ist das kein eigenes Muster: nur zeigen, wenn er sonst fehlen würde
    const all = [...out.values()], odd = g => g.rows.length > 1 && g.rows[0].len < g.rows[1].len;
    return all.filter(g => !odd(g) || g.chords.some(c => !all.some(h => !odd(h) && h.chords.some(x => x.c === c.c))));
  }

  /* ---------- Rhythmus-Varianten eines Liedes ----------
     Lied-Daten: rhythms: [{ label, p, desc, parts: { Refrain: '…' }, chords: { Am: '…' } }, …]. Die erste ist das Original.
     p gilt für jeden Akkord, parts für einzelne Liedteile, chords für einzelne Akkorde (Name wie im Lied, geht vor). */
  function optionsFor(song) {
    const bpb = song.bpb || 4;
    let list = (song.rhythms || []).filter(r => valid(r.p, bpb)).map((r, i) => ({
      key: 'r' + i, label: r.label || (i === 0 ? 'Original' : 'Variante ' + i), desc: r.desc || '', orig: i === 0, src: r.src || '', cyc: !!r.cyc,
      chords: Object.fromEntries(Object.entries(r.chords || {}).filter(([, p]) => valid(p, bpb))),
      parts: [{ sec: '', p: r.p }].concat(Object.entries(r.parts || {}).filter(([, p]) => valid(p, bpb)).map(([sec, p]) => ({ sec, p }))),
    }));
    if (!list.length) {
      const base = song.pattern ? get(song.pattern, bpb) : get(defaultFor(bpb), bpb);
      list = [{ key: 'r0', label: 'Vorschlag', desc: base.desc + '. Das Original-Muster kannst du beim Bearbeiten festlegen.', orig: false, guess: true, parts: [{ sec: '', p: base.p }] }];
    }
    // Leichtere Variante ergänzen, falls keine angegeben
    if (list.length === 1) {
      const e = easier(list[0].parts[0].p, bpb);
      if (e.length) list.push({ key: 'auto1', label: 'Leichter', desc: 'Automatisch vereinfacht: weniger Aufschläge', parts: [{ sec: '', p: e[e.length > 1 ? 1 : 0] }] });
    }
    return list;
  }
  function libOption(id, bpb) {
    const p = get(id, bpb);
    return { key: 'lib:' + p.id, label: p.name, desc: p.desc, lib: true, chords: {}, parts: [{ sec: '', p: p.p }] };
  }
  function resolve(song, key) {
    const bpb = song.bpb || 4;
    if (key && key.startsWith('lib:')) return libOption(key.slice(4), bpb);
    const list = optionsFor(song);
    return list.find(o => o.key === key) || list[0];
  }
  const secKey = n => String(n || '').toLowerCase().replace(/\d+/g, '').replace(/chorus/, 'refrain').replace(/verse|vers\b/, 'strophe').trim();
  /* Muster für einen Akkord in einem Abschnitt (z. B. "Refrain 2" → Teil "Refrain") */
  function partFor(opt, secName, bpb, chord) {
    const k = secKey(secName);
    const part = (k && opt.parts.find(x => x.sec && (secKey(x.sec) === k || k.startsWith(secKey(x.sec))))) || opt.parts[0];
    const own = chord && opt.chords && opt.chords[chord];
    return { p: own || part.p, bpb, name: opt.label, sec: part.sec, own: !!own, cyc: !!opt.cyc };
  }

  /* Muster vorspielen: 1 Takt einzählen (nicht spielen, dabei wird die Mikrofon-Verzögerung gemessen),
     dann `bars` Takte das Muster spielen. Ergebnis: Raster, Richtung nach der Pendel-Regel
     (auf dem Schlag ab, dazwischen auf). */
  function capture({ bpm, bpb, sub = 2, bars = 4, onBeat, onDone }) {
    AudioEngine.ensure();
    AudioEngine.resetOnsets();
    const slots = bpb * sub, slotDur = 60 / bpm / sub, ci = bpb * sub, total = bars * slots;
    const clicks = [], onsets = [], ciOnsets = [];
    let firstT = 0, endT = 0, raf = 0, done = false, cal = null;
    const clock = AudioEngine.createClock({
      bpm, beatsPerBar: bpb, subdiv: sub, clicks: false,
      onSchedule: (k, t) => {
        if (k % sub === 0 && k < ci + total) { AudioEngine.click(t, (k / sub) % bpb === 0, true); clicks.push(t); }
        if (k === ci) firstT = t;
        if (k === ci + total) endT = t;
      },
      onBeat: k => { if (!done && k % sub === 0 && k < ci + total) onBeat && onBeat(k / sub - bpb, k < ci); },
    }).start();
    function calibrate() {
      const pairs = [];
      clicks.filter(t => t < firstT).forEach(t => { const o = ciOnsets.find(x => x.t > t - 0.01 && x.t < t + 0.3); if (o) pairs.push({ d: o.t - t, level: o.level }); });
      if (pairs.length < 3) return null;
      const ds = pairs.map(x => x.d).sort((a, b) => a - b);
      if (ds[ds.length - 1] - ds[0] > 0.03) return null;
      return { lat: ds[ds.length >> 1], level: Math.max(...pairs.map(x => x.level)) };
    }
    function finish() {
      done = true; clock.stop(); cancelAnimationFrame(raf);
      const lat = cal ? cal.lat : 0.06;
      const hits = new Array(slots).fill(0);
      onsets.forEach(o => {
        if (cal && o.level < cal.level * 1.6 && clicks.some(t => Math.abs(o.t - (t + cal.lat)) < 0.02)) return;
        const rel = (o.t - lat - firstT) / slotDur, idx = Math.round(rel);
        if (Math.abs(rel - idx) > 0.4 || idx < 0 || idx >= total) return;
        hits[idx % slots]++;
      });
      const need = Math.max(1, Math.ceil(bars / 2));
      const p = hits.map((h, i) => h >= need ? (i % 2 === 0 ? 'D' : 'U') : '-').join('');
      onDone && onDone(/[DU]/.test(p) ? p : null, { hits, calibrated: !!cal, strokes: onsets.length });
    }
    (function loop() {
      if (done) return;
      raf = requestAnimationFrame(loop);
      AudioEngine.pollOnsets().forEach(o => { if (!firstT || o.t < firstT - slotDur * 0.5) ciOnsets.push(o); else onsets.push(o); });
      if (firstT && cal === null && AudioEngine.ctx.currentTime > firstT) cal = calibrate() || false;
      if (endT && AudioEngine.ctx.currentTime > endT + 0.3) finish();
    })();
    return { stop() { if (!done) { done = true; clock.stop(); cancelAnimationFrame(raf); } } };
  }

  return { PATTERNS, forBpb, get, defaultFor, valid, fromText, arrows, easier, html, play, player, subOf, optionsFor, resolve, partFor, libOption, capture, barsOf, track, rowAt, ticks, rowHtml, nowHtml, groups, clickEvery, countIn };
})();
