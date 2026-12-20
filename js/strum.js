/* Anschlagmuster (Strumming Patterns): Achtel-Raster. D = Abschlag, U = Aufschlag, x = abgedämpft, - = Pause */
window.Strum = (function () {
  const PATTERNS = [
    { id: 'pop', bpb: 4, p: 'D-DU-UDU', name: 'Pop/Folk-Klassiker', desc: 'Das Muster für hunderte Songs' },
    { id: 'down4', bpb: 4, p: 'D-D-D-D-', name: 'Vier Abschläge', desc: 'Einfach und solide' },
    { id: 'du8', bpb: 4, p: 'DUDUDUDU', name: 'Durchgehend ab-auf', desc: 'Gleichmäßige Achtel' },
    { id: 'rock8', bpb: 4, p: 'DDDDDDDD', name: 'Rock-Achtel', desc: 'Nur Abschläge, treibend' },
    { id: 'ballad', bpb: 4, p: 'D---D-DU', name: 'Ballade', desc: 'Ruhig, viel Raum' },
    { id: 'ballad2', bpb: 4, p: 'D-DU-UD-', name: 'Ballade 2', desc: 'Weich mit Synkope' },
    { id: 'country', bpb: 4, p: 'D-DUD-DU', name: 'Country', desc: 'Federnder Groove' },
    { id: 'chuck', bpb: 4, p: 'D-xU-UxU', name: 'Mit Dämpfer', desc: 'x = Saiten mit der Hand abdämpfen' },
    { id: 'offbeat', bpb: 4, p: '-U-U-U-U', name: 'Offbeat/Reggae', desc: 'Nur auf das „und“' },
    { id: 'waltz', bpb: 3, p: 'D-D-D-', name: 'Walzer', desc: 'Drei Abschläge' },
    { id: 'waltz2', bpb: 3, p: 'D-DUDU', name: 'Walzer mit Aufschlägen', desc: 'Klassisch im 3/4' },
    { id: 'six8', bpb: 3, p: 'D-DUD-', name: '6/8-Gefühl', desc: 'Wiegend' },
    { id: 'march2', bpb: 2, p: 'D-DU', name: 'Zweier', desc: 'Für 2/4-Takt' },
    { id: 'six', bpb: 6, p: 'D-D-DUD-D-DU', name: 'Sechser', desc: 'Für 6/4-Takt' },
  ];
  const COUNTS = { 2: '1+2+', 3: '1+2+3+', 4: '1+2+3+4+', 6: '1+2+3+4+5+6+' };

  function forBpb(bpb) { return PATTERNS.filter(p => p.bpb === bpb); }
  function get(id, bpb) { return PATTERNS.find(p => p.id === id && (!bpb || p.bpb === bpb)) || forBpb(bpb || 4)[0] || PATTERNS[0]; }
  function defaultFor(bpb) { return bpb === 3 ? 'waltz2' : bpb === 2 ? 'march2' : bpb === 6 ? 'six' : 'pop'; }

  const GLYPH = { D: '↓', U: '↑', x: '✕', X: '✕', '-': '' };
  function html(pat, active = -1) {
    const counts = (COUNTS[pat.bpb] || '').split('');
    return `<div class="strum">${pat.p.split('').map((c, i) => `<div class="sc ${c === '-' ? 'rest' : c === 'U' ? 'up' : c === 'x' ? 'mute' : 'down'} ${i === active ? 'on' : ''}" data-i="${i}">
      <span class="g">${GLYPH[c] || ''}</span><span class="n">${counts[i] || ''}</span></div>`).join('')}</div>`;
  }

  /* Muster in Schleife abspielen. getMidis(barIndex) liefert die Töne des Akkords. */
  function player({ pattern, bpm, getMidis, onStep }) {
    const slots = pattern.p.length;
    const clock = AudioEngine.createClock({
      bpm, beatsPerBar: pattern.bpb, subdiv: 2,
      onSchedule: (k, t) => {
        const c = pattern.p[k % slots];
        if (c !== '-') AudioEngine.strumAt(getMidis(Math.floor(k / slots)), c, t, 0.38);
      },
      onBeat: k => onStep && onStep(k % slots, Math.floor(k / slots)),
    });
    return clock.start();
  }

  return { PATTERNS, forBpb, get, defaultFor, html, player };
})();
