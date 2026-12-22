/* Schwere Stellen: merkt sich pro Lied, welche Akkordwechsel nicht geklappt haben, und macht daraus kurze
   Übungs-Ausschnitte. Gespeichert wird der Wechsel selbst („C>F“ in gespielten Griffen), nicht die Position:
   So passt der Eintrag auch, wenn sich Text, Ablauf oder Schläge pro Akkord ändern. In einer anderen Version
   (Capo, vereinfacht) gelten andere Griffe, dort zählen dann deren eigene Wechsel.
   Store.s.spots[Lied-id][Wechsel] = { r: Anteil verpasst 0–1 (gleitend), n: wie oft im letzten Durchgang, last, t: sauber bis … % Tempo } */
window.Spots = (function () {
  const WEAK = 0.34;        // ab hier gilt ein Wechsel als schwere Stelle
  const DAYS = 21;          // so lange zählt ein Eintrag fürs Tagestraining

  const all = () => (Store.s.spots = Store.s.spots || {});
  const of = id => all()[id] || {};
  const label = key => key.split('>').map(Music.displayChord).join(' → ');

  /* Wechsel, der zum Akkord i hinführt ('' = kein Wechsel: Liedanfang, gleicher Akkord oder direkt nach einem Tab-Teil) */
  function change(events, i) {
    const e = events[i], p = events[i - 1];
    return e && p && !e.tab && !p.tab && e.chord !== p.chord ? p.chord + '>' + e.chord : '';
  }

  /* Ergebnis eines (auch abgebrochenen) Durchgangs merken. hit(i) = true, false oder undefined (nicht gespielt).
     Liefert { Wechsel: { n, miss } } oder null, wenn zu wenig gespielt oder fast nichts gehört wurde: Dann lag es
     eher am Mikrofon oder an der Stimmung als an den Griffen. */
  function record(id, events, hit) {
    const run = {};
    let n = 0, ok = 0;
    events.forEach((e, i) => {
      const h = e.tab ? undefined : hit(i);
      if (h === undefined) return;
      n++; if (h) ok++;
      const k = change(events, i);
      if (!k || hit(i - 1) === undefined) return;
      const x = run[k] = run[k] || { n: 0, miss: 0 };
      x.n++; if (!h) x.miss++;
    });
    if (n < 4 || ok / n < 0.1) return null;
    const rec = all()[id] = of(id);
    Object.entries(run).forEach(([k, x]) => {
      const old = rec[k], q = x.miss / x.n;
      rec[k] = Object.assign({}, old, { r: old && old.n ? (old.r + q) / 2 : q, n: x.n, last: Date.now() });
    });
    Store.save();
    return run;
  }

  /* Ausschnitt um den Wechsel zu Akkord i: mindestens zwei Takte, möglichst auf ganzen Takten, ohne Tab-Teile */
  function around(events, i, bpb) {
    const ok = j => events[j] && !events[j].tab;
    const onBar = x => Math.abs(x / bpb - Math.round(x / bpb)) < 1e-6;
    const end = j => events[j].start + events[j].beats;
    const a0 = ok(i - 1) ? i - 1 : i;
    const grow = whole => {
      let a = a0, b = i;
      const len = () => end(b) - events[a].start, short = () => b === a || len() < 2 * bpb - 1e-6;
      while (whole && !onBar(events[a].start) && ok(a - 1)) a--;
      while ((short() || (whole && !onBar(len()))) && ok(b + 1)) b++;
      while (short() && ok(a - 1)) a--;
      return { a, b, len: len() };
    };
    let w = grow(true);
    if (w.len > 8 * bpb) w = grow(false);   // Lied mit krummen Takten: lieber kurz als ganz auf der Eins
    const { a, b } = w;
    return { a, b };
  }
  const keysIn = (events, a, b) => { const out = []; for (let i = a + 1; i <= b; i++) { const k = change(events, i); if (k && !out.includes(k)) out.push(k); } return out; };

  /* Schwere Stellen eines Liedes in der aktuellen Version, die wichtigste zuerst. Liegen mehrere schwere Wechsel
     in einem Ausschnitt, ist das eine Stelle. only: nur diese Wechsel (z. B. die aus dem letzten Durchgang) */
  function list(events, id, bpb, only) {
    const rec = of(id), first = {}, count = {};
    events.forEach((e, i) => { const k = change(events, i); if (k) { if (!(k in first)) first[k] = i; count[k] = (count[k] || 0) + 1; } });
    const weak = Object.keys(first).filter(k => (only ? only.includes(k) : rec[k] && rec[k].r >= WEAK));
    const r = k => (rec[k] || {}).r || 0;
    weak.sort((x, y) => r(y) * Math.sqrt(count[y]) - r(x) * Math.sqrt(count[x]) || first[x] - first[y]);
    const out = [];
    weak.forEach(k => {
      const has = out.find(s => s.inside.includes(k));
      if (has) { has.keys.push(k); return; }
      const w = around(events, first[k], bpb);
      out.push({ key: k, keys: [k], a: w.a, b: w.b, inside: keysIn(events, w.a, w.b), sec: events[first[k]].sec || '', count: count[k], r: r(k), t: (rec[k] || {}).t || 0 });
    });
    return out;
  }

  /* Übungs-Durchgang war sauber: höchstes sauberes Tempo merken. solved: im Originaltempo geschafft, Stelle ist erledigt */
  function drilled(id, keys, pct, solved) {
    const rec = all()[id] = of(id);
    keys.forEach(k => {
      const x = rec[k] = rec[k] || { r: 0, n: 0, last: Date.now() };
      x.t = Math.max(x.t || 0, pct);
      if (solved) x.r = Math.min(x.r, 0.2);
    });
    Store.save();
  }
  function remove(id) { delete all()[id]; }

  /* Fürs Tagestraining: schwere Wechsel aus allen Liedern [{ pair, key, song, w }], hin und zurück zusammengezählt */
  function pairs() {
    const sum = {}, since = Date.now() - DAYS * 864e5;
    Object.entries(all()).forEach(([id, rec]) => {
      const song = findSong(id);
      if (!song) return;
      Object.entries(rec).forEach(([key, x]) => {
        const pair = key.split('>');
        if (x.r < WEAK || x.last < since || !pair.every(getChord)) return;
        const k = pair.slice().sort().join('>'), w = x.r * Math.sqrt(Math.max(1, x.n));
        const o = sum[k] = sum[k] || { pair, key, song, w: 0, top: 0 };
        o.w += w;
        if (w > o.top) Object.assign(o, { pair, key, song, top: w });
      });
    });
    return Object.values(sum).sort((a, b) => b.w - a.w);
  }

  const link = (id, key) => `#/songs/${id}/drill?t=${encodeURIComponent(key)}`;
  function row(id, sp, sub) {
    return `<a class="list-item spot" href="${link(id, sp.key)}"><div class="ic">${UI.ICON.swap}</div>
      <div class="meta"><b>${sp.keys.slice(0, 2).map(k => UI.esc(label(k))).join(', ')}</b><span>${UI.esc(sub)}</span></div>
      <span class="btn small">Üben</span></a>`;
  }

  return { WEAK, change, record, around, keysIn, list, drilled, remove, pairs, link, row, label, of };
})();
