/* Lieder: alles gemeinfreie/traditionelle Stücke oder eigene Übungen.
   Jede Zeile: l = Text, c = Takte (Leerzeichen getrennt). "C|G" = Takt geteilt. */
window.SONGS = [
  {
    id: 'groove-em-g', pattern: 'down4', title: 'Erster Groove', artist: 'Übung', level: 1, bpm: 70, bpb: 4, color: '#4f7a6a',
    desc: 'Nur zwei Akkorde, langsam. Perfekt zum Einstieg.',
    strum: 'Abschlag auf jeden Schlag: ↓ ↓ ↓ ↓',
    lines: [
      { l: '(Em halten …)', c: 'Em Em G G' },
      { l: '(… und wechseln)', c: 'Em Em G G' },
      { l: '(noch einmal)', c: 'Em Em G G' },
      { l: '(Schluss)', c: 'Em G Em Em' },
    ],
  },
  {
    id: 'groove-am-c', pattern: 'pop', title: 'Moll-Stimmung', artist: 'Übung', level: 1, bpm: 72, bpb: 4, color: '#5d6f8f',
    desc: 'Am, C, G und Em im Wechsel. Die häufigsten Anfängerakkorde.',
    strum: '↓ ↓ ↑ ↑ ↓ ↑',
    lines: [
      { l: '', c: 'Am Am C C' },
      { l: '', c: 'G G Em Em' },
      { l: '', c: 'Am Am C C' },
      { l: '', c: 'G G Am Am' },
    ],
  },
  {
    id: 'kumbaya', pattern: 'pop', title: 'Kumbaya', artist: 'Traditional', level: 1, bpm: 80, bpb: 4, color: '#c08a3e',
    desc: 'Drei Akkorde: C, F (als Fmaj7) und G.',
    strum: '↓ ↓ ↑ ↑ ↓ ↑',
    lines: [
      { l: 'Kumbaya, my Lord, kumbaya', c: 'C Fmaj7 C C' },
      { l: 'Kumbaya, my Lord, kumbaya', c: 'C Fmaj7 G G' },
      { l: 'Kumbaya, my Lord, kumbaya', c: 'C Fmaj7 C Fmaj7' },
      { l: 'Oh Lord, kumbaya', c: 'C G C C' },
    ],
  },
  {
    id: 'saints', pattern: 'country', title: 'When the Saints Go Marching In', artist: 'Traditional', level: 1, bpm: 96, bpb: 4, color: '#b5653a',
    desc: 'Klassiker mit G, D, G7 und C.',
    strum: '↓ ↓ ↓ ↓ oder ↓ ↓ ↑ ↓ ↑',
    lines: [
      { l: 'Oh when the saints go marching in', c: 'G G G G' },
      { l: 'Oh when the saints go marching in', c: 'G G D D' },
      { l: 'Oh Lord, I want to be in that number', c: 'G G7 C C' },
      { l: 'When the saints go marching in', c: 'G D G G' },
    ],
  },
  {
    id: 'amazing-grace', pattern: 'waltz', title: 'Amazing Grace', artist: 'John Newton (1779)', level: 2, bpm: 84, bpb: 3, color: '#7a5c8c',
    desc: 'Im 3/4-Takt. G, G7, C und D.',
    strum: 'Walzer: ↓ ↓ ↓ (erster Schlag betont)',
    lines: [
      { l: 'Amazing grace, how sweet the sound', c: 'G G C G' },
      { l: 'That saved a wretch like me', c: 'G G D D' },
      { l: 'I once was lost, but now am found', c: 'G G7 C G' },
      { l: 'Was blind, but now I see', c: 'G D G G' },
    ],
  },
  {
    id: 'stille-nacht', pattern: 'waltz', title: 'Stille Nacht', artist: 'Franz Xaver Gruber (1818)', level: 2, bpm: 76, bpb: 3, color: '#3f6f7a',
    desc: 'Passend zur Jahreszeit. C, G, G7 und F (als Fmaj7).',
    strum: 'Walzer: ↓ ↓ ↓',
    lines: [
      { l: 'Stille Nacht, heilige Nacht', c: 'C C C C' },
      { l: 'Alles schläft, einsam wacht', c: 'G G C C' },
      { l: 'Nur das traute hochheilige Paar', c: 'Fmaj7 Fmaj7 C C' },
      { l: 'Holder Knabe im lockigen Haar', c: 'Fmaj7 Fmaj7 C C' },
      { l: 'Schlaf in himmlischer Ruh', c: 'G G7 C C' },
      { l: 'Schlaf in himmlischer Ruh', c: 'C G7 C C' },
    ],
  },
  {
    id: 'oh-susanna', pattern: 'country', title: 'Oh! Susanna', artist: 'Stephen Foster (1848)', level: 2, bpm: 100, bpb: 4, color: '#a34a3a',
    desc: 'Flotter Country-Klassiker mit C, G und F.',
    strum: '↓ ↓ ↑ ↓ ↑',
    lines: [
      { l: 'I come from Alabama with a banjo on my knee', c: 'C C C G' },
      { l: 'I\'m going to Louisiana, my true love for to see', c: 'C C G C' },
      { l: 'Oh, Susanna, oh don\'t you cry for me', c: 'Fmaj7 Fmaj7 C G' },
      { l: 'For I come from Alabama with a banjo on my knee', c: 'C C G C' },
    ],
  },
  {
    id: 'scarborough', pattern: 'waltz2', title: 'Scarborough Fair', artist: 'Traditional', level: 2, bpm: 90, bpb: 3, color: '#6f8a4a',
    desc: 'Mystische Moll-Ballade mit Am, G, C und D.',
    strum: '↓ ↓ ↑ ↓ ↑ (3/4)',
    lines: [
      { l: 'Are you going to Scarborough Fair?', c: 'Am Am G Am' },
      { l: 'Parsley, sage, rosemary and thyme', c: 'C Am D Am' },
      { l: 'Remember me to one who lives there', c: 'Am C G Am|G' },
      { l: 'She once was a true love of mine', c: 'Am G Am Am' },
    ],
  },
  {
    id: 'rising-sun', pattern: 'six8', title: 'House of the Rising Sun', artist: 'Traditional', level: 3, bpm: 104, bpb: 3, color: '#8c3a32',
    desc: 'Mit Barré-freier Variante: Am, C, D, F (Fmaj7) und E.',
    strum: 'Zupfmuster oder ↓ ↓ ↑ ↓ ↑ (6/8 gezählt als 3er)',
    lines: [
      { l: 'There is a house in New Orleans', c: 'Am Am C C D D Fmaj7 Fmaj7' },
      { l: 'They call the Rising Sun', c: 'Am Am C C E E E E' },
      { l: 'And it\'s been the ruin of many a poor boy', c: 'Am Am C C D D Fmaj7 Fmaj7' },
      { l: 'And God, I know I\'m one', c: 'Am Am E E Am Am E E' },
    ],
  },
  {
    id: 'water-wide', pattern: 'ballad', title: 'The Water Is Wide', artist: 'Traditional', level: 2, bpm: 72, bpb: 4, color: '#4a6f8a',
    desc: 'Ruhige Folk-Ballade. Neu: Em und Dm im Wechsel mit C, F und G7.',
    strum: 'Ballade: ↓ – – – ↓ – ↓ ↑',
    lines: [
      { sec: 'Strophe 1', l: 'The [C]water is [F]wide, I [C]can\'t cross o\'er', c: 'C F C C' },
      { l: 'And [Am]neither [Em]have I [F]wings to [G]fly', c: 'Am Em F G' },
      { l: 'Give [Am]me a [Em]boat that [F]can carry [C]two', c: 'Am Em F C' },
      { l: 'And [Dm]both shall [G7]row, my love and [C]I', c: 'Dm G7 C C' },
      { sec: 'Strophe 2', l: 'A [C]ship there [F]is and she [C]sails the sea', c: 'C F C C' },
      { l: 'She\'s [Am]loaded [Em]deep as [F]deep can [G]be', c: 'Am Em F G' },
      { l: 'But [Am]not so [Em]deep as the [F]love I\'m [C]in', c: 'Am Em F C' },
      { l: 'I [Dm]know not [G7]how I sink or [C]swim', c: 'Dm G7 C C' },
    ],
  },
  {
    id: 'shenandoah', pattern: 'ballad2', title: 'Shenandoah', artist: 'Traditional', level: 2, bpm: 70, bpb: 4, color: '#5d6f8f',
    desc: 'Amerikanischer Folk-Klassiker in D-Dur mit Hm und A.',
    strum: 'Ballade 2: ↓ – ↓ ↑ – ↑ ↓ –',
    lines: [
      { sec: 'Strophe 1', l: 'Oh [D]Shenandoah, I [G]long to [D]see you', c: 'D G D D' },
      { l: '[G]Away, you [D]rolling [Bm]river', c: 'G D Bm Bm' },
      { l: 'Oh [G]Shenandoah, I [D]long to [Bm]see you', c: 'G D Bm Bm' },
      { l: '[A]Away, I\'m [D]bound [G]away', c: 'A D G G' },
      { l: '\'Cross the [D]wide Mis[A]sou[D]ri', c: 'D A D D' },
      { sec: 'Strophe 2', l: 'Oh [D]Shenandoah, I [G]love your [D]daughter', c: 'D G D D' },
      { l: '[G]Away, you [D]rolling [Bm]river', c: 'G D Bm Bm' },
      { l: 'For [G]her I\'d cross your [D]roaming [Bm]waters', c: 'G D Bm Bm' },
      { l: '[A]Away, I\'m [D]bound [G]away', c: 'A D G G' },
      { l: '\'Cross the [D]wide Mis[A]sou[D]ri', c: 'D A D D' },
    ],
  },
  {
    id: 'greensleeves-strum', pattern: 'waltz2', title: 'Greensleeves (Begleitung)', artist: 'Traditional', level: 2, bpm: 96, bpb: 3, color: '#3f6f4f',
    desc: 'Die Melodie kennst du aus dem Fingerpicking. Hier die Begleitung mit Am, C, G, Em, F und E.',
    strum: 'Walzer: ↓ – ↓ ↑ ↓ ↑',
    lines: [
      { sec: 'Strophe', l: '[Am]Alas, my [C]love, you [G]do me [Em]wrong', c: 'Am C G Em' },
      { l: 'To [Am]cast me [F]off [E]discourteously', c: 'Am F E E' },
      { l: 'For [Am]I have [C]loved you [G]well and [Em]long', c: 'Am C G Em' },
      { l: '[Am]Delighting [E]in your [Am]company', c: 'Am E Am Am' },
      { sec: 'Refrain', l: '[C]Greensleeves was [G]all my [Em]joy', c: 'C C G Em' },
      { l: '[Am]Greensleeves was my [E]delight', c: 'Am Am E E' },
      { l: '[C]Greensleeves was my [G]heart of [Em]gold', c: 'C C G Em' },
      { l: 'And [Am]who but my [E]lady [Am]Greensleeves', c: 'Am E Am Am' },
    ],
  },
  {
    id: 'danny-boy', pattern: 'ballad', title: 'Danny Boy', artist: 'Traditional (Text: F. Weatherly, 1913)', level: 3, bpm: 64, bpb: 4, color: '#7a5a8c',
    desc: 'Viele Akkorde: C, C7, F, Fm, Am, D7 und G7. Fm ist ein Barré-Griff: Wenn er noch hakt, spiel an der Stelle einfach F weiter.',
    strum: 'Ballade: ↓ – – – ↓ – ↓ ↑',
    lines: [
      { sec: 'Strophe', l: 'Oh [C]Danny boy, the [C7]pipes, the [F]pipes are [C]call[Am]ing', c: 'C C7 F C|Am' },
      { l: 'From [C]glen to [Am]glen, and [D7]down the mountain [G7]side', c: 'C Am D7 G7' },
      { l: 'The [C]summer\'s [C7]gone, and [F]all the roses [C]fall[Am]ing', c: 'C C7 F C|Am' },
      { l: '\'Tis [C]you, \'tis [G7]you must go and I must [C]bide', c: 'C G7 G7 C' },
      { sec: 'Refrain', l: 'But [G7]come ye back when [F]summer\'s in the [C]meadow', c: 'G7 F C C' },
      { l: 'Or [Am]when the valley\'s [F]hushed and white with [G7]snow', c: 'Am F G7 G7' },
      { l: '\'Tis [C]I\'ll be [C7]here in [F]sunshine or in [Fm]shadow', c: 'C C7 F Fm' },
      { l: 'Oh [C]Danny [Am]boy, oh [F]Danny [G7]boy, I love you [C]so', c: 'C|Am F|G7 C C' },
    ],
  },
];

/* Lied in Ereignisliste umwandeln: [{chord, startBeat, beats, line}] */
window.songTimeline = function (song) {
  const ev = [];
  let beat = 0;
  song.lines.forEach((ln, li) => {
    ln.c.split(/\s+/).forEach(tok => {
      const parts = tok.split('|');
      const each = song.bpb / parts.length;
      parts.forEach(ch => {
        const last = ev[ev.length - 1];
        if (last && last.chord === ch && last.line === li) last.beats += each; // gleiche Akkorde zusammenfassen
        else ev.push({ chord: ch, start: beat, beats: each, line: li });
        beat += each;
      });
    });
  });
  return { events: ev, totalBeats: beat };
};

window.songChords = function (song) {
  const set = [];
  song.lines.forEach(l => l.c.split(/[\s|]+/).forEach(c => { if (!set.includes(c)) set.push(c); }));
  return set;
};

/* Mitgelieferte + eigene Lieder */
window.allSongs = function () { return SONGS.concat(Store.s.mySongs || []); };
window.findSong = function (id) { return allSongs().find(x => x.id === id); };
