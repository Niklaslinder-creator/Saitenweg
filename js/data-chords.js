/* Griffbilder: frets von tiefer E-Saite (6) bis hoher e-Saite (1). -1 = nicht spielen, 0 = leer.
   fingers: 1 Zeigefinger … 4 kleiner Finger. barre: {fret, from, to} (Saitenindex 0..5). */
window.CHORDS = {
  'C':     { frets: [-1, 3, 2, 0, 1, 0], fingers: [0, 3, 2, 0, 1, 0], level: 1 },
  'D':     { frets: [-1, -1, 0, 2, 3, 2], fingers: [0, 0, 0, 1, 3, 2], level: 1 },
  'E':     { frets: [0, 2, 2, 1, 0, 0], fingers: [0, 2, 3, 1, 0, 0], level: 1 },
  'G':     { frets: [3, 2, 0, 0, 0, 3], fingers: [2, 1, 0, 0, 0, 3], level: 1 },
  'A':     { frets: [-1, 0, 2, 2, 2, 0], fingers: [0, 0, 1, 2, 3, 0], level: 1 },
  'Am':    { frets: [-1, 0, 2, 2, 1, 0], fingers: [0, 0, 2, 3, 1, 0], level: 1 },
  'Em':    { frets: [0, 2, 2, 0, 0, 0], fingers: [0, 2, 3, 0, 0, 0], level: 1 },
  'Dm':    { frets: [-1, -1, 0, 2, 3, 1], fingers: [0, 0, 0, 2, 3, 1], level: 1 },
  'E7':    { frets: [0, 2, 0, 1, 0, 0], fingers: [0, 2, 0, 1, 0, 0], level: 2 },
  'A7':    { frets: [-1, 0, 2, 0, 2, 0], fingers: [0, 0, 2, 0, 3, 0], level: 2 },
  'D7':    { frets: [-1, -1, 0, 2, 1, 2], fingers: [0, 0, 0, 2, 1, 3], level: 2 },
  'G7':    { frets: [3, 2, 0, 0, 0, 1], fingers: [3, 2, 0, 0, 0, 1], level: 2 },
  'C7':    { frets: [-1, 3, 2, 3, 1, 0], fingers: [0, 3, 2, 4, 1, 0], level: 2 },
  'B7':    { frets: [-1, 2, 1, 2, 0, 2], fingers: [0, 2, 1, 3, 0, 4], level: 2 },
  'Am7':   { frets: [-1, 0, 2, 0, 1, 0], fingers: [0, 0, 2, 0, 1, 0], level: 2 },
  'Em7':   { frets: [0, 2, 0, 0, 0, 0], fingers: [0, 2, 0, 0, 0, 0], level: 1 },
  'Cmaj7': { frets: [-1, 3, 2, 0, 0, 0], fingers: [0, 3, 2, 0, 0, 0], level: 2 },
  'Fmaj7': { frets: [-1, -1, 3, 2, 1, 0], fingers: [0, 0, 3, 2, 1, 0], level: 2 },
  'Dsus4': { frets: [-1, -1, 0, 2, 3, 3], fingers: [0, 0, 0, 1, 3, 4], level: 2 },
  'Asus2': { frets: [-1, 0, 2, 2, 0, 0], fingers: [0, 0, 1, 2, 0, 0], level: 2 },
  'Cadd9': { frets: [-1, 3, 2, 0, 3, 0], fingers: [0, 2, 1, 0, 3, 0], level: 2 },
  'F':     { frets: [1, 3, 3, 2, 1, 1], fingers: [1, 3, 4, 2, 1, 1], barre: { fret: 1, from: 0, to: 5 }, level: 3 },
  'Bm':    { frets: [-1, 2, 4, 4, 3, 2], fingers: [0, 1, 3, 4, 2, 1], barre: { fret: 2, from: 1, to: 5 }, level: 3 },
  'F#m':   { frets: [2, 4, 4, 2, 2, 2], fingers: [1, 3, 4, 1, 1, 1], barre: { fret: 2, from: 0, to: 5 }, level: 3 },
  'B':     { frets: [-1, 2, 4, 4, 4, 2], fingers: [0, 1, 2, 3, 4, 1], barre: { fret: 2, from: 1, to: 5 }, level: 3 },
  'E5':    { frets: [0, 2, 2, -1, -1, -1], fingers: [0, 1, 2, 0, 0, 0], level: 1 },
  'Bm7':   { frets: [-1, 2, 0, 2, 0, 2], fingers: [0, 1, 0, 2, 0, 3], level: 2 },
  'Dm7':   { frets: [-1, -1, 0, 2, 1, 1], fingers: [0, 0, 0, 2, 1, 1], level: 2 },
  'Gmaj7': { frets: [3, 2, 0, 0, 0, 2], fingers: [3, 2, 0, 0, 0, 1], level: 2 },
  'Dmaj7': { frets: [-1, -1, 0, 2, 2, 2], fingers: [0, 0, 0, 1, 1, 1], level: 2 },
  'Amaj7': { frets: [-1, 0, 2, 1, 2, 0], fingers: [0, 0, 2, 1, 3, 0], level: 2 },
  'Emaj7': { frets: [0, 2, 1, 1, 0, 0], fingers: [0, 3, 1, 2, 0, 0], level: 2 },
  'G6':    { frets: [3, 2, 0, 0, 0, 0], fingers: [2, 1, 0, 0, 0, 0], level: 2 },
  'Esus4': { frets: [0, 2, 2, 2, 0, 0], fingers: [0, 2, 3, 4, 0, 0], level: 2 },
  'Asus4': { frets: [-1, 0, 2, 2, 3, 0], fingers: [0, 0, 1, 2, 3, 0], level: 2 },
  'Dsus2': { frets: [-1, -1, 0, 2, 3, 0], fingers: [0, 0, 0, 1, 2, 0], level: 2 },
  'A7sus4':{ frets: [-1, 0, 2, 0, 3, 0], fingers: [0, 0, 2, 0, 3, 0], level: 2 },
  'Em9':   { frets: [0, 2, 0, 0, 0, 2], fingers: [0, 1, 0, 0, 0, 2], level: 2 },
  'D/F#':  { frets: [2, 0, 0, 2, 3, 2], fingers: [1, 0, 0, 2, 4, 3], level: 2 },
  'G/B':   { frets: [-1, 2, 0, 0, 3, 3], fingers: [0, 1, 0, 0, 3, 4], level: 2 },
  'C/G':   { frets: [3, 3, 2, 0, 1, 0], fingers: [3, 4, 2, 0, 1, 0], level: 2 },
  'C/B':   { frets: [-1, 2, 2, 0, 1, 0], fingers: [0, 2, 3, 0, 1, 0], level: 2 },
  'Am/G':  { frets: [3, 0, 2, 2, 1, 0], fingers: [4, 0, 2, 3, 1, 0], level: 2 },
  'A/C#':  { frets: [-1, 4, 2, 2, 2, 0], fingers: [0, 4, 1, 1, 1, 0], level: 2 },
  'Gsus4': { frets: [3, 3, 0, 0, 1, 3], fingers: [2, 3, 0, 0, 1, 4], level: 2 },
  'Csus2': { frets: [-1, 3, 0, 0, 1, 3], fingers: [0, 2, 0, 0, 1, 4], level: 2 },
  'A5':    { frets: [-1, 0, 2, 2, -1, -1], fingers: [0, 0, 1, 2, 0, 0], level: 1 },
};


/* Für Akkorde ohne festes Griffbild wird automatisch ein Barré-Griff berechnet
   (E-Form mit Grundton auf der tiefen E-Saite oder A-Form auf der A-Saite). */
const SHAPES = {
  E: {
    '':   { f: [0, 2, 2, 1, 0, 0], g: [1, 3, 4, 2, 1, 1] },
    'm':  { f: [0, 2, 2, 0, 0, 0], g: [1, 3, 4, 1, 1, 1] },
    '7':  { f: [0, 2, 0, 1, 0, 0], g: [1, 3, 1, 2, 1, 1] },
    'm7': { f: [0, 2, 0, 0, 0, 0], g: [1, 3, 1, 1, 1, 1] },
    '5':  { f: [0, 2, 2, null, null, null], g: [1, 3, 4, 0, 0, 0], noBarre: true },
  },
  A: {
    '':     { f: [null, 0, 2, 2, 2, 0], g: [0, 1, 2, 3, 4, 1] },
    'm':    { f: [null, 0, 2, 2, 1, 0], g: [0, 1, 3, 4, 2, 1] },
    '7':    { f: [null, 0, 2, 0, 2, 0], g: [0, 1, 3, 1, 4, 1] },
    'm7':   { f: [null, 0, 2, 0, 1, 0], g: [0, 1, 3, 1, 2, 1] },
    'maj7': { f: [null, 0, 2, 1, 2, 0], g: [0, 1, 3, 2, 4, 1] },
    'sus2': { f: [null, 0, 2, 2, 0, 0], g: [0, 1, 3, 4, 1, 1] },
    'sus4': { f: [null, 0, 2, 2, 3, 0], g: [0, 1, 2, 3, 4, 1] },
    '5':    { f: [null, 0, 2, 2, null, null], g: [0, 1, 3, 4, 0, 0], noBarre: true },
  },
};
const generatedChords = {};
window.getChord = function (name) {
  if (CHORDS[name]) return CHORDS[name];
  if (name in generatedChords) return generatedChords[name];
  const p = Music.parseChord(name);
  let best = null;
  if (p && /^([A-G])(#|b)?(|m|7|m7|maj7|sus2|sus4|5)$/.test(name)) {
    [['E', 4, 0], ['A', 9, 1]].forEach(([form, openPc, rootString]) => {
      const sh = SHAPES[form][p.type];
      if (!sh) return;
      let fret = (p.root - openPc + 12) % 12;
      if (fret === 0) fret = 12;
      if (!best || fret < best.fret) best = { form, fret, sh, rootString };
    });
  }
  let res = null;
  if (!best && p) {
    // Kein eigener Griff: Grundform ohne Bass/Zusätze zeigen
    const base = name.replace(/\/.*$/, '');
    const m = /^([A-G](?:#|b)?)(.*)$/.exec(base);
    let simple = null;
    if (m) {
      const q = m[2];
      simple = m[1] + (/^m(?!aj)/.test(q) || /^dim/.test(q) ? (/^m7/.test(q) ? 'm7' : 'm') : /^maj/.test(q) ? 'maj7' : /^(7|9|11|13)/.test(q) ? '7' : /^sus2/.test(q) ? 'sus2' : /sus/.test(q) ? 'sus4' : '');
    }
    if (simple && simple !== name) {
      const g = getChord(simple) || getChord(simple.replace(/(maj7|m7|7|sus2|sus4)$/, m => m.startsWith('m7') ? 'm' : ''));
      if (g) res = Object.assign({}, g, { approx: true, approxOf: simple });
    }
  }
  if (best) {
    const { fret, sh, rootString } = best;
    res = {
      frets: sh.f.map(x => x === null ? -1 : x + fret),
      fingers: sh.g.slice(),
      barre: sh.noBarre ? null : { fret, from: rootString, to: 5 },
      level: 3, generated: true,
    };
  }
  generatedChords[name] = res;
  return res;
};

window.chordMidis = function (name) {
  const c = getChord(name);
  const sh = Music.tuningShift();
  if (!c) { const p = Music.parseChord(name); return p ? p.pcs.map(pc => 48 + pc + sh) : []; }
  return c.frets.map((f, i) => f < 0 ? null : Music.STANDARD[i] + f + sh).filter(x => x !== null);
};
