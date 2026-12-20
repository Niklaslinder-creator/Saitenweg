/* Notenschrift: Notensystem (Violinschlüssel) und Notenwerte als SVG.
   Gitarrennoten klingen eine Oktave tiefer als notiert. "dia" = diatonische Stufe: Buchstabe (C=0 … B=6) + Oktave × 7. */
window.Notation = (function () {
  const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];
  const E4 = 2 + 4 * 7; // unterste Linie im Violinschlüssel

  const diaOf = (letter, oct) => LETTERS.indexOf(letter) + oct * 7;
  const writtenMidi = (dia, acc = 0) => 12 * (Math.floor(dia / 7) + 1) + LETTER_PC[((dia % 7) + 7) % 7] + acc;
  const soundingMidi = (dia, acc = 0) => writtenMidi(dia, acc) - 12;
  const letterName = dia => Music.pcName(LETTER_PC[((dia % 7) + 7) % 7]);

  /* notes: [{dia, acc, color}] */
  function staff(notes, opts = {}) {
    const W = opts.width || 260, SP = 12, BOT = 104;
    const y = pos => BOT - pos * SP / 2;
    let s = `<svg class="staff" viewBox="${opts.compact ? `0 40 ${W} 120` : `0 0 ${W} 160`}">`;
    for (let i = 0; i < 5; i++) s += `<rect x="6" y="${BOT - i * SP - 0.6}" width="${W - 12}" height="1.2" class="st-line"/>`;
    s += `<text x="10" y="${BOT + 9}" class="st-clef" font-size="70">𝄞</text>`;
    const x0 = 84, step = notes.length > 1 ? (W - x0 - 24) / (notes.length - 1) : 0;
    notes.forEach((n, i) => {
      const pos = n.dia - E4;
      const x = notes.length > 1 ? x0 + i * step : (W + x0) / 2 - 10;
      const cy = y(pos);
      const cls = n.cls || 'st-note';
      for (let p = -2; p >= pos; p -= 2) s += `<rect x="${x - 13}" y="${y(p) - 0.6}" width="26" height="1.2" class="st-line"/>`;
      for (let p = 10; p <= pos; p += 2) s += `<rect x="${x - 13}" y="${y(p) - 0.6}" width="26" height="1.2" class="st-line"/>`;
      if (n.acc === 1) s += `<text x="${x - 24}" y="${cy + 6}" font-size="20" class="${cls}">♯</text>`;
      if (n.acc === -1) s += `<text x="${x - 23}" y="${cy + 5}" font-size="20" class="${cls}">♭</text>`;
      s += `<ellipse cx="${x}" cy="${cy}" rx="7.6" ry="5.6" transform="rotate(-20 ${x} ${cy})" class="${cls}"/>`;
      if (n.value === 4) s += `<ellipse cx="${x}" cy="${cy}" rx="5" ry="3" transform="rotate(-20 ${x} ${cy})" class="st-hole"/>`;
      else if (pos < 4) s += `<rect x="${x + 6.2}" y="${cy - 36}" width="1.6" height="36" class="${cls}"/>`;
      else s += `<rect x="${x - 7.8}" y="${cy}" width="1.6" height="36" class="${cls}"/>`;
      if (n.label) s += `<text x="${x}" y="152" text-anchor="middle" font-size="15" font-weight="700" class="st-label">${n.label}</text>`;
    });
    return s + '</svg>';
  }

  /* Notenwert-Symbol: value in Schlägen (4, 3, 2, 1.5, 1, 0.5, 0.25) */
  function valueGlyph(value) {
    const x = 60, cy = 92;
    const open = value >= 2;
    const dotted = value === 3 || value === 1.5;
    let s = `<svg class="staff" viewBox="0 0 120 130">`;
    s += `<ellipse cx="${x}" cy="${cy}" rx="11" ry="8" transform="rotate(-20 ${x} ${cy})" class="${open ? 'st-open' : 'st-note'}" stroke-width="3"/>`;
    if (value < 4) s += `<rect x="${x + 8.5}" y="${cy - 60}" width="2.4" height="60" class="st-note"/>`;
    if (value <= 0.5) s += `<path d="M${x + 10.9} ${cy - 60} c 2 14, 18 16, 12 36 c 2 -14, -6 -18, -12 -22 z" class="st-note"/>`;
    if (value <= 0.25) s += `<path d="M${x + 10.9} ${cy - 46} c 2 14, 18 16, 12 36 c 2 -14, -6 -18, -12 -22 z" class="st-note"/>`;
    if (dotted) s += `<circle cx="${x + 22}" cy="${cy}" r="3.4" class="st-note"/>`;
    return s + '</svg>';
  }

  // Wo liegt ein klingender Ton in der ersten Lage (Bund 0–4)? Liefert [{s (1–6), f}]
  function positions(midi, maxFret = 4) {
    const out = [];
    for (let s = 6; s >= 1; s--) { const f = midi - Music.STANDARD[6 - s]; if (f >= 0 && f <= maxFret) out.push({ s, f }); }
    return out;
  }

  return { LETTERS, diaOf, writtenMidi, soundingMidi, letterName, staff, valueGlyph, positions, E4 };
})();
