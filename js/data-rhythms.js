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
  /* Selbst eingefügte Lieder, deren Muster aus einer älteren Fassung dieser Datenbank stammt und nicht verändert wurde:
     neues Muster übernehmen. Weicht das Tempo deutlich ab (Lied jetzt doppelt so schnell gezählt), bleibt alles wie es ist. */
  function refresh(songs) {
    let n = 0;
    (songs || []).forEach(s => {
      const r = s.rhythms && s.rhythms[0], k = r && r.src === 'Bekanntes Lied · Richtwert' ? find(s.title, s.artist) : null;
      if (!k || !k.id || (s.bpb || 4) !== k.bpb || Math.abs(s.bpm / k.bpm - 1) > 0.1) return;
      s.rhythms = [Object.assign({}, k.r[0], { label: 'Original', src: 'Bekanntes Lied · ' + k.r[0].src })].concat(k.r.slice(1));
      if (!s.bpc) s.bpc = k.bpc;
      n++;
    });
    return n;
  }
  return { find, norm, refresh };
})();
