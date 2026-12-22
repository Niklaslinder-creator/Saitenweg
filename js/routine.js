/* Tagestraining: ein kurzer, abwechslungsreicher Übungsplan für heute (ca. 15 Minuten).
   Wird einmal pro Tag aus deinem Fortschritt erzeugt: schwache Akkorde, Wechsel, die in deinen Liedern haken, nächste Schritte im Lernpfad. */
window.Routine = (function () {
  // Zufall, der für einen Tag gleich bleibt
  function seeded(seed) { let x = seed; return () => { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; }; }
  const pickR = (arr, rnd) => arr[Math.floor(rnd() * arr.length)];

  function build() {
    const s = Store.s, today = Store.today();
    const rnd = seeded([...today].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 2147483647);
    const skill = s.skill === undefined ? 1 : s.skill;
    const items = [];

    // 1) Aufwärmen
    const chromBest = ((s.tabs || {})['sc-chrom5'] || {}).best || 0;
    const warm = chromBest >= 80 ? 'sc-spider' : 'sc-chrom5';
    items.push({ id: 'warm', icon: 'swap', min: 2, title: 'Aufwärmen', sub: warm === 'sc-spider' ? 'Spinne 1-3-2-4, langsam und sauber' : 'Chromatik 1-2-3-4, langsam und sauber', link: '#/scale/' + warm });

    // 2) Schwache Akkorde
    const base = skill >= 2 ? ['F', 'Bm', 'B7', 'Cadd9', 'Dsus4', 'Asus2', 'E', 'Dm', 'F#m'] : ['C', 'G', 'D', 'Am', 'Em', 'E', 'A', 'Dm'];
    const rate = c => { const x = s.chords[c]; return x && x.tries ? x.hits / x.tries : (x ? 0 : 0.4); };
    const practiced = Object.keys(s.chords).filter(c => getChord(c));
    const pool = [...new Set(base.concat(practiced))].filter(c => getChord(c));
    const weak = pool.sort((a, b) => rate(a) - rate(b) || rnd() - 0.5).slice(0, 3);
    items.push({ id: 'chords', icon: 'chord', min: 2, title: 'Akkorde festigen', sub: weak.map(Music.displayChord).join(', ') + ' – je 3× sauber', link: '#/practice/chord-trainer?chords=' + weak.join(',') });

    // 3) Akkordwechsel: was in deinen Liedern hakt (eines der drei schlimmsten Paare, damit es nicht jeden Tag
    //    dasselbe ist), danach dieselbe Stelle im Lied. Noch keine Lieder gespielt: das Paar mit dem schwächsten Rekord
    const hard = Spots.pairs().slice(0, 3), spot = hard[Math.floor(rnd() * rnd() * hard.length)];
    const pairs = skill >= 2 ? [['C', 'F'], ['G', 'Bm'], ['Am', 'E'], ['D', 'A'], ['Em', 'C'], ['F', 'G']] : [['Em', 'G'], ['C', 'G'], ['Am', 'C'], ['D', 'G'], ['Am', 'E']];
    const pr = spot ? { p: spot.pair, r: s.changes[spot.pair.join('-')] || 0 } : pairs.map(p => ({ p, r: s.changes[p.join('-')] || 0 })).sort((a, b) => a.r - b.r || rnd() - 0.5)[0];
    items.push({ id: 'changes', icon: 'swap', min: 1, title: 'Akkordwechsel', sub: `${pr.p.map(Music.displayChord).join(' ⇄ ')}${spot ? ` · hakt in „${spot.song.title}“` : pr.r ? ` · Rekord ${pr.r}/min` : ''}`, link: '#/practice/changes?pair=' + encodeURIComponent(pr.p.join(',')) });
    if (spot) items.push({ id: 'spot', icon: 'note', min: 3, title: 'Schwere Stelle', sub: `${Spots.label(spot.key)} in „${spot.song.title}“, langsam steigern`, link: Spots.link(spot.song.id, spot.key) });

    // 4) Rhythmus
    const pats = ['pop', 'country', 'ballad2', 'du8', 'chuck', 'offbeat'];
    const rb = s.rhythm || {};
    const pat = pats.slice(0, skill >= 2 ? 6 : 3).sort((a, b) => (rb[a] || 0) - (rb[b] || 0) || rnd() - 0.5)[0];
    const P = Strum.get(pat);
    const bpm = 60 + Math.min(40, Math.round((rb[pat] || 0) / 100 * 30)) + (skill >= 2 ? 10 : 0);
    items.push({ id: 'rhythm', icon: 'metro', min: 2, title: 'Rhythmus', sub: `${P.name} bei ${bpm} BPM`, link: `#/practice/rhythm?p=${pat}&bpm=${bpm}` });

    // 5) Melodie/Picking: nächster offener Schritt dieser Art im Lernpfad, sonst Echo
    const nextMel = PATH.find(st => (st.type === 'scale' || st.type === 'tab' || st.type === 'echo') && !Path.done(st));
    if (nextMel) items.push({ id: 'melody', icon: nextMel.type === 'tab' ? 'note' : nextMel.type === 'echo' ? 'ear' : 'key', min: 3, title: nextMel.type === 'tab' ? 'Fingerpicking' : nextMel.type === 'echo' ? 'Gehör' : 'Tonleiter', sub: nextMel.title, link: Path.link(nextMel) });
    else items.push({ id: 'melody', icon: 'ear', min: 3, title: 'Gehör', sub: 'Tonfolgen-Echo', link: '#/practice/echo' });

    // 6) Theorie: Thema mit dem schwächsten Ergebnis
    // Wer ganz neu anfängt, bekommt nur die Grundkapitel, sonst kommen alle dran.
    const start = ['notes', 'intervals', 'keys', 'chords', 'fretboard', 'ear'];
    const topics = TOPICS.filter(t => t.id !== 'basics' && (skill > 0 || start.includes(t.id))).map(t => ({ t, best: (s.quiz[t.id] || {}).best || 0, r: rnd() }));
    const tq = topics.sort((a, b) => a.best - b.best || a.r - b.r)[0].t;
    items.push({ id: 'theory', icon: 'book', min: 2, title: 'Theorie', sub: tq.title + ' – 10 Fragen', link: '#/theory/' + tq.id });

    // 7) Lied: was du gerade lernst (am längsten nicht gespielt zuerst), ab und zu etwas zum Auffrischen
    const learn = Rep.learning()[0], old = Rep.due()[0];
    const rep = old && (!learn || rnd() < 0.34) ? old : learn;
    if (rep) {
      items.push({ id: 'song', icon: 'note', min: 4, title: rep === old ? 'Auffrischen' : 'Lied spielen', sub: rep.title, link: rep.href });
      return items;
    }
    // Repertoire noch leer: aktuelles Lied im Lernpfad, sonst eigenes oder zuletzt gespieltes, sonst passendes
    const stepSong = PATH.find(st => st.type === 'song' && !Path.done(st));
    const all = allSongs();
    const recent = all.filter(x => (s.songs[x.id] || {}).last).sort((a, b) => s.songs[b.id].last - s.songs[a.id].last)[0];
    const mine = (s.mySongs || [])[0];
    const song = stepSong ? findSong(stepSong.song) : (mine && rnd() < 0.6 ? mine : recent || pickR(all.filter(x => (x.level || 2) >= Math.min(3, skill + 1) - 1), rnd) || all[0]);
    items.push({ id: 'song', icon: 'note', min: 4, title: 'Lied spielen', sub: song.title, link: '#/songs/' + song.id });
    return items;
  }

  // Der Plan wird einmal am Tag erstellt und bleibt dann gleich
  function today() {
    const s = Store.s, d = Store.today();
    if (!s.routine || s.routine.date !== d || !s.routine.items) { s.routine = { date: d, done: [], items: build() }; Store.save(); }
    return { items: s.routine.items, done: s.routine.done };
  }
  function renew() { Store.s.routine = null; return today(); }
  function markDone(id) {
    const r = today();
    if (!Store.s.routine.done.includes(id)) { Store.s.routine.done.push(id); Store.save(); }
    if (r.items.every(i => Store.s.routine.done.includes(i.id)) && !Store.s.routine.bonus) {
      Store.s.routine.bonus = true; Store.save(); Store.addXp(25);
      setTimeout(() => UI.toast('Tagestraining komplett! +25 XP 🎉', 3000), 600);
    }
  }
  function html(compact) {
    const r = today();
    const left = r.items.filter(i => !r.done.includes(i.id));
    const mins = left.reduce((a, i) => a + i.min, 0);
    const next = left[0];
    if (compact) {
      return `<a class="card routine-card" href="#/routine">
        <div class="row">${UI.ring(r.done.length / r.items.length, `${r.done.length}/${r.items.length}`, 'var(--good)')}
          <div class="grow"><b style="font-family:var(--serif);font-size:18px">Tagestraining</b>
            <div class="small muted">${next ? `Noch ca. ${mins} Min · weiter mit <b style="color:var(--text)">${UI.esc(next.title)}</b>` : 'Für heute alles geschafft! 🎉'}</div></div>
          <span class="btn small ${next ? 'primary' : 'ghost'}">${next ? 'Los' : 'Ansehen'}</span></div></a>`;
    }
    return r.items.map(i => {
      const d = r.done.includes(i.id);
      return `<a class="path-item ${d ? 'done' : i === next ? 'cur' : 'later'}" href="${i.link}" data-r="${i.id}">
        <div class="path-node">${d ? '<svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-11"/></svg>' : UI.ICON[i.icon] || UI.ICON.note}</div>
        <div class="meta"><b>${UI.esc(i.title)} <span class="small muted" style="font-weight:600">· ${i.min} Min</span></b><span>${UI.esc(i.sub)}</span></div>
        ${i === next ? '<span class="btn small primary">Los</span>' : ''}</a>`;
    }).join('');
  }
  return { today, markDone, renew, html };
})();
