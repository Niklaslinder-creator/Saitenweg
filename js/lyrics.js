/* Songtexte zum Mitsingen.
   - Laden: zur Laufzeit aus der freien Textdatenbank LRCLIB (lrclib.net, ohne Anmeldung). Gesendet werden nur Titel und Interpret.
     Der Text wird nur auf dem Gerät gespeichert (Store.s.lyrics[Lied- oder Tab-id]) und gehört nicht zur App.
   - Zeitlich einpassen: Zeitmarken (Sekunden der Aufnahme) → Schläge, von Hand antippbar.
   - Akkord-Lieder ohne Text: Textzeilen auf die Akkordzeilen verteilen (fit), das Lied selbst bleibt unverändert.
   - Tabs mit Text im eingefügten Tab-Text: Silben an die Spalte der Tab setzen (inTab).

   Gespeicherter Text: { src, ref, title, artist, dur, l: [{ t: Sekunden, x: Text, w: [[Zeichen, Sekunden]], n: Abschnitt }],
     off: Verschiebung in Schlägen, tap: { Zeile: Schlag }, at } – x leer = Absatz bzw. Pause. */
window.Lyrics = (function () {
  const API = 'https://lrclib.net/api';
  const esc = s => UI.esc(s);

  /* ---------- Titel vergleichen ---------- */
  const plain = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss');
  const key = s => { const p = plain(s).replace(/&/g, ' and ').replace(/^\s*(?:the|a|an)\s+/, ''); return p.replace(/[^a-z0-9]/g, '') || p.replace(/\s/g, ''); };
  const EXTRA = /\b(?:chords?|tabs?|akkorde?|finger ?(?:picking|style)|zupf\w*|einzelnoten|melodie|riff|intro|solo|live|acoustic|akustik|cover|remaster(?:ed)?|versions?|ver\.? ?\d|capo|kapo|official|video|audio|easy|einfach|lyrics|begleitung|anfang|gitarre|guitar)\b/i;
  function cleanTitle(t) {
    let s = String(t || '').split(' · ')[0];
    s = s.replace(/[([][^)\]]*[)\]]/g, m => (EXTRA.test(m) || /\b(?:feat|ft)\b/i.test(m) ? ' ' : m));
    s = s.replace(/\s+[-–|:]\s+(.+)$/, (m, r) => (EXTRA.test(r) ? '' : m));
    s = s.replace(/\s+(?:guitar |fingerpicking |fingerstyle |easy )?(?:chords?|tabs?|akkorde)\s*$/i, '');
    return s.replace(/\s+/g, ' ').trim();
  }
  const cleanArtist = a => String(a || '').replace(/\s*[([].*$/, '').replace(/\s+(?:feat\.?|ft\.?|featuring)\s.*$/i, '').trim();
  const realArtist = a => !!cleanArtist(a) && !/^(?:übung|eigene tab|eigenes lied|traditional|volkslied|anonym|unbekannt)/i.test(a.trim());

  /* ---------- Suche ---------- */
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function getJson(path, params) {
    for (let n = 0; ; n++) {
      const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 12000);
      let r;
      try { r = await fetch(API + path + '?' + new URLSearchParams(params), { signal: ac.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }); }
      catch (e) { const x = new Error('offline'); x.offline = true; throw x; }
      finally { clearTimeout(tm); }
      if ((r.status === 503 || r.status === 429) && n < 3) { await wait(Math.min(8000, Math.max(1200 * (n + 1), 1000 * (parseFloat(r.headers.get('retry-after')) || 0)))); continue; }
      if (r.status === 404) return null;
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }
  }
  const ODD = /\b(?:live|remix|karaoke|instrumental|cover|tribute|sped ?up|slowed|nightcore|8d|demo|acoustic|unplugged|in the style of|made famous|originally performed|rehearsal|session)\b/i;
  function rank(list, title, artist, dur) {
    const tk = key(cleanTitle(title)), ak = key(cleanArtist(artist)), odd = ODD.test(title);
    const toks = plain(cleanArtist(artist)).split(/[^a-z0-9]+/).filter(x => x.length > 2);
    const out = list.map((r, i) => {
      const rt = key(cleanTitle(r.title)), ra = key(r.artist), rp = plain(r.artist);
      const tOk = rt === tk ? 2 : rt && tk && (rt.startsWith(tk) || tk.startsWith(rt)) ? 1 : 0;
      const aOk = !ak ? 0 : ra === ak ? 2 : ra && (ra.includes(ak) || ak.includes(ra)) ? 1.5 : toks.length && toks.filter(x => rp.includes(x)).length >= toks.length / 2 ? 1 : 0;
      let s = tOk * 3 + aOk * 3 - i * 0.02;
      if (!tOk) s -= rt.includes(tk) ? 3 : 8;
      if (ak && !aOk) s -= 7;
      if (r.lrc) s += 2;
      if (!odd && ODD.test(r.title + ' ' + (r.album || ''))) s -= 3;
      return { r, s, tOk, aOk };
    });
    // Länge: bekannte Aufnahme, sonst die häufigste unter den passenden Treffern (Studiofassung)
    const ds = out.filter(o => o.tOk === 2 && (o.aOk || !ak) && o.r.dur).map(o => o.r.dur).sort((a, b) => a - b);
    const ref = dur || ds[ds.length >> 1] || 0;
    if (ref) out.forEach(o => { const d = Math.abs((o.r.dur || 0) - ref); o.s += dur ? (d <= 2.5 ? 3 : d <= 6 ? 2 : d <= 12 ? 0 : -2) : d <= 3 ? 1.5 : 0; });
    out.sort((a, b) => b.s - a.s);
    const seen = new Set();
    return out.filter(o => { const k = [key(o.r.title), key(o.r.artist), Math.round((o.r.dur || 0) / 3), !!o.r.lrc].join('|'); if (seen.has(k) || o.s < -4) return false; seen.add(k); return true; });
  }
  const found = new Map();   // Treffer dieser Sitzung, damit dieselbe Suche nicht zweimal losgeht
  /* → { state: 'found' | 'choose' | 'none' | 'offline' | 'error', list: [Treffer], best } */
  async function search(title, artist, dur) {
    const t = cleanTitle(title), a = realArtist(artist || '') ? cleanArtist(artist) : '';
    if (!t) return { state: 'none', list: [] };
    const ck = [key(t), key(a), dur || ''].join('|');
    if (found.has(ck)) return found.get(ck);
    try {
      const tries = a ? [{ track_name: t, artist_name: a }, { q: `${t} ${a}` }] : [{ track_name: t }, { q: t }];
      let ranked = [], raw = [];
      for (const p of tries) {
        const res = await getJson('/search', p);
        raw = raw.concat((Array.isArray(res) ? res : []).filter(r => r && !r.instrumental && (r.plainLyrics || r.syncedLyrics))
          .map(r => ({ id: r.id, title: r.trackName || r.name || '', artist: r.artistName || '', album: r.albumName || '', dur: Math.round(r.duration || 0), lrc: r.syncedLyrics || '', plain: r.plainLyrics || '' })));
        ranked = rank(raw, t, a, dur);
        if (ranked.length && ranked[0].tOk && (!a || ranked[0].aOk)) break;
      }
      const list = ranked.slice(0, 12).map(o => o.r), b = ranked[0];
      // Ohne Interpret nur dann selbst entscheiden, wenn es unter diesem Titel praktisch nur einen gibt
      const others = !a && new Set(ranked.filter(o => o.tOk === 2).map(o => key(o.r.artist))).size > 1;
      const res = !b ? { state: 'none', list } : b.tOk && (a ? b.aOk : !others) ? { state: 'found', list, best: b.r } : { state: 'choose', list };
      found.set(ck, res);
      return res;
    } catch (e) { return { state: e.offline ? 'offline' : 'error', list: [] }; }
  }

  /* ---------- Text lesen ---------- */
  const PAUSE = /^[\s♪♫♬~*.\-–—]*$|^\W*(?:instrumental|instrumental break|solo|music|musik)\W*$/i;
  const secs = (m, s, f) => +m * 60 + +s + (f ? +('0.' + f) : 0);
  function parseLrc(text) {
    const out = [];
    let shift = 0;
    String(text || '').replace(/\r/g, '').split('\n').forEach(row => {
      const o = /^\s*\[offset:\s*([+-]?\d+)\s*\]/i.exec(row);
      if (o) { shift = -o[1] / 1000; return; }
      const m = /^\s*((?:\[\d{1,3}:\d{2}(?:[.:]\d{1,3})?\]\s*)+)(.*)$/.exec(row);
      if (!m) return;
      const times = [...m[1].matchAll(/\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g)].map(k => secs(k[1], k[2], k[3]));
      // Zeitmarken pro Wort: <00:12.34>Wort
      let x = '', w = [], last = 0;
      const re = /<(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?>\s*/g;
      let k;
      while ((k = re.exec(m[2]))) { x += m[2].slice(last, k.index); w.push([x.length, secs(k[1], k[2], k[3])]); last = k.index + k[0].length; }
      x = (x + m[2].slice(last)).replace(/\s+$/, '');
      const lead = x.search(/\S|$/);
      x = x.slice(lead);
      w = w.map(([p, t]) => [p - lead, t]).filter(([p]) => p >= 0 && p < x.length);
      times.forEach(t => out.push(w.length > 1 && times.length === 1 ? { t, x, w } : { t, x }));
    });
    out.forEach(l => { l.t = Math.max(0, +(l.t + shift).toFixed(2)); if (PAUSE.test(l.x)) l.x = ''; });
    return out.sort((a, b) => a.t - b.t);
  }
  function parsePlain(text) {
    const out = [];
    String(text || '').replace(/\r/g, '').split('\n').forEach(row => {
      const x = row.trim(), h = /^[[(]([^\])]{2,40})[\])]:?$/.exec(x);
      if (h && /verse|strophe|chorus|refrain|bridge|intro|outro|pre|hook|solo|interlude|part|teil/i.test(h[1])) { out.push({ x: '', n: Sheet.sectionName(h[1].split(':')[0]) }); return; }
      if (PAUSE.test(x)) { if (out.length && out[out.length - 1].x) out.push({ x: '' }); } else out.push({ x });
    });
    while (out.length && !out[out.length - 1].x) out.pop();
    return out;
  }
  const tidy = l => { const o = { x: l.x }; if (l.t !== undefined) o.t = l.t; if (l.w) o.w = l.w; if (l.n) o.n = l.n; return o; };
  /* Treffer der Datenbank → gespeicherter Text. Absätze stehen meist nur im reinen Text, Zeitmarken nur im anderen. */
  function fromRecord(r) {
    let l = r.lrc ? parseLrc(r.lrc) : [];
    const p = parsePlain(r.plain);
    if (l.filter(x => x.x).length < 2) l = p;
    else {
      const a = l.filter(x => x.x), b = p.filter(x => x.x);
      if (a.length === b.length && a.filter((x, i) => key(x.x) === key(b[i].x)).length > a.length * 0.8) {
        const brk = new Map();
        let i = 0;
        p.forEach(x => { if (x.x) i++; else if (i < a.length) brk.set(a[i], x); });
        l = l.flatMap((x, k) => (brk.has(x) && (brk.get(x).n || (k && l[k - 1].x)) ? [{ x: '', n: brk.get(x).n }, x] : [x]));
      }
    }
    return { src: 'lrclib', ref: r.id, title: r.title, artist: r.artist, dur: r.dur || 0, l: l.map(tidy), at: Date.now() };
  }
  /* Selbst eingefügter Text, auch mit Zeitmarken (LRC) */
  function fromText(text) {
    const lrc = parseLrc(text);
    const l = lrc.filter(x => x.x).length > 1 ? lrc : parsePlain(text);
    return l.some(x => x.x) ? { src: 'own', l: l.map(tidy), at: Date.now() } : null;
  }
  const toText = en => en.l.map(l => (l.n ? `[${l.n}]` : l.x)).join('\n').replace(/^\n+/, '');

  /* ---------- Speichern (nur auf dem Gerät) ---------- */
  const all = () => (Store.s.lyrics = Store.s.lyrics || {});
  const get = id => { const e = all()[id]; return e && e.l ? e : null; };
  function set(id, en) { all()[id] = en; Store.save(); }
  function del(id) { delete all()[id]; Store.save(); }
  // „Nichts gefunden“ merken, damit nicht bei jedem Öffnen neu gesucht wird (nach einer Woche wieder)
  const noneFor = id => { const e = all()[id]; return !!(e && e.none && Date.now() - e.at < 7 * 864e5); };
  const markNone = id => set(id, { none: true, at: Date.now() });
  const autoOn = () => Store.s.settings.autoLyrics !== false;

  /* ---------- Zeilen und Zeiten ---------- */
  const syl = w => { const g = (plain(w).match(/[aeiouy]+/g) || []).length; return Math.max(1, g - (g > 1 && /[^aeiou]e\W*$/i.test(w) ? 0.4 : 0)); };
  const wordsOf = x => [...x.matchAll(/\S+/g)].map(m => ({ p: m.index, s: m[0], n: syl(m[0]) }));
  /* Textzeilen ohne Absätze: [{ x, t, w, z: Absatz-Nummer, first: erste Zeile im Absatz, n: Name des Absatzes, end: Ende des Gesangs (s) }] */
  function linesOf(en) {
    const out = [];
    let z = 0, brk = true, name = '';
    en.l.forEach(l => {
      if (!l.x) { if (l.t !== undefined && out.length && out[out.length - 1].end === undefined) out[out.length - 1].end = l.t; brk = true; if (l.n) name = l.n; return; }
      if (brk && out.length) z++;
      out.push({ x: l.x, t: l.t, w: l.w, z, first: brk, n: brk ? name : '' });
      brk = false; name = '';
    });
    // Keine Absätze vorhanden: an langen Pausen teilen (deutlich länger als die Zeilen davor und danach)
    if (z === 0 && out.length > 5 && out.every(l => l.t !== undefined)) {
      const gaps = out.slice(1).map((l, i) => l.t - out[i].t), med = gaps.slice().sort((a, b) => a - b)[gaps.length >> 1];
      out.forEach((l, i) => { const g = gaps[i - 1]; if (i && g > Math.max(6, med * 1.9) && g > 1.4 * Math.max(gaps[i - 2] || 0, gaps[i] || 0)) { z++; l.first = true; } l.z = z; });
    }
    return out;
  }
  const isTimed = en => { const L = en.l.filter(l => l.x); return L.length > 0 && L.every(l => l.t !== undefined); };

  // Wörter einer Zeile über ihre Dauer verteilen (nach Silben)
  function spread(x, b, e) {
    const ws = wordsOf(x), sum = ws.reduce((a, w) => a + w.n, 0) || 1;
    let acc = 0;
    return ws.map(w => { const r = [w.p, b + (e - b) * acc / sum]; acc += w.n; return r; });
  }
  /* Zeilen in Schlägen: [{ x, b (Beginn), e (Ende), w: [[Zeichen, Schlag]], z }]. bpm = Originaltempo, bpb = Schläge pro Takt.
     Angetippte Zeilen (tap) gelten genau; die übrigen werden dazwischen und danach passend gestreckt. */
  function timed(en, { bpm = 90, bpb = 4 } = {}) {
    const L = linesOf(en), has = isTimed(en), spb = bpm / 60;
    let x0 = 0;
    const base = L.map((l, i) => { if (has) return l.t * spb; if (i && l.first) x0 += bpb; const b = x0; x0 += 2 * bpb; return b; });
    const tap = en.tap || {}, T = Object.keys(tap).map(Number).filter(i => i < L.length).sort((a, b) => a - b);
    let B, k = 1;
    if (!T.length) B = base.map(b => b + (en.off || 0));
    else {
      const f = T[0], z = T[T.length - 1];
      if (T.length > 1 && base[z] - base[f] >= 8) {
        // Tempo aus allen angetippten Zeilen (kleinste Quadrate), falls das Originaltempo der Tab nicht genau stimmt
        const mx = T.reduce((a, i) => a + base[i], 0) / T.length, my = T.reduce((a, i) => a + tap[i], 0) / T.length;
        k = Math.max(0.4, Math.min(2.5, T.reduce((a, i) => a + (base[i] - mx) * (tap[i] - my), 0) / T.reduce((a, i) => a + (base[i] - mx) ** 2, 0)));
      }
      B = base.map((b, i) => {
        if (i <= f) return tap[f] + k * (b - base[f]);
        if (i >= z) return tap[z] + k * (b - base[z]);
        let n = 0;
        while (T[n + 1] <= i) n++;
        const p = T[n], q = T[n + 1];
        return tap[p] + (tap[q] - tap[p]) * (b - base[p]) / Math.max(1e-6, base[q] - base[p]);
      });
    }
    for (let i = 1; i < B.length; i++) B[i] = Math.max(B[i], B[i - 1] + 0.25);
    return L.map((l, i) => {
      const b = B[i], est = wordsOf(l.x).reduce((a, w) => a + w.n, 0) * 0.3 * spb;
      const gap = (i + 1 < L.length ? B[i + 1] : b + est * 1.5) - b;
      let e = b + Math.min(gap, Math.max(est * 0.8, Math.min(gap * 0.82, est * 1.7)));
      if (l.end !== undefined && !T.length) e = Math.min(e, b + (l.end - l.t) * spb);
      const w = l.w ? l.w.map(([p, t]) => [p, b + (t - l.t) * spb * k]) : spread(l.x, b, e);
      return { x: l.x, b, e: Math.max(e, b + 0.2), w, z: l.z };
    });
  }

  /* ---------- Text, der in der Tab selbst steht ---------- */
  /* Textzeile unter einer Tab: Jedes Wort bekommt den Schlag der Spalte, über der es steht. Ist der Text nicht ausgerichtet,
     wird er gleichmäßig über die Tab-Zeile verteilt. segs: [{ c0, w: Spalten, b, len: Schläge }] */
  function alignRow(text, ind, segs) {
    const b0 = segs[0].b, z = segs[segs.length - 1], b1 = z.b + z.len, width = z.c0 + z.w - segs[0].c0;
    const x = text.replace(/\s+$/, ''), lead = x.search(/\S/), t = x.slice(lead);
    const aligned = /\S\s{2,}\S/.test(t) || ind + lead >= segs[0].c0 + 3 || t.length > width * 0.6;
    if (!aligned) return { x: t, b: b0, e: b0 + (b1 - b0) * 0.9, w: spread(t, b0, b0 + (b1 - b0) * 0.9) };
    const at = c => { const s = segs.find(q => c < q.c0 + q.w + 1) || z; return Math.min(s.b + s.len, s.b + Math.max(0, (c - s.c0) / s.w) * s.len); };
    // Doppelte Leerzeichen dienen nur der Ausrichtung; „A-   ma-   zing“ ist ein Wort mit einer Stelle je Silbe
    let out = '', w = [];
    wordsOf(t).forEach(q => { out += (out && !/\p{L}-$/u.test(out) ? ' ' : ''); w.push([out.length, at(ind + lead + q.p)]); out += q.s; });
    const last = w[w.length - 1][1];
    return { x: out.replace(/ - /g, '-'), b: w[0][1], e: Math.max(last + 0.5, Math.min(b1, last + 1)), w: / - /.test(out) ? spread(out.replace(/ - /g, '-'), w[0][1], last + 0.5) : w };
  }
  function isTextRow(r) {
    const t = r.trim();
    if ((t.match(/\p{L}/gu) || []).length < 3 || /https?:|www\.|@/.test(t)) return false;
    if (/^\[[^\]]*\]$/.test(t) || /^(?:capo|kapo|tuning|stimmung|key|tonart|tempo|bpm|time|takt|title|titel|artist|interpret|tabbed|author|difficulty|strumming|note|hinweis|play|repeat|wdh|let ring)\b/i.test(t)) return false;
    if (/^(?:verse|strophe|chorus|refrain|bridge|intro|outro|pre-?chorus|interlude|solo|instrumental|zwischenspiel|riff)\s*\d*\s*:?$/i.test(t)) return false;
    if (/^\S{1,3}\s*[=:]\s/.test(t) || Sheet.isTabLine(r) || Sheet.isRepeatLine(t)) return false;
    const toks = t.split(/\s+/);
    return toks.filter(k => Sheet.isChord(k)).length / toks.length < 0.6;
  }
  /* Tab-Text mit Liedtext zwischen den Tab-Zeilen → Zeilen in Schlägen (oder null) */
  function inTab(ascii, r) {
    if (!r.blocks || !r.blocks.length) return null;
    const rows = String(ascii).replace(/\r/g, '').split('\n'), below = [], above = [];
    const near = (from, dir, blk) => {
      const got = [];
      for (let i = from; rows[i] !== undefined && rows[i].trim() && got.length < 3; i += dir) { if (Sheet.isTabLine(rows[i])) break; if (isTextRow(rows[i])) got.push({ blk, row: rows[i] }); }
      return dir < 0 ? got.reverse() : got;
    };
    r.blocks.forEach((b, k) => { below.push(...near(b.to + 1, 1, k)); above.push(...near(b.from - 1, -1, k)); });
    const use = below.length >= above.length ? below : above;
    if (use.length < 2 && r.blocks.length > 2) return null;
    const out = [];
    r.blocks.forEach((b, k) => {
      const segs = r.segs.map((s, i) => {
        const len = (i + 1 < r.bars.length ? r.bars[i + 1] : r.total) - r.bars[i];
        return { block: s.block, c0: s.c0 + (s.grid ? s.grid.phase : r.phase), w: len / r.step * (s.grid ? s.grid.unit : r.unitCols), b: r.bars[i], len };   // Spalte des ersten Tons = Schlag 1
      }).filter(s => s.block === k);
      const mine = use.filter(u => u.blk === k);
      if (segs.length && mine.length) out.push(...stack(mine.map(u => ({ text: u.row, ind: 0 })), segs));
    });
    return out.length ? out : null;
  }
  /* Mehrere Textzeilen unter einer Tab-Zeile: Reicht jede über die ganze Breite, sind es Strophen (dann gilt die erste),
     sonst teilen sie sich die Tab-Zeile der Reihe nach. */
  function stack(list, segs) {
    if (list.length === 1) return [alignRow(list[0].text, list[0].ind, segs)];
    const al = list.map(l => alignRow(l.text, l.ind, segs));
    if (al.every((a, i) => !i || a.b >= al[i - 1].e - 0.5)) return al;
    const b0 = segs[0].b, z = segs[segs.length - 1], per = (z.b + z.len - b0) / list.length;
    return list.map((l, i) => { const x = l.text.trim().replace(/\s+/g, ' '), b = b0 + i * per, e = b + per * 0.9; return { x, b, e, w: spread(x, b, e) }; });
  }

  /* Silben auf die Töne einer Melodie setzen (eingebaute, gemeinfreie Stücke): "Freu-de, schö-ner", "_" = Ton weiter ohne neue Silbe */
  function onNotes(rows, events) {
    let i = 0;
    return rows.map(row => {
      let x = '', w = [], first = null, end = 0;
      row.split(/\s+/).forEach(word => {
        if (word === '_') { if (events[i]) end = events[i].start + events[i].dur; i++; return; }
        if (x) x += ' ';
        word.split('-').forEach(s => {
          const e = events[i++];
          if (!e) { x += s; return; }
          if (first === null) first = e.start;
          w.push([x.length, e.start]); end = e.start + e.dur; x += s;
        });
      });
      return { x, b: first || 0, e: end, w, syl: true };
    });
  }

  // Eingebauter Text mit festen Zeiten: [[Schlag, Text], …]
  function atBeats(rows) {
    return rows.map(([b, x], i) => { const e = b + ((rows[i + 1] ? rows[i + 1][0] : b + 8) - b) * 0.85; return { x, b, e, w: spread(x, b, e) }; });
  }

  /* ---------- Akkord-Lieder: Text auf die Akkordzeilen verteilen ---------- */
  const INST = /^(?:intro|solo|zwischenspiel|interlude|instrumental|break|riff|lead|tab|vorspiel|nachspiel|fill|turnaround)/i;
  const OUTRO = /^(?:outro|ending|ende|coda|schluss)/i, REF = /refrain|chorus|hook/i, BRIDGE = /bridge|middle/i, PRE = /^pre/i;
  const realText = x => (String(x || '').replace(/\([^)]*\)/g, '').match(/\p{L}{2,}/gu) || []).length >= 2;
  /* Braucht das Lied einen Text? (Übungen nicht; Lieder, bei denen der Text schon über den Akkorden steht, auch nicht) */
  function needsText(song) {
    if (!song || song.artist === 'Übung') return false;
    const L = Sheet.rawSections(song).filter(s => !INST.test(s.name || '')).flatMap(s => s.lines).filter(l => l.chords && l.chords.length && !l.over);
    if (!L.length) return !!song.noText;
    return L.filter(l => realText(l.lyric)).length / L.length < 0.35;
  }
  const keyText = x => key(x).slice(0, 60);
  function stanzas(L) {
    const S = [];
    L.forEach((l, i) => { if (!S[l.z]) S[l.z] = { z: l.z, from: i, lines: [], n: '' }; S[l.z].lines.push(l); if (l.n) S[l.z].n = l.n; });
    const st = S.filter(Boolean), cnt = {};
    st.forEach(s => new Set(s.lines.map(l => keyText(l.x))).forEach(k => { cnt[k] = (cnt[k] || 0) + 1; }));
    st.forEach(s => { s.ref = s.n ? REF.test(s.n) : s.lines.filter(l => cnt[keyText(l.x)] > 1).length >= Math.max(1, s.lines.length * 0.5) && st.length > 2; });
    return st;
  }
  // Akkorde einer Zeile [{c, beats}] in k Teile schneiden, möglichst dort, wo ohnehin gewechselt wird
  function cut(chords, k) {
    const total = chords.reduce((a, c) => a + c.beats, 0), edges = [];
    let acc = 0;
    chords.forEach(c => { acc += c.beats; edges.push(acc); });
    const cuts = [];
    for (let m = 1; m < k; m++) {
      const want = total * m / k, near = edges.reduce((a, e) => (Math.abs(e - want) < Math.abs(a - want) ? e : a), 1e9);
      const c = Math.abs(near - want) <= total / k * 0.3 ? near : Math.max(1, Math.round(want));
      if (c < total - 1e-6 && c > (cuts[cuts.length - 1] || 0) + 1e-6) cuts.push(c);
    }
    const out = [[]];
    let pos = 0;
    chords.forEach(c => {
      let left = c.beats;
      while (left > 1e-6) {
        const next = cuts[out.length - 1] === undefined ? Infinity : cuts[out.length - 1], take = Math.min(left, next - pos);
        if (take > 1e-6) out[out.length - 1].push({ c: c.c, beats: take });
        pos += take; left -= take;
        if (pos >= next - 1e-6) out.push([]);
      }
    });
    return out.filter(p => p.length);
  }
  const chordRow = (x, part) => ({ lyric: x, chords: Sheet.placeChords(x, part) });

  /* Zuordnung per dynamischer Programmierung: Textzeilen der Reihe nach auf Akkordzeilen (und Tab-Teile).
     Bewertet werden Zeitmarken, Zeilenlänge, Absätze ↔ Abschnitte, wiederholter Text ↔ Refrain und Teile ohne Gesang. */
  function fit(song, en, { bpm = 90, bpb = 4, bpc = 4, tl }) {
    const L = timed(en, { bpm, bpb }), info = linesOf(en), N = L.length, has = isTimed(en) || en.tap;
    const secsRaw = Sheet.rawSections(song);
    if (!N) return null;
    // Plätze: eine Akkordzeile oder ein ganzer Tab-Teil
    const slots = [], byLi = new Map();
    tl.events.forEach(e => {
      if (e.tab) { slots.push({ tab: e, li: e.last, si: e.si, start: e.start, beats: e.beats }); return; }
      let s = byLi.get(e.li);
      if (!s) { s = { li: e.li, si: e.si, start: e.start, beats: 0, chords: [] }; byLi.set(e.li, s); slots.push(s); }
      s.beats += e.beats; s.chords.push({ c: e.chord, beats: e.beats });
    });
    if (!slots.length) return null;
    slots.forEach((s, j) => { const n = secsRaw[s.si].name || ''; s.inst = INST.test(n) || (s.tab && !n); s.outro = OUTRO.test(n); s.ref = REF.test(n) && !PRE.test(n); s.first = !j || slots[j - 1].si !== s.si; });
    if (slots.every(s => s.inst || s.outro)) slots.forEach(s => { s.inst = s.outro = false; });
    const voc = slots.filter(s => !s.inst && !s.outro), room = voc.reduce((a, s) => a + s.beats, 0);
    const st = stanzas(info), refLine = info.map(l => st.find(s => s.z === l.z).ref);
    // Übliche Länge einer gesungenen Zeile (ohne Zeitmarken: höchstens eine Akkordzeile)
    const midSlot = voc.map(s => s.beats).sort((a, b) => a - b)[voc.length >> 1];
    const gaps = L.slice(1).map((l, i) => l.b - L[i].b).filter((g, i) => info[i + 1].z === info[i].z).sort((a, b) => a - b);
    const typ = Math.max(bpb * 0.75, Math.min(8 * bpb, has && gaps.length ? gaps[gaps.length >> 1] : Math.min(room / N, midSlot)));
    // Nur die Akkordfolge vorhanden (Strophe und Refrain je einmal)? Dann das ganze Lied daraus aufbauen
    const total = slots.reduce((a, s) => a + s.beats, 0);
    if (!voc.some(s => s.tab) && N * typ > 1.5 * room && N > voc.length && (!has || L[N - 1].b > 1.6 * total)) return grow(secsRaw, slots, st, info, L, { typ, bpb, has, bpc });

    const P0 = L.map(l => l.b), tapped = !!en.tap;
    // Angetippte Zeilen gehören fest zu dem Platz, der gerade lief (kurz vor dem Wechsel getippt = schon der nächste)
    const pin = info.map((l, i) => { if (!tapped || en.tap[i] === undefined) return -1; const b = en.tap[i] + 1; let j = 0; while (slots[j + 1] && slots[j + 1].start <= b) j++; return j; });
    function solve(P) {
      // P: erwarteter Beginn jeder Zeile in Schlägen (oder null). from: k + 1 Zeilen auf diesem Platz, -1 = Zeile ausgelassen, -2 = eine Zeile über zwei Plätze
      const M = slots.length, dp = [], from = [], W = 1, CAP = 3;
      const away = (i, b) => Math.abs(P[i] - b) / bpb, late = d => (tapped ? Math.min(10, d) * 1.5 : Math.min(CAP, d) * W);
      for (let j = 0; j <= M; j++) { dp.push(new Float64Array(N + 1).fill(1e9)); from.push(new Int16Array(N + 1)); }
      dp[0][0] = 0;
      const skip = j => { for (let i = 0; i < N; i++) { const c = dp[j][i] + (pin[i] >= 0 ? 40 : j === M && P && P[i] >= total - bpb ? 0.3 : 2.5); if (c < dp[j][i + 1]) { dp[j][i + 1] = c; from[j][i + 1] = -1; } } };
      for (let j = 0; j < M; j++) {
        skip(j);
        const s = slots[j], nx = slots[j + 1], kMax = Math.min(s.tab || s.inst ? 16 : 4, Math.max(1, Math.ceil(s.beats / Math.max(2, typ * 0.5))));
        // Kurze Akkordzeilen: Eine Textzeile kann über zwei davon laufen
        const two = P && nx && !s.tab && !nx.tab && !s.inst && nx.si === s.si && s.beats <= typ * 0.75 && s.beats + nx.beats <= typ * 1.6;
        for (let i = 0; i <= N; i++) {
          if (dp[j][i] >= 1e9) continue;
          if (two && i < N && pin[i] < 0) {
            let c = j * 0.0002 + Math.abs(Math.log2((s.beats + nx.beats) / typ)) * 0.5 + (s.outro ? 0.3 : 0) + (s.first && !info[i].first ? 1 : !s.first && info[i].first ? 0.5 : 0);
            if (!s.outro && refLine[i] !== s.ref) c += 0.6;
            if (P) c += late(away(i, s.start));
            if (dp[j][i] + c < dp[j + 2][i + 1] - 1e-9) { dp[j + 2][i + 1] = dp[j][i] + c; from[j + 2][i + 1] = -2; }
          }
          for (let k = 0; k <= kMax && i + k <= N; k++) {
            let c = 0;
            if (!k) c = s.inst ? 0 : (s.outro ? 0.1 : 1.2 * Math.min(1.5, s.beats / typ)) + (i && i < N && !info[i].first ? 1 : 0);   // Lücke mitten im Absatz vermeiden
            else if (s.inst && P && !tapped) {
              // Gesang in einem Zwischenspiel (Rufe, zweite Refrainhälfte): nur wenn die Zeitmarken dorthin zeigen
              for (let m = 0; m < k; m++) { const p = P[i + m]; c += 1.2 + late(Math.max(0, s.start - 1 - p, p - (s.start + s.beats - 1)) / bpb) * 2; }
            } else {
              c += k * ((s.inst ? 3 : s.outro ? 0.3 : 0) + j * 0.0002) + Math.abs(Math.log2(s.beats / k / typ)) * 0.5 * k;
              if (s.first && !info[i].first) c += 1;
              if (!s.first && info[i].first) c += 0.5;
              for (let m = 0; m < k; m++) {
                if (m && info[i + m].first) c += 1.5;
                if (!s.inst && !s.outro && refLine[i + m] !== s.ref) c += 0.6;
                if (pin[i + m] >= 0) c += pin[i + m] === j ? (s.inst ? -3 : 0) : 25;
                if (P) c += late(away(i + m, s.start + m * s.beats / k));
              }
            }
            if (dp[j][i] + c < dp[j + 1][i + k] - 1e-9) { dp[j + 1][i + k] = dp[j][i] + c; from[j + 1][i + k] = k + 1; }
          }
        }
      }
      skip(M);
      const got = slots.map(() => []);
      let i = N, j = M;
      while (j > 0 || i > 0) {
        const f = from[j][i];
        if (f === -1) { i--; continue; }
        if (f === -2) { j -= 2; i--; got[j].push(i); got[j].two = true; continue; }
        if (!f) break;
        const k = f - 1; j--;
        for (let m = 0; m < k; m++) got[j].push(i - k + m);
        i -= k;
      }
      return { got, cost: dp[M][N], P };
    }
    let got, P = null;
    if (tapped || !has) got = solve(tapped ? P0 : null).got;
    else {
      // Tempo und Anfang der Aufnahme sind nur ungefähr bekannt. Darum von zwei Seiten beginnen (nur Aufbau, nur Zeitmarken),
      // jeweils Tempo und Versatz daraus bestimmen, neu zuordnen und am Ende die stimmigste Lösung nehmen.
      const med = a => a.sort((x, y) => x - y)[a.length >> 1];
      const points = g0 => g0.flatMap((g, j) => (slots[j].inst ? [] : g.map((i, m) => [i, slots[j].start + m * slots[j].beats / g.length])));
      const line = (g0, local) => {
        const pts = points(g0), sl = [];
        if (pts.length < 4) return null;
        for (let a = 0; a < pts.length; a++) for (let b = a + 3; b < pts.length; b += 2) if (P0[pts[b][0]] - P0[pts[a][0]] > 8) sl.push((pts[b][1] - pts[a][1]) / (P0[pts[b][0]] - P0[pts[a][0]]));
        const k = sl.length ? Math.max(0.75, Math.min(1.33, med(sl))) : 1;
        if (!local) { const d = med(pts.map(p => p[1] - k * P0[p[0]])); return P0.map(p => k * p + d); }
        // Versatz nur aus den Nachbarzeilen: Aufnahme und Lied können an einer Stelle verschieden lang sein
        return P0.map((p, i) => { const near = pts.slice().sort((a, b) => Math.abs(a[0] - i) - Math.abs(b[0] - i)).slice(0, 9); return k * p + med(near.map(q => q[1] - k * P0[q[0]])); });
      };
      let best = null;
      [solve(null), solve(P0)].forEach(r => {
        for (let n = 0; n < 5; n++) {
          const Q = line(r.got, n > 2);
          if (!Q) break;
          r = solve(Q);
          if (!best || r.cost < best.cost - 1e-6) best = r;
        }
      });
      best = best || solve(P0);
      got = best.got; P = best.P;
    }
    if (!got.some(g => g.length)) return null;
    const extra = place(slots, got, info);
    // Neue Abschnitte bauen
    let i0 = 0;
    return secsRaw.map((sec, si) => {
      const lines = [];
      let skip = -1;
      sec.lines.forEach((l, li) => {
        const j = slots.findIndex(s => (s.tab ? i0 + li >= s.tab.first && i0 + li <= s.tab.last : s.li === i0 + li));
        const s = slots[j], g = s ? got[j] : [];
        if (s && j === skip) return;
        if (!s || !g.length) lines.push(l);
        else if (s.tab) {
          lines.push(l);
          // Zeilen hinter der Tab-Zeile, in deren Zeit sie fallen
          const rows = s.tab.rows, at = m => m * s.beats / g.length;
          g.forEach((i, m) => { let r = rows[0]; rows.forEach(q => { if (q.start - s.start <= at(m) + 1e-6) r = q; }); if (r.li === i0 + li) lines.push({ lyric: L[i].x, chords: [], at: at(m), len: s.beats / g.length }); });
        } else if (g.two) { lines.push(chordRow(L[g[0]].x, s.chords.concat(slots[j + 1].chords))); skip = j + 1; }
        else if (s.inst && P) {
          // Zwischenspiel in Zeilen teilen und den Gesang dorthin setzen, wo er in der Aufnahme kommt
          const parts = cut(s.chords, Math.max(g.length, Math.round(s.beats / typ))), len = s.beats / parts.length;
          let m = 0;
          parts.forEach((p, q) => {
            const left = parts.length - q, take = m < g.length && (g.length - m >= left || P[g[m]] < s.start + (q + 0.5) * len);
            lines.push(chordRow(take ? L[g[m++]].x : '', p));
          });
          while (m < g.length) lines[lines.length - 1].lyric += ' ' + L[g[m++]].x;
        } else {
          const parts = cut(s.chords, g.length);
          g.forEach((i, m) => { if (parts[m]) lines.push(chordRow(L[i].x, parts[m])); else lines[lines.length - 1].lyric += ' ' + L[i].x; });
        }
        // Text, für den das Lied zu kurz ist: dieselben Akkorde noch einmal
        const last = g.two ? j + 1 : j;
        if (s && !(s.tab && s.tab.last !== i0 + li)) (extra[last] || []).forEach(e => lines.push(chordRow(L[e.i].x, e.chords)));
      });
      i0 += sec.lines.length;
      return { name: sec.name, lines };
    });
  }

  /* Ausgelassene Zeilen doch unterbringen, damit immer der ganze Text zu sehen ist: Ein bis zwei kommen zur Nachbarzeile,
     längere Stücke werden angehängt. Ergänzt got, → { Platz: [{ i: Textzeile, chords }] } */
  function place(slots, got, info) {
    const extra = {}, at = [];
    got.forEach((g, j) => g.forEach(i => { at[i] = j; }));
    // Eine Zeile über zwei Plätze wieder teilen, wenn weiterer Text dazukommt
    const join = (j, run, before) => {
      const g = got[j];
      if (!g.two) { if (before) g.unshift(...run); else g.push(...run); return; }
      g.two = false;
      if (before) { got[j + 1].push(...g); got[j] = run; } else got[j + 1].push(...run);
    };
    for (let a = 0; a < info.length; a++) {
      if (at[a] !== undefined) continue;
      let z = a;
      while (z + 1 < info.length && at[z + 1] === undefined) z++;
      const prev = a ? at[a - 1] : undefined, next = at[z + 1], run = [];
      for (let i = a; i <= z; i++) run.push(i);
      const own = prev === undefined ? [] : slots.map((s, j) => j).filter(j => slots[j].chords && slots[j].si === slots[prev].si);
      if (prev === undefined || (run.length < 3 && next !== undefined && info[a].first && !info[z + 1].first)) join(next, run, true);
      else if (run.length < 3 || !own.length || slots[prev].inst) join(prev, run, false);
      else {
        // Neuer Absatz am Ende eines Abschnitts: Akkorde des Abschnitts von vorn, sonst dort weiter
        const last = got[prev].two ? prev + 1 : prev, from = info[a].first && last === own[own.length - 1] ? 0 : own.indexOf(last) + 1;
        extra[last] = run.map((i, m) => ({ i, chords: slots[own[(from + m) % own.length]].chords }));
      }
      a = z;
    }
    return extra;
  }

  /* Das Lied hat nur die Akkordfolge (z. B. Strophe und Refrain je einmal), der Text ist länger:
     Jeder Absatz bekommt die Akkorde seines Abschnitts, Zwischenspiele kommen in die größten Pausen. */
  function grow(secsRaw, slots, st, info, L, { typ, bpb, has }) {
    const idx = [...new Set(slots.map(s => s.si))];
    const vocal = idx.filter(si => slots.some(s => s.si === si && !s.inst && !s.outro));
    const partsOf = si => slots.filter(s => s.si === si && s.chords).flatMap(s => cut(s.chords, Math.max(1, Math.round(s.beats / typ))));
    const name = si => secsRaw[si].name || '';
    const refs = vocal.filter(si => REF.test(name(si)) && !PRE.test(name(si))), bridge = vocal.find(si => BRIDGE.test(name(si)));
    let verses = vocal.filter(si => !refs.includes(si) && !BRIDGE.test(name(si)) && !PRE.test(name(si)));
    if (!verses.length) verses = vocal;
    const out = [];
    const keep = si => out.push(secsRaw[si]);
    idx.filter(si => si < vocal[0]).forEach(keep);
    const fill = (nm, beats, si) => {
      const parts = partsOf(si), lines = [];
      if (!parts.length) return;
      for (let b = 0, m = 0; b < beats - bpb / 2 && m < 32; m++) { const p = parts[m % parts.length]; lines.push(chordRow('', p)); b += p.reduce((a, c) => a + c.beats, 0); }
      out.push({ name: nm, lines });
    };
    if (!out.length && has && L[0].b >= 3 * bpb) fill('Intro', Math.min(16 * bpb, L[0].b), verses[0]);
    // Zwischenspiele aus dem Lied: in die größten Pausen zwischen zwei Absätzen
    const mid = idx.filter(si => si > vocal[0] && si < vocal[vocal.length - 1] && !vocal.includes(si));
    const pause = st.slice(1).map((s, k) => ({ k, g: L[s.from].b - L[s.from - 1].b }));
    const spots = (has ? pause.slice().sort((a, b) => b.g - a.g) : pause.slice(-Math.max(1, mid.length))).slice(0, mid.length).map(p => p.k).sort((a, b) => a - b);
    let nV = 0;
    const lastPlain = st.filter(s => !s.ref).pop();
    st.forEach((s, k) => {
      const useBridge = bridge !== undefined && (BRIDGE.test(s.n) || (!s.n && s === lastPlain && k > 2 && nV >= 2));
      const si = s.ref && refs.length ? refs[0] : useBridge ? bridge : verses[Math.min(nV, verses.length - 1)];
      const nm = s.n || (s.ref ? 'Refrain' : useBridge ? 'Bridge' : 'Strophe ' + (nV + 1));
      if (!s.ref && !useBridge) nV++;
      const parts = partsOf(si), lines = [];
      s.lines.forEach((l, m) => { lines.push(chordRow(l.x, parts[m % parts.length])); });
      // Akkordfolge zu Ende spielen, damit der nächste Teil wieder vorn beginnt
      for (let m = s.lines.length; m % parts.length; m++) lines.push(chordRow('', parts[m % parts.length]));
      out.push({ name: nm, lines });
      const at = spots.indexOf(k);
      if (at >= 0) keep(mid[at]);
      else if (has && k + 1 < st.length) {
        const sung = Math.ceil(s.lines.length / parts.length) * parts.reduce((a, p) => a + p.reduce((q, c) => q + c.beats, 0), 0);
        const free = L[st[k + 1].from].b - L[s.from].b - sung;
        if (free >= 3 * bpb) fill('Zwischenspiel', Math.min(16 * bpb, free), si);
      }
    });
    idx.filter(si => si > vocal[vocal.length - 1]).forEach(keep);
    out.grown = true;
    return out;
  }

  /* Geladenen Text in ein Akkord-Lied einblenden (nur in der Anzeige, das Lied bleibt unverändert) */
  function attach(song, prefs) {
    Sheet.setOverlay(song, null);
    let en = get(song.id);
    if (!en || !needsText(song)) return null;
    // Angetippt mit anderen „Schlägen pro Akkord“: Zeiten umrechnen
    if (en.tap && en.tapBpc && song.sections && en.tapBpc !== prefs.bpc) en = Object.assign({}, en, { tap: Object.fromEntries(Object.entries(en.tap).map(([i, b]) => [i, b * prefs.bpc / en.tapBpc])) });
    // Angetippt, bevor das Lied im doppelten Tempo notiert war (seit 2.11): Schläge umrechnen
    const was = en.tapBpm || song.bpmWas;
    if (en.tap && was && song.bpm / was > 1.5) en = Object.assign({}, en, { tap: Object.fromEntries(Object.entries(en.tap).map(([i, b]) => [i, b * Math.round(song.bpm / was)])) });
    const bpb = song.bpb || 4;
    try {
      const sections = fit(song, en, { bpm: song.bpm || 90, bpb, tl: songTimeline(song, Object.assign({}, prefs, { tabs: true, v: { capo: song.capo || 0, transpose: 0, simple: false } })) });
      if (sections) Sheet.setOverlay(song, sections);
      return sections;
    } catch (e) { console.error(e); return null; }
  }

  /* ---------- Anzeige: aktuelle Zeile groß, die nächste darunter ---------- */
  function ticker(box, lines, bpb) {
    let shown = '', sung = -1;
    const wrap = l => {
      const w = l.w.slice().sort((a, b) => a[0] - b[0]);
      return (w.length && w[0][0] > 0 ? esc(l.x.slice(0, w[0][0])) : '') + w.map(([p], k) => `<span>${esc(l.x.slice(p, k + 1 < w.length ? w[k + 1][0] : undefined))}</span>`).join('');
    };
    box.classList.add('kar');
    function update(beat) {
      let i = -1;
      while (i + 1 < lines.length && lines[i + 1].b <= beat + 0.3) i++;
      // Zeile zu Ende und danach Pause: schon die nächste zeigen, mit Einsatz-Zähler
      const nx = lines[i + 1], cur = lines[i];
      const early = nx && (!cur || (beat > cur.e + 0.4 && nx.b - cur.e > 1.4));
      const k = early ? i + 1 : i, l = lines[k];
      const left = early ? nx.b - beat : 0;
      const lbl = !l ? '' : early ? (left > 2 * bpb ? `♪ Einsatz in ${Math.ceil(left / bpb)} Takten` : left > 0.3 ? `Einsatz in ${Math.max(1, Math.ceil(left))}` : '') : beat > l.e + 2 && !nx ? '♪' : '';
      const key = k + '|' + lbl;
      if (key !== shown) {
        const same = shown.split('|')[0] === String(k);
        shown = key;
        if (!same) {
          const n = lines[k + 1];
          box.innerHTML = `<div class="klbl"></div><div class="kcur">${l ? wrap(l) : ''}</div><div class="knext">${n ? esc(n.x) : ''}</div>`;
          sung = -1;
        }
        box.querySelector('.klbl').textContent = lbl;
        box.classList.toggle('soon', !!early);
      }
      if (!l) return;
      let s = 0;
      const w = l.w.slice().sort((a, b) => a[0] - b[0]);
      while (s < w.length && w[s][1] <= beat + 0.08) s++;
      if (s !== sung) { sung = s; box.querySelectorAll('.kcur span').forEach((e, q) => e.classList.toggle('s', q < s)); }
    }
    return { update, reset() { shown = ''; sung = -1; } };
  }

  /* Wörter unter den Tab-Linien, laufen mit den Tönen mit. Gezeichnet wird nur, was gerade in der Nähe ist. */
  let measure = null;
  function ribbon(track, lines, px) {
    if (!measure) { measure = document.createElement('canvas').getContext('2d'); }
    measure.font = '600 13.5px -apple-system, system-ui, sans-serif';
    const items = [];
    let edge = -1e9;
    lines.forEach(l => {
      const w = l.w.slice().sort((a, b) => a[0] - b[0]);
      w.forEach(([p, b], k) => {
        const raw = l.x.slice(p, k + 1 < w.length ? w[k + 1][0] : undefined), s = raw.trim();
        if (!s) return;
        const x = Math.max(b * px, edge + 5);
        // Silben eines Wortes mit Trennstrich
        const txt = l.syl && !/\s$/.test(raw) && k + 1 < w.length ? s + '-' : s;
        items.push({ b, x, s: txt });
        edge = x + measure.measureText(txt).width;
      });
    });
    let a0 = -1, z0 = -1, now = -1;
    return {
      update(beat) {
        const lo = (beat - 4) * px, hi = (beat + 9) * px;
        let a = 0;
        while (a < items.length && items[a].x < lo) a++;
        let z = a;
        while (z < items.length && items[z].x < hi) z++;
        a -= a % 8; z = Math.min(items.length, z + (8 - z % 8) % 8);
        if (a !== a0 || z !== z0) { a0 = a; z0 = z; now = -1; track.innerHTML = items.slice(a, z).map(i => `<span style="left:${i.x}px">${esc(i.s)}</span>`).join(''); }
        let n = a - 1;
        while (n + 1 < z && items[n + 1].b <= beat + 0.05) n++;
        if (n !== now) { now = n; [...track.children].forEach((e, k) => { e.classList.toggle('s', a + k < n); e.classList.toggle('on', a + k === n); }); }
      },
      reset() { a0 = z0 = now = -1; },
    };
  }

  /* Zeilen antippen: die App spielt, du tippst am Anfang jeder Zeile */
  function tapper(box, en, { beat, done }) {
    const L = linesOf(en);
    const tap = {};
    let i = 0;
    box.classList.add('kar', 'tapping');
    function render() {
      const l = L[i];
      box.innerHTML = l ? `<div class="klbl">Tippe, wenn diese Zeile beginnt (${i + 1} von ${L.length})</div><div class="kcur">${esc(l.x)}</div>
        <button class="btn primary block tapbtn" data-a="tap">Jetzt</button>
        <div class="row" style="gap:8px;margin-top:8px"><button class="btn small ghost" data-a="back" ${i ? '' : 'disabled'}>Zurück</button><button class="btn small ghost" data-a="skip">Überspringen</button><span class="grow"></span><button class="btn small" data-a="ok">Fertig</button></div>`
        : '';
      if (!l) { finish(); return; }
      box.querySelector('[data-a="tap"]').onpointerdown = ev => { ev.preventDefault(); const b = beat(); if (b === null) return; tap[i] = Math.max(0, Math.round(b * 100) / 100); UI.vibrate(12); i++; render(); };
      box.querySelector('[data-a="back"]').onclick = () => { if (i) { i--; delete tap[i]; render(); } };
      box.querySelector('[data-a="skip"]').onclick = () => { i++; render(); };
      box.querySelector('[data-a="ok"]').onclick = finish;
    }
    let over = false;
    function finish() {
      if (over) return;
      over = true;
      box.classList.remove('tapping');
      // Rückwärts angetippte Werte (z. B. nach einem Neustart) verwerfen
      let last = -1;
      Object.keys(tap).map(Number).sort((a, b) => a - b).forEach(k => { if (tap[k] <= last) delete tap[k]; else last = tap[k]; });
      done(Object.keys(tap).length ? tap : null);
    }
    render();
    return { finish, get count() { return Object.keys(tap).length; } };
  }

  /* Originaltempo, wenn die Tab über das ganze Lied geht (Schläge der Tab ÷ Länge der Aufnahme), sonst 0 */
  function tempoFrom(beats, dur) {
    const v = dur > 60 ? beats * 60 / dur : 0;
    return v >= 50 && v <= 200 ? Math.round(v) : 0;
  }

  /* ---------- Karte „Songtext“: suchen, auswählen, selbst einfügen ---------- */
  const mmss = d => (d ? `${Math.floor(d / 60)}:${String(d % 60).padStart(2, '0')}` : '');
  function srcLabel(en) {
    if (en.src === 'own') return 'Von dir eingefügt';
    return [[en.title, en.artist].filter(Boolean).join(' – '), mmss(en.dur), isTimed(en) ? 'mit Zeitmarken' : 'ohne Zeitmarken'].filter(Boolean).join(' · ');
  }
  /* o: { get(), set(en), del(), title(), artist(), dur, none(), markNone(), onChange(en), auto, extra(en) → HTML, bindExtra(box), intro } */
  function card(box, o) {
    let state = 'idle', list = [], alive = true, run = 0;
    const $ = q => box.querySelector(q);
    const inputs = () => `<div class="row" style="gap:8px;margin-top:10px"><input class="inp grow" data-f="t" placeholder="Titel" value="${esc(cleanTitle(o.title()))}" style="margin:0"><input class="inp grow" data-f="a" placeholder="Interpret" value="${esc(realArtist(o.artist() || '') ? o.artist() : '')}" style="margin:0"></div>`;
    const btn = (a, t, cls = 'ghost') => `<button class="btn small ${cls}" data-a="${a}">${t}</button>`;
    function render() {
      if (!alive) return;
      const en = o.get();
      let h = `<div class="row"><span class="ic">${UI.ICON.note}</span><div class="grow" style="min-width:0"><b>Songtext</b><div class="small muted lsrc">`;
      if (state === 'own') h += 'Text einfügen, eine Zeile pro gesungener Zeile. Leere Zeilen trennen die Strophen.';
      else if (state === 'busy') h += 'Wird gesucht …';
      else if (state === 'choose') h += 'Welche Fassung ist es?';
      else if (state === 'find') h += 'Titel und Interpret eingeben';
      else if (en) h += esc(srcLabel(en));
      else if (state === 'offline') h += 'Keine Verbindung zur Textdatenbank. Der Text wird geladen, sobald du wieder Internet hast.';
      else if (state === 'error') h += 'Die Textdatenbank antwortet gerade nicht.';
      else if (state === 'none') h += 'Zu diesem Titel habe ich keinen Text gefunden. Stimmen Titel und Interpret?';
      else h += o.intro || 'Die App holt den Text aus einer freien Online-Datenbank. Er bleibt nur auf deinem Gerät.';
      h += '</div></div></div>';
      if (state === 'own') h += `<textarea class="inp" data-f="own" rows="8" style="margin:10px 0">${en ? esc(toText(en)) : ''}</textarea><div class="row" style="gap:8px">${btn('back', 'Abbrechen')}<span class="grow"></span>${btn('ownsave', 'Übernehmen', 'primary')}</div>`;
      else if (state === 'choose') h += `<div class="llist">${list.map((r, i) => `<button class="exrow${en && en.ref === r.id ? ' on' : ''}" data-i="${i}"><span class="grow"><b>${esc(r.title)}</b><span class="small muted">${esc([r.artist, r.album].filter(Boolean).join(' · '))}</span></span><span class="exs${r.lrc ? ' ok' : ''}">${mmss(r.dur)}${r.lrc ? '<br>Zeitmarken' : ''}</span></button>`).join('')}</div><div class="row wrap" style="gap:8px;margin-top:10px">${btn('back', 'Abbrechen')}${btn('find', 'Anders suchen')}${btn('own', 'Selbst einfügen')}</div>`;
      else if (state === 'find' || (!en && state === 'none')) h += `${inputs()}<div class="row wrap" style="gap:8px;margin-top:10px">${btn('go', 'Suchen', 'primary')}${btn('own', 'Selbst einfügen')}${state === 'find' ? btn('back', 'Abbrechen') : ''}</div>`;
      else if (state === 'busy') h += '<div class="meter busy" style="margin-top:12px"><i></i></div>';
      else if (en) h += `${o.extra ? o.extra(en) : ''}<div class="row wrap" style="gap:6px;margin-top:12px">${btn('other', 'Anderer Text')}${btn('own', en.src === 'own' ? 'Bearbeiten' : 'Eigener Text')}${btn('del', 'Löschen')}</div>`;
      else h += `<div class="row wrap" style="gap:8px;margin-top:10px">${btn('auto', state === 'offline' || state === 'error' ? 'Nochmal versuchen' : 'Songtext laden', 'primary')}${btn('own', 'Selbst einfügen')}</div>`;
      box.innerHTML = h;
      bind(en);
    }
    function take(en) { state = 'idle'; o.set(en); render(); o.onChange(en); }
    async function find(title, artist, byHand) {
      const id = ++run;
      state = 'busy'; render();
      const r = await search(title, artist, o.dur);
      if (!alive || id !== run) return;
      list = r.list;
      if (r.state === 'found') { take(fromRecord(r.best)); if (byHand) UI.toast('Songtext geladen'); return; }
      state = r.state;
      if (r.state === 'none' && o.markNone) o.markNone();
      render();
    }
    const start = byHand => {
      if (!cleanTitle(o.title()) || (!byHand && !realArtist(o.artist() || ''))) { state = byHand ? 'find' : 'idle'; render(); return; }
      if (byHand && !realArtist(o.artist() || '')) { state = 'find'; render(); return; }
      find(o.title(), o.artist(), byHand);
    };
    function bind(en) {
      const on = (a, f) => { const b = $(`[data-a="${a}"]`); if (b) b.onclick = f; };
      on('auto', () => start(true));
      on('own', () => { state = 'own'; render(); });
      on('back', () => { state = 'idle'; run++; render(); });
      on('find', () => { state = 'find'; render(); });
      on('go', () => { const t = $('[data-f="t"]').value.trim(), a = $('[data-f="a"]').value.trim(); if (!t) { UI.toast('Bitte gib einen Titel ein'); return; } find(t, a, true); });
      on('other', async () => {
        const id = ++run;
        state = 'busy'; render();
        const r = await search(en.title || o.title(), en.artist || o.artist(), o.dur);
        if (!alive || id !== run) return;
        list = r.list; state = list.length ? 'choose' : r.state === 'offline' || r.state === 'error' ? 'idle' : 'find';
        if (r.state === 'offline') UI.toast('Keine Internetverbindung');
        render();
      });
      on('del', () => { o.del(); state = 'idle'; render(); o.onChange(null); });
      on('ownsave', () => { const n = fromText($('[data-f="own"]').value); if (!n) { UI.toast('Der Text ist noch leer'); return; } take(n); });
      box.querySelectorAll('.llist [data-i]').forEach(b => b.onclick = () => take(fromRecord(list[+b.dataset.i])));
      if (en && state === 'idle' && o.bindExtra) o.bindExtra(box, en);
    }
    if (!o.get() && o.none && o.none()) state = 'none';
    render();
    if (o.auto && autoOn() && !o.get() && state !== 'none') start(false);
    return { render, search: () => { if (!o.get() || o.get().src === 'lrclib') start(false); }, stop() { alive = false; } };
  }

  /* Texte für alle eingebauten Lieder ohne Text vorab laden (z. B. fürs Lagerfeuer ohne Empfang) */
  const missing = () => allSongs().filter(s => needsText(s) && realArtist(s.artist || '') && !get(s.id) && !noneFor(s.id));
  async function loadAll(onStep, stopped) {
    const list = missing();
    let ok = 0;
    for (let i = 0; i < list.length; i++) {
      if (stopped()) return { ok, n: i };
      onStep(i, list.length, list[i]);
      const r = await search(list[i].title, list[i].artist, list[i].dur);
      if (r.state === 'offline' || r.state === 'error') return { ok, n: i, state: r.state };
      if (r.state === 'found') { set(list[i].id, fromRecord(r.best)); ok++; } else markNone(list[i].id);
      await wait(500);
    }
    return { ok, n: list.length };
  }

  return { search, tempoFrom, fromRecord, fromText, parseLrc, toText, cleanTitle, realArtist, get, set, del, noneFor, markNone, autoOn, linesOf, isTimed, timed, inTab, stack, onNotes, atBeats, needsText, fit, attach, ticker, ribbon, tapper, card, missing, loadAll, srcLabel, key };
})();
