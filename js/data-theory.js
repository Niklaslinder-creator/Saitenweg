/* Theorie-Kapitel, Teil 2. Aufbau wie die Themen in views/theory.js:
   lesson() = Erklärung (HTML), gen() = eine Aufgabe, examples = Hörbeispiele (Knöpfe data-ex="Name" in der Lektion),
   practice = passende Übungen mit der Gitarre. gen() darf zufällig wiederholen, doppelte Fragen filtert das Quiz heraus. */
window.Theory = (function () {
  const M = Music;
  const D = n => M.displayChord(n);
  const pick = M.pick;

  /* ---------- Hörbeispiele ----------
     Ereignisse: { t: Sekunden, midis: [...], gap, dir: 'D'|'U'|'x', gain } oder { t, click: true, accent }.
     Jedes neue Beispiel stoppt das vorige, beim Verlassen der Seite ruft das Quiz stop() auf. */
  let run = 0;
  let timers = [];
  function stop() { run++; timers.forEach(clearTimeout); timers = []; }
  async function play(events) {
    stop();
    const id = run;
    if (!await AudioEngine.ready() || id !== run) return;
    const ctx = AudioEngine.ctx, t0 = ctx.currentTime + 0.12;
    events.forEach(e => timers.push(setTimeout(() => {
      if (id !== run || AudioEngine.ctx !== ctx) return;
      const at = Math.max(ctx.currentTime, t0 + e.t);
      if (e.click) AudioEngine.click(at, e.accent, true);
      else if (e.dir) AudioEngine.strumAt(e.midis, e.dir, at, e.gain || 0.35);
      else e.midis.forEach((m, i) => AudioEngine.playMidi(m, at - ctx.currentTime + i * (e.gap === undefined ? 0.03 : e.gap), e.gain || 0.4));
    }, Math.max(0, e.t * 1000))));
  }
  const chordsEv = (names, step = 1.1) => names.map((n, i) => ({ t: i * step, midis: chordMidis(n), gain: 0.35 }));
  const scaleEv = (root, semis, step = 0.32) => semis.map((s, i) => ({ t: i * step, midis: [root + s], gain: 0.55 }));

  /* ---------- Töne richtig benennen ----------
     Jede Tonleiter nutzt jeden Buchstaben einmal: Ces statt H, Fis statt Ges usw. steps = Buchstaben weiter, semi = Halbtöne. */
  const LET = Notation.LETTERS, LPC = [0, 2, 4, 5, 7, 9, 11];
  function pcOf(n) { return (LPC[LET.indexOf(n[0])] + (n[1] === '#' ? 1 : n[1] === 'b' ? -1 : 0) + 12) % 12; }
  function spell(root, steps, semi) {
    const l = (LET.indexOf(root[0]) + steps) % 7;
    const diff = ((pcOf(root) + semi - LPC[l] + 30) % 12) - 6;
    return LET[l] + (diff > 0 ? '#'.repeat(diff) : 'b'.repeat(-diff));
  }
  const spellAll = (root, steps, semis) => steps.map((s, i) => spell(root, s, semis[i]));
  const list = names => names.map(D).join(' – ');
  const SEVEN = [0, 1, 2, 3, 4, 5, 6];
  const MAJ = M.MAJOR_STEPS, MIN = [0, 2, 3, 5, 7, 8, 10];
  const PENTA = { m: { st: [0, 2, 3, 4, 6], se: [0, 3, 5, 7, 10] }, d: { st: [0, 1, 2, 4, 5], se: [0, 2, 4, 7, 9] } };
  const majorScale = k => spellAll(k, SEVEN, MAJ);
  const minorScale = k => spellAll(k, SEVEN, MIN);
  const penta = (k, t) => spellAll(k, PENTA[t].st, PENTA[t].se);

  // Übliche Akkordnamen beim Verschieben
  const DUR = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  const MOLL = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
  const mod = n => ((n % 12) + 12) % 12;
  function trans(name, n) {
    const m = /^([A-G][#b]?)(.*)$/.exec(name);
    return (/^m(?!aj)/.test(m[2]) ? MOLL : DUR)[mod(pcOf(m[1]) + n)] + m[2];
  }

  /* ---------- Aufgaben bauen ---------- */
  // Richtige Antwort plus bis zu n-1 verschiedene falsche, gemischt
  function opts(ans, wrong, n = 4) {
    return M.shuffle([ans, ...M.shuffle([...new Set(wrong)].filter(x => x !== ans)).slice(0, n - 1)]);
  }
  const mc = (q, answer, wrong, explain, extra) => Object.assign({ q, answer, options: opts(answer, wrong), explain }, extra || {});
  const fact = pool => { const [q, a, w, e] = pick(pool); return mc(q, a, w, e, { wide: [a, ...w].some(x => x.length > 16) }); };
  // Zeichen ↔ Bedeutung, in beide Richtungen
  function signs(pool, ask) {
    const x = pick(pool);
    return Math.random() < 0.6
      ? mc(ask(x[0]), x[1], pool.map(y => y[1]), x[2], { wide: true })
      : mc(`Wie heißt bzw. schreibt man das?<br><span style="font-size:18px;font-weight:600">„${x[1]}“</span>`, x[0], pool.map(y => y[0]), x[2]);
  }
  const near = (n, lo, hi) => [-3, -2, -1, 1, 2, 3, 4].map(d => n + d).filter(x => x >= lo && x <= hi).map(String);

  /* ---------- Bilder ---------- */
  const COUNT = i => i % 2 ? '+' : String(i / 2 + 1);
  const counted = p => [...p].map((c, i) => c === '-' ? '·' : COUNT(i)).join(' ');
  function countGrid(p) {
    const arrow = { D: '↓', U: '↑', '-': '' };
    return `<div class="cgrid" style="grid-template-columns:repeat(${p.length},1fr)">${[...p].map(c => `<span class="a">${arrow[c]}</span>`).join('')}${[...p].map((c, i) => `<span class="c">${COUNT(i)}</span>`).join('')}</div>`;
  }
  function strumEv(p, bpm = 84) {
    const e = 30 / bpm, ev = [], em = chordMidis('Em');
    for (let b = 0; b < 4; b++) ev.push({ t: b * 2 * e, click: true, accent: b === 0 });
    for (let r = 0; r < 2; r++) [...p].forEach((c, i) => {
      const t = (8 + r * p.length + i) * e;
      if (i % 2 === 0) ev.push({ t, click: true, accent: i === 0 });
      if (c !== '-') ev.push({ t, midis: em, dir: c, gain: 0.4 });
    });
    return ev;
  }
  const C_DUR = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'Db', 'Ab', 'Eb', 'Bb', 'F'];
  const C_MOLL = ['Am', 'Em', 'Bm', 'F#m', 'C#m', 'G#m', 'D#m', 'Bbm', 'Fm', 'Cm', 'Gm', 'Dm'];
  /* Quintenzirkel. hide = { i, ring: 'dur'|'moll' } zeigt dort ein Fragezeichen, on = hervorgehobene Felder außen */
  function circle({ hide, on = [] } = {}) {
    let s = '<svg viewBox="0 0 300 300" class="cof"><circle cx="150" cy="150" r="142" class="cof-o"/><circle cx="150" cy="150" r="92" class="cof-i"/><circle cx="150" cy="150" r="48" class="cof-m"/>';
    for (let i = 0; i < 12; i++) {
      const w = i * Math.PI / 6, l = w + Math.PI / 12, X = (r, a) => 150 + r * Math.sin(a), Y = (r, a) => 150 - r * Math.cos(a);
      s += `<line x1="${X(48, l)}" y1="${Y(48, l)}" x2="${X(142, l)}" y2="${Y(142, l)}" class="cof-l"/>`;
      [['dur', 117, C_DUR, 19], ['moll', 71, C_MOLL, 13]].forEach(([ring, r, names, size]) => {
        const q = hide && hide.i === i && hide.ring === ring;
        if (q || (ring === 'dur' && on.includes(i))) s += `<circle cx="${X(r, w)}" cy="${Y(r, w)}" r="${ring === 'dur' ? 20 : 16}" class="cof-on"/>`;
        s += `<text x="${X(r, w)}" y="${Y(r, w) + size * 0.35}" font-size="${size}" text-anchor="middle" class="${q || (ring === 'dur' && on.includes(i)) ? 'cof-q' : ring === 'dur' ? 'cof-d' : 'cof-t'}">${q ? '?' : D(names[i])}</text>`;
      });
    }
    return s + '</svg>';
  }
  const BLUES = [0, 0, 0, 0, 3, 3, 0, 0, 4, 3, 0, 4];
  const bluesChord = (key, deg) => M.degreeChord(key, deg) + '7';
  // ask = gesuchter Takt: dann bleiben alle anderen Takte leer, sonst verraten die Nachbarn die Antwort
  function bluesGrid(key, ask = -1) {
    return `<div class="bgrid">${BLUES.map((d, i) => `<span class="${i === ask ? 'q' : ''}"><i>${i + 1}</i>${i === ask ? '?' : ask >= 0 ? '&nbsp;' : D(bluesChord(key, d))}</span>`).join('')}</div>`;
  }
  const keyBy = n => M.KEYS.find(k => k.name === n);
  const diagram = name => `<div class="chord-diagram large">${UI.chordSvg(name)}</div>`;

  // Verschiebbare Griffe: Bünde relativ zum Grundton-Bund, s = Saite mit dem Grundton
  const FORMS = [
    { id: 'E-Form (Dur)', type: '', open: 4, str: 'tiefen E-Saite', f: [0, 2, 2, 1, 0, 0] },
    { id: 'Em-Form (Moll)', type: 'm', open: 4, str: 'tiefen E-Saite', f: [0, 2, 2, 0, 0, 0] },
    { id: 'A-Form (Dur)', type: '', open: 9, str: 'A-Saite', f: [null, 0, 2, 2, 2, 0] },
    { id: 'Am-Form (Moll)', type: 'm', open: 9, str: 'A-Saite', f: [null, 0, 2, 2, 1, 0] },
    { id: 'Powerchord', type: '5', open: 4, str: 'tiefen E-Saite', f: [0, 2, 2, null, null, null] },
    { id: 'Powerchord', type: '5', open: 9, str: 'A-Saite', f: [null, 0, 2, 2, null, null] },
  ];
  const formName = (fm, fret) => (fm.type === 'm' ? MOLL : DUR)[mod(fm.open + fret)] + fm.type;
  const formMidis = (fm, fret) => fm.f.map((x, i) => x === null ? null : M.STANDARD[i] + x + fret).filter(x => x !== null);
  const formBoard = (fm, fret, label) => UI.fretboardSvg(fm.f.map((x, s) => x === null ? null : { s, f: x + fret, label: label && x === 0 && mod(M.STANDARD[s] + fret) === mod(fm.open + fret) ? '1' : '' }).filter(Boolean), 5, Math.max(1, fret - 1));

  // Pentatonik-Box (Moll) mit Grundton im angegebenen Bund der tiefen E-Saite
  const BOX = [[0, 3], [0, 2], [0, 2], [0, 2], [0, 3], [0, 3]];
  const boxBoard = (fret, names) => UI.fretboardSvg(BOX.flatMap((fs, s) => fs.map(x => {
    const root = mod(M.STANDARD[s] + x) === 4;
    return { s, f: fret + x, label: names ? M.pcName(M.STANDARD[s] + fret + x) : '', color: root ? 'var(--accent)' : 'var(--blue)' };
  })), 6, Math.max(1, fret - 1));

  const COLORS = {
    '': { name: 'Dur', st: [0, 2, 4], se: [0, 4, 7], v: [0, 7, 12, 16, 19] },
    m: { name: 'Moll', st: [0, 2, 4], se: [0, 3, 7], v: [0, 7, 12, 15, 19] },
    7: { name: 'Septakkord (7)', st: [0, 2, 4, 6], se: [0, 4, 7, 10], v: [0, 7, 10, 16, 19], add: 3, what: 'die kleine Septime (10 Halbtöne)' },
    maj7: { name: 'maj7', st: [0, 2, 4, 6], se: [0, 4, 7, 11], v: [0, 7, 11, 16, 19], add: 3, what: 'die große Septime (11 Halbtöne)' },
    m7: { name: 'Moll-Septakkord (m7)', st: [0, 2, 4, 6], se: [0, 3, 7, 10], v: [0, 7, 10, 15, 19], add: 3, what: 'die kleine Septime (10 Halbtöne)' },
    add9: { name: 'add9', st: [0, 2, 4, 1], se: [0, 4, 7, 2], v: [0, 7, 14, 16, 19], add: 3, what: 'die None, also den 2. Ton der Tonleiter' },
    sus4: { name: 'sus4', st: [0, 3, 4], se: [0, 5, 7], v: [0, 7, 12, 17, 19] },
    sus2: { name: 'sus2', st: [0, 1, 4], se: [0, 2, 7], v: [0, 7, 12, 14, 19] },
  };
  const colorEv = (root, type) => [{ t: 0, midis: COLORS[type].v.map(x => root + x), gap: 0.16, gain: 0.4 }, { t: 1.3, midis: COLORS[type].v.map(x => root + x), gain: 0.4 }];

  const PROGS = [
    { d: [0, 4, 5, 3], n: 'I – V – vi – IV' }, { d: [5, 3, 0, 4], n: 'vi – IV – I – V' }, { d: [0, 5, 3, 4], n: 'I – vi – IV – V' },
    { d: [0, 3, 4, 0], n: 'I – IV – V – I' }, { d: [0, 3, 0, 4], n: 'I – IV – I – V' }, { d: [1, 4, 0, 0], n: 'ii – V – I – I' },
  ];
  const inKey = (key, p) => p.d.map(d => M.degreeChord(key, d));
  const EASY = ['C', 'G', 'D', 'A', 'E', 'F'].map(keyBy);
  const OPENK = ['C', 'G', 'D', 'A'].map(keyBy);

  const ex = (id, label) => `<button class="btn small ghost exbtn" data-ex="${id}">${UI.ICON.sound} ${label}</button>`;

  const TABSIGNS = [
    ['h', 'Hammer-on: Finger auf die klingende Saite „hämmern“', 'Bei 5h7 schlägst du nur den 5. Bund an und hämmerst dann einen Finger auf den 7.'],
    ['p', 'Pull-off: Finger abziehen, tieferer Ton klingt weiter', 'Bei 7p5 schlägst du den 7. Bund an und ziehst den Finger seitlich ab. Der 5. Bund muss schon gegriffen sein.'],
    ['/', 'Slide aufwärts: auf der Saite hochrutschen', '5/7: im 5. Bund anschlagen und mit Druck in den 7. rutschen.'],
    ['\\', 'Slide abwärts: auf der Saite runterrutschen', '7\\5: im 7. Bund anschlagen und in den 5. rutschen.'],
    ['b', 'Bending: Saite ziehen, der Ton wird höher', '7b9 heißt: im 7. Bund greifen und ziehen, bis es wie der 9. Bund klingt.'],
    ['r', 'Release: gezogene Saite wieder zurücklassen', '7b9r7: hochziehen und kontrolliert wieder auf den Ausgangston zurück.'],
    ['~', 'Vibrato: den Ton leicht beben lassen', 'Den gegriffenen Ton durch kleine, gleichmäßige Bewegungen lebendig machen.'],
    ['x', 'Dead Note: abgedämpfter Ton ohne Tonhöhe', 'Finger nur auflegen, nicht drücken, und anschlagen. Es klingt perkussiv.'],
    ['P.M.', 'Palm Mute: mit dem Handballen am Steg dämpfen', 'Der Ballen der Schlaghand liegt leicht auf den Saiten direkt am Steg. Typisch für Rock.'],
    ['<12>', 'Flageolett: Saite über dem Bundstäbchen nur berühren', 'Am 12., 7. und 5. Bund klingt es glockig, wenn du nur berührst und nach dem Anschlag loslässt.'],
    ['let ring', 'Töne ineinander klingen lassen', 'Die Finger liegen lassen. Das ist beim Fingerpicking fast immer gemeint.'],
  ];
  const FORM = [
    ['Strophe', 'Teil mit gleicher Melodie, aber jedes Mal neuem Text', 'Auf Englisch Verse. Sie erzählt die Geschichte und ist meist ruhiger als der Refrain.'],
    ['Refrain', 'Wiederkehrender Teil mit meist gleichem Text', 'Auf Englisch Chorus. Hier steckt fast immer die Kernaussage des Lieds.'],
    ['Pre-Chorus', 'Kurzer Teil, der auf den Refrain hinführt', 'Er baut Spannung auf, damit der Refrain stärker wirkt.'],
    ['Bridge', 'Kontrast-Teil, der meist nur einmal vorkommt', 'Oft nach dem zweiten Refrain, gern mit neuen Akkorden.'],
    ['Riff', 'Kurze, einprägsame Figur, die sich wiederholt', 'Ein Riff trägt oft das ganze Lied, zum Beispiel ein Gitarrenlauf im Intro.'],
    ['Lick', 'Kurze Melodie-Phrase aus einem Solo', 'Licks sind wie Vokabeln, aus denen man eigene Soli zusammensetzt.'],
    ['Auftakt', 'Töne vor der ersten vollen Eins', '„Amazing Grace“ beginnt so: Das „A-“ kommt vor dem ersten Takt.'],
    ['N.C.', 'No Chord: hier keinen Akkord spielen', 'Die Gitarre pausiert, oft singt die Stimme allein weiter.'],
    ['|: :|', 'Wiederholungszeichen: diesen Abschnitt nochmal', 'Alles zwischen den Doppelpunkten wird zweimal gespielt, wenn nichts anderes dabeisteht.'],
    ['%', 'Faulenzer: den vorigen Takt wiederholen', 'Das Zeichen spart Schreibarbeit und steht oft in Akkord-Übersichten.'],
    ['D.C.', 'Da Capo: zurück zum Anfang', 'Italienisch „vom Kopf“. „D.C. al Fine“ heißt: von vorn bis zum Wort Fine.'],
    ['D.S.', 'Dal Segno: zurück zum Zeichen 𝄋', 'Man springt also nicht ganz an den Anfang, sondern nur bis zum Segno.'],
    ['Coda', 'Eigener Schlussteil des Stücks', '„To Coda“ heißt: ab hier zum Schlussteil springen (Zeichen 𝄌).'],
    ['Fermate', 'Ton oder Akkord länger aushalten', 'Der Bogen mit Punkt 𝄐: Der Takt steht kurz still, du entscheidest wie lange.'],
  ];
  const STRUMS = ['D-D-D-D-', 'D-DU-UDU', 'DUDUDUDU', 'D---D-DU', '-U-U-U-U', 'D-D-DUDU', 'D-DUD-DU'];

  const TOPICS = [
    /* ===== Grundlagen ===== */
    {
      id: 'tabsigns', group: 'Grundlagen', title: 'Tab-Zeichen', icon: 'edit', color: 'green',
      sub: 'Hammer-on, Slide, Bending und Co.',
      lesson: () => `In Tabs stehen neben Zahlen auch kleine Zeichen. Sie sagen dir, <b>wie</b> du von einem Ton zum nächsten kommst:
        <pre class="tabex">h  Hammer-on    5h7
p  Pull-off     7p5
/  Slide hoch   5/7
\\  Slide runter 7\\5
b  Bending      7b9
~  Vibrato      7~
x  Dead Note    x</pre>
        <b>Wichtig:</b> Bei h, p, / und \\ schlägst du nur den <b>ersten</b> Ton an. Der zweite entsteht allein durch die Greifhand.<br><br>
        Zahlen <b>übereinander</b> werden gleichzeitig gespielt (Akkord), Zahlen <b>nebeneinander</b> nacheinander.`,
      practice: () => [{ title: 'Fingerkraft: Chromatik 1-2-3-4', sub: 'Probier danach dieselben Töne als Hammer-ons', link: '#/scale/sc-chrom5' }],
      gen() {
        const r = Math.random();
        if (r < 0.6) return signs(TABSIGNS, s => `Was bedeutet <b>${UI.esc(s)}</b> in einer Tab?`);
        const s = pick(['G', 'B', 'D']), f = pick([5, 7, 8, 9]);
        const tab = x => `<pre class="tabex big">${D(s)}|---${x}---|</pre>`;
        if (r < 0.8) {
          const [x, n, e] = pick([[`${f}h${f + 2}`, 1, 'Nur der erste Ton wird angeschlagen, der zweite wird gehämmert.'], [`${f + 2}p${f}`, 1, 'Nur der erste Ton wird angeschlagen, der zweite entsteht durch das Abziehen.'],
            [`${f}h${f + 2}p${f}`, 1, 'Hammer-on und Pull-off: drei Töne mit einem Anschlag.'], [`${f}/${f + 2}--${f}`, 2, 'Der Slide braucht einen Anschlag, der einzelne Ton danach noch einen.'], [`${f}--${f + 2}--${f}`, 3, 'Ohne Zeichen dazwischen wird jeder Ton einzeln angeschlagen.']]);
          return mc(`Wie oft schlägst du hier an?${tab(x)}`, String(n), ['1', '2', '3', '4'], e);
        }
        const half = Math.random() < 0.4;
        return mc(`Wie weit ziehst du die Saite hier?${tab(`${f}b${f + (half ? 1 : 2)}`)}`, half ? 'einen Halbton' : 'einen Ganzton', ['einen Halbton', 'einen Ganzton', 'eine Oktave', 'gar nicht'],
          `Ziel ist der Klang von Bund ${f + (half ? 1 : 2)}, also ${half ? '1 Bund = Halbton' : '2 Bünde = Ganzton'} höher.`);
      },
    },
    {
      id: 'rhythm', group: 'Grundlagen', title: 'Takt & Rhythmus', icon: 'metro', color: 'blue',
      sub: 'Zählen, Taktarten und Anschlagmuster',
      lesson: () => `Ein <b>Takt</b> ist eine Gruppe von Schlägen. Im <b>4/4-Takt</b> zählst du bis 4, im <b>3/4-Takt</b> bis 3 (Walzer). Im <b>6/8-Takt</b> zählst du sechs Achtel und betonst die 1 und die 4, das wiegt hin und her.<br><br>
        <b>Achtel</b> liegen auch zwischen den Schlägen. Dort sagst du „und“ (+): <b>1 + 2 + 3 + 4 +</b>. Die Schlaghand pendelt dabei immer durch: <b>auf den Zahlen ab ↓, auf dem „und“ auf ↑</b>. Lässt du einen Anschlag aus, bewegt sich die Hand trotzdem weiter.
        ${countGrid('D-DU-UDU')}
        ${ex('pop', 'Dieses Muster anhören')}<br><br>
        Hier fehlt die 3. Wenn ein betonter Schlag ausgelassen und das „und“ davor betont wird, nennt man das <b>Synkope</b>.<br><br>
        <b>BPM</b> heißt Schläge pro Minute: 60 BPM = ein Schlag pro Sekunde.`,
      examples: { pop: () => strumEv('D-DU-UDU') },
      practice: () => [{ title: 'Rhythmus-Trainer', sub: 'Dieses Muster spielen, die App misst dein Timing', link: '#/practice/rhythm?p=pop&bpm=70' }, { title: 'Metronom', sub: 'Laut mitzählen: 1 + 2 + 3 + 4 +', link: '#/practice/metronome' }],
      gen() {
        const r = Math.random();
        if (r < 0.3) {
          const p = pick(STRUMS), play_ = () => play(strumEv(p));
          return mc('Welchen Rhythmus hörst du?<br><span class="small muted">Erst 4 Klicks, dann zweimal das Muster</span>', counted(p), STRUMS.map(counted), `Angeschlagen wird auf: ${counted(p)}. Ein Punkt heißt: Die Hand pendelt weiter, trifft die Saiten aber nicht.`, { wide: true, play: play_, autoplay: true });
        }
        if (r < 0.5) {
          const p = pick(STRUMS);
          return mc('Wie zählst du dieses Muster?', counted(p), STRUMS.map(counted), 'Abschläge liegen auf den Zahlen, Aufschläge auf dem „und“ (+).', { wide: true, html: countGrid(p), play: () => play(strumEv(p)) });
        }
        if (r < 0.7) {
          const [n, have, miss] = pick([[4, ['Halbe', 'Viertel'], 'Viertel'], [4, ['Punktierte Halbe'], 'Viertel'], [4, ['Halbe'], 'Halbe'], [3, ['Viertel'], 'Halbe'], [3, ['Halbe', 'Achtel'], 'Achtel'],
            [4, ['Viertel', 'Viertel', 'Viertel', 'Achtel'], 'Achtel'], [4, ['Punktierte Viertel', 'Achtel'], 'Halbe'], [3, ['Punktierte Viertel', 'Achtel'], 'Viertel'], [4, ['Halbe', 'Punktierte Viertel'], 'Achtel']]);
          return mc(`Was fehlt, damit der <b>${n}/4-Takt</b> voll ist?<br><span style="font-size:18px">${have.join(' + ')} + ?</span>`, miss, ['Ganze', 'Halbe', 'Viertel', 'Achtel'], `Ein ${n}/4-Takt hat ${n} Schläge. Halbe = 2, Viertel = 1, Achtel = ½, ein Punkt verlängert um die Hälfte.`);
        }
        if (r < 0.8) {
          const [bpm, sec] = pick([[60, '4'], [80, '3'], [96, '2,5'], [120, '2'], [160, '1,5']]);
          return mc(`Wie lange dauert ein 4/4-Takt bei <b>${bpm} BPM</b>?`, sec + ' Sekunden', ['1', '1,5', '2', '2,5', '3', '4'].map(x => x + ' Sekunden'), `Ein Schlag dauert 60 : ${bpm} Sekunden, ein Takt viermal so lang: ${sec} Sekunden.`);
        }
        return fact([
          ['Welche Taktart hat ein <b>Walzer</b>?', '3/4', ['4/4', '2/4', '5/4'], 'EINS zwei drei, EINS zwei drei. Beispiele: Amazing Grace, Stille Nacht.'],
          ['Welche Schläge betont das Schlagzeug (Snare) in Pop und Rock meist?', '2 und 4', ['1 und 3', 'nur die 1', 'alle gleich'], 'Das ist der Backbeat. Darauf klatscht man auch mit.'],
          ['Wohin geht die Schlaghand auf dem „<b>und</b>“?', 'nach oben ↑', ['nach unten ↓', 'sie pausiert', 'egal'], 'Zahlen = ab, „und“ = auf. So bleibt die Hand in gleichmäßiger Bewegung.'],
          ['Welche Zählzeiten sind im <b>6/8-Takt</b> betont?', '1 und 4', ['2 und 5', '1, 3 und 5', 'nur die 6'], 'Zwei Dreiergruppen: EINS zwei drei VIER fünf sechs.'],
          ['Wie viele <b>Sechzehntel</b> passen in einen 4/4-Takt?', '16', ['8', '4', '32'], 'Vier pro Schlag, gezählt „1 e + e 2 e + e …“.'],
          ['Was ist eine <b>Synkope</b>?', 'Betonung zwischen den Schlägen', ['Pause am Taktende', 'Schneller werdendes Tempo', 'Wechsel der Taktart'], 'Der Akzent rutscht vom Schlag weg auf das „und“. Das macht Rhythmen lebendig.'],
          ['Was heißt <b>Shuffle</b>?', 'Achtel ungleich: lang – kurz', ['Alle Achtel gleich lang', 'Nur Abschläge', 'Jeder Takt mit neuem Muster'], 'Lang-kurz, lang-kurz. Das ist das typische Blues-Gefühl.'],
        ]);
      },
    },
    {
      id: 'form', group: 'Grundlagen', title: 'Liedaufbau & Zeichen', short: 'Liedaufbau', icon: 'book', color: '',
      sub: 'Strophe, Bridge, Coda, D.C. und mehr',
      lesson: () => `Die meisten Lieder bestehen aus wenigen Bausteinen, die sich wiederholen. Eine typische Reihenfolge:<br><b>Intro – Strophe – Refrain – Strophe – Refrain – Bridge – Refrain – Outro</b><br><br>
        Das hilft beim Lernen: Kannst du <b>Strophe und Refrain</b>, kannst du meist schon den größten Teil des Lieds.<br><br>
        Auf Noten und Akkordblättern sparen Zeichen Platz: <b>|: :|</b> heißt Abschnitt wiederholen, <b>%</b> heißt voriger Takt nochmal, <b>D.C.</b> heißt zurück zum Anfang, <b>N.C.</b> heißt kein Akkord.<br><br>
        Oft sind Lieder in Gruppen von <b>4 oder 8 Takten</b> gebaut. Zähl beim Hören mit, dann spürst du, wann der nächste Teil kommt.`,
      practice: () => [{ title: 'Lied spielen und Teile erkennen', sub: 'Danny Boy: Achte darauf, wann der Refrain beginnt', link: '#/songs/danny-boy' }],
      gen: () => signs(FORM, s => `Was bedeutet <b>${UI.esc(s)}</b>?`),
    },

    /* ===== Töne & Tonleitern ===== */
    {
      id: 'major', group: 'Töne & Tonleitern', title: 'Dur-Tonleiter', icon: 'note', color: 'green',
      sub: 'Der Bauplan hinter fast allem',
      lesson: () => `Die Dur-Tonleiter hat 7 Töne und immer dieselben Abstände:<br><b>Ganz – Ganz – Halb – Ganz – Ganz – Ganz – Halb</b><br>Ganzton = 2 Bünde, Halbton = 1 Bund. Die Halbtöne liegen also zwischen <b>3–4</b> und <b>7–8</b>.<br><br>
        <b>C-Dur:</b> ${list(majorScale('C'))}<br><b>G-Dur:</b> ${list(majorScale('G'))}<br><br>
        ${ex('dur', 'C-Dur anhören')}<br><br>
        Auf <b>einer</b> Saite siehst du den Bauplan am besten. Hier C-Dur auf der ${D('B')}-Saite, ab dem 1. Bund (seitlich wischen):
        <div class="fretboard wide">${UI.fretboardSvg([...MAJ, 12].map((s, i) => ({ s: 4, f: 1 + s, label: String(i + 1), color: i === 0 || i === 7 ? 'var(--accent)' : 'var(--blue)' })), 13)}</div>
        Jeder Buchstabe kommt genau einmal vor. Deshalb heißt der 7. Ton in G-Dur F# und nicht Gb. Der 7. Ton heißt <b>Leitton</b>, weil er zum Grundton hinzieht.`,
      examples: { dur: () => scaleEv(48, [...MAJ, 12]) },
      practice: () => [{ title: 'C-Dur-Tonleiter spielen', sub: 'Offene Lage, Modus „Warten auf mich“', link: '#/scale/sc-c-dur' }, { title: 'G-Dur-Tonleiter spielen', sub: 'Zwei Oktaven', link: '#/scale/sc-g-dur' }],
      gen() {
        const r = Math.random(), key = pick(M.KEYS), sc = majorScale(key.name), K = D(key.name);
        if (r < 0.35) {
          const i = 1 + Math.floor(Math.random() * 6);
          return mc(`Wie heißt der <b>${i + 1}. Ton</b> der <b>${K}-Dur</b>-Tonleiter?`, D(sc[i]), sc.filter((_, k) => k !== i).map(D), `${K}-Dur: ${list(sc)}.`);
        }
        if (r < 0.6) {
          const pcs = sc.map(pcOf), out = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].filter(p => !pcs.includes(p));
          const ans = M.pcName(pick(out), key.acc < 0);
          return mc(`Welcher Ton gehört <b>nicht</b> zu <b>${K}-Dur</b>?`, ans, sc.map(D), `${K}-Dur: ${list(sc)}. ${ans} kommt darin nicht vor.`);
        }
        if (r < 0.75) return mc(`Welche Tonleiter ist das?<br><span style="font-size:18px">${list(sc)}</span>`, `${K}-Dur`, M.KEYS.map(k => D(k.name) + '-Dur'), `Der erste Ton gibt den Namen, die Abstände sind Ganz – Ganz – Halb – Ganz – Ganz – Ganz – Halb.`, { play: () => play(scaleEv(45 + mod(key.pc - 9), [...MAJ, 12])) });
        if (r < 0.88) {
          const root = 45 + Math.floor(Math.random() * 10), bad = pick([null, [3, 6], [6, 10], [2, 3]]);
          const s = [...MAJ, 12]; if (bad) s[bad[0]] = bad[1];
          return mc('Ist das eine <b>richtige Dur-Tonleiter</b> oder ist ein Ton falsch?<br><span class="small muted">Du hörst sie einmal aufwärts</span>', bad ? 'Ein Ton ist falsch' : 'Richtige Dur-Tonleiter', ['Ein Ton ist falsch', 'Richtige Dur-Tonleiter'],
            bad ? `Der ${bad[0] + 1}. Ton war einen Halbton zu ${bad[1] > MAJ[bad[0]] ? 'hoch' : 'tief'}.` : 'Alle Abstände haben gestimmt.', { play: () => play(scaleEv(root, s)), autoplay: true, wide: true });
        }
        return fact([
          ['Zwischen welchen Tönen liegen in Dur die <b>Halbtöne</b>?', '3–4 und 7–8', ['2–3 und 5–6', '1–2 und 4–5', '4–5 und 6–7'], 'Ganz – Ganz – Halb – Ganz – Ganz – Ganz – Halb.'],
          ['Wie viele Bünde sind ein <b>Ganzton</b>?', '2', ['1', '3', '4'], 'Ein Bund ist ein Halbton, zwei Bünde sind ein Ganzton.'],
          ['Wie heißt der <b>7. Ton</b> der Dur-Tonleiter?', 'Leitton', ['Grundton', 'Blue Note', 'Oktave'], 'Er liegt nur einen Halbton unter dem Grundton und will dorthin.'],
          ['Wie viele <b>verschiedene</b> Töne hat eine Dur-Tonleiter?', '7', ['5', '8', '12'], 'Der 8. Ton ist wieder der Grundton, eine Oktave höher.'],
        ]);
      },
    },
    {
      id: 'minor', group: 'Töne & Tonleitern', title: 'Moll & Paralleltonarten', short: 'Moll-Tonarten', icon: 'swap', color: 'blue',
      sub: 'Warum C-Dur und A-Moll verwandt sind',
      lesson: () => `Die <b>natürliche Moll-Tonleiter</b> hat die Abstände <b>Ganz – Halb – Ganz – Ganz – Halb – Ganz – Ganz</b>. Entscheidend ist die <b>kleine Terz</b>: Der 3. Ton liegt einen Halbton tiefer als in Dur.<br><br>
        ${ex('dur', 'A-Dur')} ${ex('moll', 'A-Moll')}<br><br>
        <b>Paralleltonarten</b> haben dieselben Töne, aber einen anderen Grundton. Zu jeder Dur-Tonart gehört die Moll-Tonart auf dem <b>6. Ton</b>, also <b>3 Bünde tiefer</b>:<br>
        C-Dur: ${list(majorScale('C'))}<br>A-Moll: ${list(minorScale('A'))}<br><br>
        Deshalb passen Am, C, F und G so gut zusammen. Weitere Paare: <b>G-Dur / E-Moll</b>, <b>D-Dur / ${D('B')}-Moll</b>, <b>F-Dur / D-Moll</b>.<br><br>
        In Moll-Liedern ist die 5. Stufe oft ein <b>Dur-Akkord</b>: In A-Moll steht E (oder E7) statt Em. Das zieht stärker zurück nach Am.`,
      examples: { dur: () => scaleEv(45, [...MAJ, 12]), moll: () => scaleEv(45, [...MIN, 12]) },
      practice: () => [{ title: 'A-Moll-Tonleiter spielen', sub: '5. Lage', link: '#/scale/sc-am-nat' }, { title: 'Wechsel Am ⇄ E', sub: 'Die typische V – i Verbindung in Moll', link: '#/practice/changes?pair=Am,E' }],
      gen() {
        const r = Math.random(), key = pick(M.KEYS), m = spell(key.name, 5, 9), K = D(key.name);
        const minors = M.KEYS.map(k => D(spell(k.name, 5, 9)) + '-Moll');
        if (r < 0.3) return mc(`Wie heißt die <b>Moll-Parallele</b> zu <b>${K}-Dur</b>?`, D(m) + '-Moll', minors, `Der 6. Ton von ${K}-Dur ist ${D(m)}. Oder: 3 Bünde unter ${K}.`);
        if (r < 0.5) return mc(`Welche <b>Dur-Tonart</b> hat dieselben Töne wie <b>${D(m)}-Moll</b>?`, K + '-Dur', M.KEYS.map(k => D(k.name) + '-Dur'), `3 Bünde über ${D(m)} liegt ${K}. Beide haben: ${list(majorScale(key.name))}.`);
        if (r < 0.65) {
          const i = pick([2, 3, 4, 5, 6]), sc = minorScale(m);
          return mc(`Wie heißt der <b>${i + 1}. Ton</b> von <b>${D(m)}-Moll</b>?`, D(sc[i]), sc.filter((_, k) => k !== i).map(D), `${D(m)}-Moll: ${list(sc)}.`);
        }
        if (r < 0.85) {
          const root = 45 + Math.floor(Math.random() * 10), mi = Math.random() < 0.5;
          return mc('Klingt diese Tonleiter nach <b>Dur</b> oder <b>Moll</b>?', mi ? 'Moll' : 'Dur', ['Dur', 'Moll'], mi ? 'Moll: Schon der 3. Ton liegt tiefer, das klingt dunkler.' : 'Dur: Der 3. Ton ist die große Terz, das klingt hell.', { play: () => play(scaleEv(root, [...(mi ? MIN : MAJ), 12])), autoplay: true });
        }
        return fact([
          ['Welcher Ton unterscheidet <b>C-Dur</b> und <b>C-Moll</b> als Akkord?', 'die Terz', ['der Grundton', 'die Quinte', 'die Oktave'], 'C-Dur: C – E – G, C-Moll: C – Eb – G.'],
          ['Welcher Akkord führt in <b>A-Moll</b> am stärksten zurück nach Am?', 'E7', ['G', 'F', 'C'], 'E7 enthält das G#, den Leitton zu A.'],
          ['Welcher Akkord führt in <b>E-Moll</b> am stärksten zurück nach Em?', D('B7'), ['C', 'G', 'D'], `${D('B7')} enthält das D#, den Leitton zu E.`],
          ['Wie weit liegt der Grundton der Moll-Parallele unter dem Dur-Grundton?', '3 Bünde', ['1 Bund', '2 Bünde', '5 Bünde'], 'Von C drei Bünde tiefer: A. Also gehören C-Dur und A-Moll zusammen.'],
        ]);
      },
    },
    {
      id: 'penta', group: 'Töne & Tonleitern', title: 'Pentatonik & Blues-Skala', short: 'Pentatonik', icon: 'flame', color: 'yellow',
      sub: 'Fünf Töne für Soli und Melodien',
      lesson: () => `<b>Pentatonik</b> heißt „fünf Töne“. Die heiklen Halbton-Schritte fehlen, deshalb klingt fast jeder Ton richtig.<br><br>
        <b>Moll-Pentatonik</b> = 1 – ♭3 – 4 – 5 – ♭7. In A: <b>${list(penta('A', 'm'))}</b><br>
        <b>Dur-Pentatonik</b> = 1 – 2 – 3 – 5 – 6. In C: <b>${list(penta('C', 'd'))}</b><br>
        Fällt dir etwas auf? Es sind <b>dieselben Töne</b>, denn A-Moll ist die Parallele zu C-Dur.<br><br>
        Die bekannteste Form ist die <b>Box</b>. Ihr tiefster Ton auf der E-Saite ist der Grundton (hell). Hier A-Moll im 5. Bund:
        <div class="fretboard">${boxBoard(5, true)}</div>
        Verschiebst du die Box, änderst du die Tonart: 3. Bund = G-Moll, 7. Bund = ${D('B')}-Moll.<br><br>
        Die <b>Blues-Skala</b> hat zusätzlich die <b>Blue Note</b> (♭5), in A ist das Eb. Sie ist ein Durchgangston, bleib nicht darauf stehen.<br><br>
        ${ex('penta', 'Pentatonik')} ${ex('blues', 'Mit Blue Note')}`,
      examples: { penta: () => scaleEv(45, [0, 3, 5, 7, 10, 12, 10, 7, 5, 3, 0], 0.28), blues: () => scaleEv(45, [0, 3, 5, 6, 7, 10, 12, 10, 7, 6, 5, 3, 0], 0.28) },
      practice: () => [{ title: 'A-Moll-Pentatonik spielen', sub: 'Die Box in der 5. Lage', link: '#/scale/sc-am-penta' }, { title: 'A-Blues spielen', sub: 'Mit Blue Note', link: '#/scale/sc-a-blues' }, { title: 'Tonfolgen-Echo', sub: 'Kurze Melodien nachspielen', link: '#/practice/echo' }],
      gen() {
        const r = Math.random();
        const mk = pick(['A', 'E', 'D', 'G', 'C', 'B', 'F#']), dk = pick(['C', 'G', 'D', 'A', 'E', 'F']);
        if (r < 0.3) {
          const fret = 1 + Math.floor(Math.random() * 10), ans = MOLL[mod(4 + fret)];
          return mc('Welche <b>Moll-Pentatonik</b> ist das?', D(ans) + '-Moll', [1, 2, 3, 5, 7, 10].map(d => D(MOLL[mod(4 + fret + d)]) + '-Moll'), `Der Grundton liegt auf der tiefen E-Saite im ${fret}. Bund: ${D(ans)}.`, { board: boxBoard(fret) });
        }
        if (r < 0.45) {
          const fret = mod(pcOf(mk) - 4) || 12;
          return mc(`In welchem Bund beginnt die Box für <b>${D(mk)}-Moll</b>?`, String(fret), near(fret, 1, 12), `Such den Grundton auf der tiefen E-Saite: ${D(mk)} liegt im ${fret}. Bund.${fret === 12 ? ' (Oder ganz unten mit leeren Saiten.)' : ''}`);
        }
        if (r < 0.65) {
          const p = penta(mk, 'm');
          const no = minorScale(mk).filter((_, i) => i === 1 || i === 5).map(D);
          return mc(`Welcher Ton gehört <b>nicht</b> zur <b>${D(mk)}-Moll-Pentatonik</b>?`, pick(no), p.map(D), `${D(mk)}-Moll-Pentatonik: ${list(p)}. Der 2. und der 6. Ton der Moll-Tonleiter fehlen.`);
        }
        if (r < 0.75) {
          const b = spell(mk, 4, 6);
          return mc(`Welcher Ton ist die <b>Blue Note</b> in <b>${D(mk)}</b>?`, D(b), penta(mk, 'm').map(D), `Die Blue Note ist die verminderte Quinte, 6 Halbtöne über dem Grundton: ${D(b)}.`);
        }
        if (r < 0.88) {
          const ans = D(spell(dk, 5, 9)) + '-Moll';
          return mc(`Ein Lied steht in <b>${D(dk)}-Dur</b>. Welche Moll-Pentatonik hat dieselben Töne wie die Dur-Pentatonik?`, ans, ['C', 'G', 'D', 'A', 'E', 'F'].map(k => D(spell(k, 5, 9)) + '-Moll'), `Die Moll-Parallele, 3 Bünde unter ${D(dk)}: ${ans}.`);
        }
        return fact([
          ['Wie viele verschiedene Töne hat eine <b>Pentatonik</b>?', '5', ['6', '7', '8'], '„Penta“ ist griechisch für fünf.'],
          ['Wie nutzt man die <b>Blue Note</b> am besten?', 'als kurzen Durchgangston', ['als Schlusston', 'als Grundton', 'gar nicht'], 'Sie reibt sich und will weiter, meist zur Quarte oder Quinte.'],
          ['Welche Stufen hat die <b>Dur-Pentatonik</b>?', '1 – 2 – 3 – 5 – 6', ['1 – 3 – 4 – 5 – 7', '1 – 2 – 4 – 5 – 7', '1 – 2 – 3 – 4 – 5'], 'Es fehlen der 4. und der 7. Ton, also genau die Halbton-Reibungen.'],
        ]);
      },
    },

    /* ===== Akkorde ===== */
    {
      id: 'colors', group: 'Akkorde', title: 'Akkordfarben', icon: 'chord', color: 'yellow',
      sub: '7, maj7, m7, sus und add9',
      lesson: () => `Die Zusätze hinter einem Akkordnamen sagen dir, welcher Ton dazukommt oder ausgetauscht wird. Beispiele mit Grundton C:<br><br>
        <b>C7</b>: plus kleine Septime (${D('Bb')}). Klingt bluesig, will weiter.<br>
        <b>Cmaj7</b>: plus große Septime (${D('B')}). Weich und verträumt.<br>
        <b>Cm7</b>: Moll plus kleine Septime. Entspannt, soulig.<br>
        <b>Cadd9</b>: plus None (D). Offen und modern.<br>
        <b>Csus4 / Csus2</b>: Die Terz wird durch Quarte (F) oder Sekunde (D) ersetzt. Weder Dur noch Moll, schwebend.<br><br>
        ${ex('dur', 'Dur')} ${ex('7', '7')} ${ex('maj7', 'maj7')} ${ex('m7', 'm7')} ${ex('sus4', 'sus4')} ${ex('add9', 'add9')}<br><br>
        <b>Tipp:</b> Dsus4 – D – Dsus2 – D macht aus einem einzigen Akkord schon eine kleine Melodie.`,
      examples: { dur: () => colorEv(48, ''), 7: () => colorEv(48, '7'), maj7: () => colorEv(48, 'maj7'), m7: () => colorEv(48, 'm7'), sus4: () => colorEv(48, 'sus4'), add9: () => colorEv(48, 'add9') },
      practice: () => [{ title: 'Akkord-Trainer: Farben in D', sub: 'D, Dsus4, Dsus2 und Dmaj7', link: '#/practice/chord-trainer?chords=D,Dsus4,Dsus2,Dmaj7' }, { title: 'Akkord-Trainer: offene Klassiker', sub: 'Cadd9, Em7, Am7 und Fmaj7', link: '#/practice/chord-trainer?chords=Cadd9,Em7,Am7,Fmaj7' }],
      gen() {
        const r = Math.random();
        if (r < 0.3) {
          const set = pick([['', 'maj7', '7'], ['', 'sus4', 'm'], ['m', 'm7', '7'], ['', 'sus2', 'maj7']]), t = pick(set), root = 45 + Math.floor(Math.random() * 7);
          return Object.assign(mc('Welche <b>Akkordfarbe</b> hörst du?', COLORS[t].name, [], `Das war ${COLORS[t].name}.`, { play: () => play(colorEv(root, t)), autoplay: true, wide: true }), { options: set.map(x => COLORS[x].name) });
        }
        const root = pick(['C', 'G', 'D', 'A', 'E', 'F']);
        if (r < 0.55) {
          const t = pick(['7', 'maj7', 'm7', 'add9']), c = COLORS[t], base = t === 'm7' ? 'm' : '';
          const ans = D(spell(root, c.st[c.add], c.se[c.add]));
          return mc(`Welcher Ton macht aus <b>${D(root + base)}</b> ein <b>${D(root + t)}</b>?`, ans, [[6, 10], [6, 11], [1, 2], [3, 5], [5, 9]].map(([s, h]) => D(spell(root, s, h))), `${D(root + t)} bekommt ${c.what} dazu: ${ans}.`);
        }
        if (r < 0.7) {
          const t = pick(['sus4', 'sus2']), c = COLORS[t], ans = D(spell(root, c.st[1], c.se[1])), third = D(spell(root, 2, 4));
          return mc(`Welcher Ton ersetzt in <b>${D(root + t)}</b> die Terz ${third}?`, ans, [[1, 2], [3, 5], [5, 9], [6, 10], [4, 7]].map(([s, h]) => D(spell(root, s, h))), `${t === 'sus4' ? 'sus4 = Quarte (5 Halbtöne)' : 'sus2 = Sekunde (2 Halbtöne)'} statt Terz: ${ans}.`);
        }
        if (r < 0.9) {
          const g = pick([['D', 'Dsus4', 'Dsus2', 'Dmaj7', 'D7', 'Dm'], ['A', 'Asus4', 'Asus2', 'Amaj7', 'A7', 'Am'], ['E', 'Esus4', 'Emaj7', 'E7', 'Em', 'Em7'], ['C', 'Cmaj7', 'Cadd9', 'C7', 'Csus2']]), a = pick(g);
          return mc('Welcher Akkord ist das?', D(a), g.map(D), `Das ist ${D(a)}. Vergleich ihn mit ${D(g[0])}: Meist ändert sich nur ein Finger.`, { html: diagram(a), play: () => play([{ t: 0, midis: chordMidis(a), gain: 0.4 }]) });
        }
        return fact([
          ['Was heißt „<b>sus</b>“?', 'suspended: die Terz ist ersetzt', ['sustain: lange klingen lassen', 'super: extra Quinte', 'gedämpft spielen'], 'Ohne Terz ist der Akkord weder Dur noch Moll.'],
          ['Wohin löst sich <b>Dsus4</b> am liebsten auf?', 'D', ['G', 'A', 'Em'], 'Die Quarte G rutscht zurück zur Terz F#.'],
          ['Unterschied zwischen <b>7</b> und <b>maj7</b>?', 'Septime ist einen Halbton höher', ['Terz fehlt', 'Quinte ist tiefer', 'gar keiner'], '7 = kleine Septime (10 Halbtöne), maj7 = große Septime (11 Halbtöne).'],
          ['Welcher Akkordtyp klingt <b>bluesig und will weiter</b>?', '7', ['maj7', 'sus2', 'm7'], 'Der Dominantseptakkord hat eine Spannung, die sich auflösen will, zum Beispiel G7 nach C.'],
        ]);
      },
    },
    {
      id: 'slash', group: 'Akkorde', title: 'Slash-Akkorde & Umkehrungen', short: 'Slash-Akkorde', icon: 'chord', color: 'green',
      sub: 'Was heißt D/F# oder C/G?',
      lesson: () => `Bei <b>D/F#</b> steht links der Akkord und rechts der <b>Basston</b>, also der tiefste Ton. Du spielst einen D-Dur-Akkord mit F# im Bass.<br><br>
        Liegt nicht der Grundton unten, sondern ein anderer Akkordton, heißt das <b>Umkehrung</b>. Am Beispiel C-Dur (C – E – G):<br>
        <b>C</b> = Grundstellung · <b>C/E</b> = 1. Umkehrung (Terz unten) · <b>C/G</b> = 2. Umkehrung (Quinte unten)<br><br>
        Der größte Nutzen sind <b>Basslinien</b>. Statt zu springen, läuft der Bass Schritt für Schritt:<br>
        <b>C – ${D('G/B')} – Am – Am/G</b>: Der Bass geht C – ${D('B')} – A – G.<br><br>
        ${ex('ohne', 'Ohne: C – G – Am – G')} ${ex('mit', 'Mit Basslinie')}`,
      examples: { ohne: () => chordsEv(['C', 'G', 'Am', 'G']), mit: () => chordsEv(['C', 'G/B', 'Am', 'Am/G']) },
      practice: () => [{ title: `Wechsel G ⇄ ${D('D/F#')}`, sub: 'Nur eine kleine Bewegung im Bass', link: '#/practice/changes?pair=G,' + encodeURIComponent('D/F#') }, { title: 'Akkord-Trainer: Slash-Akkorde', sub: `${D('G/B')}, ${D('D/F#')}, C/G`, link: '#/practice/chord-trainer?chords=' + encodeURIComponent('G/B,D/F#,C/G') }],
      gen() {
        const r = Math.random();
        const root = pick(['C', 'G', 'D', 'F', 'A', 'E']), mi = ['D', 'A', 'E'].includes(root) && Math.random() < 0.5;
        const tones = [root, spell(root, 2, mi ? 3 : 4), spell(root, 4, 7)], ch = root + (mi ? 'm' : '');
        const slash = i => D(ch) + (i ? '/' + D(tones[i]) : '');
        const INV = ['Grundstellung', '1. Umkehrung', '2. Umkehrung'], i = pick([0, 1, 1, 2, 2]);
        if (r < 0.25) return Object.assign(mc(`<b>${slash(i)}</b> ist welche Stellung?`, INV[i], INV, `${D(ch)} besteht aus ${list(tones)}. Unten liegt ${D(tones[i])}, also ${['der Grundton', 'die Terz', 'die Quinte'][i]}.`, { wide: true }), { options: INV });
        if (r < 0.45) { const k = pick([1, 2]); return mc(`Wie schreibt man <b>${D(ch)}</b> mit ${k === 1 ? 'der <b>Terz</b>' : 'der <b>Quinte</b>'} im Bass?`, slash(k), [slash(3 - k), D(tones[k]) + '/' + D(root), D(ch) + '/' + D(spell(root, 3, 5)), D(ch) + '/' + D(spell(root, 1, 2))], `${D(ch)}: ${list(tones)}. ${k === 1 ? 'Die Terz' : 'Die Quinte'} ist ${D(tones[k])}.`); }
        if (r < 0.65) {
          const g = ['D/F#', 'G/B', 'C/G', 'A/C#', 'Am/G', 'C/B'], a = pick(g);
          return mc('Welcher Akkord ist das?', D(a), g.map(D), `Der tiefste gespielte Ton ist ${D(a.split('/')[1])}, darüber liegt ${D(a.split('/')[0])}.`, { html: diagram(a), play: () => play([{ t: 0, midis: chordMidis(a), gain: 0.4 }]) });
        }
        if (r < 0.9) {
          const [dir, seq] = pick([['fällt', ['C', 'G/B', 'Am', 'Am/G']], ['fällt', ['Am', 'Am/G', 'D/F#', 'F']], ['steigt', ['Em', 'D/F#', 'G', 'Am']], ['steigt', ['G', 'G/B', 'C', 'D']], ['bleibt liegen', ['D', 'Dsus4', 'Dsus2', 'D']], ['bleibt liegen', ['A', 'Asus4', 'Asus2', 'A']]]);
          const ev = chordsEv(seq).flatMap(e => [{ t: e.t, midis: [e.midis[0]], gain: 0.75 }, { t: e.t + 0.25, midis: e.midis.slice(1), gain: 0.22 }]);
          return Object.assign(mc('Hör nur auf den <b>tiefsten Ton</b>: Was macht der Bass?', dir, [], `Gespielt wurde ${seq.map(D).join(' – ')}. Der Bass ${dir}.`, { play: () => play(ev), autoplay: true, wide: true }), { options: ['steigt', 'fällt', 'bleibt liegen'] });
        }
        return fact([
          ['Was steht bei <b>C/G</b> hinter dem Schrägstrich?', 'der Basston', ['ein zweiter Akkord', 'der Capo-Bund', 'der Melodieton'], 'Links der Akkord, rechts der tiefste Ton.'],
          [`Welcher Akkord verbindet <b>C</b> und <b>Am</b> mit einer Basslinie?`, D('G/B'), ['C/G', D('D/F#'), 'F'], `Der Bass läuft C – ${D('B')} – A.`],
          ['Welcher Akkord verbindet <b>G</b> und <b>Em</b> mit einer Basslinie?', 'D/F#', [D('G/B'), 'C/G', 'Am/G'], 'Der Bass läuft G – F# – E.'],
          ['In der Band spielt schon der Bass die tiefen Töne. Was kannst du statt <b>D/F#</b> greifen?', 'D', ['F#', 'G', D('Bm')], 'Der Akkord selbst ist ein normales D. Den Basston übernimmt der Bass.'],
        ]);
      },
    },
    {
      id: 'movable', group: 'Akkorde', title: 'Barré & Powerchords verschieben', short: 'Griffe verschieben', icon: 'swap', color: '',
      sub: 'Eine Form, zwölf Akkorde',
      lesson: () => `Ein Griff ohne leere Saiten lässt sich auf dem Hals <b>verschieben</b>. Der Zeigefinger ersetzt dabei den Sattel. Du brauchst nur zwei Dinge: die <b>Form</b> und den <b>Grundton</b> (hier mit 1 markiert).<br><br>
        <b>E-Form</b>: Grundton auf der tiefen E-Saite. Im 1. Bund ist das F:
        <div class="fretboard">${formBoard(FORMS[0], 1, true)}</div>
        <b>A-Form (Moll)</b>: Grundton auf der A-Saite. Im 2. Bund ist das ${D('Bm')}:
        <div class="fretboard">${formBoard(FORMS[3], 2, true)}</div>
        Merk dir die Grundtöne auf der <b>E-Saite</b>: 1 = F, 3 = G, 5 = A, 7 = ${D('B')}, 8 = C, 10 = D.<br>Auf der <b>A-Saite</b>: 2 = ${D('B')}, 3 = C, 5 = D, 7 = E, 8 = F, 10 = G.<br><br>
        Ein <b>Powerchord</b> (z. B. A5) besteht nur aus Grundton und Quinte. Ohne Terz ist er weder Dur noch Moll und klingt auch verzerrt sauber.<br><br>
        ${ex('p', 'Powerchords G5 – ' + D('Bb5') + ' – C5')} ${ex('f', 'Barré F – G – A')}`,
      examples: { p: () => [3, 6, 8].map((f, i) => ({ t: i * 0.8, midis: formMidis(FORMS[4], f), gain: 0.4 })), f: () => [1, 3, 5].map((f, i) => ({ t: i, midis: formMidis(FORMS[0], f), gain: 0.35 })) },
      practice: () => [{ title: 'Akkord-Trainer: Barré', sub: `F, ${D('Bm')} und F#m`, link: '#/practice/chord-trainer?chords=F,Bm,' + encodeURIComponent('F#m') }, { title: 'Wechsel F ⇄ F#m', sub: 'Barré einen Bund weiterrutschen, Mittelfinger lösen', link: '#/practice/changes?pair=F,' + encodeURIComponent('F#m') }],
      gen() {
        const r = Math.random(), fm = pick(FORMS), fret = 1 + Math.floor(Math.random() * 10), name = formName(fm, fret);
        const same = [1, 2, 3, 5, 7, 10, 11].map(d => D(formName(fm, fret + d)));
        const root = D(formName(fm, fret).replace(/m$|5$/, ''));
        if (r < 0.45) {
          const swap = fm.type === '' ? [D(MOLL[mod(fm.open + fret)] + 'm')] : fm.type === 'm' ? [D(DUR[mod(fm.open + fret)])] : [];
          const o = opts(D(name), same, swap.length ? 3 : 4);
          return Object.assign(mc('Welcher Akkord ist das?', D(name), [], `${fm.id}: Der Grundton liegt auf der ${fm.str} im ${fret}. Bund, das ist ${root}. Also ${D(name)}.`, { board: formBoard(fm, fret), play: () => play([{ t: 0, midis: formMidis(fm, fret), gain: 0.4 }]) }), { options: M.shuffle([...o, ...swap]) });
        }
        if (r < 0.85) return mc(`In welchem Bund greifst du <b>${D(name)}</b> mit dem Grundton auf der <b>${fm.str}</b>?`, String(fret), near(fret, 1, 12), `Auf der ${fm.str} liegt ${root} im ${fret}. Bund.`);
        return fact([
          ['Welche Töne hat ein <b>Powerchord</b>?', 'Grundton und Quinte', ['Grundton und Terz', 'Terz und Quinte', 'Grundton, Terz, Quinte'], 'Die Terz fehlt, darum ist er weder Dur noch Moll.'],
          ['Welcher Finger macht aus der <b>E-Form in Dur</b> eine Moll-Form?', 'Mittelfinger weg', ['Ringfinger weg', 'Zeigefinger weg', 'kleiner Finger dazu'], 'Der Mittelfinger greift die Terz. Ohne ihn übernimmt der Barré einen Halbton tiefer: Moll.'],
          ['Barré-Akkord zwei Bünde <b>höher</b> geschoben: Was passiert mit <b>F</b>?', 'Es wird G', ['Es wird F#', 'Es wird Fm', 'Es bleibt F'], 'Zwei Bünde = ein Ganzton. F + Ganzton = G.'],
          ['Welche Saite trägt bei der <b>A-Form</b> den Grundton?', 'A-Saite', ['tiefe E-Saite', 'D-Saite', 'G-Saite'], 'Die Form ist ein verschobenes offenes A, daher liegt der Grundton auf der A-Saite.'],
        ]);
      },
    },

    /* ===== Lieder verstehen ===== */
    {
      id: 'circle', group: 'Lieder verstehen', title: 'Quintenzirkel', icon: 'key', color: 'yellow',
      sub: 'Die Landkarte der Tonarten',
      lesson: () => `Im Quintenzirkel liegen <b>verwandte Tonarten nebeneinander</b>. Außen stehen die Dur-Tonarten, innen die passenden Moll-Parallelen.
        <div class="cofbox">${circle({ on: [0, 1, 11] })}</div>
        <b>Im Uhrzeigersinn</b> geht es immer eine Quinte höher und es kommt ein Kreuz (#) dazu: C (0), G (1), D (2), A (3), E (4) …<br><b>Gegen den Uhrzeigersinn</b> kommt jeweils ein b dazu: F (1), ${D('Bb')} (2), Eb (3) …<br><br>
        <b>Der praktische Trick:</b> Such deine Tonart. Der Nachbar <b>links ist die IV</b>, der Nachbar <b>rechts die V</b>, innen darunter liegt die <b>vi</b>. Für C also F, G und Am. Damit hast du die vier wichtigsten Akkorde jeder Tonart auf einen Blick.`,
      practice: () => [{ title: 'Griffbrett-Karte', sub: 'Tonleitern und Akkordtöne auf dem ganzen Hals ansehen', link: '#/practice/fretmap' }],
      gen() {
        const r = Math.random(), i = pick([0, 1, 2, 3, 4, 5, 8, 9, 10, 11]), k = C_DUR[i], at = n => C_DUR[mod(n)];
        const key = keyBy(k), n = Math.abs(key.acc);
        if (r < 0.2) return mc('Welche <b>Dur-Tonart</b> fehlt hier?', D(k), C_DUR.map(D), `Von ${D(at(i - 1))} eine Quinte weiter liegt ${D(k)}.`, { html: circle({ hide: { i, ring: 'dur' } }) });
        if (r < 0.35) return mc('Welche <b>Moll-Tonart</b> fehlt hier?', D(C_MOLL[i]), C_MOLL.map(D), `${D(C_MOLL[i])} ist die Moll-Parallele zu ${D(k)}-Dur.`, { html: circle({ hide: { i, ring: 'moll' } }) });
        if (r < 0.6) {
          const p = x => `${D(at(x - 1))} und ${D(at(x + 1))}`;
          return mc(`Welche Akkorde sind <b>IV und V</b> in <b>${D(k)}-Dur</b>?`, p(i), [p(i + 1), p(i - 1), p(i + 2), p(i - 2)], `Die Nachbarn im Quintenzirkel: links ${D(at(i - 1))} (IV), rechts ${D(at(i + 1))} (V).`);
        }
        if (r < 0.85 && n) {
          const sharp = key.acc > 0, order = sharp ? ['F#', 'C#', 'G#', 'D#', 'A#'] : ['Bb', 'Eb', 'Ab', 'Db'];
          if (r < 0.72) return mc(`Welche Tonart hat <b>${n} ${sharp ? 'Kreuz' : 'b'}</b>?`, D(k) + '-Dur', M.KEYS.map(x => D(x.name) + '-Dur'), `${n} Schritt${n > 1 ? 'e' : ''} ${sharp ? 'im' : 'gegen den'} Uhrzeigersinn von C: ${D(k)}-Dur.`);
          const say = m => order.slice(0, m).map(D).join(', ');
          return mc(`Welche Vorzeichen hat <b>${D(k)}-Dur</b>?`, say(n), [1, 2, 3, 4].map(say).concat(sharp ? ['C#', 'F#, G#'] : ['Eb', 'Ab, Db']), `${D(k)}-Dur: ${list(majorScale(k))}.`, { wide: true });
        }
        return fact([
          ['Welches Intervall liegt zwischen zwei Nachbarn im Uhrzeigersinn?', 'Quinte', ['Terz', 'Oktave', 'Sekunde'], 'Daher der Name: C – G – D – A sind lauter Quinten.'],
          ['Welche Tonart hat <b>keine</b> Vorzeichen?', 'C-Dur', ['G-Dur', 'F-Dur', 'D-Dur'], 'C-Dur (und die Parallele A-Moll) besteht nur aus Stammtönen.'],
          ['Welche Tonart ist mit <b>G-Dur</b> am engsten verwandt?', 'D-Dur', ['Ab-Dur', 'Db-Dur', D('Bb') + '-Dur'], 'Nachbarn im Quintenzirkel unterscheiden sich nur in einem Ton.'],
          ['Welches Kreuz kommt immer <b>zuerst</b>?', 'F#', ['C#', 'G#', 'D#'], 'G-Dur hat ein Kreuz: F#. Danach folgen C#, G#, D#, A#.'],
        ]);
      },
    },
    {
      id: 'progs', group: 'Lieder verstehen', title: 'Akkordfolgen', icon: 'swap', color: 'green',
      sub: 'Warum so viele Lieder gleich klingen',
      lesson: () => `Jede Stufe hat eine Aufgabe:<br><b>I</b> = Zuhause, hier kommt alles zur Ruhe.<br><b>IV</b> = ein Schritt weg von zu Hause.<br><b>V</b> = Spannung, will zurück zur I.<br><b>vi</b> = die nachdenkliche Moll-Schwester der I.<br><br>
        Daraus entstehen Folgen, die du in unzähligen Liedern wiederfindest:<br>
        <b>I – V – vi – IV</b> (G – D – Em – C): „Let It Be“, „With or Without You“<br>${ex('a', 'In G anhören')}<br>
        <b>I – vi – IV – V</b> (G – Em – C – D): „Stand by Me“<br>${ex('b', 'In G anhören')}<br>
        <b>vi – IV – I – V</b> (Em – C – G – D): „Zombie“<br>${ex('c', 'In G anhören')}<br><br>
        <b>Der Vorteil:</b> Lernst du eine Folge in Stufen statt in Akkordnamen, kannst du sie in <b>jeder Tonart</b> spielen und Lieder viel schneller auswendig.`,
      examples: { a: () => chordsEv(['G', 'D', 'Em', 'C']), b: () => chordsEv(['G', 'Em', 'C', 'D']), c: () => chordsEv(['Em', 'C', 'G', 'D']) },
      practice: () => [{ title: 'Wechsel Em ⇄ C', sub: 'Der häufigste Wechsel in diesen Folgen', link: '#/practice/changes?pair=Em,C' }, { title: 'Wechsel G ⇄ D', sub: 'I und V in G-Dur', link: '#/practice/changes?pair=G,D' }],
      gen() {
        const r = Math.random(), key = pick(EASY), p = pick(PROGS), K = D(key.name), ch = inKey(key, p);
        const why = `${K}-Dur: ${[0, 1, 3, 4, 5].map(d => `${M.ROMAN[d]} = ${D(M.degreeChord(key, d))}`).join(', ')}.`;
        if (r < 0.3) return mc(`Spiel <b>${p.n}</b> in <b>${K}-Dur</b>. Welche Akkorde sind das?`, list(ch), PROGS.map(x => list(inKey(key, x))), why, { wide: true, play: () => play(chordsEv(ch)) });
        if (r < 0.5) return mc(`Welche Stufen sind das in <b>${K}-Dur</b>?<br><span style="font-size:18px">${list(ch)}</span>`, p.n, PROGS.map(x => x.n), why, { wide: true, play: () => play(chordsEv(ch)) });
        if (r < 0.7) {
          const four = M.shuffle([0, 3, 4, 5].map(d => M.degreeChord(key, d)));
          return mc(`Ein Lied hat die Akkorde <b>${four.map(D).join(', ')}</b>. In welcher Tonart steht es am ehesten?`, K + '-Dur', EASY.map(k => D(k.name) + '-Dur'), `Nur in ${K}-Dur sind alle vier zu Hause: I, IV, V und vi.`);
        }
        if (r < 0.87) {
          const home = Math.random() < 0.5, k = pick(OPENK), seq = (home ? pick([[0, 3, 4, 0], [0, 5, 4, 0]]) : pick([[0, 5, 3, 4], [0, 3, 0, 4]])).map(d => M.degreeChord(k, d));
          return Object.assign(mc('Klingt das Ende <b>fertig</b> oder <b>offen</b>?', home ? 'fertig' : 'offen', [], home ? `${list(seq)}: Am Ende steht die I, du bist zu Hause.` : `${list(seq)}: Am Ende steht die V. Sie will weiter zur I.`, { play: () => play(chordsEv(seq)), autoplay: true }), { options: ['fertig', 'offen'] });
        }
        return fact([
          ['Welche Stufe erzeugt die meiste <b>Spannung</b>?', 'V', ['I', 'IV', 'vi'], 'Die V enthält den Leitton und will zurück zur I.'],
          ['Welche Stufe ist das <b>Zuhause</b> einer Tonart?', 'I', ['IV', 'V', 'ii'], 'Die meisten Lieder enden auf der I.'],
          ['Welche Stufe ist in Dur ein <b>Moll</b>-Akkord?', 'vi', ['I', 'IV', 'V'], 'ii, iii und vi sind Moll, deshalb kleine römische Zahlen.'],
          ['Wie nennt man den Schritt <b>V – I</b> am Ende?', 'Kadenz (Schluss)', ['Synkope', 'Umkehrung', 'Bridge'], 'Eine Kadenz schließt einen Abschnitt ab.'],
        ]);
      },
    },
    {
      id: 'capo', group: 'Lieder verstehen', title: 'Capo & Transponieren', short: 'Capo', icon: 'chord', color: 'blue',
      sub: 'Leichte Griffe für jede Tonart',
      lesson: () => `Der <b>Kapodaster</b> ist ein beweglicher Sattel. Jeder Bund macht alles <b>einen Halbton höher</b>, deine Griffe bleiben gleich.<br><br>
        <b>Klang = Griff + Capo-Bund</b><br>G-Griff mit Capo 2: G + 2 Halbtöne = <b>A</b>. Am-Griff mit Capo 3 = <b>Cm</b>.<br><br>
        ${ex('g', 'G – D – Em – C')} ${ex('g3', 'Dieselben Griffe, Capo 3')}<br><br>
        <b>Wozu?</b> Du vermeidest Barré-Griffe und passt ein Lied an deine Stimme an. Steht ein Lied in ${D('Bb')}-Dur, setz den Capo in den 3. Bund und spiel G-Dur-Griffe.<br><br>
        <b>Transponieren</b> heißt, alle Akkorde um denselben Abstand zu verschieben. Dur bleibt Dur, Moll bleibt Moll: G – Em – C – D zwei Halbtöne höher wird zu A – F#m – D – E.<br><br>
        Vergiss nicht: Zwischen <b>E–F</b> und <b>${D('B')}–C</b> liegt nur ein Halbton.`,
      examples: { g: () => chordsEv(['G', 'D', 'Em', 'C'], 0.9), g3: () => chordsEv(['G', 'D', 'Em', 'C'], 0.9).map(e => ({ ...e, midis: e.midis.map(m => m + 3) })) },
      practice: () => [{ title: 'Lied mit Capo ausprobieren', sub: 'House of the Rising Sun, einmal ohne und einmal mit Capo 2', link: '#/songs/rising-sun' }],
      gen() {
        const r = Math.random(), capo = 1 + Math.floor(Math.random() * 7);
        if (r < 0.35) {
          const g = pick(['G', 'C', 'D', 'A', 'E', 'Am', 'Em', 'Dm']), a = trans(g, capo);
          return mc(`Du greifst <b>${D(g)}</b> mit <b>Capo im ${capo}. Bund</b>. Was klingt?`, D(a), [-2, -1, 1, 2, 3].map(d => D(trans(a, d))), `${D(g)} plus ${capo} Halbt${capo > 1 ? 'öne' : 'on'} = ${D(a)}.`, { play: () => play([{ t: 0, midis: chordMidis(g).map(m => m + capo), gain: 0.4 }]) });
        }
        if (r < 0.65) {
          const g = pick(['G', 'C', 'D', 'A', 'E']), key = trans(g, capo);
          return mc(`Ein Lied steht in <b>${D(key)}-Dur</b>. Du willst <b>${D(g)}-Dur-Griffe</b> spielen. Wohin mit dem Capo?`, `${capo}. Bund`, near(capo, 1, 9).map(x => x + '. Bund'), `Von ${D(g)} bis ${D(key)} sind es ${capo} Halbt${capo > 1 ? 'öne' : 'on'}, also Capo ${capo}.`);
        }
        if (r < 0.88) {
          const s = pick([['G', 'D', 'Em', 'C'], ['C', 'G', 'Am', 'F'], ['Am', 'F', 'C', 'G'], ['D', 'A', 'G', 'D'], ['Em', 'C', 'G', 'D']]), n = pick([1, 2, 3, 5]), up = x => list(s.map(c => trans(c, x)));
          return mc(`Transponiere <b>${n} Halbt${n > 1 ? 'öne' : 'on'} höher</b>:<br><span style="font-size:18px">${list(s)}</span>`, up(n), [n - 1 || 4, n + 1, n + 2, 7].map(up), `Jeder Akkord rückt um ${n} Halbt${n > 1 ? 'öne' : 'on'} nach oben: ${up(n)}.`, { wide: true });
        }
        return fact([
          ['Was ändert der Capo an deinen <b>Griffen</b>?', 'nichts, nur der Klang wird höher', ['alle Griffe werden Moll', 'man greift einen Finger weniger', 'der Klang wird tiefer'], 'Die Formen bleiben gleich, alles klingt entsprechend höher.'],
          ['Ein Lied ist dir zu <b>tief</b> zum Singen. Was hilft?', 'Capo weiter oben am Hals', ['Gitarre tiefer stimmen', 'leiser spielen', 'Capo weglassen'], 'Jeder Bund hebt das ganze Lied um einen Halbton.'],
          ['Wird beim Transponieren aus <b>Moll</b> jemals Dur?', 'Nein, der Akkordtyp bleibt', ['Ja, immer', 'Nur bei Kreuzen', 'Nur mit Capo'], 'Es verschiebt sich nur der Grundton.'],
          ['Wohin gehört der Capo im Bund?', 'dicht vor das Bundstäbchen', ['genau in die Mitte', 'auf das Bundstäbchen', 'weit weg vom Bundstäbchen'], 'Wie dein Finger beim Greifen: im Bund, möglichst nah am Bundstäbchen, das zum Steg hin liegt. Dann schnarrt nichts.'],
        ]);
      },
    },
    {
      id: 'blues', group: 'Lieder verstehen', title: '12-Takt-Blues', icon: 'flame', color: '',
      sub: 'Das Schema hinter Blues und Rock ’n’ Roll',
      lesson: () => `Der Blues besteht fast immer aus <b>12 Takten</b> und nur <b>drei Akkorden</b>: I, IV und V, meist als Septakkorde. In A:
        ${bluesGrid(keyBy('A'))}
        <b>Erste Zeile:</b> vier Takte zu Hause (I).<br><b>Zweite Zeile:</b> zwei Takte IV, zwei Takte zurück zur I.<br><b>Dritte Zeile:</b> V – IV – I, und im letzten Takt die V als <b>Turnaround</b>. Sie führt wieder an den Anfang.<br><br>
        ${ex('blues', 'Einen Durchgang anhören')} ${ex('stop', 'Stopp')}<br><br>
        Gespielt wird meist im <b>Shuffle</b>: Die Achtel sind ungleich, lang – kurz, lang – kurz.<br><br>
        <b>Dazu improvisieren:</b> Über einen Blues in A passt die A-Moll-Pentatonik, obwohl die Akkorde Dur sind. Genau diese Reibung ist der Blues-Klang.`,
      examples: {
        blues: () => { const b = 60 / 112; return BLUES.flatMap((d, i) => { const m = chordMidis(bluesChord(keyBy('A'), d)); return [0, 1, 2, 3].flatMap(k => [{ t: (i * 4 + k) * b, midis: m, dir: 'D', gain: 0.32 }, { t: (i * 4 + k + 0.66) * b, midis: m, dir: 'U', gain: 0.18 }]); }); },
        stop: () => [],
      },
      practice: () => [{ title: 'Akkord-Trainer: Blues in A', sub: 'A7, D7 und E7', link: '#/practice/chord-trainer?chords=A7,D7,E7' }, { title: 'A-Blues-Tonleiter', sub: 'Zum Improvisieren über das Schema', link: '#/scale/sc-a-blues' }],
      gen() {
        const r = Math.random(), key = keyBy(pick(['A', 'E', 'G', 'D', 'C'])), K = D(key.name), c = d => D(bluesChord(key, d));
        if (r < 0.45) {
          const i = Math.floor(Math.random() * 12);
          return mc(`Blues in <b>${K}</b>: Welcher Akkord steht in <b>Takt ${i + 1}</b>?`, c(BLUES[i]), [c(0), c(3), c(4), c(1)], `Takt ${i + 1} ist die ${M.ROMAN[BLUES[i]]}. Stufe: ${c(BLUES[i])}.`, { html: bluesGrid(key, i) });
        }
        if (r < 0.7) {
          const tri = k => [0, 3, 4].map(d => D(bluesChord(k, d))).join(', ');
          return mc(`Welche drei Akkorde brauchst du für einen <b>Blues in ${K}</b>?`, tri(key), ['A', 'E', 'G', 'D', 'C'].map(k => tri(keyBy(k))), `I, IV und V als Septakkorde: ${tri(key)}.`, { wide: true });
        }
        return fact([
          ['Wie viele Takte hat das klassische Blues-Schema?', '12', ['8', '16', '4'], 'Drei Zeilen zu je vier Takten.'],
          ['In welchem Takt kommt zum ersten Mal die <b>IV</b>?', 'Takt 5', ['Takt 3', 'Takt 7', 'Takt 9'], 'Nach vier Takten I beginnt die zweite Zeile mit der IV.'],
          ['In welchem Takt kommt zum ersten Mal die <b>V</b>?', 'Takt 9', ['Takt 5', 'Takt 7', 'Takt 11'], 'Die dritte Zeile beginnt mit der V.'],
          ['Wozu dient der <b>Turnaround</b> im letzten Takt?', 'führt zurück an den Anfang', ['beendet das Lied sofort', 'wechselt die Taktart', 'macht aus Dur Moll'], 'Die V erzeugt Spannung, die sich im neuen Durchgang mit der I löst.'],
          ['Welche Tonleiter nimmt man klassisch für ein Solo über einen <b>Blues in A</b>?', 'A-Moll-Pentatonik', ['C-Moll-Pentatonik', 'D-Dur-Tonleiter', 'E-Dur-Tonleiter'], 'Die Moll-Terz über Dur-Akkorden gibt den typischen Blues-Klang.'],
          ['Wie klingen Achtel im <b>Shuffle</b>?', 'lang – kurz', ['alle gleich', 'kurz – lang', 'nur auf der 1'], 'Stell dir Triolen vor, bei denen die mittlere fehlt.'],
        ]);
      },
    },

    /* ===== Gehör ===== */
    {
      id: 'earprog', group: 'Gehör', title: 'Akkordfolgen hören', icon: 'ear', color: 'blue',
      sub: 'Lieder nach Gehör verstehen',
      lesson: () => `Wer Folgen hören kann, braucht irgendwann keine Tabs mehr. So gehst du vor:<br><br>
        <b>1. Das Zuhause finden.</b> Bei welchem Akkord klingt es fertig? Das ist die I.<br>
        <b>2. Wechsel zählen.</b> Wann ändert sich der Klang, und wie viele verschiedene Akkorde sind es?<br>
        <b>3. Farbe hören.</b> Klingt ein Akkord dunkler, ist es oft die vi (Moll).<br>
        <b>4. Auf den Bass achten.</b> Der tiefste Ton verrät meist den Grundton.<br><br>
        So klingen die wichtigsten Schritte ab der I in G-Dur:<br>
        ${ex('iv', 'I → IV (weich, weitet sich)')} ${ex('v', 'I → V (Spannung)')} ${ex('vi', 'I → vi (wird dunkler)')}`,
      examples: { iv: () => chordsEv(['G', 'C', 'G']), v: () => chordsEv(['G', 'D', 'G']), vi: () => chordsEv(['G', 'Em', 'G']) },
      practice: () => [{ title: 'Tonfolgen-Echo', sub: 'Melodien hören und nachspielen', link: '#/practice/echo' }, { title: 'Was spiele ich?', sub: 'Akkord raten, spielen und live prüfen lassen', link: '#/practice/detect' }],
      gen() {
        const r = Math.random(), key = pick(OPENK), n = d => M.degreeChord(key, d), au = seq => ({ play: () => play(chordsEv(seq)), autoplay: true, wide: true });
        const fix = (q, a, o, e, x) => Object.assign(mc(q, a, [], e, x), { options: o });
        if (r < 0.35) {
          const [d, l] = pick([[3, 'zur IV'], [4, 'zur V'], [5, 'zur vi (Moll)']]);
          return fix('Es beginnt auf der <b>I</b>. Wohin geht der <b>zweite</b> Akkord?', l, ['zur IV', 'zur V', 'zur vi (Moll)'], `Gespielt wurde ${list([n(0), n(d), n(0)])}.`, au([n(0), n(d), n(0)]));
        }
        if (r < 0.6) {
          const p = pick(PROGS.slice(0, 4));
          return fix('Welche Akkordfolge hörst du?', p.n, PROGS.slice(0, 4).map(x => x.n), `Das war ${p.n}: ${list(inKey(key, p))}.`, au(inKey(key, p)));
        }
        if (r < 0.8) {
          const mi = Math.random() < 0.5, seq = mi ? pick([['Am', 'Dm', 'E', 'Am'], ['Em', 'Am', 'B7', 'Em'], ['Am', 'G', 'F', 'Am']]) : pick(OPENK).name;
          const s = mi ? seq : [0, 3, 4, 0].map(d => M.degreeChord(keyBy(seq), d));
          return fix('Steht diese Folge in <b>Dur</b> oder <b>Moll</b>?', mi ? 'Moll' : 'Dur', ['Dur', 'Moll'], `Gespielt wurde ${list(s)}. Zuhause ist ${D(s[0])}.`, { ...au(s), wide: false });
        }
        const [cnt, ds] = pick([['2', [0, 3, 0, 3]], ['2', [0, 4, 0, 4]], ['3', [0, 3, 4, 0]], ['3', [0, 5, 3, 0]], ['4', [0, 4, 5, 3]], ['4', [0, 5, 3, 4]]]);
        return fix('Wie viele <b>verschiedene</b> Akkorde hörst du?', cnt, ['2', '3', '4'], `Gespielt wurde ${list(ds.map(n))}.`, { ...au(ds.map(n)), wide: false });
      },
    },
  ];

  return { TOPICS, play, stop, spell, majorScale, minorScale, trans };
})();
