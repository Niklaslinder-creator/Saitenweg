/* Speicherung des Fortschritts lokal im Browser (localStorage). Keine Server, keine Konten. */
window.Store = (function () {
  const KEY = 'saitenweg.v1';
  const defaults = {
    xp: 0,
    days: {},            // 'YYYY-MM-DD' -> xp an diesem Tag
    settings: { theme: 'wood', tuning: 'standard', lefty: false, german: true, dailyGoal: 50, a4: 440, sensitivity: 0.5, clickSound: true, autoLyrics: true },
    songs: {},           // id -> { best: 0-100, plays: n }
    quiz: {},            // topic -> { right, total, best }
    chords: {},          // chordName -> { hits, tries }
    changes: {},         // 'C-G' -> best changes/min
    noteGame: { best: 0 },
    tuned: 0,
    mySongs: [],
    lyrics: {},          // geladene oder eingefügte Songtexte: Lied- oder Tab-id -> Text (nur auf diesem Gerät)
    spots: {},           // schwere Akkordwechsel pro Lied, siehe spots.js
    rep: {},             // Repertoire: was du gerade lernst und was du kannst, siehe repertoire.js
    path: {},            // manuell abgehakte Lernpfad-Schritte
    onboarded: false,
    skill: 0,            // 0 neu, 1 ein paar Akkorde, 2 schon länger         // eigene Lieder aus dem Editor
  };
  let state = load();

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return structuredClone(defaults);
      const s = JSON.parse(raw);
      return Object.assign(structuredClone(defaults), s, { settings: Object.assign({}, defaults.settings, s.settings || {}) });
    } catch (e) { return structuredClone(defaults); }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { window.dispatchEvent(new Event('savefail')); } }

  function today(d = new Date()) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function addXp(n) {
    n = Math.round(n);
    if (n <= 0) return;
    state.xp += n;
    const t = today();
    state.days[t] = (state.days[t] || 0) + n;
    save();
    window.dispatchEvent(new CustomEvent('xp', { detail: n }));
  }
  function todayXp() { return state.days[today()] || 0; }
  function streak() {
    let s = 0;
    const d = new Date();
    if (!state.days[today(d)]) d.setDate(d.getDate() - 1); // heute noch nicht geübt: Streak von gestern zählt noch
    while (state.days[today(d)]) { s++; d.setDate(d.getDate() - 1); }
    return s;
  }
  function last7() {
    const out = [];
    const d = new Date();
    d.setDate(d.getDate() - 6);
    for (let i = 0; i < 7; i++) { out.push({ date: new Date(d), xp: state.days[today(d)] || 0 }); d.setDate(d.getDate() + 1); }
    return out;
  }
  function level() {
    // Level-Kurve: jedes Level braucht etwas mehr XP
    let lv = 1, need = 100, rest = state.xp;
    while (rest >= need) { rest -= need; lv++; need = Math.round(need * 1.25); }
    return { lv, rest, need };
  }
  function recordQuiz(topic, right, total) {
    const q = state.quiz[topic] || { right: 0, total: 0, best: 0 };
    q.right += right; q.total += total;
    q.best = Math.max(q.best, Math.round(100 * right / Math.max(1, total)));
    state.quiz[topic] = q; save();
  }
  function recordSong(id, score) {
    const s = state.songs[id] || { best: 0, plays: 0 };
    s.plays++; s.best = Math.max(s.best, score); s.last = Date.now();
    state.songs[id] = s; save();
  }
  function recordChord(name, hit) {
    const c = state.chords[name] || { hits: 0, tries: 0 };
    c.tries++; if (hit) c.hits++;
    state.chords[name] = c; save();
  }
  function exportJson() { return JSON.stringify(state, null, 2); }
  function importJson(txt) {
    const s = JSON.parse(txt);
    if (!s || typeof s !== 'object' || !s.days || !s.settings) throw new Error('keine Saitenweg-Sicherung');   // fremde Datei: nichts überschreiben
    state = Object.assign(structuredClone(defaults), s, { settings: Object.assign({}, defaults.settings, s.settings) });
    save();
  }
  function reset() { state = structuredClone(defaults); save(); }

  return {
    get s() { return state; }, save, addXp, todayXp, streak, last7, level,
    recordQuiz, recordSong, recordChord, exportJson, importJson, reset, today,
  };
})();
