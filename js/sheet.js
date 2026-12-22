/* Chord-Sheets: Akkorde über dem Text, Import (Ultimate-Guitar-Stil, ChordPro), Transponieren,
   Capo-Varianten, Vereinfachen, Schwierigkeit. */
window.Sheet = (function () {
  const QUAL_RE = /^(m(?!aj)|min|maj|M|dim|aug|\+|°|ø|sus)?(\d{1,2})?((?:sus[24]?|add\d{1,2}|b5|#5|b9|#9|#11|b13|maj\d{0,2}))*$/;

  /* Eingabe-Akkord (auch deutsch: H, Fis, Es, B) → interner Name (international, # / b). null = kein Akkord. */
  function normalize(tok, german = Music.german) {
    tok = tok.replace(/[()]/g, '');
    let bass = '';
    const slash = tok.indexOf('/');
    if (slash > 0) {
      const b = normRoot(tok.slice(slash + 1), german, true);
      if (!b) return null;
      bass = '/' + b.root;
      tok = tok.slice(0, slash);
    }
    const r = normRoot(tok, german, false);
    if (!r) return null;
    let q = r.rest;
    q = q.replace(/^min/, 'm').replace(/^M7$/, 'maj7').replace(/^M$/, '').replace(/^maj$/, '')
      .replace(/^°/, 'dim').replace(/^\+/, 'aug').replace(/^ø7?/, 'm7b5').replace(/^sus$/, 'sus4')
      .replace(/^2$/, 'sus2').replace(/^4$/, 'sus4').replace(/add2/, 'add9');
    return r.root + q + bass;
  }
  // Grundton finden; probiert die Vorzeichen-Varianten so, dass der Rest ein gültiger Akkordtyp ist
  function normRoot(tok, german, bassOnly) {
    const root0 = tok[0];
    if (!root0 || !/[A-H]/.test(root0)) return null;
    for (const acc0 of ['is', 'es', '#', 'b', 's', '']) {
      if (!tok.startsWith(root0 + acc0, 0) || (acc0 && tok.slice(1, 1 + acc0.length) !== acc0)) continue;
      if (acc0 === 's' && !/[AE]/.test(root0)) continue;
      const rest = tok.slice(1 + acc0.length);
      if (bassOnly ? rest !== '' : !QUAL_RE.test(rest)) continue;
      let root = root0, acc = acc0;
      if (acc === 'is') acc = '#';
      if (acc === 'es' || acc === 's') acc = 'b';
      if (root === 'H') root = 'B';
      else if (root === 'B' && !acc && german) acc = 'b';
      return { root: root + acc, rest };
    }
    return null;
  }
  const isChord = t => !!normalize(t);

  const NOISE = /^(\|+|-+|\/+|x\d+|\(x\d+\)|\d+x|N\.?C\.?|\*+|%|:|\.{2,}|\(|\))$/i;
  function chordLineInfo0(line, isChord) {
    const toks = line.trim().split(/\s+/).filter(Boolean);
    if (!toks.length) return null;
    const real = toks.filter(t => !NOISE.test(t));
    if (!real.length) return null;
    const good = real.filter(isChord);
    if (good.length === 0 || good.length / real.length < 0.6) return null;
    return { good, bad: real.filter(t => !isChord(t)) };
  }
  // Akkordzeile → [{c, pos}] mit Spaltenposition
  function chordsWithPos0(line, normalize) {
    const out = [];
    const re = /\S+/g;
    let m;
    while ((m = re.exec(line))) {
      if (NOISE.test(m[0])) continue;
      // "C|G" oder "C-G" als zwei Akkorde
      const parts = m[0].split(/[|]/).filter(Boolean);
      let off = 0;
      parts.forEach(p => { const n = normalize(p); if (n) out.push({ c: n, pos: m.index + off }); off += p.length + 1; });
    }
    return out;
  }
  const TAB_RE = /^\s*[eEBGDAbgdaHh]?\s*[|:]?[-0-9hpbrx\/\\~|*().^ ]{6,}\|?\s*$/;
  /* Tab-Zeile: Saitenname oder Taktstrich vorn, überwiegend Striche. Auch mit Spieltechniken (12b14~, 5s7, <12>, x),
     zweistelligen Saitennamen (Eb|) und Wiederholung am Ende (| x2). */
  function isTabLine(l) {
    if (!/[|]/.test(l) || isTabNote(l)) return false;
    l = Tabs.cutTail(l);
    if (TAB_RE.test(l) && /-{3,}/.test(l)) return true;
    const m = /^\s*([A-Ha-h][#b♭♯]?)? ?[|:]/.exec(l);
    if (!m || (!m[1] && !/[-–]{2,}/.test(l))) return false;
    const body = l.slice(m[0].length).replace(/[\s|]/g, '');
    const dashes = (body.match(/[-–]/g) || []).length;
    return dashes >= 3 && dashes / body.length >= 0.4 && !/[A-Za-z]{4,}/.test(body);
  }
  /* Hinweiszeile direkt an einer Tab: "PM----|", "let ring", Zählzeiten "1 & 2 & 3 & 4 &" */
  function isTabNote(l) {
    return /^\s*P\.?M\.?(?![a-z])[\s\-–.|PM]*$/i.test(l) || /^\s*let ring[\s\-–.|]*$/i.test(l) || (/^[\s\d&+uea.|]+$/.test(l) && /1\s*(?:e\s*)?[&+u]/.test(l));
  }
  /* Wiederholung: "x2", "(2x)", "2 x spielen" am Ende einer Tab oder in einer eigenen Zeile → 2 (sonst 1) */
  function repeatOf(str) {
    const m = /(?:^|[\s|(\[])(?:[x×]\s?(\d{1,2})|(\d{1,2})\s?[x×])(?=$|[\s|)\].!,])/i.exec(str || '');
    return m ? Math.max(1, Math.min(8, +(m[1] || m[2]))) : 1;
  }
  const isRepeatLine = l => !!l && l.trim().length <= 24 && repeatOf(l) > 1 && /^[\s([]*(?:play|spiele?n?|repeat|wdh\.?|wiederholen)?[\s:]*(?:[x×]\s?\d{1,2}|\d{1,2}\s?[x×])[\s)\].!]*(?:spielen|wiederholen|times|mal)?[\s)\].!]*$/i.test(l);

  /* Text → Lied-Objekt {title, artist, capo, tuning, sections:[{name, lines:[{lyric, chords:[{c,pos}]}|{tab}]}]} */
  /* Deutsche Akkordnamen (H, Fis, Es …) im Text? Sonst gilt B als englisches B (= H). */
  function looksGerman(text) {
    return /(^|[\s\[(|])(H(?:m|7|maj7?|sus[24]?|dim|add9|6)?|[CDFGA]is(?:m|7)?|[EA]s(?:m|7)?|[DGCF]es(?:m|7)?)(?=$|[\s\])/|])/m.test(text);
  }
  function parse(text) {
    const german = looksGerman(text);
    const isChord = t => !!normalize(t, german);
    const normalize0 = normalize;
    // eslint-disable-next-line no-shadow
    const normalizeG = t => normalize0(t, german);
    const rows = [], srcRow = [];   // srcRow: Zeile im eingegebenen Text (für „Tab-Teil einfügen“)
    // "Capo: 2 · Tuning: E A D G B E · Key: Am" → einzelne Angaben
    const META = /^(?:capo|kapo|kapodaster|tuning|stimmung|key|tonart|difficulty|schwierigkeit|tempo|bpm|time|takt)\b/i;
    text.replace(/\r/g, '').replace(/\t/g, '    ').split('\n').forEach((l, ln) => {
      const parts = META.test(l.trim()) ? l.split(/\s+[·•|–—-]\s+|\s{3,}/) : [l];
      if (parts.length > 1 && parts.every(x => META.test(x.trim()))) rows.push(...parts.map(x => x.trim())); else rows.push(l);
      while (srcRow.length < rows.length) srcRow.push(ln);
    });
    const song = { capo: 0, tuning: null, sections: [], bad: [], german, strum: null };
    const chordLineInfo = line => chordLineInfo0(line, isChord);
    const chordsWithPos = line => chordsWithPos0(line, normalizeG);
    let sec = null, i = 0;
    const secAt = new Map();
    const newSec = name => { sec = { name, lines: [] }; song.sections.push(sec); secAt.set(sec, srcRow[i]); };
    const bad = new Set();
    for (i = 0; i < rows.length; i++) {
      const raw = rows[i].replace(/\s+$/, '');
      const t = raw.trim();
      if (!t) continue;
      // Metadaten
      let m;
      if (/^(?:capo|kapo)\w*\b.*\b(no|kein|ohne|none)\b/i.test(t)) continue;
      // "Capo: 4th fret", "Capo 2", "Kapodaster im 3. Bund", "Capo: Ist fret" (1 als I gelesen)
      if ((m = /^(?:capo|kapo(?:daster)?)\s*[:\-]?\s*(?:on|im|auf|at|in|am)?\s*(?:the\s+)?(\d{1,2}|[Il|](?=st\b))/i.exec(t))) { song.capo = /\d/.test(m[1]) ? +m[1] : 1; continue; }
      if ((m = /^(?:tuning|stimmung)\s*[:\-]?\s+(.+)$/i.exec(t)) || (m = /^(?:tuning|stimmung)\s*[:\-]\s*(.+)$/i.exec(t))) { song.tuning = guessTuning(m[1]); continue; }
      if (/^(?:key|tonart|difficulty|schwierigkeit|author|autor|level)\s*[:\-]/i.test(t)) continue;
      if ((m = /^(?:time(?: signature)?|takt(?:art)?|\{time)\s*[:\-]?\s*([2346])\s*\/\s*(4|8)\}?$/i.exec(t))) { song.bpb = m[2] === '8' ? (+m[1] === 6 ? 2 : +m[1] === 3 ? 3 : 4) : +m[1]; continue; }
      if ((m = /^(?:[A-Za-zÄÖÜäöü]+\s+)?(\d{2,3})\s*bpm$/i.exec(t))) { song.bpm = +m[1]; continue; }
      // Anschlagmuster: "Strumming: D DU UDU", "Anschlag: ↓ ↓↑ ↑↓↑", "Strum pattern - DDUUDU"
      if ((m = /^(?:strumming(?:\s*pattern)?|strum(?:\s*pattern)?|pattern|rhythm|rhythmus|anschlag(?:smuster)?|schlagmuster|schlagrhythmus)\s*(?:\(([^)]*)\))?\s*[:\-]\s*(.+)$/i.exec(t))) {
        const lbl = (m[1] || '').trim();
        const name = /^(all|alle|main|whole song|ganzes lied)$/i.test(lbl) ? '' : lbl || (sec && sec.name ? sec.name : '');
        song.strum = song.strum || { main: null, parts: {} };
        if (name) song.strum.parts[name] = m[2].trim(); else song.strum.main = m[2].trim();
        continue;
      }
      // Zeile nur aus Pfeilen / D und U mit mindestens einem Aufschlag
      if (/^[DUdu↓↑xX\s\-.|]+$/.test(t) && /[Uu↑]/.test(t) && (t.match(/[DUdu↓↑xX]/g) || []).length >= 3) {
        song.strum = song.strum || { main: null, parts: {} };
        if (sec && sec.name) song.strum.parts[sec.name] = t; else song.strum.main = song.strum.main || t;
        continue;
      }
      if (/^(?:half step down|halbton tiefer)/i.test(t)) { song.tuning = 'half-down'; continue; }
      if ((m = /^(?:title|titel)\s*:\s*(.+)$/i.exec(t)) || (m = /^\{(?:title|t):\s*(.+)\}$/i.exec(t))) { song.title = m[1].trim(); continue; }
      if ((m = /^(?:artist|interpret|künstler)\s*:\s*(.+)$/i.exec(t)) || (m = /^\{(?:artist|subtitle|st):\s*(.+)\}$/i.exec(t))) { song.artist = m[1].trim(); continue; }
      if ((m = /^\{(?:capo):\s*(\d+)\}$/i.exec(t))) { song.capo = +m[1]; continue; }
      if ((m = /^\{(?:tempo):\s*(\d+)\}$/i.exec(t))) { song.bpm = +m[1]; continue; }
      if ((m = /^(?:tempo|bpm)\s*[:\-]?\s*(\d{2,3})/i.exec(t))) { song.bpm = +m[1]; continue; }
      if ((m = /^\{(?:start_of_|so)(\w+)(?::\s*(.+))?\}$/i.exec(t))) { newSec(m[2] || sectionName(m[1])); continue; }
      if (/^\{(?:end_of_|eo)\w+\}$/i.test(t) || /^\{.*\}$/.test(t)) continue;
      // Abschnitts-Überschrift: [Verse 1], [Chorus], Refrain:, Strophe 2:
      if ((m = /^\[([^\]]{1,40})\]$/.exec(t)) && !isChord(m[1])) { newSec(sectionName(m[1])); continue; }
      if ((m = /^((?:verse|strophe|chorus|refrain|bridge|intro|outro|pre-?chorus|interlude|solo|instrumental|zwischenspiel|vers)\s*\d*)\s*:?\s*$/i.exec(t))) { newSec(sectionName(m[1])); continue; }
      if (!sec) newSec('');
      // Tab-Block (Hinweiszeilen wie "PM---" direkt darüber oder darunter gehören dazu)
      const rowAt = k => rows[k] === undefined ? '' : rows[k].replace(/\s+$/, '');
      if (isTabLine(raw) || (isTabNote(raw) && isTabLine(rowAt(i + 1)))) {
        const block = [raw];
        let n = isTabLine(raw) ? 1 : 0;
        while (i + 1 < rows.length) {
          const nx = rowAt(i + 1);
          if (isTabLine(nx) || (nx.trim() && n % 6 !== 0 && !isTabNote(nx) && /[-|]{4,}/.test(nx))) n++;
          else if (!isTabNote(nx)) break;
          block.push(nx); i++;
        }
        sec.lines.push({ tab: block.join('\n') });
        continue;
      }
      // ChordPro inline: [C]Text [G]mehr
      if (/\[[A-H][^\]]{0,10}\]/.test(raw) && (raw.match(/\[([^\]]+)\]/g) || []).every(x => isChord(x.slice(1, -1)))) {
        const chords = []; let lyric = '';
        raw.split(/(\[[^\]]+\])/).forEach(part => {
          if (/^\[.*\]$/.test(part)) chords.push({ c: normalizeG(part.slice(1, -1)), pos: lyric.length });
          else lyric += part;
        });
        sec.lines.push({ lyric, chords });
        continue;
      }
      const info = chordLineInfo(raw);
      if (info) {
        info.bad.forEach(b => bad.add(b));
        const chords = chordsWithPos(raw);
        const next = rowAt(i + 1);
        // Akkorde direkt über einer Tab: Sie benennen die Griffe der Tab und bekommen beim Mitspielen keine eigene Zeit
        if (isTabLine(next) || (isTabNote(next) && isTabLine(rowAt(i + 2)))) { sec.lines.push({ lyric: '', chords, over: true }); continue; }
        if (!next.trim()) {
          let j = i + 1;
          while (j < rows.length && !rows[j].trim()) j++;
          if (isTabLine(rowAt(j))) { sec.lines.push({ lyric: '', chords, over: false }); continue; }
        }
        if (next.trim() && !chordLineInfo(next) && !isTabLine(next) && !/^\[.*\]$/.test(next.trim()) && !/^\{.*\}$/.test(next.trim())) {
          sec.lines.push({ lyric: next, chords });
          i++;
        } else sec.lines.push({ lyric: '', chords });
        continue;
      }
      sec.lines.push({ lyric: raw, chords: [] });
    }
    // Einrückung gemeinsam entfernen, damit Akkorde über dem Text bleiben
    song.sections.forEach(s => s.lines.forEach(l => {
      if (l.tab || !l.lyric) return;
      const ind = Math.min(l.lyric.search(/\S/), ...l.chords.map(c => c.pos));
      if (ind > 0) {
        l.lyric = l.lyric.slice(ind); l.chords.forEach(c => c.pos -= ind);
        if (!l.chords.length) l.ind = ind;   // Text unter einer Tab: Spalte merken, dort steht der passende Ton
      }
    }));
    song.sections = song.sections.filter(s => s.lines.length);
    song.bad = [...bad];
    song.secRows = song.sections.map(x => secAt.get(x));
    return song;
  }
  function sectionName(n) {
    const map = { verse: 'Strophe', chorus: 'Refrain', bridge: 'Bridge', intro: 'Intro', outro: 'Outro', 'pre-chorus': 'Pre-Chorus', prechorus: 'Pre-Chorus', interlude: 'Zwischenspiel', solo: 'Solo', instrumental: 'Instrumental', tab: 'Tab', vers: 'Strophe' };
    const m = /^([a-zA-ZäöüÄÖÜ\- ]+?)\s*(\d*)$/.exec(n.trim());
    if (!m) return n.trim();
    const k = m[1].toLowerCase().trim();
    return (map[k] || m[1].trim().replace(/^\w/, c => c.toUpperCase())) + (m[2] ? ' ' + m[2] : '');
  }
  function guessTuning(s) {
    const t = s.toLowerCase().replace(/\s+/g, ' ').trim();
    // auch zusammengeschrieben (Texterkennung): "DADGBE", "Eb Ab Db Gb Bb Eb"
    const c = t.replace(/♭/g, 'b').replace(/[^a-z#]/g, '').replace(/h/g, 'b');
    const compact = { 'ebabdbgbbbeb': 'half-down', 'd#g#c#f#a#d#': 'half-down', dadgbe: 'drop-d', dgcfad: 'whole-down', cgcfad: 'drop-c', 'c#g#c#f#a#d#': 'drop-cs',
      dgdgbd: 'open-g', 'dadf#ad': 'open-d', 'ebeg#be': 'open-e', cgcgce: 'open-c', dadgad: 'dadgad' };
    if (compact[c]) return compact[c];
    if (/half|halbton|eb ab|e♭|d# g#/.test(t)) return 'half-down';
    if (/drop ?d|d a d g b e|d a d g h e/.test(t)) return 'drop-d';
    if (/whole|ganzton|d g c f a d/.test(t)) return 'whole-down';
    if (/open ?g/.test(t)) return 'open-g';
    if (/open ?d/.test(t)) return 'open-d';
    if (/dadgad/.test(t)) return 'dadgad';
    return null;
  }

  /* Bisheriges Lied-Format (Takte pro Zeile) → Chord-Sheet-Format */
  function fromBars(song) {
    // Zeilen mit "sec" beginnen einen neuen Abschnitt (z. B. Refrain)
    const secs = [];
    song.lines.forEach(ln => {
      if (ln.sec !== undefined || !secs.length) secs.push({ name: ln.sec || '', lines: [] });
      secs[secs.length - 1].lines.push(barLine(song, ln));
    });
    return secs;
  }
  function barLine(song, ln) {
    {
      const bars = [];
      ln.c.split(/\s+/).forEach(tok => {
        const parts = tok.split('|');
        parts.forEach(c => bars.push({ c, beats: song.bpb / parts.length }));
      });
      const merged = [];
      bars.forEach(b => { const last = merged[merged.length - 1]; if (last && last.c === b.c) last.beats += b.beats; else merged.push(Object.assign({}, b)); });
      // Optional: Positionen im Text mit [Akkord]-Markern (Reihenfolge wie die zusammengefassten Takte)
      if (ln.l.includes('[')) {
        const pos = [];
        let lyric = '', last = 0, mm;
        const re = /\[([^\]]+)\]/g;
        while ((mm = re.exec(ln.l))) { lyric += ln.l.slice(last, mm.index); pos.push(lyric.length); last = mm.index + mm[0].length; }
        lyric += ln.l.slice(last);
        if (pos.length === merged.length) return { lyric, chords: merged.map((b, k) => ({ c: b.c, pos: pos[k], beats: b.beats })) };
        ln = Object.assign({}, ln, { l: lyric });
      }
      return { lyric: ln.l, chords: placeChords(ln.l, merged) };
    }
  }
  /* Akkorde [{c, beats}] nach ihrer Dauer über eine Textzeile verteilen → [{c, pos, beats}] */
  function placeChords(lyric, list) {
    const total = list.reduce((a, b) => a + b.beats, 0);
    const L = Math.max(lyric.length, list.length * 6);
    let acc = 0;
    const chords = list.map(b => { const pos = Math.round(L * acc / total); acc += b.beats; return { c: b.c, pos, beats: b.beats }; });
    // Position auf Wortanfang schieben
    chords.forEach(ch => { if (ch.pos > 0 && ch.pos < lyric.length) { const sp = lyric.lastIndexOf(' ', ch.pos); if (sp >= 0 && ch.pos - sp < 6) ch.pos = sp + 1; } });
    for (let k = 1; k < chords.length; k++) if (chords[k].pos <= chords[k - 1].pos) chords[k].pos = chords[k - 1].pos + 1;
    return chords;
  }
  function rawSections(song) {
    if (song.sections) return song.sections;
    if (!song._sections) song._sections = fromBars(song);
    return song._sections;
  }
  /* Abschnitte des Liedes. Geladene Songtexte (js/lyrics.js) werden nur für die Anzeige eingeblendet,
     das gespeicherte Lied bleibt, wie es ist. */
  const overlay = new WeakMap();
  function setOverlay(song, sections) { if (sections) overlay.set(song, sections); else overlay.delete(song); }
  function sectionsOf(song) { return overlay.get(song) || rawSections(song); }

  /* Transponieren */
  function transpose(name, n, preferFlat) {
    if (!n) return name;
    const m = /^([A-G])(#|b)?([^/]*)(?:\/([A-G])(#|b)?)?$/.exec(name);
    if (!m) return name;
    const sh = (r, a) => {
      let pc = Music.SHARP.indexOf(r) + (a === '#' ? 1 : a === 'b' ? -1 : 0);
      pc = ((pc + n) % 12 + 12) % 12;
      return (preferFlat ? Music.FLAT : Music.SHARP)[pc];
    };
    return sh(m[1], m[2]) + m[3] + (m[4] ? '/' + sh(m[4], m[5]) : '');
  }
  function usesFlats(chords) {
    let f = 0, s = 0;
    chords.forEach(c => { if (/^[A-G]b/.test(c)) f++; if (/^[A-G]#/.test(c)) s++; });
    return f > s;
  }
  function keyPrefersFlat(chord) {
    const p = Music.parseChord(chord);
    if (!p) return false;
    const minor = /^m(?!aj)/.test(p.type);
    return minor ? [0, 2, 5, 7, 10, 3].includes(p.root) : [1, 3, 5, 8, 10].includes(p.root);
  }

  /* Schwierigkeit eines Griffs (1 = leicht offen, 4 = schwer) */
  function difficulty(name) {
    const c = CHORDS[name];
    if (c) return c.barre ? 3 : c.level === 1 ? 1 : 1.4;
    const g = getChord(name);
    if (g && !g.approx) return g.barre ? 3.5 : 2.5;
    return 4;
  }
  /* Vereinfachen: Zusätze weglassen, schwere Griffe durch leichte Varianten ersetzen */
  const EASY_SUBS = { 'F': 'Fmaj7', 'Bm': 'Bm7', 'B': 'B7', 'F#m': 'F#m', 'Fm': 'Fm', 'Bb': 'Bb', 'Gm': 'Gm', 'Cm': 'Cm', 'C#m': 'C#m' };
  function simplify(name) {
    const c0 = CHORDS[name];
    if (c0 && !c0.barre) return name;
    const m = /^([A-G](?:#|b)?)([^/]*)/.exec(name);
    if (!m) return name;
    const root = m[1], q = m[2];
    const base = root + q;
    if (CHORDS[base] && !CHORDS[base].barre) return base;
    let red;
    if (/^m(?!aj)/.test(q) || /^dim/.test(q)) red = (CHORDS[root + 'm7'] && /^m7/.test(q) && !CHORDS[root + 'm7'].barre) ? root + 'm7' : root + 'm';
    else if (/^7|^9|^13|^11/.test(q) && CHORDS[root + '7'] && !CHORDS[root + '7'].barre) red = root + '7';
    else red = root;
    if (q === '5') red = CHORDS[root + '5'] ? root + '5' : root;
    return EASY_SUBS[red] || red;
  }

  /* Akkorde im Lied mit Häufigkeit */
  function chordCounts(song) {
    const counts = {};
    sectionsOf(song).forEach(s => s.lines.forEach(l => (l.chords || []).forEach(ch => { counts[ch.c] = (counts[ch.c] || 0) + 1; })));
    return counts;
  }
  /* Variante: {capo, transpose, simple} → Funktion Originalakkord → angezeigter Griff */
  function mapper(song, v) {
    const counts = chordCounts(song);
    const orig = Object.keys(counts);
    const shift = (song.capo || 0) + (v.transpose || 0) - (v.capo || 0);
    const first = orig[0] ? transpose(orig[0], (song.capo || 0) + (v.transpose || 0) - (v.capo || 0)) : null;
    const flat = usesFlats(orig) && shift === 0 ? true : first ? keyPrefersFlat(first) : false;
    const cache = {};
    return c => {
      if (c in cache) return cache[c];
      let r = transpose(c, shift, flat);
      if (v.simple) r = simplify(r);
      return (cache[c] = r);
    };
  }
  function variantScore(song, v) {
    const counts = chordCounts(song);
    const map = mapper(song, v);
    let sc = 0, n = 0;
    Object.entries(counts).forEach(([c, k]) => { sc += difficulty(map(c)) * k; n += k; });
    return n ? sc / n + (v.capo || 0) * 0.04 : 0;
  }
  /* Leichteste Capo-Position (0–7) */
  function bestCapo(song, simple, transposeBy = 0) {
    let best = { capo: 0, score: 1e9 };
    for (let capo = 0; capo <= 7; capo++) {
      const s = variantScore(song, { capo, simple, transpose: transposeBy });
      if (s < best.score - 1e-9) best = { capo, score: s };
    }
    return best;
  }
  function soundingKey(song, v) {
    const counts = chordCounts(song);
    const first = song.key || Object.keys(counts)[0];
    if (!first) return '';
    const k = transpose(first, (song.capo || 0) + (v.transpose || 0), keyPrefersFlat(transpose(first, (song.capo || 0) + (v.transpose || 0), false)));
    const m = /^([A-G](?:#|b)?)(.*?)(?:\/.*)?$/.exec(k);
    return m ? m[1] + (/^m(?!aj)/.test(m[2]) ? 'm' : '') : k;
  }

  /* Zeile mit Akkorden über dem Text als HTML. map = Akkord-Abbildung, lineId für Hervorhebung */
  function lineHtml(line, map, lineId) {
    const esc = UI.esc;
    if (line.tab) return `<pre class="tabblock">${esc(line.tab)}</pre>`;
    const chords = (line.chords || []).slice().sort((a, b) => a.pos - b.pos);
    const lyric = line.lyric || '';
    if (!chords.length) return lyric.trim() ? `<div class="sl lyr">${esc(lyric)}</div>` : '';
    const chordTag = (ch, k) => `<b class="cc" data-l="${lineId}" data-k="${k}">${esc(Music.displayChord(map(ch.c)))}</b>`;
    if (!lyric.trim()) return `<div class="sl only">${chords.map((ch, k) => chordTag(ch, k)).join('')}</div>`;
    // Text in Wörter teilen, Akkorde dem Wort zuordnen, in dem sie beginnen
    const words = [];
    const re = /\S+\s*|\s+/g;
    let m;
    while ((m = re.exec(lyric))) words.push({ text: m[0], start: m.index, end: m.index + m[0].length, ch: [] });
    chords.forEach((ch, k) => {
      let w = words.find(w => ch.pos >= w.start && ch.pos < w.end);
      if (!w) { w = { text: ' ', start: lyric.length, end: lyric.length + 1, ch: [] }; words.push(w); }
      w.ch.push({ ch, k });
    });
    return `<div class="sl">${words.map(w => `<span class="w"><span class="c">${w.ch.map(x => chordTag(x.ch, x.k)).join('') || '&nbsp;'}</span><span class="t">${esc(w.text)}</span></span>`).join('')}</div>`;
  }

  /* Zeilen eines Abschnitts als [{html, li}]. Akkordnamen direkt über einer Tab stehen mit im Tab-Kasten,
     genau über der Stelle, an der sie gelten. */
  function sectionHtml(sec, map, si) {
    const out = [];
    sec.lines.forEach((l, li) => {
      const nx = sec.lines[li + 1], pv = sec.lines[li - 1];
      if (isOver(l, nx)) return;
      let html = lineHtml(l, map, si + '-' + li);
      if (l.tab && pv && isOver(pv, l)) {
        let row = '', len = 0;
        pv.chords.slice().sort((a, b) => a.pos - b.pos).forEach((ch, k) => {
          const name = Music.displayChord(map(ch.c)), gap = Math.max(len ? 1 : 0, ch.pos - len);
          row += ' '.repeat(gap) + `<b class="cc" data-l="${si}-${li - 1}" data-k="${k}">${UI.esc(name)}</b>`;
          len += gap + name.length;
        });
        html = `<pre class="tabblock">${row}\n${UI.esc(l.tab)}</pre>`;
      }
      out.push({ html, li });
    });
    return out;
  }
  // Zeile nur mit Akkorden, direkt darunter eine Tab (nach einer Leerzeile sind es eigene Akkorde: over = false)
  const isOver = (l, nx) => !!(l && !l.tab && l.chords && l.chords.length && !(l.lyric || '').trim() && l.over !== false && nx && nx.tab);

  /* Tab-Teile eines Liedes: aufeinanderfolgende Tab-Zeilen eines Abschnitts gehören zusammen
     (dazwischen dürfen Akkordnamen über der Tab, reiner Text und "x2" stehen, die brauchen keine eigene Zeit).
     Ergebnis: [{n, si, sec, first, last, rows: [{i, li, tab, rep, over}], ascii}], i = Zeile im ganzen Lied, li = Zeile im Abschnitt. */
  function tabGroups(song) {
    const out = [];
    let i0 = 0;
    sectionsOf(song).forEach((s, si) => {
      const L = s.lines;
      const plain = l => !l.tab && !(l.chords && l.chords.length);
      const over = li => isOver(L[li], L[li + 1]);
      let g = null;
      L.forEach((l, li) => {
        if (l.tab) {
          const ov = over(li - 1) ? li - 1 : -1;
          if (!g) { g = { n: 0, si, sec: s.name, first: i0 + (ov >= 0 ? ov : li), rows: [] }; out.push(g); }
          const tail = l.tab.split('\n').map(r => r.slice(r.lastIndexOf('|') + 1)).find(t => repeatOf(t) > 1);
          g.rows.push({ i: i0 + li, li, tab: l.tab, rep: repeatOf(tail), over: ov >= 0 ? L[ov].chords : null });
          g.last = i0 + li;
        } else if (g && !over(li)) {
          if (!plain(l)) g = null;
          else if (isRepeatLine(l.lyric) && g.last === i0 + li - 1) { g.rows[g.rows.length - 1].rep = repeatOf(l.lyric); g.last = i0 + li; }
        }
      });
      i0 += L.length;
    });
    const ok = out.filter(g => { g.ascii = g.rows.map(r => r.tab).join('\n\n'); return Tabs.parseAscii(g.ascii).events.length; });
    ok.forEach((g, n) => { g.n = n; });
    return ok;
  }

  /* Zeitleiste fürs Mitspielen: [{chord, start, beats, li, k, sec, si}] und, mit opt.tabs, dazwischen Tab-Teile
     [{tab: true, n, start, beats, notes: [{start, dur, notes}], bars, rows: [{start, li}], labels: [{x, chord}]}].
     opt: { tabs, bpb, shift (Halbtöne, um die die Bünde wandern), step: n => Notenwert oder 0 = automatisch } */
  function timeline(song, map, beatsPerChord, opt = {}) {
    const ev = [], flat = [];
    let beat = 0;
    sectionsOf(song).forEach((s, si) => s.lines.forEach(l => { flat.push({ line: l, sec: s.name, si }); }));
    const starts = new Map((opt.tabs ? tabGroups(song) : []).map(g => [g.first, g]));
    for (let i = 0; i < flat.length; i++) {
      const f = flat[i], g = starts.get(i);
      if (g) {
        const reps = g.rows.flatMap(r => Array(r.rep).fill(r));
        const r = Tabs.forSong(reps.map(x => x.tab).join('\n\n'), { bpb: opt.bpb || 4, step: opt.step ? opt.step(g.n) : 0, shift: opt.shift || 0 });
        // Der Tab-Teil beginnt auf der Eins: den letzten Akkord davor bis zum Taktende halten
        const bpb = opt.bpb || 4, rest = beat % bpb;
        if (rest > 1e-6) { ev[ev.length - 1].beats += bpb - rest; beat += bpb - rest; }
        const rows = [], labels = [];
        r.segs.forEach((sg, b) => {
          const src = reps[sg.block];
          if (!src) return;
          if (!b || r.segs[b - 1].block !== sg.block) rows.push({ start: beat + r.bars[b], li: src.i, block: sg.block });
          const len = (b + 1 < r.bars.length ? r.bars[b + 1] : r.total) - r.bars[b];
          (src.over || []).forEach(ch => {
            if (ch.pos < sg.c0 - 1 && !(sg.firstInBlock && ch.pos < sg.c0)) return;
            if (ch.pos >= sg.c0 + sg.w && !sg.lastInBlock) return;
            // auf ganze Schläge runden; der erste Name im Takt gilt ab der Eins, wenn er in der ersten Hälfte steht
            const at = beat + r.bars[b], last = labels[labels.length - 1];
            let x = Math.max(0, Math.min(len - 0.5, Math.round((ch.pos - sg.c0) / sg.w * len)));
            if (x < len / 2 && !(last && last.x >= at)) x = 0;
            labels.push({ x: at + x, chord: map(ch.c) });
          });
        });
        const lyr = tabLyrics(flat, g, f.si, r, reps, rows, beat);
        ev.push({ tab: true, n: g.n, start: beat, beats: r.total, lyr, li: g.rows[0].i, first: g.first, last: g.last, sec: f.sec, si: f.si, rows, labels,
          notes: r.events.map(e => ({ start: beat + e.start, dur: e.dur, notes: e.notes })), bars: r.grid.map(b => beat + b) });
        beat += r.total;
        i = g.last;
        continue;
      }
      (f.line.chords || []).slice().sort((a, b) => a.pos - b.pos).forEach((ch, k) => {
        const beats = ch.beats || beatsPerChord;
        ev.push({ chord: map(ch.c), start: beat, beats, li: i, k, sec: f.sec, si: f.si });
        beat += beats;
      });
    }
    return { events: ev, totalBeats: beat, flat };
  }
  /* Text zu einem Tab-Teil → [{x, b, e, w}] in Schlägen. Geladene Texte haben schon eine Zeit (at),
     Text aus dem Blatt steht unter seiner Tab-Zeile und wird nach Spalten bzw. gleichmäßig verteilt. */
  function tabLyrics(flat, g, si, r, reps, rows, beat) {
    const out = [], seen = new Set();
    const after = li => { const a = []; for (let n = li + 1; flat[n] && flat[n].si === si && !flat[n].line.tab && !(flat[n].line.chords || []).length; n++) if (!isRepeatLine(flat[n].line.lyric) && (flat[n].line.lyric || '').trim()) a.push(flat[n].line); return a; };
    rows.forEach(row => {
      const lines = after(row.li);
      if (!lines.length) return;
      if (lines[0].at !== undefined) {
        if (seen.has(row.li)) return;
        seen.add(row.li);
        lines.forEach(l => { const b = beat + l.at; out.push(...Lyrics.stack([{ text: l.lyric, ind: 0 }], [{ c0: 0, w: 1e6, b, len: l.len }])); });
        return;
      }
      // x2: mehrere Textzeilen auf die Durchgänge verteilen, eine einzelne Zeile gilt für jeden
      const twins = rows.filter(q => q.li === row.li), nth = twins.indexOf(row), per = Math.ceil(lines.length / twins.length);
      const mine = lines.length >= twins.length ? lines.slice(nth * per, (nth + 1) * per) : lines;
      const blk = r.segs.map((sg, b) => ({ block: sg.block, c0: sg.c0, w: sg.w, b: beat + r.bars[b], len: (b + 1 < r.bars.length ? r.bars[b + 1] : r.total) - r.bars[b] })).filter(sg => sg.block === row.block);
      if (blk.length && mine.length) out.push(...Lyrics.stack(mine.map(l => ({ text: l.lyric, ind: l.ind || 0 })), blk));
    });
    return out.sort((a, b) => a.b - b.b);
  }
  /* Ablauf: Teile des Liedes in der Zeitleiste [{from (Index in events), start, beats, name, tab}] */
  function parts(events) {
    const out = [];
    events.forEach((e, i) => {
      const p = out[out.length - 1];
      if (p && p.si === e.si && p.tab === !!e.tab) p.beats += e.beats;
      else out.push({ from: i, start: e.start, beats: e.beats, si: e.si, tab: !!e.tab, name: e.sec || (e.tab ? 'Tab' : 'Akkorde') });
    });
    return out;
  }

  /* Lied als Text (zum Bearbeiten) */
  function toText(song) {
    let out = '';
    if (song.capo) out += `Capo ${song.capo}\n`;
    rawSections(song).forEach(s => {
      if (s.name) out += `\n[${s.name}]\n`;
      s.lines.forEach(l => {
        if (l.tab) { out += l.tab + '\n'; return; }
        if (l.chords && l.chords.length) {
          let row = '';
          l.chords.slice().sort((a, b) => a.pos - b.pos).forEach(ch => {
            const name = Music.displayChord(ch.c);
            if (row.length < ch.pos) row = row.padEnd(ch.pos, ' ');
            else if (row.length) row += ' ';
            row += name;
          });
          out += row + '\n';
        }
        if (l.lyric) out += l.lyric + '\n';
      });
    });
    return out.trim();
  }

  return { normalize, isChord, parse, looksGerman, sectionsOf, rawSections, setOverlay, placeChords, transpose, simplify, difficulty, chordCounts, mapper, bestCapo, variantScore, soundingKey, lineHtml, sectionHtml, isTabLine, isTabNote, isRepeatLine, tabGroups, timeline, parts, toText, sectionName };
})();
