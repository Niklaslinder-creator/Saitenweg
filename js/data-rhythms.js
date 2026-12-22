/* Rhythmus-Datenbank bekannter Lieder: nur Fakten (Takt, Tempo, Anschlagmuster), keine Liedtexte.
   Fügt man eines dieser Lieder ein, schlägt die App das Muster wie im Original automatisch vor.
   Die Muster sind Richtwerte, so wie die Lieder üblicherweise auf der Gitarre gespielt werden.
   Man kann sie jederzeit anpassen. Format von r wie bei den eingebauten Liedern (rhythms). */
window.KNOWN_RHYTHMS = [
  { t: "Knockin' on Heaven's Door", al: ["Knocking on Heaven's Door"], a: 'Bob Dylan', bpb: 4, bpm: 69,
    r: [{ label: 'Original', p: 'D-DU-UDU', desc: 'Ruhig und gleichmäßig: ab, ab-auf, auf-ab-auf' }, { label: 'Leichter', p: 'D-D-D-DU', desc: 'Drei Abschläge, am Ende ab-auf' }] },
  { t: 'A Horse with No Name', al: ['Horse with No Name'], a: 'America', bpb: 4, bpm: 123,
    r: [{ label: 'Original', p: 'D-DU-UDU', desc: 'Locker aus dem Handgelenk, das ganze Lied mit denselben zwei Griffen' }, { label: 'Leichter', p: 'D-D-D-DU' }] },
  { t: 'Riptide', a: 'Vance Joy', bpb: 4, bpm: 102,
    r: [{ label: 'Original', p: 'D-DU-UDU', desc: 'Im Original auf der Ukulele, auf der Gitarre genauso geschlagen' }, { label: 'Leichter', p: 'D-D-D-D-' }] },
  { t: 'Stand by Me', a: 'Ben E. King', bpb: 4, bpm: 118,
    r: [{ label: 'Original-Gefühl', p: 'D-DU-UDU', desc: 'Im Original tragen Bass und Streicher, auf der Gitarre begleitet man meist so' }, { label: 'Leichter', p: 'D-D-D-D-' }, { label: 'Mit Basston', p: 'B-DUb-DU' }] },
  { t: 'Take Me Home, Country Roads', al: ['Country Roads', 'Take Me Home Country Roads'], a: 'John Denver', bpb: 4, bpm: 82,
    r: [{ label: 'Original', p: 'D-DU-UDU', desc: 'Volle Folk-Begleitung' }, { label: 'Leichter', p: 'D-D-D-D-' }, { label: 'Mit Basston', p: 'B-DUb-DU' }] },
  { t: 'Ho Hey', a: 'The Lumineers', bpb: 4, bpm: 80,
    r: [{ label: 'Original', p: 'D-D-D-D-', desc: 'Kräftige Abschläge auf jeden Schlag, wie zum Mitstampfen' }, { label: 'Mit Aufschlägen', p: 'D-DU-UDU' }] },
  { t: "I'm Yours", al: ['Im Yours'], a: 'Jason Mraz', bpb: 4, bpm: 76,
    r: [{ label: 'Original', p: 'D-xU-UxU', desc: 'Reggae-Pop-Groove: auf 2 und 4 mit der Handkante abdämpfen (Chuck)' }, { label: 'Leichter', p: 'D-DU-UDU' }] },
  { t: 'Three Little Birds', a: 'Bob Marley', bpb: 4, bpm: 74,
    r: [{ label: 'Original', p: '-U-U-U-U', desc: 'Reggae: kurze Akkorde nur auf das „und“, dazwischen abstoppen' }, { label: 'Leichter', p: '--D---D-', desc: 'Nur auf 2 und 4' }] },
  { t: 'Ring of Fire', a: 'Johnny Cash', bpb: 4, bpm: 104,
    r: [{ label: 'Original', p: 'B-DUb-DU', desc: 'Boom-Chicka: Basston, ab-auf, Wechselbass, ab-auf' }, { label: 'Leichter', p: 'B-D-b-D-' }] },
  { t: 'Folsom Prison Blues', a: 'Johnny Cash', bpb: 4, bpm: 101,
    r: [{ label: 'Original', p: 'B-D-b-D-', desc: 'Boom-Chick wie ein Zug: Bass, Schlag, Wechselbass, Schlag, gern leicht abgedämpft' }, { label: 'Leichter', p: 'D-D-D-D-' }] },
  { t: 'Have You Ever Seen the Rain', a: 'Creedence Clearwater Revival', bpb: 4, bpm: 116,
    r: [{ label: 'Original', p: 'D-DU-UDU', desc: 'Durchgehender Rock-Folk-Schlag' }, { label: 'Leichter', p: 'D-D-D-D-' }] },
  { t: 'Brown Eyed Girl', a: 'Van Morrison', bpb: 4, bpm: 150,
    r: [{ label: 'Original', p: 'D-DU-UDU', desc: 'Flott und fröhlich' }, { label: 'Leichter', p: 'D-D-D-D-' }] },
  { t: 'Zombie', a: 'The Cranberries', bpb: 4, bpm: 84,
    r: [{ label: 'Original', p: 'D-DU-UDU', parts: { Refrain: 'DDDDDDDD' }, desc: 'Strophe mit Pop-Muster, im Refrain treibende Achtel-Abschläge wie die verzerrte Gitarre' }, { label: 'Leichter', p: 'D-D-D-D-' }] },
  { t: 'Perfect', a: 'Ed Sheeran', bpb: 3, bpm: 95,
    r: [{ label: 'Original', p: 'D-DUDU', desc: 'Im 6/8-Gefühl: ab, ab-auf-ab-auf, schön wiegend' }, { label: 'Leichter', p: 'D-D-D-' }] },
  { t: 'Hallelujah', a: 'Leonard Cohen', bpb: 3, bpm: 86,
    r: [{ label: 'Original-Gefühl', p: 'D-DUDU', desc: 'Wiegender 6/8-Takt. In der bekannten Version von Jeff Buckley wird gezupft.' }, { label: 'Leichter', p: 'D-D-D-' }] },
  { t: 'Wish You Were Here', a: 'Pink Floyd', bpb: 4, bpm: 60,
    r: [{ label: 'Original-Gefühl', p: 'D-DU-UDU', desc: 'Locker aus dem Handgelenk, im Original noch dichter gespielt' }, { label: 'Leichter', p: 'D-D-D-D-' }] },
  { t: 'House of the Rising Sun', al: ['The House of the Rising Sun'], a: 'The Animals', bpb: 3,
    r: [{ label: 'Original-Gefühl', p: 'B-DUDU', desc: 'Im Original von 1964 wird gezupft (Basston, dann die Saiten hoch und runter). Geschlagen kommt dieses Muster am nächsten.' }, { label: 'Leichter', p: 'D-D-D-' }] },
  { t: 'Chasing Cars', a: 'Snow Patrol', bpb: 4, bpm: 104,
    r: [{ label: 'Original', p: 'DDDDDDDD', desc: 'Gleichmäßige Achtel-Abschläge, leise und leicht abgedämpft' }, { label: 'Leichter', p: 'D-D-D-D-' }] },
];

/* Muster und Tempo der eingebauten Lieder ohne Text gelten auch, wenn man so ein Lied selbst einfügt */
(function () {
  const has = t => KNOWN_RHYTHMS.some(e => [e.t].concat(e.al || []).some(x => x.toLowerCase() === t.toLowerCase()));
  (window.SONGS || []).forEach(s => { if (s.noText && !has(s.title)) KNOWN_RHYTHMS.push({ t: s.title, a: s.artist, bpb: s.bpb, bpm: s.bpm, r: s.rhythms }); });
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
  return { find, norm };
})();
