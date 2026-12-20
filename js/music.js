/* Musiktheorie-Grundlagen: Noten, Intervalle, Akkorde, Tonarten */
window.Music = (function () {
  const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const FLAT  = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  // Leersaiten von tief (6) nach hoch (1) als MIDI-Nummern
  const STANDARD = [40, 45, 50, 55, 59, 64]; // E2 A2 D3 G3 B3 E4
  const STRING_LABELS = ['E', 'A', 'D', 'G', 'B', 'e'];

  // Stimmungen. shift = gleichmäßige Verschiebung gegenüber Standard (Griffe bleiben gleich, klingen tiefer)
  const TUNINGS = [
    { id: 'standard', name: 'Standard', short: 'E A D G H E', midis: [40, 45, 50, 55, 59, 64], shift: 0 },
    { id: 'half-down', name: 'Halbton tiefer', short: 'Es As Des Ges B Es', midis: [39, 44, 49, 54, 58, 63], shift: -1 },
    { id: 'whole-down', name: 'Ganzton tiefer', short: 'D G C F A D', midis: [38, 43, 48, 53, 57, 62], shift: -2 },
    { id: 'drop-d', name: 'Drop D', short: 'D A D G H E', midis: [38, 45, 50, 55, 59, 64], shift: null },
    { id: 'drop-cs', name: 'Drop C#', short: 'C# G# C# F# A# D#', midis: [37, 44, 49, 54, 58, 63], shift: null },
    { id: 'drop-c', name: 'Drop C', short: 'C G C F A D', midis: [36, 43, 48, 53, 57, 62], shift: null },
    { id: 'open-g', name: 'Open G', short: 'D G D G H D', midis: [38, 43, 50, 55, 59, 62], shift: null },
    { id: 'open-d', name: 'Open D', short: 'D A D F# A D', midis: [38, 45, 50, 54, 57, 62], shift: null },
    { id: 'open-e', name: 'Open E', short: 'E H E G# H E', midis: [40, 47, 52, 56, 59, 64], shift: null },
    { id: 'open-c', name: 'Open C', short: 'C G C G C E', midis: [36, 43, 48, 55, 60, 64], shift: null },
    { id: 'dadgad', name: 'DADGAD', short: 'D A D G A D', midis: [38, 45, 50, 55, 57, 62], shift: null },
  ];
  let tuning = TUNINGS[0];
  function setTuning(id) { tuning = TUNINGS.find(t => t.id === id) || TUNINGS[0]; }
  // Wie viele Halbtöne klingen Standard-Griffe tiefer? (nur bei gleichmäßig verschobenen Stimmungen)
  function tuningShift() { return tuning.shift || 0; }

  let germanNames = true; // H statt B

  function setGerman(v) { germanNames = !!v; }

  function pcName(pc, preferFlat) {
    pc = ((pc % 12) + 12) % 12;
    let n = (preferFlat ? FLAT : SHARP)[pc];
    if (germanNames) {
      if (n === 'B') n = 'H';
      else if (n === 'Bb') n = 'B';
      else if (n === 'A#') n = 'A#';
    }
    return n;
  }
  // Für Akkordnamen: interne Namen nutzen "B" international, Anzeige konvertiert
  function displayChord(name) {
    if (!germanNames || !name) return name;
    // Bb → B, B → H (auch im Bass: D/B → D/H)
    const conv = r => /^Bb/.test(r) ? 'B' + r.slice(2) : /^B(?!b)/.test(r) ? 'H' + r.slice(1) : r;
    const i = name.indexOf('/');
    return i > 0 ? conv(name.slice(0, i)) + '/' + conv(name.slice(i + 1)) : conv(name);
  }
  function stringLabel(i) {
    if (tuning.id === 'standard') {
      const l = STRING_LABELS[i];
      return (germanNames && l === 'B') ? 'H' : l;
    }
    const n = pcName(tuning.midis[i] % 12, tuning.shift < 0);
    return i === 5 && n.length === 1 ? n.toLowerCase() : n;
  }

  function midiToFreq(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function freqToMidiFloat(f) { return 69 + 12 * Math.log2(f / 440); }
  function midiName(m, flat) { return pcName(m % 12, flat) + (Math.floor(m / 12) - 1); }

  const INTERVALS = [
    { semi: 0, name: 'Prime', short: '1' },
    { semi: 1, name: 'kleine Sekunde', short: 'k2' },
    { semi: 2, name: 'große Sekunde', short: 'g2' },
    { semi: 3, name: 'kleine Terz', short: 'k3' },
    { semi: 4, name: 'große Terz', short: 'g3' },
    { semi: 5, name: 'reine Quarte', short: '4' },
    { semi: 6, name: 'Tritonus', short: 'TT' },
    { semi: 7, name: 'reine Quinte', short: '5' },
    { semi: 8, name: 'kleine Sexte', short: 'k6' },
    { semi: 9, name: 'große Sexte', short: 'g6' },
    { semi: 10, name: 'kleine Septime', short: 'k7' },
    { semi: 11, name: 'große Septime', short: 'g7' },
    { semi: 12, name: 'Oktave', short: '8' },
  ];

  const CHORD_TYPES = {
    '':     { iv: [0, 4, 7], name: 'Dur' },
    'm':    { iv: [0, 3, 7], name: 'Moll' },
    '7':    { iv: [0, 4, 7, 10], name: 'Dominantseptakkord' },
    'm7':   { iv: [0, 3, 7, 10], name: 'Moll-Septakkord' },
    'maj7': { iv: [0, 4, 7, 11], name: 'Major-Septakkord' },
    'sus2': { iv: [0, 2, 7], name: 'sus2' },
    'sus4': { iv: [0, 5, 7], name: 'sus4' },
    'add9': { iv: [0, 4, 7, 2], name: 'add9' },
    '5':    { iv: [0, 7], name: 'Powerchord' },
  };

  /* Akkordname → Grundton, Typ, Tonklassen. Versteht auch Erweiterungen (maj7, m7b5, add9, sus, 9, 6, dim, aug) und Basstöne (D/F#). */
  function intervalsFor(q) {
    if (CHORD_TYPES[q]) return CHORD_TYPES[q].iv.slice();
    let iv;
    if (/^dim7/.test(q)) return [0, 3, 6, 9];
    if (/^dim/.test(q)) return [0, 3, 6];
    if (/^aug|^\+/.test(q)) iv = [0, 4, 8];
    else if (/^m(?!aj)/.test(q)) iv = [0, 3, 7];
    else iv = [0, 4, 7];
    if (/sus2/.test(q)) iv[1] = 2;
    else if (/sus4?/.test(q)) iv[1] = 5;
    if (/b5|m7b5/.test(q)) iv[2] = 6;
    const num = (/(\d{1,2})/.exec(q.replace(/add\d+|sus\d|b\d+|#\d+/g, '')) || [])[1];
    const maj = /maj/.test(q);
    if (num === '6') iv.push(9);
    if (num === '7' || num === '9' || num === '11' || num === '13') iv.push(maj ? 11 : 10);
    if (num === '9' || /add9/.test(q)) iv.push(2);
    if (num === '11' || /add11/.test(q)) iv.push(5);
    if (num === '13') iv.push(9);
    if (num === '5' && !/[a-z]/.test(q)) return [0, 7];
    return iv;
  }
  function parseChord(name) {
    const m = /^([A-G])(#|b)?([^/]*)(?:\/([A-G])(#|b)?)?$/.exec(name);
    if (!m) return null;
    const pcOf = (r, a) => (SHARP.indexOf(r) + (a === '#' ? 1 : a === 'b' ? -1 : 0) + 12) % 12;
    const root = pcOf(m[1], m[2]);
    const type = m[3] || '';
    const pcs = [];
    intervalsFor(type).forEach(i => { const pc = (root + i) % 12; if (!pcs.includes(pc)) pcs.push(pc); });
    let bass = null;
    if (m[4]) { bass = pcOf(m[4], m[5]); if (!pcs.includes(bass)) pcs.push(bass); }
    return { root, type, pcs, bass };
  }

  const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11];
  // Tonarten im Quintenzirkel, mit Anzahl Vorzeichen (+ = Kreuz, - = b)
  const KEYS = [
    { name: 'C', pc: 0, acc: 0 }, { name: 'G', pc: 7, acc: 1 }, { name: 'D', pc: 2, acc: 2 },
    { name: 'A', pc: 9, acc: 3 }, { name: 'E', pc: 4, acc: 4 }, { name: 'B', pc: 11, acc: 5 },
    { name: 'F', pc: 5, acc: -1 }, { name: 'Bb', pc: 10, acc: -2 }, { name: 'Eb', pc: 3, acc: -3 },
    { name: 'Ab', pc: 8, acc: -4 },
  ];
  const ROMAN = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'];
  const DEGREE_TYPES = ['', 'm', 'm', '', '', 'm', 'dim'];

  function scaleOf(key) { return MAJOR_STEPS.map(s => (key.pc + s) % 12); }
  function degreeChord(key, deg) {
    const pc = (key.pc + MAJOR_STEPS[deg]) % 12;
    const flat = key.acc < 0;
    let root = (flat ? FLAT : SHARP)[pc];
    const t = DEGREE_TYPES[deg];
    return root + (t === 'dim' ? '°' : t);
  }

  function shuffle(a) {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

  return {
    SHARP, FLAT, STANDARD, STRING_LABELS, TUNINGS, setTuning, tuningShift,
    get OPEN_STRINGS() { return tuning.midis; },
    get tuning() { return tuning; }, INTERVALS, CHORD_TYPES, KEYS, ROMAN, MAJOR_STEPS,
    setGerman, pcName, displayChord, stringLabel, midiToFreq, freqToMidiFloat, midiName,
    parseChord, scaleOf, degreeChord, shuffle, pick,
    get german() { return germanNames; },
  };
})();
