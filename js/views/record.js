window.Views = window.Views || {};

/* Kleine Datenbank für Aufnahmen (IndexedDB, bleibt auf dem Gerät) */
const Takes = (function () {
  let dbp = null;
  function db() {
    if (!dbp) dbp = new Promise((res, rej) => {
      const r = indexedDB.open('saitenweg', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('takes', { keyPath: 'id' });
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    return dbp;
  }
  const tx = async (mode, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction('takes', mode); const st = t.objectStore('takes'); const out = fn(st); t.oncomplete = () => res(out && out.result); t.onerror = () => rej(t.error); }); };
  return {
    all: () => tx('readonly', st => st.getAll()).then(a => (a || []).sort((x, y) => y.id - x.id)),
    put: take => tx('readwrite', st => st.put(take)),
    del: id => tx('readwrite', st => st.delete(id)),
  };
})();

/* ---------- Aufnehmen & Anhören ---------- */
PRACTICE['record'] = function (el, ctx) {
  ctx.setTitle('Aufnehmen');
  const { ICON, esc } = UI;
  let rec = null, chunks = [], t0 = 0, raf = 0, clock = null, urls = [];
  const S = Object.assign({ metro: false, bpm: 80 }, JSON.parse(sessionStorage.getItem('recOpt') || '{}'));
  const save = () => sessionStorage.setItem('recOpt', JSON.stringify(S));

  function mime() {
    if (!window.MediaRecorder) return null;
    for (const m of ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg']) if (MediaRecorder.isTypeSupported(m)) return m;
    return '';
  }

  function layout() {
    el.innerHTML = `
      <div class="lesson">Nimm dich beim Spielen auf und hör es dir danach an. So hörst du Dinge, die dir beim Spielen nicht auffallen: schnarrende Saiten, unsaubere Wechsel, wackliges Tempo. Die Aufnahmen bleiben nur auf diesem Gerät.</div>
      <div class="card center" style="padding:22px 16px">
        <button class="rec-btn" id="recBtn" aria-label="Aufnahme starten"><i></i></button>
        <div class="timer-big" id="recTime" style="font-size:40px;margin-top:12px">0:00</div>
        <div class="meter" style="margin-top:10px"><i id="recLvl"></i></div>
        <p class="small muted" id="recHint" style="margin:8px 0 0">Tippe auf den roten Knopf</p>
      </div>
      <div class="card">
        <div class="setting" style="padding-top:0"><div><b>Metronom dazu</b><div class="small muted">Klick läuft mit (am besten mit Kopfhörern)</div></div><label class="switch"><input type="checkbox" id="recMetro" ${S.metro ? 'checked' : ''}><i></i></label></div>
        <div class="row" style="margin-top:8px"><b class="grow">Tempo</b><span id="recBpmV">${S.bpm} BPM</span></div>
        <input type="range" id="recBpm" min="40" max="160" step="2" value="${S.bpm}" style="margin:10px 0 0">
      </div>
      <h2>Deine Aufnahmen</h2>
      <div id="recList"><p class="small muted">Lade …</p></div>`;
    el.querySelector('#recBtn').onclick = () => rec ? stopRec() : startRec();
    el.querySelector('#recMetro').onchange = e => { S.metro = e.target.checked; save(); };
    el.querySelector('#recBpm').oninput = e => { S.bpm = +e.target.value; save(); el.querySelector('#recBpmV').textContent = S.bpm + ' BPM'; if (clock) clock.bpm = S.bpm; };
    list();
    meter();
  }

  function meter() {
    cancelAnimationFrame(raf);
    (function f() {
      raf = requestAnimationFrame(f);
      const p = AudioEngine.detectPitch();
      const lv = el.querySelector('#recLvl');
      if (lv && p) { const v = Math.min(1, Math.sqrt(p.rms || 0) * 3.2); lv.style.width = v * 100 + '%'; lv.style.background = v > 0.9 ? 'var(--bad)' : 'var(--good)'; }
      if (rec) { const sec = Math.floor((performance.now() - t0) / 1000); el.querySelector('#recTime').textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; if (sec >= 600) stopRec(); }
    })();
  }

  function startRec() {
    const m = mime();
    if (m === null) { UI.toast('Dein Browser kann hier leider nicht aufnehmen', 3000); return; }
    chunks = [];
    try { rec = new MediaRecorder(AudioEngine.stream, m ? { mimeType: m } : undefined); }
    catch (e) { UI.toast('Aufnahme nicht möglich: ' + e.message, 3000); rec = null; return; }
    rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    rec.onstop = async () => {
      const type = rec.mimeType || m || 'audio/webm';
      const blob = new Blob(chunks, { type });
      const dur = Math.round((performance.now() - t0) / 1000);
      rec = null;
      if (blob.size > 0) {
        const d = new Date();
        await Takes.put({ id: Date.now(), name: `Aufnahme ${d.toLocaleDateString('de-DE')} ${d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}`, dur, type, blob });
        Store.addXp(3);
      }
      list();
    };
    rec.start(500);
    t0 = performance.now();
    el.querySelector('#recBtn').classList.add('on');
    el.querySelector('#recHint').textContent = 'Aufnahme läuft … zum Beenden nochmal tippen';
    if (S.metro) clock = AudioEngine.createClock({ bpm: S.bpm, beatsPerBar: 4, clicks: false, onSchedule: (k, t) => AudioEngine.click(t, k % 4 === 0, true) }).start();
  }
  function stopRec() {
    if (clock) { clock.stop(); clock = null; }
    if (rec && rec.state !== 'inactive') rec.stop();
    const b = el.querySelector('#recBtn'); if (b) b.classList.remove('on');
    const h = el.querySelector('#recHint'); if (h) h.textContent = 'Gespeichert. Unten anhören.';
  }

  async function list() {
    const box = el.querySelector('#recList');
    if (!box) return;
    let takes = [];
    try { takes = await Takes.all(); } catch (e) { box.innerHTML = '<p class="small muted">Aufnahmen können hier nicht gespeichert werden.</p>'; return; }
    urls.forEach(u => URL.revokeObjectURL(u)); urls = [];
    if (!takes.length) { box.innerHTML = '<p class="small muted">Noch keine Aufnahmen.</p>'; return; }
    box.innerHTML = takes.map(t => {
      const u = URL.createObjectURL(t.blob); urls.push(u);
      const ext = /mp4/.test(t.type) ? 'm4a' : /ogg/.test(t.type) ? 'ogg' : 'webm';
      return `<div class="card take" data-id="${t.id}">
        <div class="row"><b class="grow">${esc(t.name)}</b><span class="small muted">${Math.floor(t.dur / 60)}:${String(t.dur % 60).padStart(2, '0')}</span></div>
        <audio controls preload="metadata" src="${u}" style="width:100%;margin-top:10px"></audio>
        <div class="row" style="margin-top:6px;justify-content:flex-end;gap:8px">
          <a class="btn small ghost" href="${u}" download="${esc(t.name.replace(/[^\w äöüÄÖÜß.-]/g, '-'))}.${ext}">Sichern</a>
          <button class="btn small ghost" data-del="${t.id}" style="color:var(--bad)">Löschen</button></div></div>`;
    }).join('');
    box.querySelectorAll('[data-del]').forEach(b => {
      let armed = false;
      b.onclick = async () => {
        if (!armed) { armed = true; b.textContent = 'Wirklich?'; setTimeout(() => { armed = false; if (b.isConnected) b.textContent = 'Löschen'; }, 2500); return; }
        await Takes.del(+b.dataset.del); list();
      };
    });
  }

  UI.micGate(el, 'Damit die App dich aufnehmen kann. Die Aufnahme bleibt auf deinem Gerät.', layout);
  return () => { cancelAnimationFrame(raf); if (rec) stopRec(); if (clock) clock.stop(); setTimeout(() => urls.forEach(u => URL.revokeObjectURL(u)), 1000); };
};
