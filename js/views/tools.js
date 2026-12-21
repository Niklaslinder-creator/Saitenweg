window.Views = window.Views || {};

/* ---------- Akkord-Detektor: Was spiele ich gerade? ---------- */
PRACTICE['detect'] = function (el, ctx) {
  ctx.setTitle('Was spiele ich?');
  const TYPES = [['', 0], ['m', 0], ['7', 0.03], ['m7', 0.03], ['maj7', 0.04], ['sus2', 0.05], ['sus4', 0.05], ['5', 0.06]];
  const ROOTS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  const CANDS = [];
  ROOTS.forEach(r => TYPES.forEach(([t, pen]) => { const p = Music.parseChord(r + t); if (p) CANDS.push({ name: r + t, pcs: p.pcs, pen }); }));
  let raf = 0, hist = [], shown = null;

  function layout() {
    el.innerHTML = `
      <div class="lesson">Spiel einen Akkord oder einzelnen Ton: Die App zeigt, was sie hört. Praktisch, um Griffe zu prüfen oder einen Akkord aus einem Lied herauszuhören.</div>
      <div class="card target-card" style="min-height:250px">
        <div id="dName" style="font-family:var(--serif);font-size:56px;font-weight:700;line-height:1.1">–</div>
        <div id="dDia" style="margin-top:8px"></div>
        <div class="small muted" id="dSub">Spiel etwas …</div>
      </div>
      <div class="meter"><i id="dMeter"></i></div>
      <h2>Könnte auch sein</h2>
      <div class="chips" id="dAlt"><span class="muted small">–</span></div>`;
    loop();
  }
  let lastT = 0;
  function loop(t = 0) {
    raf = requestAnimationFrame(loop);
    if (t - lastT < 90) return;
    lastT = t;
    const p = AudioEngine.detectPitch();
    const ch = AudioEngine.chroma();
    const lvl = p ? p.rms : 0;
    el.querySelector('#dMeter').style.width = Math.min(100, Math.sqrt(lvl) * 320) + '%';
    if (!ch || !p || lvl < AudioEngine.gate()) { hist = []; return; }
    const sh = Music.tuningShift();
    // Einzelton? (klare Tonhöhe, Chroma von einer Tonklasse dominiert)
    // Eine Saite hat eine sehr klare Tonhöhe (YIN-Klarheit nahe 1), ein Akkord nicht
    const single = p.clarity > 0.93;
    if (single) {
      const m = Math.round(69 + 12 * Math.log2(p.freq / Store.s.settings.a4)) - sh;
      show('note:' + m, Music.midiName(m), '', `Einzelton · ${Math.round(p.freq)} Hz`, []);
      return;
    }
    const scored = CANDS.map(c => ({ c, s: AudioEngine.chordScore(ch.c, c.pcs.map(pc => (pc + sh + 12) % 12)) - c.pen })).sort((a, b) => b.s - a.s);
    let best = scored[0];
    // Obertöne lassen Dreiklänge oft wie Septakkorde aussehen: den einfachen Dreiklang bevorzugen, wenn er fast gleich gut passt
    const rootName = best.c.name.replace(/(m7|maj7|m|7|sus2|sus4|5)$/, '');
    const triad = scored.find(x => x.c.name === rootName + (/^[^7]*m(?!aj)/.test(best.c.name.slice(rootName.length)) ? 'm' : ''));
    if (triad && triad !== best && /7/.test(best.c.name) && triad.s >= best.s - 0.08) best = triad;
    hist.push(best.c.name); if (hist.length > 5) hist.shift();
    // stabil: der häufigste Kandidat der letzten Messungen
    const cnt = {}; hist.forEach(n => cnt[n] = (cnt[n] || 0) + 1);
    const top = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0];
    if (cnt[top] < 3 || best.s < 0.6) return;
    const alts = scored.filter(x => x.c.name !== top).slice(0, 4).map(x => x.c.name);
    show('chord:' + top, Music.displayChord(top), top, `Sicherheit ${Math.round(Math.max(0, Math.min(1, (best.s - 0.55) / 0.4)) * 100)} %`, alts);
  }
  function show(key, name, chord, sub, alts) {
    el.querySelector('#dSub').textContent = sub;
    if (key === shown) return;
    shown = key;
    el.querySelector('#dName').textContent = name;
    el.querySelector('#dDia').innerHTML = chord && getChord(chord) ? UI.chordDiagram(chord, 'small') : '';
    el.querySelector('#dAlt').innerHTML = alts.length ? alts.map(a => `<span class="chip" data-c="${a}">${Music.displayChord(a)}</span>`).join('') : '<span class="muted small">–</span>';
    el.querySelectorAll('#dAlt .chip').forEach(c => c.onclick = () => AudioEngine.strum(chordMidis(c.dataset.c)));
  }
  UI.micGate(el, 'Damit die App hört, was du spielst.', layout);
  return () => cancelAnimationFrame(raf);
};

/* ---------- Griffbrett-Karte: Tonleitern und Akkordtöne auf dem ganzen Hals ---------- */
PRACTICE['fretmap'] = function (el, ctx) {
  ctx.setTitle('Griffbrett-Karte');
  const SETS = [
    { id: 'major', name: 'Dur-Tonleiter', iv: [0, 2, 4, 5, 7, 9, 11] },
    { id: 'minor', name: 'Moll-Tonleiter', iv: [0, 2, 3, 5, 7, 8, 10] },
    { id: 'pmin', name: 'Moll-Pentatonik', iv: [0, 3, 5, 7, 10] },
    { id: 'pmaj', name: 'Dur-Pentatonik', iv: [0, 2, 4, 7, 9] },
    { id: 'blues', name: 'Blues', iv: [0, 3, 5, 6, 7, 10] },
    { id: 'tmaj', name: 'Dur-Dreiklang', iv: [0, 4, 7] },
    { id: 'tmin', name: 'Moll-Dreiklang', iv: [0, 3, 7] },
    { id: 'dom7', name: 'Dominant-Sept', iv: [0, 4, 7, 10] },
  ];
  const IVN = { 0: '1', 1: 'b2', 2: '2', 3: 'b3', 4: '3', 5: '4', 6: 'b5', 7: '5', 8: 'b6', 9: '6', 10: 'b7', 11: '7' };
  const S = Object.assign({ root: 9, set: 'pmin', label: 'note' }, JSON.parse(sessionStorage.getItem('fmOpt') || '{}'));
  const save = () => sessionStorage.setItem('fmOpt', JSON.stringify(S));

  function render() {
    const set = SETS.find(x => x.id === S.set);
    const pcs = set.iv.map(i => (S.root + i) % 12);
    const pf = [1, 3, 5, 8, 10].includes(S.root);
    const marks = [];
    for (let str = 0; str < 6; str++) for (let f = 0; f <= 12; f++) {
      const pc = (Music.STANDARD[str] + f) % 12;
      const k = pcs.indexOf(pc);
      if (k < 0) continue;
      const iv = set.iv[k];
      marks.push({ s: str, f, label: S.label === 'note' ? Music.pcName(pc, pf) : IVN[iv], color: iv === 0 ? 'var(--accent)' : iv === 7 ? 'var(--accent2)' : (iv === 3 || iv === 4) ? 'var(--blue)' : '#cbb89c' });
    }
    el.innerHTML = `
      <div class="lesson">Hier siehst du alle Töne einer Tonleiter oder eines Akkords auf dem ganzen Griffbrett. <b style="color:var(--accent)">Orange</b> = Grundton, <b style="color:var(--blue)">Blau</b> = Terz, <b style="color:var(--accent2)">Hellorange</b> = Quinte. Wisch nach links für die höheren Bünde, tippe auf einen Ton zum Anhören.</div>
      <div class="chips" id="fmRoot">${[0, 2, 4, 5, 7, 9, 11, 1, 3, 6, 8, 10].map(r => `<span class="chip ${r === S.root ? 'on' : ''}" data-r="${r}">${Music.pcName(r, [1, 3, 8, 10].includes(r))}</span>`).join('')}</div>
      <div class="chips" id="fmSet" style="margin-top:10px">${SETS.map(x => `<span class="chip ${x.id === S.set ? 'on' : ''}" data-s="${x.id}">${x.name}</span>`).join('')}</div>
      <div class="card" style="padding:10px 8px 4px;margin-top:12px"><div class="fretboard wide" id="fmBoard">${UI.fretboardSvg(marks, 12)}</div></div>
      <div class="row"><span class="grow small muted">Töne: <b style="color:var(--text)">${pcs.map(pc => Music.pcName(pc, pf)).join(' · ')}</b></span>
        <div class="seg" style="margin:0;width:auto"><button data-l="note" class="${S.label === 'note' ? 'on' : ''}" style="padding:7px 12px">Namen</button><button data-l="iv" class="${S.label === 'iv' ? 'on' : ''}" style="padding:7px 12px">Stufen</button></div></div>
      <button class="btn ghost block" id="fmPlay" style="margin-top:12px">${UI.ICON.sound} Tonleiter anhören</button>`;
    el.querySelectorAll('[data-r]').forEach(c => c.onclick = () => { S.root = +c.dataset.r; save(); render(); });
    el.querySelectorAll('[data-s]').forEach(c => c.onclick = () => { S.set = c.dataset.s; save(); render(); });
    el.querySelectorAll('[data-l]').forEach(c => c.onclick = () => { S.label = c.dataset.l; save(); render(); });
    el.querySelector('#fmPlay').onclick = () => {
      AudioEngine.ensure();
      const base = 48 + S.root;
      const seq = set.iv.map(i => base + i).concat([base + 12]);
      seq.forEach((m, i) => AudioEngine.playMidi(m, i * 0.32, 0.5));
    };
    // Antippen eines Tons: Position aus dem SVG bestimmen
    const svg = el.querySelector('#fmBoard svg');
    svg.addEventListener('click', e => {
      const r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal;
      const x = (e.clientX - r.left) / r.width * vb.width, y = (e.clientY - r.top) / r.height * vb.height;
      const W = vb.width, H = vb.height, L = 46, R = 10, T = 18, B = 26, fw = (W - L - R) / 12;
      const lx = Store.s.settings.lefty ? W - x : x;
      const f = lx < L ? 0 : Math.min(12, Math.floor((lx - L) / fw) + 1);
      const str = Math.max(0, Math.min(5, 5 - Math.round((y - T) / ((H - T - B) / 5))));
      AudioEngine.playMidi(Music.STANDARD[str] + f + Music.tuningShift(), 0, 0.6);
    });
  }
  render();
};
