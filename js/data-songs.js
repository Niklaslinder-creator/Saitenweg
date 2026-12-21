/* Lieder: alles gemeinfreie/traditionelle Stücke oder eigene Übungen.
   Jede Zeile: l = Text, c = Takte (Leerzeichen getrennt). "C|G" = Takt geteilt. */
window.SONGS = [
  {
    id: 'groove-em-g', title: 'Erster Groove', artist: 'Übung', level: 1, bpm: 70, bpb: 4, color: '#4f7a6a',
    desc: 'Nur zwei Akkorde, langsam. Perfekt zum Einstieg.',
    rhythms: [{ label: 'Übungsmuster', p: 'D-D-D-D-', desc: 'Ein Abschlag pro Schlag. Erst die Wechsel sicher, dann mehr.' }, { label: 'Nächste Stufe', p: 'D-D-D-DU', desc: 'Ein Aufschlag am Taktende gibt Schwung in den Wechsel' }, { label: 'Pop-Muster', p: 'D-DU-UDU', desc: 'Wenn alles sitzt: das Muster für hunderte Songs' }],
    lines: [
      { l: '(Em halten …)', c: 'Em Em G G' },
      { l: '(… und wechseln)', c: 'Em Em G G' },
      { l: '(noch einmal)', c: 'Em Em G G' },
      { l: '(Schluss)', c: 'Em G Em Em' },
    ],
  },
  {
    id: 'groove-am-c', title: 'Moll-Stimmung', artist: 'Übung', level: 1, bpm: 72, bpb: 4, color: '#5d6f8f',
    desc: 'Am, C, G und Em im Wechsel. Die häufigsten Anfängerakkorde.',
    rhythms: [{ label: 'Übungsmuster', p: 'D-DU-UDU', desc: 'Ab, ab-auf, auf-ab-auf. Die Hand pendelt immer weiter, auch bei den Pausen.' }, { label: 'Leichter', p: 'D-D-D-D-', desc: 'Nur Abschläge auf jeden Schlag' }, { label: 'Mit Dämpfer', p: 'D-xU-UxU', desc: 'Auf 2 und 4 mit der Handkante abdämpfen' }],
    lines: [
      { l: '', c: 'Am Am C C' },
      { l: '', c: 'G G Em Em' },
      { l: '', c: 'Am Am C C' },
      { l: '', c: 'G G Am Am' },
    ],
  },
  {
    id: 'kumbaya', title: 'Kumbaya', artist: 'Traditional', level: 1, bpm: 80, bpb: 4, color: '#c08a3e',
    desc: 'Drei Akkorde: C, F (als Fmaj7) und G.',
    rhythms: [{ label: 'Klassisch', p: 'B-DUb-DU', desc: 'Lagerfeuer-Stil: Daumen auf den Basston, dann ab-auf. Danach der zweite Basston.', src: 'Traditionelle Begleitung' }, { label: 'Leichter', p: 'D-D-D-D-', desc: 'Vier ruhige Abschläge' }, { label: 'Pop-Muster', p: 'D-DU-UDU', desc: 'Voller und moderner' }],
    lines: [
      { l: 'Kumbaya, my Lord, kumbaya', c: 'C Fmaj7 C C' },
      { l: 'Kumbaya, my Lord, kumbaya', c: 'C Fmaj7 G G' },
      { l: 'Kumbaya, my Lord, kumbaya', c: 'C Fmaj7 C Fmaj7' },
      { l: 'Oh Lord, kumbaya', c: 'C G C C' },
    ],
  },
  {
    id: 'saints', title: 'When the Saints Go Marching In', artist: 'Traditional', level: 1, bpm: 96, bpb: 4, color: '#b5653a',
    desc: 'Klassiker mit G, D, G7 und C.',
    rhythms: [{ label: 'Klassisch', p: 'B-D-b-D-', desc: 'Wie eine Marching Band: Bass auf 1 und 3, Schlag auf 2 und 4 (Boom-Chick)', src: 'New-Orleans-Marsch' }, { label: 'Leichter', p: 'D-D-D-D-', desc: 'Vier Abschläge' }, { label: 'Country', p: 'D-DUD-DU', desc: 'Federnd und flott' }],
    lines: [
      { l: 'Oh when the saints go marching in', c: 'G G G G' },
      { l: 'Oh when the saints go marching in', c: 'G G D D' },
      { l: 'Oh Lord, I want to be in that number', c: 'G G7 C C' },
      { l: 'When the saints go marching in', c: 'G D G G' },
    ],
  },
  {
    id: 'amazing-grace', title: 'Amazing Grace', artist: 'John Newton (1779)', level: 2, bpm: 84, bpb: 3, color: '#7a5c8c',
    desc: 'Im 3/4-Takt. G, G7, C und D.',
    rhythms: [{ label: 'Klassisch', p: 'B-D-D-', desc: 'Walzer-Begleitung: Basston auf 1, Schläge auf 2 und 3', src: 'Traditionelle Begleitung im 3/4-Takt' }, { label: 'Leichter', p: 'D-D-D-', desc: 'Drei Abschläge, der erste etwas betont' }, { label: 'Mit Aufschlägen', p: 'B-DUDU', desc: 'Basston, dann ab-auf-ab-auf' }],
    lines: [
      { l: 'Amazing grace, how sweet the sound', c: 'G G C G' },
      { l: 'That saved a wretch like me', c: 'G G D D' },
      { l: 'I once was lost, but now am found', c: 'G G7 C G' },
      { l: 'Was blind, but now I see', c: 'G D G G' },
    ],
  },
  {
    id: 'stille-nacht', title: 'Stille Nacht', artist: 'Franz Xaver Gruber (1818)', level: 2, bpm: 76, bpb: 3, color: '#3f6f7a',
    desc: 'Passend zur Jahreszeit. C, G, G7 und F (als Fmaj7).',
    rhythms: [{ label: 'Klassisch', p: 'B-D-D-', desc: 'Ruhig wiegend: Basston, zwei leise Schläge. Bei der Uraufführung 1818 spielte Joseph Mohr dazu Gitarre.', src: 'Uraufführung mit Gitarre, Oberndorf 1818' }, { label: 'Leichter', p: 'D-----', desc: 'Ein Schlag pro Takt, lang ausklingen lassen' }, { label: 'Mit Aufschlägen', p: 'B-DUDU', desc: 'Etwas bewegter' }],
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
    id: 'oh-susanna', title: 'Oh! Susanna', artist: 'Stephen Foster (1848)', level: 2, bpm: 100, bpb: 4, color: '#a34a3a',
    desc: 'Flotter Country-Klassiker mit C, G und F.',
    rhythms: [{ label: 'Klassisch', p: 'B-D-b-D-', desc: 'Boom-Chick wie im Banjo-Original: Bass, Schlag, Wechselbass, Schlag', src: 'Country/Minstrel-Stil, 1848' }, { label: 'Leichter', p: 'D-D-D-D-', desc: 'Vier Abschläge' }, { label: 'Country', p: 'D-DUD-DU', desc: 'Federnder Groove' }],
    lines: [
      { l: 'I come from Alabama with a banjo on my knee', c: 'C C C G' },
      { l: 'I\'m going to Louisiana, my true love for to see', c: 'C C G C' },
      { l: 'Oh, Susanna, oh don\'t you cry for me', c: 'Fmaj7 Fmaj7 C G' },
      { l: 'For I come from Alabama with a banjo on my knee', c: 'C C G C' },
    ],
  },
  {
    id: 'scarborough', title: 'Scarborough Fair', artist: 'Traditional', level: 2, bpm: 90, bpb: 3, color: '#6f8a4a',
    desc: 'Mystische Moll-Ballade mit Am, G, C und D.',
    rhythms: [{ label: 'Klassisch', p: 'B-DUDU', desc: 'Basston, dann ab-auf-ab-auf. In der bekannten Version von Simon & Garfunkel (1966) wird gezupft.', src: 'Folk-Ballade im 3/4-Takt' }, { label: 'Leichter', p: 'D-D-D-', desc: 'Drei Abschläge' }, { label: 'Walzer mit Aufschlägen', p: 'D-DUDU', desc: 'Ohne Basston, voller' }],
    lines: [
      { l: 'Are you going to Scarborough Fair?', c: 'Am Am G Am' },
      { l: 'Parsley, sage, rosemary and thyme', c: 'C Am D Am' },
      { l: 'Remember me to one who lives there', c: 'Am C G Am|G' },
      { l: 'She once was a true love of mine', c: 'Am G Am Am' },
    ],
  },
  {
    id: 'rising-sun', pick: 'rising-sun-arp', title: 'House of the Rising Sun', artist: 'Traditional', level: 3, bpm: 104, bpb: 3, color: '#8c3a32',
    desc: 'Mit Barré-freier Variante: Am, C, D, F (Fmaj7) und E.',
    rhythms: [{ label: 'Original-Gefühl', p: 'B-DUDU', desc: 'Im Original von The Animals (1964) wird gezupft: Bass, dann die Saiten hoch und runter. Geschlagen kommt dieses Muster am nächsten.', src: 'The Animals, 1964 (gezupft)' }, { label: 'Leichter', p: 'D-D-D-', desc: 'Drei Abschläge pro Takt' }, { label: 'Kräftig', p: 'D-DUDU', desc: 'Für die lauten Stellen' }],
    lines: [
      { l: 'There is a house in New Orleans', c: 'Am Am C C D D Fmaj7 Fmaj7' },
      { l: 'They call the Rising Sun', c: 'Am Am C C E E E E' },
      { l: 'And it\'s been the ruin of many a poor boy', c: 'Am Am C C D D Fmaj7 Fmaj7' },
      { l: 'And God, I know I\'m one', c: 'Am Am E E Am Am E E' },
    ],
  },
  {
    id: 'water-wide', title: 'The Water Is Wide', artist: 'Traditional', level: 2, bpm: 72, bpb: 4, color: '#4a6f8a',
    desc: 'Ruhige Folk-Ballade. Neu: Em und Dm im Wechsel mit C, F und G7.',
    rhythms: [{ label: 'Klassisch', p: 'D---D-DU', desc: 'Ballade: ersten Schlag ausklingen lassen, dann ab, ab-auf', src: 'Traditionelle Folk-Begleitung' }, { label: 'Leichter', p: 'D---D---', desc: 'Zwei Schläge pro Takt' }, { label: 'Mit Basston', p: 'B-DUb-DU', desc: 'Bewegter, wie gezupft' }],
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
    id: 'shenandoah', title: 'Shenandoah', artist: 'Traditional', level: 2, bpm: 70, bpb: 4, color: '#5d6f8f',
    desc: 'Amerikanischer Folk-Klassiker in D-Dur mit Hm und A.',
    rhythms: [{ label: 'Klassisch', p: 'D-DU-UD-', desc: 'Weich mit Synkope, der Fluss soll ruhig weiterlaufen', src: 'Traditionelle Folk-Begleitung' }, { label: 'Leichter', p: 'D---D---', desc: 'Zwei Schläge pro Takt' }, { label: 'Mit Basston', p: 'B-D-b-D-', desc: 'Bass und Schlag im Wechsel' }],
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
    id: 'greensleeves-strum', title: 'Greensleeves (Begleitung)', artist: 'Traditional', level: 2, bpm: 96, bpb: 3, color: '#3f6f4f',
    desc: 'Die Melodie kennst du aus dem Fingerpicking. Hier die Begleitung mit Am, C, G, Em, F und E.',
    rhythms: [{ label: 'Klassisch', p: 'B-D-D-', parts: { Refrain: 'B-DUDU' }, desc: 'Strophe ruhig mit Basston, im Refrain etwas voller', src: 'Traditionelle Begleitung im 3/4-Takt' }, { label: 'Leichter', p: 'D-D-D-', desc: 'Drei Abschläge' }, { label: 'Walzer mit Aufschlägen', p: 'D-DUDU', desc: 'Durchgehend voll' }],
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
    id: 'danny-boy', title: 'Danny Boy', artist: 'Traditional (Text: F. Weatherly, 1913)', level: 3, bpm: 64, bpb: 4, color: '#7a5a8c',
    desc: 'Viele Akkorde: C, C7, F, Fm, Am, D7 und G7. Fm ist ein Barré-Griff: Wenn er noch hakt, spiel an der Stelle einfach F weiter.',
    rhythms: [{ label: 'Klassisch', p: 'D---D-DU', parts: { Refrain: 'D-DU-UDU' }, desc: 'Strophe ruhig als Ballade, der Refrain darf aufblühen', src: 'Irische Ballade' }, { label: 'Leichter', p: 'D-------', desc: 'Ein Schlag pro Takt, lang ausklingen lassen' }, { label: 'Mit Basston', p: 'B-DU-UDU', desc: 'Basston statt erstem Schlag' }],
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
