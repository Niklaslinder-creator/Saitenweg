/* Lernpfad: eine feste Reihenfolge aus Stimmen, Akkorden, Liedern, Übungen und Theorie. */
window.PATH = [
  { id: 'tune', type: 'tune', title: 'Gitarre stimmen', sub: 'Jede Übung klingt nur mit gestimmter Gitarre gut' },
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
  { id: 'q-int', type: 'quiz', topic: 'intervals', title: 'Intervalle', sub: 'Abstände zwischen Tönen' },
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
  { id: 'c-f', type: 'chords', chords: ['F', 'Bm'], title: 'Barré-Akkorde: F und Hm', sub: 'Die große Hürde – jeden 3× sauber' },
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
    }
  },
  icon(step) { return { tune: 'mic', quiz: 'book', song: 'note', changes: 'swap', chords: 'chord' }[step.type]; },
};
