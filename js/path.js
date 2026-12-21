/* Lernpfad: eine feste Reihenfolge aus Stimmen, Akkorden, Liedern, Übungen und Theorie. */
window.PATH = [
  { id: 'tune', chapter: 'Erste Schritte', type: 'tune', title: 'Gitarre stimmen', sub: 'Jede Übung klingt nur mit gestimmter Gitarre gut' },
  { id: 'q-basics', type: 'quiz', topic: 'basics', title: 'Saiten & Tabs', sub: 'Die Grundlagen in 10 Fragen' },
  { id: 'c-em-g', type: 'chords', chords: ['Em', 'G'], title: 'Erste Akkorde: Em und G', sub: 'Jeden Akkord 3× sauber spielen' },
  { id: 's-groove', type: 'song', song: 'groove-em-g', title: 'Erster Groove', sub: 'Dein erstes Stück mit Em und G' },
  { id: 'ch-em-g', type: 'changes', pair: ['Em', 'G'], goal: 15, title: 'Wechsel Em ⇄ G', sub: '15 Wechsel in einer Minute' },
  { id: 'c-am-c', type: 'chords', chords: ['Am', 'C'], title: 'Neue Akkorde: Am und C', sub: 'Jeden Akkord 3× sauber spielen' },
  { id: 'q-fret', type: 'quiz', topic: 'fretboard', title: 'Töne auf dem Griffbrett', sub: 'Wo liegt welcher Ton?' },
  { id: 's-moll', type: 'song', song: 'groove-am-c', title: 'Moll-Stimmung', sub: 'Am, C, G und Em im Wechsel' },
  { id: 'ch-c-g', type: 'changes', pair: ['C', 'G'], goal: 15, title: 'Wechsel C ⇄ G', sub: '15 Wechsel in einer Minute' },
  { id: 'c-d-g7', type: 'chords', chords: ['D', 'G7'], title: 'Neue Akkorde: D und G7', sub: 'Jeden Akkord 3× sauber spielen' },
  { id: 's-saints', type: 'song', song: 'saints', title: 'When the Saints', sub: 'Klassiker mit G, D, G7 und C' },
  { id: 'q-int', chapter: 'Sicher begleiten', type: 'quiz', topic: 'intervals', title: 'Intervalle', sub: 'Abstände zwischen Tönen' },
  { id: 'c-fmaj7', type: 'chords', chords: ['Fmaj7', 'C'], title: 'Fmaj7 – das leichte F', sub: 'Jeden Akkord 3× sauber spielen' },
  { id: 's-kumbaya', type: 'song', song: 'kumbaya', title: 'Kumbaya', sub: 'C, Fmaj7 und G' },
  { id: 'q-chords', type: 'quiz', topic: 'chords', title: 'Akkordaufbau', sub: 'Warum klingt Dur fröhlich?' },
  { id: 's-susanna', type: 'song', song: 'oh-susanna', title: 'Oh! Susanna', sub: 'Flottes Tempo mit C, G und Fmaj7' },
  { id: 's-grace', type: 'song', song: 'amazing-grace', title: 'Amazing Grace', sub: 'Dein erster 3/4-Takt' },
  { id: 'q-ear', type: 'quiz', topic: 'ear', title: 'Gehörbildung', sub: 'Dur oder Moll hören' },
  { id: 'c-e-d', type: 'chords', chords: ['E', 'A', 'Dm'], title: 'Neue Akkorde: E, A und Dm', sub: 'Jeden Akkord 3× sauber spielen' },
  { id: 's-stille', type: 'song', song: 'stille-nacht', title: 'Stille Nacht', sub: 'Ruhiger Walzer' },
  { id: 's-scarb', type: 'song', song: 'scarborough', title: 'Scarborough Fair', sub: 'Moll-Ballade mit Am, G, C und D' },
  { id: 'q-keys', type: 'quiz', topic: 'keys', title: 'Tonarten & Stufen', sub: 'Welche Akkorde passen zusammen?' },
  { id: 'ch-am-e', type: 'changes', pair: ['Am', 'E'], goal: 20, title: 'Wechsel Am ⇄ E', sub: '20 Wechsel in einer Minute' },
  { id: 's-rising', type: 'song', song: 'rising-sun', title: 'House of the Rising Sun', sub: 'Am, C, D, Fmaj7 und E' },
  { id: 'q-notes', chapter: 'Weiterkommen', type: 'quiz', topic: 'notes', title: 'Noten lesen', sub: 'Notensystem, Notennamen und Notenwerte' },
  { id: 'sc-c', type: 'scale', tab: 'sc-c-dur', title: 'C-Dur-Tonleiter', sub: 'Die wichtigste Tonleiter in der offenen Lage' },
  { id: 't-pima', type: 'tab', tab: 'pima', title: 'Zupfmuster p-i-m-a', sub: 'Dein Einstieg ins Fingerpicking' },
  { id: 'own', type: 'own', title: 'Dein eigenes Lied', sub: 'Ein Chord-Sheet einfügen und mitspielen' },
  { id: 'sc-em', type: 'scale', tab: 'sc-em-penta', title: 'E-Moll pentatonisch', sub: 'Fünf Töne, die immer gut klingen' },
  { id: 't-ode', type: 'tab', tab: 'ode', title: 'Ode an die Freude', sub: 'Erste Melodie nach Tabs' },
  { id: 'c-f', type: 'chords', chords: ['F', 'Bm'], title: 'Barré-Akkorde: F und Hm', sub: 'Die große Hürde – jeden 3× sauber' },
  { id: 'ch-c-f', type: 'changes', pair: ['C', 'F'], goal: 12, title: 'Wechsel C ⇄ F', sub: '12 Wechsel in einer Minute – mit Barré' },
  { id: 'echo-4', type: 'echo', goal: 4, title: 'Tonfolgen-Echo', sub: 'Eine Folge aus 4 Tönen nachspielen' },
  { id: 't-travis', type: 'tab', tab: 'travis', title: 'Travis-Picking', sub: 'Wechselbass mit dem Daumen' },
  { id: 'nr-30', type: 'noteread', goal: 30, title: 'Noten spielen', sub: '30 Punkte in einer Runde' },
  { id: 'sc-am', type: 'scale', tab: 'sc-am-penta', title: 'A-Moll pentatonisch', sub: 'Die Solo-Box in der 5. Lage' },
  { id: 't-rsarp', type: 'tab', tab: 'rising-sun-arp', title: 'Rising Sun gezupft', sub: 'Arpeggios im 6/8-Gefühl' },
  { id: 'sc-chrom', type: 'scale', tab: 'sc-chrom5', title: 'Chromatik 1-2-3-4', sub: 'Fingerübung für Kraft und Ausdauer' },
  { id: 't-green', type: 'tab', tab: 'greensleeves', title: 'Greensleeves', sub: 'Melodie im 3/4-Takt' },
  { id: 'sc-blues', type: 'scale', tab: 'sc-a-blues', title: 'A-Blues', sub: 'Pentatonik plus Blue Note' },
  { id: 'echo-6', type: 'echo', goal: 6, title: 'Tonfolgen-Echo: 6 Töne', sub: 'Längere Melodien nach Gehör' },
  { id: 't-elise', type: 'tab', tab: 'elise', title: 'Für Elise (Thema)', sub: 'Schnelle Wechsel zwischen den Saiten' },
  { id: 'sc-spider', type: 'scale', tab: 'sc-spider', title: 'Spinne 1-3-2-4', sub: 'Unabhängige Finger' },
  { id: 't-romanze', type: 'tab', tab: 'romanze', title: 'Romanze (Anfang)', sub: 'Klassiker im Triolen-Picking' },
  { id: 'q-rhythm', chapter: 'Musik verstehen', type: 'quiz', topic: 'rhythm', title: 'Takt & Rhythmus', sub: 'Zählen, Taktarten, Anschlagmuster hören' },
  { id: 'q-major', type: 'quiz', topic: 'major', title: 'Dur-Tonleiter', sub: 'Der Bauplan hinter fast allem' },
  { id: 'sc-g', type: 'scale', tab: 'sc-g-dur', title: 'G-Dur-Tonleiter', sub: 'Den Bauplan über zwei Oktaven spielen' },
  { id: 'q-progs', type: 'quiz', topic: 'progs', title: 'Akkordfolgen', sub: 'Warum so viele Lieder gleich klingen' },
  { id: 'q-colors', type: 'quiz', topic: 'colors', title: 'Akkordfarben', sub: '7, maj7, sus und add9' },
  { id: 'c-colors', type: 'chords', chords: ['Cadd9', 'Dsus4', 'Am7'], title: 'Neue Farben: Cadd9, Dsus4 und Am7', sub: 'Jeden Akkord 3× sauber spielen' },
  { id: 'q-capo', type: 'quiz', topic: 'capo', title: 'Capo & Transponieren', sub: 'Leichte Griffe für jede Tonart' },
  { id: 'q-movable', type: 'quiz', topic: 'movable', title: 'Barré & Powerchords verschieben', sub: 'Eine Form, zwölf Akkorde' },
  { id: 'q-penta', type: 'quiz', topic: 'penta', title: 'Pentatonik & Blues-Skala', sub: 'Fünf Töne für Soli' },
  { id: 'q-blues', type: 'quiz', topic: 'blues', title: '12-Takt-Blues', sub: 'Das Schema hinter Blues und Rock ’n’ Roll' },
  { id: 'c-blues', type: 'chords', chords: ['A7', 'D7', 'E7'], title: 'Blues-Akkorde: A7, D7 und E7', sub: 'Jeden Akkord 3× sauber spielen' },
  { id: 'q-earprog', type: 'quiz', topic: 'earprog', title: 'Akkordfolgen hören', sub: 'Lieder nach Gehör verstehen' },
];

window.Path = {
  progress(step) {
    const s = Store.s;
    if (s.path[step.id]) return 1;
    switch (step.type) {
      case 'tune': return s.tuned > 0 ? 1 : 0;
      case 'quiz': { const q = s.quiz[step.topic]; return q ? Math.min(1, q.best / 70) : 0; }
      case 'song': { const x = s.songs[step.song]; return x ? Math.min(1, x.best / 60) : 0; }
      case 'changes': return Math.min(1, (s.changes[step.pair.join('-')] || 0) / step.goal);
      case 'chords': return step.chords.reduce((a, c) => a + Math.min(3, (s.chords[c] || {}).hits || 0), 0) / (3 * step.chords.length);
      case 'tab': case 'scale': { const x = (s.tabs || {})[step.tab]; return x ? Math.min(1, Math.max(x.best / 70, x.plays ? 0.4 : 0)) : 0; }
      case 'echo': return Math.min(1, (s.echoBest || 0) / step.goal);
      case 'noteread': return Math.min(1, (s.noteRead || 0) / step.goal);
      case 'own': {
        const mine = s.mySongs || [];
        if (!mine.length) return 0;
        return mine.some(m => (s.songs[m.id] || {}).best >= 50) ? 1 : 0.5;
      }
    }
    return 0;
  },
  done(step) { return this.progress(step) >= 1; },
  current() { return PATH.findIndex(st => !this.done(st)); },
  link(step) {
    switch (step.type) {
      case 'tune': return '#/tuner';
      case 'quiz': return '#/theory/' + step.topic;
      case 'song': return '#/songs/' + step.song;
      case 'changes': return '#/practice/changes?pair=' + step.pair.join(',');
      case 'chords': return '#/practice/chord-trainer?chords=' + step.chords.join(',');
      case 'tab': return '#/picking/' + step.tab;
      case 'scale': return '#/scale/' + step.tab;
      case 'echo': return '#/practice/echo';
      case 'noteread': return '#/practice/note-reading';
      case 'own': { const mine = Store.s.mySongs || []; return mine.length ? '#/songs/' + mine[0].id : '#/songs/new'; }
    }
  },
  icon(step) { return { tune: 'mic', quiz: 'book', song: 'note', changes: 'swap', chords: 'chord', tab: 'note', scale: 'key', echo: 'ear', noteread: 'book', own: 'note' }[step.type]; },
  chapters() {
    const out = [];
    PATH.forEach((st, i) => { if (st.chapter || !out.length) out.push({ name: st.chapter || '', steps: [] }); out[out.length - 1].steps.push(i); });
    return out;
  },
  chapterOf(i) { let n = ''; for (let k = 0; k <= i; k++) if (PATH[k].chapter) n = PATH[k].chapter; return n; },
};
