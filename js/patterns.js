/* Muster in Tabs erkennen – damit man ein schnelles Stück erst in Bausteinen lernt und sie beim Spielen wiedererkennt.
   - Bausteine: Takte, die genau gleich sind, bekommen denselben Buchstaben (A, B, C …); fast gleiche sind Varianten (A′).
   - Rechte Hand: Rhythmus + Finger (Bass-Saiten = Daumen p, G = i, H = m, e = a), unabhängig vom Akkord.
   - Linke Hand: Akkord je Takt aus den Tönen, daraus die Akkordfolge, die sich wiederholt.
   - Teile: Folgen von Bausteinen, die direkt hintereinander wiederkommen (z. B. A B C D ×4).
   Läuft komplett lokal und schnell (ein paar Millisekunden auch für lange Tabs). */
window.Patterns = (function () {
  const Q = 24;                                   // Vergleichsraster: 1/24 Schlag (Sechzehntel und Triolen passen)
  const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const PRIMES = ['′', '″', '‴'];
  const FORDER = { p: 0, i: 1, m: 2, a: 3 };
  const finger = s => (s >= 4 ? 'p' : ['a', 'm', 'i'][s - 1]);
  const MAJ = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  const MIN = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
  // Akkordtypen mit kleinem Abzug für kompliziertere Namen (bei Gleichstand gewinnt der einfachere)
  const TYPES = [['', 0], ['m', 0], ['7', 0.04], ['m7', 0.04], ['maj7', 0.05], ['sus2', 0.06], ['sus4', 0.06], ['add9', 0.06], ['6', 0.07], ['m6', 0.07], ['dim', 0.08]];
  let IV = null;
  const ivOf = t => { if (!IV) { IV = {}; TYPES.forEach(([x]) => { IV[x] = Music.parseChord('C' + x).pcs; }); } return IV[t]; };

  /* Akkord aus den Tönen eines Taktes: {name, root, bass} oder null (z. B. Melodie, nur ein Ton) */
  function chordOf(notes) {
    if (notes.length < 2) return null;
    // Melodie statt Akkord? Läuft die Tonfolge überwiegend in Schritten (Sekunden), ist es eine Melodie.
    const line = [];
    notes.forEach(n => { const l = line[line.length - 1]; if (l && l.t === n.t) { if (n.midi < l.midi) line[line.length - 1] = n; } else line.push(n); });
    let steps = 0, leaps = 0;
    for (let i = 1; i < line.length; i++) { const d = Math.abs(line[i].midi - line[i - 1].midi); if (d === 1 || d === 2) steps++; else if (d > 2) leaps++; }
    if (line.length >= 3 && steps > leaps) return null;
    if (notes.every(n => n.s <= 2) && line.length >= 3) return null;
    const w = new Array(12).fill(0);
    const low = Math.min(...notes.map(n => n.midi));
    let tot = 0;
    notes.forEach(n => { const x = n.midi === low ? 2 : 1; w[n.midi % 12] += x; tot += x; });
    const present = w.filter(x => x > 0).length;
    if (present < 2) return null;
    if (present === 2) {
      // Nur zwei Tonklassen: Akkord nur, wenn ein echter Basston (tiefe Saiten) Grundton ist und Terz oder Quinte dazukommt
      const lowN = notes.find(n => n.midi === low), other = w.findIndex((x, pc) => x > 0 && pc !== low % 12);
      const iv = (other - low % 12 + 12) % 12;
      if (lowN.s < 4 || ![3, 4, 7].includes(iv)) return null;
      const r = low % 12;
      return { name: (iv === 3 ? MIN[r] + 'm' : MAJ[r] + (iv === 7 ? '5' : '')), root: r, bass: r };
    }
    let best = null;
    for (let root = 0; root < 12; root++) {
      if (!w[root]) continue;
      for (const [type, cx] of TYPES) {
        const pcs = ivOf(type).map(i => (root + i) % 12);
        let inW = 0;
        pcs.forEach(pc => { inW += w[pc]; });
        const cov = inW / tot, missing = pcs.filter(pc => !w[pc]).length;
        const score = cov - 1.2 * (1 - cov) - 0.12 * missing - cx + (low % 12 === root ? 0.08 : 0);
        if (!best || score > best.score) best = { root, type, cov, missing, score, pcs };
      }
    }
    if (!best || best.cov < 0.8 || best.missing > 1 || best.score < 0.85) return null;
    const minorish = /^m(?!aj)|dim/.test(best.type);
    let name = (minorish ? MIN : MAJ)[best.root] + best.type;
    const bass = low % 12;
    if (bass !== best.root && best.pcs.includes(bass)) name += '/' + MAJ[bass];
    return { name, root: best.root, bass };
  }

  function letter(k) { return k < 26 ? LETTERS[k] : 'Z' + (k - 25); }
  function diff(a, b) {
    if (a.length !== b.length) return Infinity;
    let d = 0;
    for (let i = 0; i < a.length; i++) if (a[i].s !== b[i].s || a[i].f !== b[i].f || a[i].t !== b[i].t) d++;
    return d;
  }
  // Gleiche Folge? Ab 4 Takten darf ein Takt abweichen (z. B. anderer Schluss beim letzten Durchgang)
  const sameRun = (seq, a, b, L) => {
    let miss = 0;
    for (let k = 0; k < L; k++) { if (seq[a + k] < 0 || seq[b + k] < 0) return false; if (seq[a + k] !== seq[b + k]) miss++; }
    return miss <= (L >= 4 ? 1 : 0) && seq[a] === seq[b];
  };

  /* r = Ergebnis von Tabs.load, bpb = Schläge pro Takt */
  function analyze(r, bpb) {
    const bounds = Tabs.barBounds(r, bpb);
    const bars = bounds.map(([b0, b1], i) => {
      const evs = r.events.filter(e => e.start >= b0 - 1e-6 && e.start < b1 - 1e-6);
      const len = Math.round((b1 - b0) * Q);
      const notes = [];
      evs.forEach(e => e.notes.forEach(n => notes.push({ t: Math.round((e.start - b0) * Q), s: n.s, f: n.f, midi: n.midi })));
      notes.sort((a, b) => a.t - b.t || a.s - b.s);
      const steps = [];
      notes.forEach(n => {
        const last = steps[steps.length - 1], fg = finger(n.s);
        if (last && last.t === n.t) { if (!last.f.includes(fg)) last.f.push(fg); last.s.push(n.s); }
        else steps.push({ t: n.t, f: [fg], s: [n.s] });
      });
      steps.forEach(x => x.f.sort((a, b) => FORDER[a] - FORDER[b]));
      return {
        i, b0, b1, len, notes, steps, block: null,
        exact: len + '|' + notes.map(n => n.t + '.' + n.s + '.' + n.f).join(' '),
        hand: len + '|' + steps.map(x => x.t + '.' + x.f.join('+')).join(' '),
        chord: chordOf(notes),
      };
    });
    const used = bars.filter(b => b.notes.length);

    // Bausteine
    const blocks = [];
    used.forEach(bar => {
      let blk = blocks.find(b => b.exact === bar.exact);
      if (!blk) {
        const tol = Math.max(1, Math.round(bar.notes.length * 0.2));
        const cn = c => (c ? c.name : '');
        const base = blocks.find(b => !b.parent && b.hand === bar.hand && cn(b.chord) === cn(bar.chord) && diff(b.notes, bar.notes) <= tol);
        blk = { id: blocks.length, exact: bar.exact, hand: bar.hand, notes: bar.notes, first: bar.i, bars: [], parent: base || null, kids: 0, chord: bar.chord };
        if (base) { blk.label = base.label + (PRIMES[base.kids] || String(base.kids + 1)); base.kids++; }
        else { blk.label = letter(blocks.filter(b => !b.parent).length); blk.color = blocks.filter(b => !b.parent).length % 8; }
        if (base) blk.color = base.color;
        blocks.push(blk);
      }
      blk.bars.push(bar.i);
      bar.block = blk;
    });

    // Rechte Hand: häufigstes Zupfmuster
    const hands = [];
    used.forEach(bar => { let h = hands.find(x => x.key === bar.hand); if (!h) hands.push(h = { key: bar.hand, bars: [], sample: bar }); h.bars.push(bar.i); });
    hands.sort((a, b) => b.bars.length - a.bars.length);
    const h0 = hands[0];
    const hand = h0 && h0.bars.length >= Math.max(2, used.length * 0.5) && h0.sample.steps.length >= 3 && used.length >= 2
      ? { bars: h0.bars, sample: h0.sample, share: h0.bars.length / used.length, count: hands.length,
          bassMoves: new Set(h0.bars.map(i => bars[i].steps.filter(x => x.f.includes('p')).map(x => Math.max(...x.s)).join())).size > 1 }
      : null;

    // Linke Hand: Akkordfolge (kürzeste Periode, die die Folge trägt)
    const names = bars.map(b => (b.chord ? b.chord.name : null));
    const known = names.filter(Boolean).length;
    let prog = null;
    if (known >= Math.max(2, Math.ceil(bars.length * 0.5))) {
      for (let P = 1; P <= 8 && !prog; P++) {
        if (bars.length < 2 * P) break;
        let match = 0, cmp = 0;
        for (let i = P; i < names.length; i++) if (names[i] && names[i - P]) { cmp++; if (names[i] === names[i - P]) match++; }
        if (!cmp || match / cmp < 0.75) continue;
        // häufigste Folge dieser Länge (bei Gleichstand die früheste)
        const cnt = new Map();
        for (let i = 0; i + P <= names.length; i++) {
          const g = names.slice(i, i + P);
          if (g.some(x => !x)) continue;
          const k = g.join(' ');
          const c = cnt.get(k) || { n: 0, first: i, chords: g, last: -99 };
          if (i >= c.last + P) { c.n++; c.last = i; }
          cnt.set(k, c);
        }
        const top = [...cnt.values()].sort((a, b) => b.n - a.n || a.first - b.first)[0];
        if (top && top.n >= 2) prog = { P, chords: top.chords, reps: top.n, first: top.first };
      }
    }
    const distinctChords = [...new Set(names.filter(Boolean))];

    // Teile: Folgen von Bausteinen, die direkt hintereinander wiederkommen
    const seq = bars.map(b => (b.block ? (b.block.parent || b.block).id : -1));
    const parts = [];
    for (let i = 0; i < seq.length;) {
      if (seq[i] < 0) { i++; continue; }
      let best = { L: 1, reps: 1, cov: 1 };
      for (let L = 1; L <= 8 && i + 2 * L <= seq.length; L++) {
        let reps = 1;
        while (i + (reps + 1) * L <= seq.length && sameRun(seq, i, i + reps * L, L)) reps++;
        const cov = L * reps;
        if (reps >= 2 && (cov > best.cov || (cov === best.cov && L < best.L))) best = { L, reps, cov };
      }
      parts.push({ start: i, L: best.L, reps: best.reps, key: seq.slice(i, i + best.L).join(',') });
      i += best.L * best.reps;
    }

    // Übungen in sinnvoller Reihenfolge („Schritt für Schritt“)
    const ex = [];
    const base = blocks.filter(b => !b.parent);
    const chordTxt = b => (b.chord ? Music.displayChord(b.chord.name) : '');
    if (hand) ex.push({ key: 'hand', kind: 'hand', title: 'Rechte Hand allein', sub: 'Zupfmuster auf leeren Saiten, ohne zu greifen' });
    base.slice(0, 6).forEach(b => {
      const n = b.bars.length + blocks.filter(k => k.parent === b).reduce((s, k) => s + k.bars.length, 0);
      ex.push({ key: 'b:' + b.label, kind: 'block', block: b, from: b.first, to: b.first, title: 'Baustein ' + b.label,
        sub: [chordTxt(b), n > 1 ? `kommt ${n}× vor` : `Takt ${b.first + 1}`].filter(Boolean).join(' · ') });
    });
    blocks.filter(b => b.parent).slice(0, 2).forEach(b => ex.push({ key: 'b:' + b.label, kind: 'block', block: b, from: b.first, to: b.first,
      title: 'Variante ' + b.label, sub: `wie ${b.parent.label}, leicht anders · Takt ${b.first + 1}` }));
    const units = [];
    parts.filter(p => p.L >= 2).forEach(p => { if (!units.some(u => u.key === p.key)) units.push(p); });
    if (prog && prog.P >= 2 && !units.some(u => u.L === prog.P)) units.unshift({ start: prog.first, L: prog.P, reps: prog.reps, key: 'prog' });
    units.slice(0, 2).forEach(u => {
      const lbl = bars.slice(u.start, u.start + u.L).map(b => (b.block ? b.block.label : '–')).join(' ');
      const reps = parts.filter(p => p.key === u.key).reduce((s, p) => s + p.reps, 0) || u.reps;
      ex.push({ key: 'u:' + u.start + ':' + u.L, kind: 'range', from: u.start, to: u.start + u.L - 1, title: 'Folge ' + lbl,
        sub: `Takt ${u.start + 1}–${u.start + u.L}` + (reps > 1 ? ` · ${reps}× hintereinander` : '') });
    });
    const trans = [];
    for (let k = 1; k < parts.length; k++) {
      const a = parts[k - 1], b = parts[k];
      if (a.key === b.key || (a.reps < 2 && b.reps < 2)) continue;
      const i = b.start - 1;
      if (!bars[i] || !bars[i].block || !bars[i + 1] || !bars[i + 1].block) continue;
      const key = bars[i].block.label + '>' + bars[i + 1].block.label;
      if (trans.some(t => t.key === key)) continue;
      trans.push({ key, i });
    }
    // Übergänge nur, wenn es echte Teile gibt (sonst wäre jeder Taktwechsel einer)
    if (units.length) trans.slice(0, 2).forEach(t => ex.push({ key: 't:' + t.key, kind: 'range', from: t.i, to: t.i + 1,
      title: `Übergang ${bars[t.i].block.label} → ${bars[t.i + 1].block.label}`, sub: `Takt ${t.i + 1}–${t.i + 2}` }));
    ex.push({ key: 'all', kind: 'all', title: 'Alles zusammen', sub: `${bars.length} Takte am Stück` });

    const repeats = used.length - base.length;
    return { bars, bounds, blocks, base, hand, prog, distinctChords, parts, ex, used: used.length,
      useful: used.length >= 2 && (repeats > 0 || !!hand || !!prog) };
  }

  /* Raster der rechten Hand als HTML: Zeilen a m i p, Spalten = Zählzeiten */
  function handHtml(bar, esc) {
    const ts = bar.steps.map(x => x.t).concat([bar.len]);
    const gcd = (a, b) => (b ? gcd(b, a % b) : a);
    let u = ts.reduce((g, t) => gcd(g, t), 0) || Q / 2;
    while (bar.len / u > 24) u *= 2;
    const n = Math.max(1, Math.round(bar.len / u));
    const rows = ['a', 'm', 'i', 'p'];
    const names = { a: 'a · Ringfinger', m: 'm · Mittelfinger', i: 'i · Zeigefinger', p: 'p · Daumen' };
    let h = `<div class="fgrid" style="grid-template-columns:20px repeat(${n},1fr)">`;
    rows.forEach(fg => {
      h += `<span class="fl" title="${names[fg]}">${fg}</span>`;
      for (let k = 0; k < n; k++) {
        const st = bar.steps.find(x => x.t === k * u);
        const on = st && st.f.includes(fg);
        let lbl = '';
        if (on) { const ss = st.s.filter(s => finger(s) === fg); lbl = ss.map(s => Music.stringLabel(6 - s)).join(''); }
        h += `<span class="fc${on ? ' on' : ''}${(k * u) % Q === 0 ? ' beat' : ''}">${on ? esc(lbl) : ''}</span>`;
      }
    });
    h += '<span></span>';
    for (let k = 0; k < n; k++) {
      const t = k * u;
      h += `<span class="fn">${t % Q === 0 ? t / Q + 1 : t % (Q / 2) === 0 ? '+' : ''}</span>`;
    }
    return h + '</div>';
  }

  /* Ein Takt (oder mehrere) als kleine Text-Tab; events mit start in Schlägen */
  function miniTab(events, b0, b1, step) {
    const r = { events };
    const cell = r.events.some(e => e.notes.some(n => n.f >= 10)) ? 3 : 2;
    const cells = Math.max(1, Math.round((b1 - b0) / step));
    const rows = [1, 2, 3, 4, 5, 6].map(s => Music.stringLabel(6 - s) + '|');
    for (let k = 0; k < cells; k++) {
      const t = b0 + k * step;
      const e = r.events.find(e => e.start >= t - step / 2 && e.start < t + step / 2);
      for (let s = 1; s <= 6; s++) {
        const n = e && e.notes.find(n => n.s === s);
        rows[s - 1] += n ? String(n.f).padEnd(cell, '-') : '-'.repeat(cell);
      }
    }
    return rows.map(x => x + '|').join('\n');
  }

  return { analyze, chordOf, handHtml, miniTab, Q };
})();
