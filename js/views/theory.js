window.Views = window.Views || {};

const M = Music;
const BASE_TOPICS = [
  {
    id: 'basics', title: 'Gitarren-Grundlagen', icon: 'book', color: 'yellow',
    sub: 'Saiten, Bünde und Tabs lesen',
    lesson: `Die sechs Saiten heißen von der dicksten zur dünnsten <b>E – A – D – G – H – e</b> (Merksatz: <i>Eine Alte Dame Geht Heute einkaufen</i>). Die dicke E-Saite ist die <b>6. Saite</b>, die dünne e-Saite die <b>1. Saite</b>.<br><br>In einer <b>Tabulatur (Tab)</b> steht jede Linie für eine Saite, die <b>oberste Linie ist die hohe e-Saite</b>. Die Zahl sagt dir, in welchem Bund du drückst. 0 heißt leere Saite.`,
    gen() {
      const t = M.pick([0, 1, 2]);
      if (t === 0) {
        const n = Math.floor(Math.random() * 6) + 1; // 1..6
        const idx = 6 - n;
        const ans = M.stringLabel(idx) + (idx === 5 ? ' (hohe e)' : idx === 0 ? ' (tiefe E)' : '');
        const opts = M.shuffle([0, 1, 2, 3, 4, 5].map(i => M.stringLabel(i) + (i === 5 ? ' (hohe e)' : i === 0 ? ' (tiefe E)' : ''))).slice(0, 4);
        if (!opts.includes(ans)) opts[0] = ans;
        return { q: `Wie heißt die <b>${n}. Saite</b>?`, options: M.shuffle(opts), answer: ans, explain: `Gezählt wird von der dünnsten Saite (1) zur dicksten (6). Die ${n}. Saite ist die ${ans}-Saite.` };
      }
      if (t === 1) {
        const line = Math.floor(Math.random() * 6); // 0 = oberste Linie
        const fret = Math.floor(Math.random() * 6);
        const sIdx = 5 - line;
        const lines = [0, 1, 2, 3, 4, 5].map(l => `${M.stringLabel(5 - l).padEnd(1)}|--${l === line ? fret : '-'}--|`).join('\n');
        const ans = `${M.stringLabel(sIdx)}-Saite, Bund ${fret}`;
        const opts = new Set([ans]);
        while (opts.size < 4) opts.add(`${M.stringLabel(Math.floor(Math.random() * 6))}-Saite, Bund ${Math.max(0, fret + M.pick([-1, 0, 1, 2]))}`);
        return { q: `Was zeigt diese Tab?<pre style="font-size:18px;text-align:left;display:inline-block;background:var(--bg2);padding:10px 14px;border-radius:10px;margin:10px 0 0">${lines}</pre>`, options: M.shuffle([...opts]), answer: ans, explain: `Die Zahl steht auf der ${line + 1}. Linie von oben. Das ist die ${M.stringLabel(sIdx)}-Saite. ${fret === 0 ? 'Die 0 bedeutet: leer anschlagen.' : `Gedrückt wird im ${fret}. Bund.`}` };
      }
      const qs = [
        { q: 'Wie viele Halbtöne liegen zwischen zwei benachbarten Bünden?', options: ['1', '2', '½', '3'], answer: '1', explain: 'Jeder Bund erhöht den Ton um genau einen Halbton.' },
        { q: 'Im wievielten Bund klingt eine Saite eine Oktave höher?', options: ['12', '7', '5', '10'], answer: '12', explain: 'Nach 12 Halbtönen ist die Oktave erreicht. Deshalb hat der 12. Bund meist zwei Punkte.' },
        { q: 'Zum Stimmen nach Gehör: Im 5. Bund der tiefen E-Saite klingt …', options: ['A', 'D', 'G', 'H'], answer: 'A', explain: 'E + 5 Halbtöne = A, also die nächste Leersaite. Das gilt für fast alle Saiten (außer G → H: 4. Bund).' },
        { q: 'Was bedeutet ein × über einer Saite im Griffbild?', options: ['nicht anschlagen', 'leer anschlagen', 'mit dem Daumen greifen', 'besonders laut'], answer: 'nicht anschlagen', explain: '× = diese Saite nicht spielen bzw. abdämpfen. ○ = leer anschlagen.' },
      ];
      return M.pick(qs);
    },
  },
  {
    id: 'fretboard', title: 'Töne auf dem Griffbrett', icon: 'note', color: 'green',
    sub: 'Welcher Ton ist das?',
    lesson: `Zwischen den Stammtönen liegt immer ein Ganzton (2 Bünde), <b>außer zwischen E–F und H–C</b>, da ist es nur ein Halbton (1 Bund). Die Töne dazwischen bekommen ein <b>#</b> (Kreuz, einen Halbton höher) oder ein <b>b</b> (einen Halbton tiefer).<br><br>Beispiel A-Saite: A (0) – A# (1) – H (2) – C (3) – C# (4) – D (5).`,
    gen() {
      const s = Math.floor(Math.random() * 6);
      const f = Math.floor(Math.random() * 8);
      const pc = (M.OPEN_STRINGS[s] + f) % 12;
      const ans = M.pcName(pc);
      const opts = new Set([ans]);
      while (opts.size < 4) opts.add(M.pcName(pc + M.pick([-2, -1, 1, 2, 3, 5])));
      return {
        q: 'Welcher Ton ist markiert?', board: UI.fretboardSvg([{ s, f, label: '?' }], 7),
        options: M.shuffle([...opts]), answer: ans,
        explain: `${M.stringLabel(s)}-Saite, ${f === 0 ? 'leer' : f + '. Bund'}: Von ${M.stringLabel(s)} aus ${f} Halbtöne weiter ist ${ans}.`,
        play: () => AudioEngine.playMidi(M.OPEN_STRINGS[s] + f),
      };
    },
  },
  {
    id: 'notes', title: 'Noten lesen', icon: 'note', color: 'yellow',
    sub: 'Notensystem, Notennamen und Notenwerte',
    lesson: () => `Gitarrennoten stehen im <b>Violinschlüssel</b> (𝄞) und klingen eine Oktave tiefer als notiert.<br><br>
      <b>Linien</b> von unten nach oben: <b>E – G – H – D – F</b> (Merksatz: <i>Es Geht Hurtig Durch Fleiß</i>).
      <div class="staffbox mini">${Notation.staff(['E', 'G', 'B', 'D', 'F'].map((l, i) => ({ dia: Notation.diaOf(l, i < 3 ? 4 : 5), value: 4, label: Notation.letterName(Notation.diaOf(l, 4)) })), { width: 300, compact: true })}</div>
      <b>Zwischenräume</b> von unten: <b>F – A – C – E</b>.
      <div class="staffbox mini">${Notation.staff(['F', 'A', 'C', 'E'].map((l, i) => ({ dia: Notation.diaOf(l, i < 2 ? 4 : 5), value: 4, label: Notation.letterName(Notation.diaOf(l, 4)) })), { width: 300, compact: true })}</div>
      Tiefer oder höher geht es mit kleinen <b>Hilfslinien</b>: Das C auf der ersten Hilfslinie unten spielst du im 3. Bund der A-Saite, die leere tiefe E-Saite steht drei Hilfslinien unter dem System.<br><br>
      <b>Notenwerte</b> im 4/4-Takt: Ganze = 4 Schläge, Halbe = 2, Viertel = 1, Achtel = ½. Ein <b>Punkt</b> verlängert um die Hälfte.`,
    gen() {
      const r = Math.random();
      if (r < 0.55) {
        // Notenname
        const lo = Notation.diaOf('C', 4), hi = Notation.diaOf('A', 5);
        const dia = lo + Math.floor(Math.random() * (hi - lo + 1));
        const ans = Notation.letterName(dia);
        const opts = new Set([ans]);
        while (opts.size < 4) opts.add(Notation.letterName(dia + M.pick([-3, -2, -1, 1, 2, 3])));
        const pos = dia - Notation.E4;
        const where = pos < -1 ? 'unter dem System (Hilfslinie)' : pos === -1 ? 'direkt unter der untersten Linie' : pos > 9 ? 'über dem System (Hilfslinie)' : pos === 9 ? 'direkt über der obersten Linie' : pos % 2 === 0 ? `auf der ${pos / 2 + 1}. Linie von unten` : `im ${(pos + 1) / 2}. Zwischenraum von unten`;
        return { q: 'Wie heißt diese Note?', board: Notation.staff([{ dia }]), options: M.shuffle([...opts]), answer: ans,
          explain: `Die Note steht ${where}: ${ans}. Linien: E G H D F · Zwischenräume: F A C E.`,
          play: () => AudioEngine.playMidi(Notation.soundingMidi(dia)) };
      }
      if (r < 0.8) {
        const vals = [[4, 'Ganze Note'], [3, 'Punktierte Halbe'], [2, 'Halbe Note'], [1.5, 'Punktierte Viertel'], [1, 'Viertelnote'], [0.5, 'Achtelnote'], [0.25, 'Sechzehntel']];
        const [v, name] = M.pick(vals);
        const fmt = x => x === 0.5 ? '½' : x === 0.25 ? '¼' : x === 1.5 ? '1½' : String(x);
        const opts = new Set([fmt(v)]);
        while (opts.size < 4) opts.add(fmt(M.pick(vals)[0]));
        return { q: 'Wie viele Schläge dauert diese Note im 4/4-Takt?', board: Notation.valueGlyph(v), options: M.shuffle([...opts]), answer: fmt(v),
          explain: `Das ist eine ${name}: ${fmt(v)} Schl${v === 1 ? 'ag' : 'äge'}.${v === 3 || v === 1.5 ? ' Der Punkt verlängert die Note um die Hälfte ihres Werts.' : ''}` };
      }
      // Wo auf der Gitarre?
      const cands = [];
      for (let d = Notation.diaOf('E', 3); d <= Notation.diaOf('G', 5); d++) if (Notation.positions(Notation.soundingMidi(d)).length) cands.push(d);
      const dia = M.pick(cands);
      const pos = Notation.positions(Notation.soundingMidi(dia));
      const label = p => `${M.stringLabel(6 - p.s)}-Saite, ${p.f === 0 ? 'leer' : 'Bund ' + p.f}`;
      const ans = label(pos[pos.length - 1]);
      const opts = new Set([ans]);
      while (opts.size < 4) { const s2 = 1 + Math.floor(Math.random() * 6), f2 = Math.floor(Math.random() * 5); const l = `${M.stringLabel(6 - s2)}-Saite, ${f2 === 0 ? 'leer' : 'Bund ' + f2}`; if (!pos.some(p => label(p) === l)) opts.add(l); }
      return { q: 'Wo spielst du diese Note in der ersten Lage?', board: Notation.staff([{ dia }]), options: M.shuffle([...opts]), answer: ans, wide: true,
        explain: `${Notation.letterName(dia)}: ${pos.map(label).join(' oder ')}.`, play: () => AudioEngine.playMidi(Notation.soundingMidi(dia)) };
    },
  },
  {
    id: 'intervals', title: 'Intervalle', icon: 'swap', color: 'blue',
    sub: 'Abstände zwischen Tönen',
    lesson: `Ein <b>Intervall</b> ist der Abstand zwischen zwei Tönen, gemessen in Halbtönen (= Bünden).<br>
      3 = <b>kleine Terz</b> (klingt traurig, Moll) · 4 = <b>große Terz</b> (klingt fröhlich, Dur) · 5 = <b>Quarte</b> · 7 = <b>Quinte</b> (Powerchord!) · 12 = <b>Oktave</b>.`,
    gen() {
      const iv = M.pick(M.INTERVALS.filter(i => i.semi > 0));
      const root = Math.floor(Math.random() * 12);
      const top = (root + iv.semi) % 12;
      const t = Math.random() < 0.5;
      if (t) {
        const opts = new Set([iv.name]);
        while (opts.size < 4) opts.add(M.pick(M.INTERVALS).name);
        return { q: `Welches Intervall ist <b>${M.pcName(root)} → ${M.pcName(top)}</b> (aufwärts)?`, options: M.shuffle([...opts]), answer: iv.name, explain: `${M.pcName(root)} bis ${M.pcName(top)} sind ${iv.semi} Halbtöne = ${iv.name}.`, play: () => { AudioEngine.playMidi(48 + root); AudioEngine.playMidi(48 + root + iv.semi, 0.6); } };
      }
      const ans = String(iv.semi);
      const opts = new Set([ans]);
      const near = [-3, -2, -1, 1, 2, 3].map(d => iv.semi + d).filter(n => n >= 1 && n <= 12);
      while (opts.size < 4) opts.add(String(M.pick(near)));
      return { q: `Wie viele Halbtöne hat eine <b>${iv.name}</b>?`, options: M.shuffle([...opts]), answer: ans, explain: `Die ${iv.name} umfasst ${iv.semi} Halbtöne, also ${iv.semi} Bünde auf einer Saite.` };
    },
  },
  {
    id: 'ear', title: 'Gehörbildung', icon: 'ear', color: '',
    sub: 'Dur oder Moll? Intervalle hören',
    lesson: `Hör genau hin: <b>Dur</b> klingt hell und fröhlich, <b>Moll</b> eher dunkel und traurig. Der Unterschied ist nur ein einziger Ton, die Terz.<br><br>Bei Intervallen helfen Liedanfänge: <b>Quarte</b> = „Oh Tannenbaum“, <b>Quinte</b> = „Star Wars“-Thema, <b>Oktave</b> = „Somewhere over the Rainbow“, <b>große Terz</b> = „Oh when the saints“.`,
    gen() {
      if (Math.random() < 0.5) {
        const root = 45 + Math.floor(Math.random() * 10);
        const minor = Math.random() < 0.5;
        const notes = [root, root + (minor ? 3 : 4), root + 7, root + 12];
        const play = () => { notes.forEach((n, i) => AudioEngine.playMidi(n, i * 0.04, 0.4)); };
        return { q: 'Klingt dieser Akkord nach <b>Dur</b> oder <b>Moll</b>?', options: ['Dur', 'Moll'], answer: minor ? 'Moll' : 'Dur', explain: minor ? 'Moll: kleine Terz (3 Halbtöne) über dem Grundton.' : 'Dur: große Terz (4 Halbtöne) über dem Grundton.', play, autoplay: true };
      }
      const set = [{ s: 3, n: 'kleine Terz' }, { s: 4, n: 'große Terz' }, { s: 5, n: 'Quarte' }, { s: 7, n: 'Quinte' }, { s: 12, n: 'Oktave' }];
      const iv = M.pick(set);
      const root = 48 + Math.floor(Math.random() * 8);
      const play = () => { AudioEngine.playMidi(root); AudioEngine.playMidi(root + iv.s, 0.55); };
      return { q: 'Welches Intervall hörst du?', options: set.map(x => x.n), answer: iv.n, explain: `Das war eine ${iv.n} (${iv.s} Halbtöne).`, play, autoplay: true };
    },
  },
  {
    id: 'chords', title: 'Akkordaufbau', icon: 'chord', color: 'blue',
    sub: 'Aus welchen Tönen besteht ein Akkord?',
    lesson: `Ein <b>Dur-Akkord</b> besteht aus Grundton + große Terz (4 Halbtöne) + Quinte (7 Halbtöne). Beispiel C-Dur: <b>C – E – G</b>.<br>Ein <b>Moll-Akkord</b> hat statt der großen eine kleine Terz (3 Halbtöne). A-Moll: <b>A – C – E</b>.<br>Ein <b>Septakkord (7)</b> bekommt noch die kleine Septime dazu (10 Halbtöne). G7: G – H – D – F.`,
    gen() {
      const root = Math.floor(Math.random() * 12);
      const type = M.pick(['', 'm', '', 'm', '7']);
      const iv = M.CHORD_TYPES[type].iv;
      const fmt = arr => arr.map(x => M.pcName(root + x)).join(' – ');
      const ans = fmt(iv);
      const wrongs = [
        type === 'm' ? [0, 4, 7] : [0, 3, 7],
        iv.map((x, i) => i === 2 ? x - 1 : x),
        iv.map((x, i) => i === 1 ? x + 1 : x),
        [0, 5, 7], [0, 4, 8],
      ].map(fmt).filter(x => x !== ans);
      const opts = M.shuffle([ans, ...M.shuffle([...new Set(wrongs)]).slice(0, 3)]);
      const name = M.displayChord(M.SHARP[root] + type);
      return { q: `Welche Töne hat <b>${name}</b>${type === '' ? ' (Dur)' : type === 'm' ? ' (Moll)' : ''}?`, options: opts, answer: ans, explain: `${name}: ${M.CHORD_TYPES[type].iv.map(x => x + ' HT').join(', ')} vom Grundton → ${ans}.`, wide: true };
    },
  },
  {
    id: 'keys', title: 'Tonarten & Stufen', icon: 'key', color: 'green',
    sub: 'Welche Akkorde passen zusammen?',
    lesson: `In jeder Dur-Tonart gibt es sechs Akkorde, die besonders gut zusammenpassen. Sie heißen nach ihrer Stufe:<br><b>I – ii – iii – IV – V – vi</b><br>Große Zahlen = Dur, kleine = Moll. In <b>G-Dur</b> sind das: G – Am – Hm – C – D – Em.<br><br>Die meisten Popsongs nutzen nur <b>I, IV, V und vi</b>!`,
    gen() {
      const key = M.pick(M.KEYS.slice(0, 7).concat(M.KEYS.slice(6, 8)));
      const t = Math.random();
      if (t < 0.6) {
        const deg = M.pick([1, 3, 4, 5]);
        const ans = M.displayChord(M.degreeChord(key, deg));
        const opts = new Set([ans]);
        [0, 1, 2, 3, 4, 5].forEach(d => opts.add(M.displayChord(M.degreeChord(key, d))));
        const list = M.shuffle([...opts].filter(x => x !== ans)).slice(0, 3);
        return { q: `Welcher Akkord ist die <b>${M.ROMAN[deg]}. Stufe</b> in <b>${M.displayChord(key.name)}-Dur</b>?`, options: M.shuffle([ans, ...list]), answer: ans, explain: `${M.displayChord(key.name)}-Dur: ${[0, 1, 2, 3, 4, 5].map(d => M.ROMAN[d] + ' = ' + M.displayChord(M.degreeChord(key, d))).join(', ')}.` };
      }
      const n = Math.abs(key.acc);
      const kind = key.acc >= 0 ? 'Kreuz' : 'b';
      const ans = key.acc === 0 ? 'keine' : `${n} ${kind}`;
      const opts = new Set([ans]);
      while (opts.size < 4) { const k = M.pick([1, 2, 3, 4, 5]); opts.add(M.pick([`${k} Kreuz`, `${k} b`, 'keine'])); }
      return { q: `Wie viele Vorzeichen hat <b>${M.displayChord(key.name)}-Dur</b>?`, options: M.shuffle([...opts]), answer: ans, explain: `Quintenzirkel: C (0) → G (1#) → D (2#) → A (3#) → E (4#) … und andersherum F (1b) → ${M.displayChord('Bb')} (2b) → Es (3b).` };
    },
  },
];

/* Alle Kapitel in Lernreihenfolge, nach Gruppen. Die Kapitel aus data-theory.js bringen ihre Gruppe selbst mit. */
const THEORY_ORDER = [
  ['Grundlagen', ['basics', 'fretboard', 'rhythm', 'tabsigns', 'form', 'notes']],
  ['Töne & Tonleitern', ['intervals', 'major', 'minor', 'penta']],
  ['Akkorde', ['chords', 'colors', 'slash', 'movable']],
  ['Lieder verstehen', ['keys', 'progs', 'capo', 'circle', 'blues']],
  ['Gehör', ['ear', 'earprog']],
];
const TOPICS = THEORY_ORDER.flatMap(([group, ids]) => ids.map(id => Object.assign(BASE_TOPICS.concat(Theory.TOPICS).find(t => t.id === id), { group })));
const THEORY_PASS = 70; // ab so viel Prozent gilt ein Kapitel als geschafft
const topicBest = t => (Store.s.quiz[t.id] || {}).best || 0;

Views.theory = function (el) {
  const { ICON } = UI;
  const passed = TOPICS.filter(t => topicBest(t) >= THEORY_PASS).length;
  const next = TOPICS.find(t => topicBest(t) < THEORY_PASS);
  const tile = t => {
    const st = Store.s.quiz[t.id];
    return `<a class="tile" href="#/theory/${t.id}"><div class="ic ${t.color}">${ICON[t.icon]}</div><b>${t.title}</b><span>${t.sub}</span>
      ${st ? `<div class="bar" style="margin-top:auto"><i style="width:${st.best}%"></i></div><span>Bestes: ${st.best} %</span>` : ''}</a>`;
  };
  el.innerHTML = `<p class="muted small" style="margin-top:0">Jedes Kapitel beginnt mit einer kurzen Erklärung, dann folgen 10 Aufgaben. Ab ${THEORY_PASS} % gilt es als geschafft.</p>
    <div class="card"><div class="row small"><b class="grow">${passed} von ${TOPICS.length} Kapiteln geschafft</b></div>
      <div class="bar" style="margin-top:8px"><i style="width:${100 * passed / TOPICS.length}%"></i></div></div>
    ${next ? `<a class="list-item" href="#/theory/${next.id}" style="border-color:var(--accent);margin-top:12px"><div class="ic ${next.color}">${ICON[next.icon]}</div>
      <div class="meta"><b>Weiter mit: ${next.title}</b><span>${next.sub}</span></div></a>` : ''}
    ${THEORY_ORDER.map(([group]) => `<h2>${group}</h2><div class="grid2">${TOPICS.filter(t => t.group === group).map(tile).join('')}</div>`).join('')}`;
};

Views.quiz = function (el, [id], ctx) {
  const topic = TOPICS.find(t => t.id === id);
  if (!topic) { el.innerHTML = '<p>Thema nicht gefunden.</p>'; return; }
  ctx.setTitle(topic.short || topic.title);
  const N = 10;
  let i = 0, right = 0, cur = null, seen = new Set(), autoTimer = 0;
  // Die Theorie geht immer von der Standardstimmung aus, auch wenn im Stimmgerät eine andere gewählt ist
  M.setTuning('standard');

  // Keine Frage doppelt in einer Runde, soweit das Thema genug hergibt. Höraufgaben dürfen sich wiederholen, sonst verrät die Liste die Antwort.
  function fresh() {
    let q = topic.gen();
    const id = x => x.q + '|' + x.answer + '|' + (x.board || x.html || '');
    for (let k = 0; k < 30 && !q.autoplay && seen.has(id(q)); k++) q = topic.gen();
    seen.add(id(q));
    return q;
  }
  const practice = () => topic.practice ? `<h2>Auf der Gitarre</h2>${topic.practice().map(p => `<a class="list-item" href="${p.link}"><div class="ic green">${UI.ICON.chord}</div><div class="meta"><b>${p.title}</b><span>${p.sub}</span></div></a>`).join('')}` : '';

  function intro() {
    el.innerHTML = `<div class="lesson" style="font-size:15.5px">${typeof topic.lesson === 'function' ? topic.lesson() : topic.lesson}</div>
      <button class="btn primary block" id="go">10 Aufgaben starten</button>${practice()}`;
    el.querySelectorAll('[data-ex]').forEach(b => b.onclick = () => Theory.play(topic.examples[b.dataset.ex]()));
    el.querySelector('#go').onclick = () => { AudioEngine.ensure(); Theory.stop(); next(); window.scrollTo(0, 0); };
  }

  function next() {
    if (i >= N) return done();
    cur = fresh();
    const many = cur.options.length;
    el.innerHTML = `
      <div class="row small"><span class="muted">Aufgabe ${i + 1} von ${N}</span><span class="grow"></span><span style="color:var(--good)">${right} richtig</span></div>
      <div class="bar" style="margin:8px 0 4px"><i style="width:${100 * i / N}%"></i></div>
      <div class="quiz-q">${cur.q}</div>
      ${cur.board ? `<div class="${/class="staff"/.test(cur.board) ? 'staffbox' : 'fretboard'}">${cur.board}</div>` : ''}
      ${cur.html ? `<div class="quiz-pic">${cur.html}</div>` : ''}
      ${cur.play ? `<div class="center" style="margin-bottom:14px"><button class="btn ghost" id="pl">${UI.ICON.sound} ${cur.autoplay ? 'Nochmal anhören' : 'Anhören'}</button></div>` : ''}
      <div class="answers ${cur.wide ? '' : many === 2 ? '' : many >= 5 ? 'three' : ''}" style="${cur.wide ? 'grid-template-columns:1fr' : ''}">
        ${cur.options.map(o => `<button class="ans" data-o="${UI.esc(o)}">${UI.esc(o)}</button>`).join('')}
      </div>
      <div class="feedback" id="fb"></div>
      <button class="btn primary block hidden" id="nx">Weiter</button>`;
    if (cur.play) { el.querySelector('#pl').onclick = cur.play; if (cur.autoplay) autoTimer = setTimeout(cur.play, 250); }
    el.querySelectorAll('.ans').forEach(b => b.onclick = () => answer(b));
  }

  function answer(b) {
    const ok = b.dataset.o === cur.answer;
    el.querySelectorAll('.ans').forEach(x => { x.disabled = true; if (x.dataset.o === cur.answer) x.classList.add('right'); });
    if (!ok) b.classList.add('wrong');
    if (ok) { right++; Store.addXp(2); UI.vibrate(20); }
    el.querySelector('#fb').innerHTML = `<div style="color:${ok ? 'var(--good)' : 'var(--bad)'}">${ok ? 'Richtig! ✓' : 'Nicht ganz.'}</div><div class="small muted" style="margin-top:6px;font-weight:500">${cur.explain}</div>`;
    const nx = el.querySelector('#nx');
    nx.classList.remove('hidden');
    nx.onclick = () => { clearTimeout(autoTimer); Theory.stop(); i++; next(); };
    if (cur.play && !cur.autoplay && ok) cur.play();
  }

  function done() {
    Store.recordQuiz(topic.id, right, N);
    const at = TOPICS.indexOf(topic);
    const follow = TOPICS.slice(at + 1).concat(TOPICS.slice(0, at)).find(t => topicBest(t) < THEORY_PASS);
    const pct = Math.round(100 * right / N);
    const bonus = pct === 100 ? 10 : pct >= 70 ? 5 : 0;
    Store.addXp(bonus);
    el.innerHTML = `<div class="card hero center fade-in" style="padding:28px 16px">
      ${UI.ring(pct / 100, pct + ' %', pct >= 70 ? 'var(--good)' : 'var(--accent)').replace('class="ring"', 'class="ring" style="margin:0 auto 10px"')}
      <h2>${pct === 100 ? 'Perfekt! 🌟' : pct >= 70 ? 'Sehr gut!' : 'Weiter üben!'}</h2>
      <p class="muted">${right} von ${N} richtig${bonus ? ` · Bonus +${bonus} XP` : ''}</p>
      <div class="row"><a class="btn ghost grow" href="#/theory">Themen</a><button class="btn primary grow" id="again">Nochmal</button></div>
      ${follow && pct >= THEORY_PASS ? `<a class="btn ghost block" style="margin-top:10px" href="#/theory/${follow.id}">Nächstes Kapitel: ${follow.title}</a>` : ''}</div>${practice()}`;
    el.querySelector('#again').onclick = () => { i = 0; right = 0; seen = new Set(); next(); };
  }

  intro();
  return () => { clearTimeout(autoTimer); Theory.stop(); M.setTuning(Store.s.settings.tuning); };
};
