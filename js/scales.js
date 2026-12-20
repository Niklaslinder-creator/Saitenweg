/* Tonleitern & Fingerübungen. Jede Übung ist ein Tab-Stück (wie in tabs.js) und läuft im Tab-Player.
   Positionen: "Saite.Bund", Saite 6 = tiefe E, 1 = hohe e. shape = alle Töne der Tonleiter in dieser Lage. */
window.SCALES = (function () {
  const P = str => str.trim().split(/\s+/).map(t => { const [s, f] = t.split('.').map(Number); return { s, f }; });
  const tok = p => `${p.s}.${p.f}`;
  const upDown = pos => pos.concat(pos.slice(0, -1).reverse());
  // Füllt auf ganze Takte auf (Pause am Ende), damit die Taktstriche stimmen.
  function bars(tokens, perBar) {
    const out = [];
    for (let i = 0; i < tokens.length; i += perBar) {
      const chunk = tokens.slice(i, i + perBar);
      while (chunk.length < perBar) chunk.push('-');
      out.push(chunk.join(' '));
    }
    return out.join(' | ');
  }
  function scale(id, title, desc, posStr, opts = {}) {
    const pos = P(posStr);
    const seq = upDown(pos);
    return Object.assign({
      id: 'sc-' + id, title, artist: 'Tonleiter', kind: 'scale', level: opts.level || 1, bpm: opts.bpm || 80, bpb: 4, unit: 0.5,
      desc, shape: pos, root: opts.root, src: bars(seq.map(tok), 8),
    }, opts.extra || {});
  }
  function groups(id, title, desc, posStr, size, opts = {}) {
    const pos = P(posStr);
    const seq = [];
    for (let i = 0; i + size <= pos.length; i++) seq.push(...pos.slice(i, i + size));
    for (let i = pos.length - 1; i - size + 1 >= 0; i--) for (let k = 0; k < size; k++) seq.push(pos[i - k]);
    const unit = size === 3 ? 1 / 3 : 0.5;
    const perBar = size === 3 ? 12 : 8;
    return { id: 'sc-' + id, title, artist: 'Tonfolge', kind: 'seq', level: opts.level || 2, bpm: opts.bpm || 70, bpb: 4, unit,
      desc, shape: pos, root: opts.root, src: bars(seq.map(tok), perBar) };
  }
  function thirds(id, title, desc, posStr, opts = {}) {
    const pos = P(posStr);
    const seq = [];
    for (let i = 0; i + 2 < pos.length; i++) seq.push(pos[i], pos[i + 2]);
    for (let i = pos.length - 1; i - 2 >= 0; i--) seq.push(pos[i], pos[i - 2]);
    return { id: 'sc-' + id, title, artist: 'Tonfolge', kind: 'seq', level: opts.level || 2, bpm: opts.bpm || 70, bpb: 4, unit: 0.5,
      desc, shape: pos, root: opts.root, src: bars(seq.map(tok), 8) };
  }
  function chromatic(id, title, desc, fret) {
    const up = [], down = [];
    for (let s = 6; s >= 1; s--) for (let k = 0; k < 4; k++) up.push({ s, f: fret + k });
    for (let s = 1; s <= 6; s++) for (let k = 3; k >= 0; k--) down.push({ s, f: fret + k });
    return { id: 'sc-' + id, title, artist: 'Fingerübung', kind: 'finger', level: 1, bpm: 70, bpb: 4, unit: 0.5,
      desc, shape: up, src: bars(up.concat(down).map(tok), 8) };
  }
  function spider(id, title, desc, fret) {
    // 1-3-2-4: Finger "wandern" über zwei Saiten
    const seq = [];
    for (let s = 6; s >= 2; s--) seq.push({ s, f: fret }, { s: s - 1, f: fret + 2 }, { s, f: fret + 1 }, { s: s - 1, f: fret + 3 });
    for (let s = 1; s <= 5; s++) seq.push({ s, f: fret + 3 }, { s: s + 1, f: fret + 1 }, { s, f: fret + 2 }, { s: s + 1, f: fret });
    const shape = [];
    for (let s = 6; s >= 1; s--) for (let k = 0; k < 4; k++) shape.push({ s, f: fret + k });
    return { id: 'sc-' + id, title, artist: 'Fingerübung', kind: 'finger', level: 2, bpm: 60, bpb: 4, unit: 0.5,
      desc, shape, src: bars(seq.map(tok), 8) };
  }

  const C_OPEN = '5.3 4.0 4.2 4.3 3.0 3.2 2.0 2.1 2.3 1.0 1.1 1.3';
  const G_OPEN = '6.3 5.0 5.2 5.3 4.0 4.2 4.4 3.0 3.2 2.0 2.1 2.3 1.0 1.2 1.3';
  const AM_PENTA5 = '6.5 6.8 5.5 5.7 4.5 4.7 3.5 3.7 2.5 2.8 1.5 1.8';

  return [
    scale('c-dur', 'C-Dur (offene Lage)', 'Die wichtigste Tonleiter: C D E F G A H C. Leersaiten mitnutzen, ein Finger pro Bund.', C_OPEN, { root: 0, bpm: 72 }),
    scale('g-dur', 'G-Dur (offene Lage)', 'Zwei Oktaven von der tiefen E-Saite bis zur hohen e. Achte auf das Fis (4. Bund D-Saite, 2. Bund e-Saite).', G_OPEN, { root: 7, bpm: 72 }),
    scale('em-penta', 'E-Moll pentatonisch (offen)', 'Fünf Töne: E G A H D. Klingt sofort nach Rock und Blues und passt zu vielen Liedern in e-Moll und G-Dur.', '6.0 6.3 5.0 5.2 4.0 4.2 3.0 3.2 2.0 2.3 1.0 1.3', { root: 4, bpm: 80 }),
    scale('am-penta', 'A-Moll pentatonisch (5. Lage)', 'Die berühmte „Box“ für Soli: Zeigefinger im 5. Bund, Ringfinger bzw. kleiner Finger im 7./8. Bund.', AM_PENTA5, { root: 9, bpm: 80, level: 2 }),
    scale('a-blues', 'A-Blues (5. Lage)', 'Die Moll-Pentatonik plus „Blue Note“ Es. Gib dem Es ruhig einen kleinen Zieher.', '6.5 6.8 5.5 5.6 5.7 4.5 4.7 3.5 3.7 3.8 2.5 2.8 1.5 1.8', { root: 9, bpm: 76, level: 2 }),
    scale('am-nat', 'A-Moll natürlich (5. Lage)', 'A H C D E F G – die Moll-Tonleiter zu C-Dur. Ein Finger pro Bund, Zeigefinger bleibt im 5. Bund (für das H auf der G-Saite kurz in den 4.).', '6.5 6.7 6.8 5.5 5.7 5.8 4.5 4.7 3.4 3.5 3.7 2.5 2.6 2.8 1.5', { root: 9, bpm: 72, level: 2 }),
    groups('c-3er', 'C-Dur in Dreiergruppen', 'Tonfolge: 1-2-3, 2-3-4, 3-4-5 … aufwärts und zurück. Trainiert, die Tonleiter nicht nur „abzuspulen“.', C_OPEN, 3, { root: 0, bpm: 60 }),
    thirds('g-terzen', 'G-Dur in Terzen', 'Immer einen Ton überspringen: G-H, A-C, H-D … So klingen viele Melodien.', G_OPEN, { root: 7, bpm: 66 }),
    groups('am-4er', 'Pentatonik in Viererfolgen', 'A-Moll pentatonisch in Vierergruppen – ein klassisches Solo-Lick.', AM_PENTA5, 4, { root: 9, bpm: 66, level: 3 }),
    chromatic('chrom5', 'Chromatik 1-2-3-4', 'Ein Finger pro Bund (5.–8. Bund), Saite für Saite hoch und wieder runter. Langsam und sauber, die Finger bleiben nah am Griffbrett.', 5),
    spider('spider', 'Spinne 1-3-2-4', 'Die Finger „krabbeln“ über zwei Saiten. Fördert Unabhängigkeit der Finger – mit niedrigem Tempo starten.', 5),
  ];
})();
