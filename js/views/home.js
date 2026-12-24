window.Views = window.Views || {};

/* Steht unten auf der Startseite und in den Einstellungen. Bei jeder Veröffentlichung erhöhen, dazu CACHE in sw.js. */
const APP_VERSION = '2.12';

Views.home = function (el) {
  const { ICON, esc } = UI;
  const s = Store.s;
  const goal = s.settings.dailyGoal;
  const tx = Store.todayXp();
  const lv = Store.level();
  const streak = Store.streak();
  const h = new Date().getHours();
  const greet = h < 11 ? 'Guten Morgen' : h < 18 ? 'Hallo' : 'Guten Abend';
  const days = Store.last7();
  const maxD = Math.max(goal, ...days.map(d => d.xp));
  const wd = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  // Lieder, die du kannst und die lange nicht dran waren
  const refresh = () => {
    const due = Rep.due();
    if (!due.length) return '';
    const x = due[0];
    return `<a class="list-item" href="${due.length > 1 ? '#/songs' : x.href}" style="margin-top:10px"><div class="ic green">${ICON.note}</div>
      <div class="meta"><b>Mal wieder spielen: ${esc(x.title)}</b><span>${due.length > 1 ? `und ${due.length - 1} ${due.length > 2 ? 'weitere' : 'weiteres'} aus deinem Repertoire` : Rep.ago(x.last)}</span></div></a>`;
  };


  el.innerHTML = `
    <div class="card hero">
      <div class="row">
        <div class="grow">
          <div class="muted small">${greet} 👋</div>
          <h2 style="margin:4px 0 8px">${tx >= goal ? 'Tagesziel geschafft!' : 'Bereit zum Üben?'}</h2>
          <div class="row small"><span style="color:var(--accent)">${ICON.flame}</span><b>${streak} ${streak === 1 ? 'Tag' : 'Tage'}</b><span class="muted">in Folge</span></div>
        </div>
        ${UI.ring(tx / goal, `${Math.min(tx, 999)}<small style="font-size:10px;color:var(--muted)">/${goal}</small>`)}
      </div>
      <div class="spacer"></div>
      <div class="row small"><b>Level ${lv.lv}</b><span class="grow"></span><span class="muted">${lv.rest} / ${lv.need} XP</span></div>
      <div class="bar" style="margin-top:6px"><i style="width:${100 * lv.rest / lv.need}%"></i></div>
    </div>

    ${Routine.html(true)}
    ${Backup.card()}
    ${refresh()}

    <div class="row" style="margin:22px 0 10px"><h2 class="grow" style="margin:0">Dein Weg${Path.current() >= 0 ? `<span class="small muted" style="font-family:inherit;font-weight:600;margin-left:8px">${UI.esc(Path.chapterOf(Path.current()))}</span>` : ''}</h2><a class="small" style="color:var(--accent2);font-weight:700" href="#/path">Alle ${PATH.length} Schritte</a></div>
    ${pathPreview()}

    <h2>Schnellstart</h2>
    <div class="grid2">
      <a class="tile" href="#/tuner"><div class="ic">${ICON.mic}</div><b>Stimmen</b><span>Gitarre über das Mikrofon stimmen</span></a>
      <a class="tile" href="#/practice/chord-trainer"><div class="ic blue">${ICON.chord}</div><b>Akkord-Trainer</b><span>Akkord greifen, App hört zu</span></a>
      <a class="tile" href="#/practice/note-finder"><div class="ic green">${ICON.note}</div><b>Noten-Finder</b><span>Töne auf dem Griffbrett finden</span></a>
      <a class="tile" href="#/theory"><div class="ic yellow">${ICON.book}</div><b>Theorie</b><span>Kurze Aufgaben mit Erklärung</span></a>
    </div>

    <h2>Diese Woche</h2>
    <div class="card">
      <div style="display:flex;gap:8px;align-items:flex-end;height:110px">
        ${days.map(d => `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:6px;height:100%;justify-content:flex-end">
            <div title="${d.xp} XP" style="width:100%;max-width:28px;border-radius:8px;background:${d.xp >= goal ? 'var(--accent)' : d.xp ? 'var(--accent-soft2)' : 'var(--card2)'};height:${Math.max(6, 80 * d.xp / maxD)}px"></div>
            <span class="small muted">${wd[d.date.getDay()]}</span></div>`).join('')}
      </div>
    </div>

    <a class="list-item" href="#/settings" style="margin-top:20px">
      <div class="ic" style="color:var(--muted);background:var(--card2)">${ICON.gear}</div>
      <div class="meta"><b>Einstellungen</b><span>Notennamen, Tagesziel, Mikrofon, Daten sichern</span></div>
    </a>
    <p class="small muted center" style="margin-top:14px">Version ${APP_VERSION}</p>
  `;
  Backup.bind(el);
};

function pathItem(step, i, cur) {
  const { ICON, esc } = UI;
  const pr = Path.progress(step);
  const state = pr >= 1 ? 'done' : i === cur ? 'cur' : i < cur ? 'open' : 'later';
  return `<a class="path-item ${state}" href="${Path.link(step)}">
    <div class="path-node">${state === 'done' ? '<svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-11"/></svg>' : ICON[Path.icon(step)]}</div>
    <div class="meta"><b>${esc(step.title)}</b><span>${esc(step.sub)}</span>
      ${pr > 0 && pr < 1 ? `<div class="bar" style="margin-top:6px;height:5px"><i style="width:${pr * 100}%"></i></div>` : ''}</div>
    ${state === 'cur' ? `<span class="btn small primary">Los</span>` : ''}
  </a>`;
}
function pathPreview() {
  let cur = Path.current();
  if (cur < 0) return `<div class="card center"><b>Du hast den ganzen Lernpfad geschafft! 🏆</b><p class="muted small">Zeit für eigene Lieder im Editor.</p></div>`;
  // Der aktuelle Schritt und die nächsten offenen (bereits erledigte werden übersprungen)
  const idx = [];
  for (let i = cur; i < PATH.length && idx.length < 4; i++) if (i === cur || !Path.done(PATH[i])) idx.push(i);
  return `<div class="path">${idx.map(i => pathItem(PATH[i], i, cur)).join('')}</div>`;
}

Views.path = function (el) {
  const cur = Path.current();
  const done = PATH.filter(st => Path.done(st)).length;
  el.innerHTML = `
    <div class="card"><div class="row small"><b class="grow">${done} von ${PATH.length} Schritten geschafft</b><span class="muted">${Math.round(100 * done / PATH.length)} %</span></div>
      <div class="bar" style="margin-top:8px"><i style="width:${100 * done / PATH.length}%"></i></div></div>
    <p class="small muted">Die Schritte bauen aufeinander auf. Du kannst aber jederzeit jeden Schritt öffnen. Halte einen Schritt gedrückt, um ihn von Hand abzuhaken.</p>
    ${Path.chapters().map((ch, k) => {
      const d = ch.steps.filter(i => Path.done(PATH[i])).length;
      return `<div class="row" style="margin:${k ? 26 : 14}px 0 10px"><h2 class="grow" style="margin:0">${k + 1}. ${UI.esc(ch.name)}</h2><span class="small muted">${d}/${ch.steps.length}</span></div>
        <div class="path">${ch.steps.map(i => pathItem(PATH[i], i, cur)).join('')}</div>`;
    }).join('')}`;
  // Langes Drücken: Schritt manuell abhaken / zurücksetzen
  el.querySelectorAll('.path-item').forEach((a, i) => {
    let t = null, long = false;
    const start = () => { long = false; t = setTimeout(() => {
      long = true;
      const st = PATH[i];
      Store.s.path[st.id] = !Store.s.path[st.id]; Store.save();
      UI.toast(Store.s.path[st.id] ? 'Als erledigt markiert' : 'Markierung entfernt'); UI.vibrate(30);
      Views.path(el);
    }, 600); };
    const end = () => clearTimeout(t);
    a.addEventListener('pointerdown', start); a.addEventListener('pointerup', end); a.addEventListener('pointerleave', end);
    a.addEventListener('click', e => { if (long) e.preventDefault(); });
    a.addEventListener('contextmenu', e => e.preventDefault());
  });
};

Views.welcome = function (el) {
  const { ICON } = UI;
  document.body.classList.add('welcome-mode');
  let step = 0;
  const steps = [
    () => `<div class="center" style="padding-top:20px">
        <img src="icons/icon.svg" alt="" style="width:96px;height:96px;border-radius:24px;box-shadow:0 10px 40px rgba(0,0,0,.25)">
        <h2 style="font-size:28px;margin:22px 0 8px">Willkommen bei Saitenweg</h2>
        <p class="muted">Deine persönliche Gitarren-App. Sie hört dir über das Mikrofon zu und begleitet dich Schritt für Schritt.</p></div>
      <div class="card" style="margin-top:18px">
        <div class="row" style="margin-bottom:12px"><div class="ic">${ICON.note}</div><div><b>Lieder mitspielen</b><div class="small muted">Die App erkennt, ob deine Akkorde sitzen</div></div></div>
        <div class="row" style="margin-bottom:12px"><div class="ic blue">${ICON.chord}</div><div><b>Akkorde & Übungen</b><div class="small muted">Kurze Trainings mit sofortigem Feedback</div></div></div>
        <div class="row"><div class="ic green">${ICON.book}</div><div><b>Theorie, die hängen bleibt</b><div class="small muted">Kleine Lektionen und Quizfragen</div></div></div>
      </div>
      <p class="small muted center">Alles bleibt auf deinem Gerät. Kein Konto, keine Werbung.</p>
      <button class="btn primary block" data-next>Los geht's</button>`,
    () => `<h2 style="font-size:24px">Wie gut spielst du schon?</h2><p class="muted">Danach richtet sich, wo dein Lernpfad startet.</p>
      ${[['Ganz neu', 'Ich habe noch nie (oder kaum) gespielt'], ['Ein paar Akkorde', 'Em, G, C, Am und D klappen schon so halbwegs'], ['Gute Grundlagen', 'Offene Akkorde und Wechsel sitzen, ich will weiterkommen'], ['Fortgeschritten', 'Barré-Akkorde klappen, ich will Picking, Tonleitern und Noten']]
        .map(([t, d], i) => `<button class="list-item" data-skill="${i}" style="width:100%;text-align:left"><div class="meta"><b>${t}</b><span>${d}</span></div></button>`).join('')}`,
    () => `<h2 style="font-size:24px">Mit welcher Hand schlägst du an?</h2><p class="muted">Bei Linkshändern werden Griffbilder und Griffbrett gespiegelt.</p>
      <div class="grid2">
        <button class="tile" data-hand="0" style="align-items:center;justify-content:center"><div style="font-size:40px">🤚</div><b>Rechts</b><span>Standard</span></button>
        <button class="tile" data-hand="1" style="align-items:center;justify-content:center"><div style="font-size:40px;transform:scaleX(-1)">🤚</div><b>Links</b><span>gespiegelt</span></button>
      </div>`,
    () => `<div class="center" style="padding-top:30px"><div class="mic-big">${ICON.mic}</div>
        <h2 style="font-size:24px">Alles bereit!</h2>
        <p class="muted">Als Erstes stimmen wir deine Gitarre. Dafür fragt der Browser gleich nach dem Mikrofon. Der Ton wird nur auf deinem Gerät ausgewertet, nichts wird verschickt.</p>
        <p class="small muted">Tipp fürs iPhone: Schalte den Stummschalter aus, sonst bleiben Klick und Gitarrenklang stumm.</p></div>
      <button class="btn primary block" data-go="#/tuner">Gitarre stimmen</button><div class="spacer"></div>
      <button class="btn ghost block" data-go="#/">Erst mal umsehen</button>`,
  ];
  function render() {
    el.innerHTML = `<div class="dots-steps">${steps.map((_, i) => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div><div class="fade-in">${steps[step]()}</div>`;
    const nx = el.querySelector('[data-next]'); if (nx) nx.onclick = () => { step++; render(); };
    el.querySelectorAll('[data-skill]').forEach(b => b.onclick = () => {
      const k = +b.dataset.skill; Store.s.skill = k;
      // Bei Vorkenntnissen die ersten Schritte abhaken (Stimmen bleibt offen)
      const upTo = k === 0 ? -1 : PATH.findIndex(p => p.id === ['', 's-moll', 's-rising', 's-rising'][k]);
      PATH.forEach((p, i) => { if ((i <= upTo || (k === 3 && ['c-f', 'ch-c-f'].includes(p.id))) && p.type !== 'tune') Store.s.path[p.id] = true; });
      sessionStorage.setItem('ctLevel', k >= 2 ? 2 : 1);
      Store.save(); step++; render();
    });
    el.querySelectorAll('[data-hand]').forEach(b => b.onclick = () => { Store.s.settings.lefty = b.dataset.hand === '1'; Store.save(); step++; render(); });
    el.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { Store.s.onboarded = true; Store.save(); location.hash = b.dataset.go; });
  }
  render();
  return () => document.body.classList.remove('welcome-mode');
};

Views.settings = function (el) {
  const s = Store.s.settings;
  el.innerHTML = `
    <h2 style="margin-top:4px">Aussehen</h2>
    <div class="seg" id="sTheme">${[['wood', 'Holz (dunkel)'], ['paper', 'Notenpapier (hell)'], ['auto', 'Automatisch']].map(([k, n]) => `<button data-t="${k}" class="${(s.theme || 'wood') === k ? 'on' : ''}">${n}</button>`).join('')}</div>
    <div class="card">
      <div class="setting"><div><b>Deutsche Notennamen</b><div class="small muted">H statt B (und B statt Bb)</div></div>
        <label class="switch"><input type="checkbox" id="sGerman" ${s.german ? 'checked' : ''}><i></i></label></div>
      <div class="setting"><div><b>Linkshänder</b><div class="small muted">Griffbilder und Griffbrett gespiegelt</div></div>
        <label class="switch"><input type="checkbox" id="sLefty" ${s.lefty ? 'checked' : ''}><i></i></label></div>
      <div class="setting"><div><b>Metronom-Klick</b><div class="small muted">Klick beim Mitspielen und Üben</div></div>
        <label class="switch"><input type="checkbox" id="sClick" ${s.clickSound ? 'checked' : ''}><i></i></label></div>
      <div class="setting" style="display:block"><div class="row"><b class="grow">Tagesziel</b><span id="goalV">${s.dailyGoal} XP</span></div>
        <input type="range" id="sGoal" min="20" max="200" step="10" value="${s.dailyGoal}" style="margin-top:12px"></div>
      <div class="setting" style="display:block"><div class="row"><b class="grow">Mikrofon-Empfindlichkeit</b><span id="sensV">${Math.round(s.sensitivity * 100)} %</span></div>
        <div class="small muted">Höher, wenn leise Töne nicht erkannt werden. Niedriger bei Störgeräuschen.</div>
        <input type="range" id="sSens" min="0" max="1" step="0.05" value="${s.sensitivity}" style="margin-top:12px"></div>
      <div class="setting" style="display:block"><div class="row"><b class="grow">Kammerton A</b><span id="a4V">${s.a4} Hz</span></div>
        <input type="range" id="sA4" min="430" max="450" step="1" value="${s.a4}" style="margin-top:12px"></div>
    </div>
    <h2>Songtexte</h2>
    <div class="card" id="lyrSet">
      <div class="setting"><div><b>Automatisch laden</b><div class="small muted">Fehlt einem Lied oder einer Tab der Text, sucht die App ihn bei der freien Datenbank LRCLIB (lrclib.net). Übertragen werden nur Titel und Interpret.</div></div>
        <label class="switch"><input type="checkbox" id="sLyr" ${s.autoLyrics !== false ? 'checked' : ''}><i></i></label></div>
      <div id="lyrAll"></div>
    </div>
    <h2>Deine Daten</h2>
    <div class="card">
      <p class="small muted" style="margin-top:0">Alles bleibt auf diesem Gerät gespeichert, es gibt kein Konto. Ins Internet geht nur die Suche nach Songtexten (Titel und Interpret) und ein YouTube-Video, wenn du es öffnest. Mach deshalb ab und zu eine Sicherung: Am iPhone wählst du „In Dateien sichern“ und dann zum Beispiel iCloud Drive. Damit ziehst du auch auf ein anderes Gerät um. Aufnahmen sind nicht dabei.</p>
      <p class="small" id="bkWhen">${Backup.when()}</p>
      <div class="row wrap">
        <button class="btn small" id="exp">Sicherung exportieren</button>
        <label class="btn small" style="cursor:pointer">Sicherung importieren<input type="file" id="imp" accept="application/json" hidden></label>
        <button class="btn small ghost" id="rst" style="color:var(--bad)">Fortschritt zurücksetzen</button>
      </div>
    </div>
    <button class="btn ghost block small" id="intro">Einführung nochmal ansehen</button>
    <p class="small muted center">Saitenweg · Version ${APP_VERSION}</p>
  `;
  const $ = id => el.querySelector(id);
  $('#sGerman').onchange = e => { s.german = e.target.checked; Music.setGerman(s.german); Store.save(); };
  el.querySelectorAll('#sTheme button').forEach(b => b.onclick = () => {
    s.theme = b.dataset.t; Store.save(); applyTheme();
    el.querySelectorAll('#sTheme button').forEach(x => x.classList.toggle('on', x === b));
  });
  $('#sLyr').onchange = e => { s.autoLyrics = e.target.checked; Store.save(); };
  /* Alle fehlenden Texte auf einmal laden, damit sie auch ohne Empfang da sind */
  let loading = false, gone = false;
  function lyrAll(msg) {
    const n = Lyrics.missing().length, have = Object.values(Store.s.lyrics || {}).filter(x => x.l).length;
    $('#lyrAll').innerHTML = loading ? `<div class="small muted" id="lyrMsg" style="margin:12px 0 8px">${UI.esc(msg || 'Lade …')}</div><div class="meter"><i id="lyrBar" style="width:2%"></i></div><button class="btn small ghost" id="lyrStop" style="margin-top:10px">Anhalten</button>`
      : `<p class="small muted" style="margin:12px 0 10px">${msg ? UI.esc(msg) + ' ' : ''}${have ? `${have} Text${have > 1 ? 'e' : ''} auf diesem Gerät gespeichert.` : 'Noch keine Texte gespeichert.'}${n ? ` ${n} Lied${n > 1 ? 'ern' : ''} fehlt der Text noch.` : ''}</p>
        ${n ? '<button class="btn small" id="lyrGo">Alle Texte jetzt laden</button><div class="small muted" style="margin-top:8px">Dann kannst du auch ohne Empfang mitsingen, z. B. am Lagerfeuer.</div>' : ''}`;
    const go = $('#lyrGo'), st = $('#lyrStop');
    if (st) st.onclick = () => { loading = false; };
    if (go) go.onclick = async () => {
      loading = true; lyrAll();
      const r = await Lyrics.loadAll((i, k, song) => { if (gone) return; $('#lyrMsg').textContent = `${i + 1} von ${k}: ${song.title}`; $('#lyrBar').style.width = Math.round(100 * (i + 1) / k) + '%'; }, () => !loading || gone);
      loading = false;
      if (!gone) lyrAll(r.state ? (r.state === 'offline' ? 'Keine Internetverbindung.' : 'Die Textdatenbank antwortet gerade nicht.') : `${r.ok} geladen${r.n > r.ok ? `, ${r.n - r.ok} nicht gefunden` : ''}.`);
    };
  }
  lyrAll();
  $('#sLefty').onchange = e => { s.lefty = e.target.checked; Store.save(); };
  $('#sClick').onchange = e => { s.clickSound = e.target.checked; Store.save(); };
  $('#sGoal').oninput = e => { s.dailyGoal = +e.target.value; $('#goalV').textContent = s.dailyGoal + ' XP'; Store.save(); };
  $('#sSens').oninput = e => { s.sensitivity = +e.target.value; $('#sensV').textContent = Math.round(s.sensitivity * 100) + ' %'; Store.save(); };
  $('#sA4').oninput = e => { s.a4 = +e.target.value; $('#a4V').textContent = s.a4 + ' Hz'; Store.save(); };
  $('#exp').onclick = async () => { if (await Backup.run()) { $('#bkWhen').textContent = Backup.when(); UI.toast('Gesichert'); } };
  $('#imp').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { Store.importJson(await f.text()); UI.toast('Sicherung geladen'); location.hash = '#/'; }
    catch (err) { UI.toast('Das ist keine Saitenweg-Sicherung. Es wurde nichts geändert.', 3500); }
  };
  $('#intro').onclick = () => { location.hash = '#/welcome'; };
  let armed = false;
  $('#rst').onclick = e => {
    if (!armed) { armed = true; e.target.textContent = 'Wirklich? Nochmal tippen'; setTimeout(() => { armed = false; e.target.textContent = 'Fortschritt zurücksetzen'; }, 3000); return; }
    Store.reset(); Music.setGerman(true); UI.toast('Zurückgesetzt'); location.hash = '#/';
  };
  return () => { gone = true; };
};
