/* Rhythmus-Datenbank bekannter Lieder: nur Fakten (Takt, Tempo, Anschlagmuster, übliche Akkordlänge), keine Liedtexte.
   Fügt man eines dieser Lieder ein, schlägt die App Muster und Tempo wie im Original automatisch vor.
   Die Werte kommen aus den eingebauten Liedern (js/data-songs-known.js). Hier stehen nur andere Schreibweisen der Titel
   und Lieder, die nicht in der Bibliothek sind. Format von r wie bei den eingebauten Liedern (rhythms). */
(function () {
  const ALIAS = {
    'heavens-door': ["Knocking on Heaven's Door"],
    'horse-no-name': ['Horse with No Name'],
    'country-roads': ['Country Roads', 'Take Me Home Country Roads'],
    'im-yours': ['Im Yours'],
    'dock-of-the-bay': ['Sittin On The Dock of the Bay', 'Dock of the Bay'],
    'five-hundred-miles': ['500 Miles', "I'm Gonna Be"],
    'good-riddance': ['Good Riddance', 'Time of Your Life'],
    'dont-worry': ["Don't Worry Be Happy"],
  };
  // Häufigste Akkordlänge in Schlägen: Vorschlag für „Schläge pro Akkord“, wenn man das Lied selbst einfügt
  const typical = s => {
    const n = {};
    s.lines.forEach(l => (l.c || '').split(/\s+/).filter(Boolean).forEach(bar => { const k = bar.split('|').length, b = (s.bpb || 4) / k; n[b] = (n[b] || 0) + k; }));
    return +Object.keys(n).sort((a, b) => n[b] - n[a])[0] || s.bpb || 4;
  };
  window.KNOWN_RHYTHMS = (window.SONGS || []).filter(s => s.noText)
    .map(s => ({ id: s.id, t: s.title, al: ALIAS[s.id], a: s.artist, bpb: s.bpb, bpm: s.bpm, bpc: typical(s), r: s.rhythms }))
    .concat([
      { t: 'House of the Rising Sun', al: ['The House of the Rising Sun'], a: 'The Animals', bpb: 3,
        r: [{ label: 'Original-Gefühl', p: 'B-DUDU', desc: 'Im Original von 1964 wird gezupft (Basston, dann die Saiten hoch und runter). Geschlagen kommt dieses Muster am nächsten.' }, { label: 'Leichter', p: 'D-D-D-' }] },
    ]);
})();

window.Rhythms = (function () {
  const V = 2;   // Stand der Muster. Höher setzen, wenn eigene Lieder die Muster aus der Bibliothek neu übernehmen sollen
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\((?:live|remaster(?:ed)?|acoustic)[^)]*\)/g, '').replace(/^(?:the|a)\s+/, '').replace(/[^a-z0-9]/g, '');
  /* Passendes bekanntes Lied zu Titel (und Interpret) */
  function find(title, artist) {
    const t = norm(title);
    if (t.length < 3) return null;
    const hits = KNOWN_RHYTHMS.filter(e => [e.t].concat(e.al || []).some(x => norm(x) === t));
    if (hits.length <= 1) return hits[0] || null;
    const a = norm(artist);
    return hits.find(e => a && norm(e.a) === a) || hits[0];
  }
  /* Selbst eingefügtes Lied doppelt so schnell zählen: Jeder Akkord bekommt einen ganzen Takt und damit ein ganzes Muster.
     Es klingt gleich schnell wie vorher, nur die Zählweise ändert sich. bpc = neue Schläge pro Akkord. */
  function double(s, prefs, bpc) {
    s.bpm *= 2; s.bpc = bpc;
    if (prefs) prefs.bpc = bpc;
    // Sechzehntel über einen alten Takt sind jetzt zwei Takte Achtel
    const cut = p => { const a = p.split('|'); if (a[0].length !== 16) return p; const b = a.flatMap(x => [x.slice(0, 8), x.slice(8)]); return b.every(x => x === b[0]) ? b[0] : b.join('|'); };
    const all = o => { if (o) Object.keys(o).forEach(k => { o[k] = cut(o[k]); }); };
    (s.rhythms || []).forEach(r => { r.p = cut(r.p); all(r.parts); all(r.chords); });
    const en = Store.s.lyrics && Store.s.lyrics[s.id];   // angetippte Zeilen: Zeiten stehen in Schlägen
    if (en && en.tap) { Object.keys(en.tap).forEach(i => { en.tap[i] *= 2; }); en.tapBpc = bpc; en.tapBpm = s.bpm; }
  }
  /* Regel „ein Akkord = ein ganzes Muster“ für selbst eingefügte Lieder. true, wenn sich etwas geändert hat.
     Lieder mit Tab-Teilen bleiben, wie sie sind (dort hängen die Notenwerte am Tempo). */
  function whole(s, prefs) {
    if (!s.custom || !s.sections || (s.bpb || 4) !== 4 || !s.bpm || Sheet.tabGroups(s).length) return false;
    const bpc = (prefs && prefs.bpc) || s.bpc || 4, k = find(s.title, s.artist);
    // Bekanntes Lied, hier halb so schnell gezählt (Knockin' on Heaven's Door mit 70 statt 140)
    if (k && k.id && k.bpb === 4 && Math.abs(k.bpm / s.bpm - 2) < 0.2) { double(s, prefs, k.bpc >= 4 ? k.bpc : 4); return true; }
    if (bpc === 2 && s.bpm * 2 <= 210) { double(s, prefs, 4); return true; }
    return false;
  }
  /* Beim Start: eigene Lieder auf den aktuellen Stand bringen. Wurde ein Muster aus dieser Liste nie verändert, das neue übernehmen. */
  function refresh(songs) {
    let n = 0;
    (songs || []).forEach(s => {
      if (whole(s, (Store.s.songPrefs || {})[s.id])) n++;
      const r = s.rhythms && s.rhythms[0], k = r && /^Bekanntes Lied/.test(r.src || '') && r.v !== V ? find(s.title, s.artist) : null;
      if (!k || !k.id || (s.bpb || 4) !== k.bpb || Math.abs(s.bpm / k.bpm - 1) > 0.1) return;
      s.rhythms = [Object.assign({}, k.r[0], { label: 'Original', src: 'Bekanntes Lied · ' + k.r[0].src, v: V })].concat(k.r.slice(1),
        k.r.some(x => x.p === r.p) ? [] : [{ label: 'Bisheriges Muster', p: r.p, parts: r.parts, chords: r.chords }]);   // könnte von Hand geändert sein
      if (!s.bpc) s.bpc = k.bpc;
      n++;
    });
    return n;
  }
  return { find, norm, refresh, whole, V };
})();
