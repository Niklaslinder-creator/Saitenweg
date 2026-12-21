window.Views = window.Views || {};

/* ---------- Tonleitern & Tonfolgen: Übersicht ---------- */
Views.scales = function (el) {
  const { esc, ICON } = UI;
  const best = id => ((Store.s.tabs || {})[id] || {}).best || 0;
  const lvl = ['', 'Leicht', 'Mittel', 'Schwer'];
  const row = t => `<a class="list-item" href="#/scale/${t.id}">
      <div class="cover" style="background:${{ scale: '#6f8f5e', seq: '#5d7a8f', finger: '#8c6a3c' }[t.kind]}">${t.kind === 'finger' ? '✋' : esc(t.title.replace(/[^A-Za-zÄÖÜ]/g, '')[0] || '♪')}</div>
      <div class="meta"><b>${esc(t.title)}</b><span>${lvl[t.level]} · ${t.bpm} BPM</span></div>
      ${best(t.id) ? `<span class="badge ${best(t.id) >= 80 ? 'easy' : 'mid'}">${best(t.id)} %</span>` : `<span style="color:var(--muted)">${ICON.play}</span>`}</a>`;
  el.innerHTML = `
    <div class="lesson">Tonleitern sind das Werkzeug für Melodien, Soli und Fingerfertigkeit. Auf dem Griffbrett siehst du <b>alle Töne der Lage</b> blass, die <b>Grundtöne</b> sind umrandet. Starte im Modus <b>„Warten auf mich“</b> und steigere dann das Tempo.</div>
    <a class="list-item" href="#/practice/echo" style="border-color:var(--accent)"><div class="ic">${ICON.ear}</div>
      <div class="meta"><b>Tonfolgen-Echo</b><span>Die App spielt eine kurze Melodie vor, du spielst sie nach</span></div></a>
    <h2>Tonleitern</h2>${SCALES.filter(t => t.kind === 'scale').map(row).join('')}
    <h2>Tonfolgen</h2>${SCALES.filter(t => t.kind === 'seq').map(row).join('')}
    <h2>Fingerübungen</h2>${SCALES.filter(t => t.kind === 'finger').map(row).join('')}`;
};

/* ---------- Tonfolgen-Echo: vorspielen, nachspielen ---------- */
PRACTICE['echo'] = function (el, ctx) {
  ctx.setTitle('Tonfolgen-Echo');
  const { ICON } = UI;
  const SETS = [
    { id: 'c', name: 'C-Dur', src: 'sc-c-dur' },
    { id: 'em', name: 'E-Moll penta', src: 'sc-em-penta' },
    { id: 'am', name: 'A-Moll penta', src: 'sc-am-penta' },
  ];
  const S = Object.assign({ set: 'c', len: 3, help: true }, JSON.parse(sessionStorage.getItem('echoOpt') || '{}'));
  const save = () => sessionStorage.setItem('echoOpt', JSON.stringify(S));
  let raf = 0, seq = [], got = [], listening = false, muteUntil = 0, stable = { m: -1, n: 0 }, lastReg = -1, rounds = 0, wins = 0, streak = 0;

  const scale = () => SCALES.find(x => x.id === SETS.find(s => s.id === S.set).src);
  const shapePos = () => scale().shape.map(p => ({ s: p.s, f: p.f, midi: Music.STANDARD[6 - p.s] + p.f + Music.tuningShift() }));
  const win = () => UI.fretWindow(scale().shape.map(p => p.f));

  function board(extra = []) {
    const sc = scale();
    const marks = S.help ? sc.shape.map(p => { const pc = (Music.STANDARD[6 - p.s] + p.f) % 12; return { s: 6 - p.s, f: p.f, ghost: true, root: pc === sc.root, label: Music.pcName(pc) }; }) : [];
    const w = win();
    return UI.fretboardSvg(marks.concat(extra), w.frets, w.from);
  }

  function makeSeq() {
    const pos = shapePos();
    const rootIdx = pos.map((p, i) => ((p.midi - Music.tuningShift()) % 12 === scale().root ? i : -1)).filter(i => i >= 0);
    let i = Music.pick(rootIdx.length ? rootIdx : [0]);
    const out = [pos[i]];
    while (out.length < S.len) {
      const steps = [-2, -1, -1, 1, 1, 2].filter(d => i + d >= 0 && i + d < pos.length);
      i += Music.pick(steps);
      out.push(pos[i]);
    }
    return out;
  }

  function layout() {
    el.innerHTML = `
      <div class="lesson">Hör dir die Tonfolge an und spiel sie dann nach. Alle Töne liegen in der angezeigten Tonleiter. Schaffst du es, wird die Folge um einen Ton länger.</div>
      <div class="seg" id="sets">${SETS.map(s => `<button data-s="${s.id}" class="${s.id === S.set ? 'on' : ''}">${s.name}</button>`).join('')}</div>
      <div class="card" style="padding:10px 8px 4px"><div class="fretboard" id="eBoard">${board()}</div></div>
      <div class="row" style="gap:8px;margin:14px 0 6px;justify-content:center" id="eDots"></div>
      <div class="feedback" id="eFb"><span class="muted">Drück auf „Vorspielen“</span></div>
      <div class="row"><button class="btn primary grow" id="ePlay">${ICON.play} Vorspielen</button><button class="btn ghost" id="eNew" title="Neue Folge">Neu</button></div>
      <div class="spacer"></div>
      <div class="card">
        <div class="row"><b class="grow">Länge der Folge</b><button class="btn small ghost" id="lenM">−</button><b id="lenV" style="min-width:28px;text-align:center">${S.len}</b><button class="btn small ghost" id="lenP">+</button></div>
        <div class="row" style="margin-top:10px"><b class="grow">Tonleiter einblenden</b><label class="switch"><input type="checkbox" id="eHelp" ${S.help ? 'checked' : ''}><i></i></label></div>
      </div>
      <div class="row center" style="justify-content:space-around;margin-top:14px">
        <div class="stat"><b id="eWins">0</b><span>geschafft</span></div>
        <div class="stat"><b id="eBest">${Store.s.echoBest || 0}</b><span>längste Folge</span></div>
      </div>`;
    el.querySelectorAll('#sets button').forEach(b => b.onclick = () => { S.set = b.dataset.s; save(); seq = []; layout(); });
    el.querySelector('#ePlay').onclick = () => { if (!seq.length) newSeq(); playSeq(); };
    el.querySelector('#eNew').onclick = () => { newSeq(); playSeq(); };
    el.querySelector('#lenM').onclick = () => setLen(S.len - 1);
    el.querySelector('#lenP').onclick = () => setLen(S.len + 1);
    el.querySelector('#eHelp').onchange = e => { S.help = e.target.checked; save(); el.querySelector('#eBoard').innerHTML = board(); };
    dots();
    loop();
  }
  function setLen(n) { S.len = Math.max(2, Math.min(10, n)); save(); el.querySelector('#lenV').textContent = S.len; newSeq(); dots(); }
  function newSeq() { seq = makeSeq(); got = []; listening = false; dots(); el.querySelector('#eBoard').innerHTML = board(); }
  function dots() {
    const n = seq.length || S.len;
    el.querySelector('#eDots').innerHTML = Array.from({ length: n }, (_, i) => {
      const g = got[i];
      const bg = g === undefined ? 'var(--card2)' : g.ok ? 'var(--good)' : 'var(--bad)';
      return `<span style="width:16px;height:16px;border-radius:50%;background:${bg};display:inline-block;${i === got.length && listening ? 'box-shadow:0 0 0 3px var(--accent-soft)' : ''}"></span>`;
    }).join('');
  }
  function playSeq() {
    AudioEngine.ensure();
    const gap = 0.55;
    seq.forEach((p, i) => AudioEngine.playMidi(p.midi, 0.05 + i * gap, 0.6));
    got = []; listening = false; stable = { m: -1, n: 0 }; lastReg = -1;
    muteUntil = performance.now() + (seq.length * gap + 0.9) * 1000;
    el.querySelector('#eFb').innerHTML = '<span class="muted">Hör gut zu …</span>';
    // aktuellen Ton während des Vorspielens zeigen (nur mit Hilfe)
    seq.forEach((p, i) => setTimeout(() => {
      if (!el.querySelector('#eBoard')) return;
      if (S.help) el.querySelector('#eBoard').innerHTML = board([{ s: 6 - p.s, f: p.f, label: String(i + 1) }]);
    }, (0.05 + i * gap) * 1000));
    setTimeout(() => {
      if (!el.querySelector('#eBoard')) return;
      el.querySelector('#eBoard').innerHTML = board();
      UI.micGate(el.querySelector('#eFb'), 'Damit die App hört, was du nachspielst.', () => {
        listening = true; dots();
        el.querySelector('#eFb').innerHTML = `<span>Jetzt du: <b>${seq.length} Töne</b></span>`;
      });
    }, (seq.length * gap + 0.3) * 1000);
  }
  function register(m) {
    const i = got.length;
    const target = seq[i];
    const ok = m === target.midi;
    got.push({ m, ok });
    dots();
    if (!ok) {
      listening = false; streak = 0; rounds++;
      el.querySelector('#eFb').innerHTML = `<span style="color:var(--bad)">Ton ${i + 1} war <b>${Music.midiName(target.midi)}</b>, du hast <b>${Music.midiName(m)}</b> gespielt.</span> <span class="muted">So geht's:</span>`;
      el.querySelector('#eBoard').innerHTML = board(seq.map((p, k) => ({ s: 6 - p.s, f: p.f, label: String(k + 1), color: k === i ? 'var(--bad)' : 'var(--blue)' })));
      setTimeout(() => { if (el.querySelector('#ePlay')) { el.querySelector('#ePlay').innerHTML = `${ICON.play} Nochmal vorspielen`; } }, 50);
      return;
    }
    if (got.length === seq.length) {
      listening = false; rounds++; wins++; streak++;
      const xp = 2 + seq.length + Math.min(streak, 5);
      Store.addXp(xp);
      if (seq.length > (Store.s.echoBest || 0)) { Store.s.echoBest = seq.length; Store.save(); el.querySelector('#eBest').textContent = seq.length; }
      el.querySelector('#eWins').textContent = wins;
      el.querySelector('#eFb').innerHTML = `<span style="color:var(--good)">✓ Perfekt nachgespielt! +${xp} XP</span>`;
      UI.vibrate(40);
      if (streak % 2 === 0 && S.len < 10) { S.len++; save(); el.querySelector('#lenV').textContent = S.len; }
      setTimeout(() => { if (!el.querySelector('#eBoard')) return; newSeq(); playSeq(); }, 1600);
    }
  }
  let lastT = 0;
  function loop(t = 0) {
    raf = requestAnimationFrame(loop);
    if (t - lastT < 35) return;
    lastT = t;
    if (!listening || performance.now() < muteUntil || !AudioEngine.micActive()) return;
    const p = AudioEngine.detectPitch();
    if (!p || !p.freq || p.clarity < 0.85) { stable.n = 0; stable.m = -1; return; }
    const m = Math.round(69 + 12 * Math.log2(p.freq / Store.s.settings.a4));
    if (m === stable.m) stable.n++; else stable = { m, n: 1 };
    if (stable.n === 4 && m !== lastReg) { lastReg = m; register(m); }
  }
  layout();
  return () => cancelAnimationFrame(raf);
};
