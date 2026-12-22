/* Repertoire: Lieder und Tabs, die du gerade lernst oder schon kannst. Was du kannst, kommt in wachsenden
   Abständen zum Auffrischen wieder dran (1, 2, 4, 8 Wochen), damit es nicht verloren geht.
   Store.s.rep[Schlüssel] = { st: 'learn' | 'can', last: zuletzt gespielt, from: markiert am, step }, Schlüssel = Lied-id oder 't:' + Tab-id */
window.Rep = (function () {
  const DAY = 864e5, WAIT = [7, 14, 28, 56];
  const NAME = { learn: 'Lerne ich gerade', can: 'Kann ich' };

  const all = () => (Store.s.rep = Store.s.rep || {});
  const get = key => all()[key] || null;
  const isDue = x => x.st === 'can' && Date.now() - Math.max(x.last, x.from || 0) >= WAIT[Math.min(x.step || 0, WAIT.length - 1)] * DAY;

  function set(key, st) {
    if (!st) { delete all()[key]; Store.save(); return; }
    const isTab = key.startsWith('t:'), old = get(key);
    const last = old ? old.last : ((isTab ? (Store.s.tabs || {})[key.slice(2)] : Store.s.songs[key]) || {}).last;
    // Frisch als „kann ich“ markiert heißt: gerade sitzt es. Die Pause zählt deshalb ab jetzt (from).
    all()[key] = { st, last: last || 0, from: Date.now(), step: 0 };
    Store.save();
  }
  /* Ganz durchgespielt (score 0–100, null = ohne Mikrofon). Nach dem Auffrischen wird die Pause länger, klappt es nicht mehr, wieder kurz. */
  function played(key, score = null) {
    const x = get(key);
    if (!x) return;
    if (score !== null && score < 60) x.step = 0;
    else if (isDue(x)) x.step = (x.step || 0) + 1;
    x.last = Date.now();
    Store.save();
  }

  function items() {
    return Object.entries(all()).map(([key, x]) => {
      const isTab = key.startsWith('t:'), id = isTab ? key.slice(2) : key;
      const it = isTab ? findTab(id) : findSong(id);
      return it && { key, id, isTab, it, title: it.title, st: x.st, last: x.last, due: isDue(x), href: isTab ? '#/picking/' + id : '#/songs/' + id };
    }).filter(Boolean);
  }
  const learning = () => items().filter(x => x.st === 'learn').sort((a, b) => a.last - b.last);   // am längsten liegen geblieben zuerst
  const due = () => items().filter(x => x.due).sort((a, b) => a.last - b.last);

  function ago(ts) {
    if (!ts) return 'noch nicht gespielt';
    const d = Math.round((new Date().setHours(12, 0, 0, 0) - new Date(ts).setHours(12, 0, 0, 0)) / DAY);
    if (d <= 0) return 'heute gespielt';
    if (d === 1) return 'gestern gespielt';
    if (d < 14) return `vor ${d} Tagen gespielt`;
    if (d < 60) return `vor ${Math.round(d / 7)} Wochen gespielt`;
    return `vor ${Math.round(d / 30)} Monaten gespielt`;
  }

  /* Auswahl „Lerne ich gerade / Kann ich“ (nochmal antippen = wieder entfernen) */
  function chips(key) {
    const x = get(key);
    return `<div class="chips repchips" role="group" aria-label="Repertoire">${Object.keys(NAME).map(st => {
      const on = !!x && x.st === st;
      return `<button class="chip small ${on ? 'on' : ''}" data-rep="${st}" aria-pressed="${on}">${on ? '✓ ' : ''}${NAME[st]}</button>`;
    }).join('')}</div>`;
  }
  function bind(root, key) {
    root.querySelectorAll('.repchips').forEach(box => box.onclick = e => {
      const b = e.target.closest('[data-rep]');
      if (!b) return;
      const x = get(key), st = x && x.st === b.dataset.rep ? null : b.dataset.rep;
      set(key, st);
      UI.toast(!st ? 'Aus dem Repertoire entfernt' : st === 'can' ? 'Super! Die App erinnert dich ab und zu ans Auffrischen.' : 'Steht jetzt oben bei deinen Liedern', 2600);
      box.outerHTML = chips(key);
      bind(root, key);
    });
  }

  const COLORS = ['#4f7a6a', '#5d6f8f', '#8c5a3c'];
  function row(x) {
    const cover = x.isTab ? `<div class="cover" style="background:${x.it.color || COLORS[(x.it.level || 1) - 1]}">${UI.esc(x.title[0] || '♪')}</div>` : songCover(x.it);
    return `<a class="list-item" href="${x.href}">${cover}
      <div class="meta"><b>${UI.esc(x.title)}</b><span>${UI.esc(x.it.artist || (x.isTab ? 'Eigene Tab' : 'Eigenes Lied'))} · ${ago(x.last)}</span></div>
      ${x.due ? '<span class="badge mid">auffrischen</span>' : x.isTab ? '<i class="tabtag">TAB</i>' : ''}</a>`;
  }
  const SHOW = 4;
  /* Oben auf der Lieder-Seite: was gerade dran ist, dann was du kannst (Fälliges zuerst) */
  function html() {
    const learn = learning().reverse(), can = items().filter(x => x.st === 'can').sort((a, b) => b.due - a.due || (a.due ? a.last - b.last : b.last - a.last));
    const block = (st, list) => list.length ? `<h2>${NAME[st]}</h2>${list.map((x, i) => i < SHOW ? row(x) : `<div class="hidden" data-more="${st}">${row(x)}</div>`).join('')}
      ${list.length > SHOW ? `<button class="btn ghost small libmore" data-rm="${st}">Alle ${list.length} zeigen</button>` : ''}` : '';
    return block('learn', learn) + block('can', can);
  }
  function bindList(root) {
    root.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => {
      root.querySelectorAll(`[data-more="${b.dataset.rm}"]`).forEach(x => x.classList.remove('hidden'));
      b.remove();
    });
  }
  function remove(key) { delete all()[key]; }

  return { get, set, played, learning, due, chips, bind, html, bindList, ago, remove };
})();
