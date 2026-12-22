/* Texterkennung (OCR) für Screenshots von Chord-Sheets und Tabs.
   Läuft komplett auf dem Gerät: Tesseract als WebAssembly (vendor/tesseract, Apache-2.0).
   Die ca. 5 MB werden erst geladen, wenn man zum ersten Mal ein Bild einfügt, und dann offline gespeichert.

   Ablauf pro Bild: Graustufen → Tab-Notenzeilen im Bild suchen (6 gleich weit entfernte Linien) →
   Text mit Wort-Positionen erkennen → Strumming-Pfeile und Griffbilder im Bild suchen → übersehene
   Akkorde nachlesen → Spalten ordnen, Zeilen bilden → Akkordzeilen über den passenden Buchstaben
   der Textzeile ausrichten → Tabs als Text-Tab nachbauen. Mehrere Screenshots werden an der
   Überlappung zusammengesetzt.

   Seiten aus PDF- und Word-Dateien (js/files.js) bringen ihre Wörter schon mit (pg.exact): Dann entfällt die
   Texterkennung samt ihrer Korrekturen, das Setzen der Akkorde, Spalten und Tabs bleibt dasselbe. */
window.OCR = (function () {
  const BASE = window.OCR_BASE || new URL('vendor/tesseract/', location.href).href;
  let worker = null, workerLang = null, progressCb = null;

  function loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src; s.onload = res;
      s.onerror = () => rej(new Error('Die Texterkennung konnte nicht geladen werden. Beim ersten Mal braucht es Internet.'));
      document.head.appendChild(s);
    });
  }
  function simd() {
    try { return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); }
    catch (e) { return false; }
  }
  async function getWorker(lang) {
    if (!window.Tesseract) await loadScript(BASE + 'tesseract.min.js');
    if (worker && workerLang === lang) return worker;
    if (worker) { try { await worker.terminate(); } catch (e) {} worker = null; }
    const core = BASE + (simd() ? 'tesseract-core-simd-lstm.wasm.js' : 'tesseract-core-lstm.wasm.js');
    worker = await Tesseract.createWorker(lang, 1, {
      workerPath: BASE + 'worker.min.js', corePath: core, langPath: BASE + 'lang', workerBlobURL: false,
      logger: m => progressCb && progressCb(m),
    });
    workerLang = lang;
    return worker;
  }
  async function release() { if (worker) { try { await worker.terminate(); } catch (e) {} worker = null; workerLang = null; } }

  /* ---------- Bild vorbereiten ---------- */
  async function prepare(file) {
    const ready = file instanceof HTMLCanvasElement;   // fertig gezeichnete PDF-Seite
    const url = ready ? '' : URL.createObjectURL(file);
    try {
      const img = ready ? file : await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Ein Bild konnte nicht gelesen werden.')); i.src = url; });
      const w0 = ready ? img.width : img.naturalWidth, h0 = ready ? img.height : img.naturalHeight;
      const sc = ready ? 1 : w0 > 1500 ? 1500 / w0 : w0 < 900 ? Math.min(2.2, 1100 / w0) : 1;
      const c = document.createElement('canvas');
      const W = c.width = Math.round(w0 * sc), H = c.height = Math.round(h0 * sc);
      const g = c.getContext('2d', { willReadFrequently: true });
      g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
      g.drawImage(img, 0, 0, W, H);
      const d = g.getImageData(0, 0, W, H), px = d.data;
      const lum = new Uint8Array(W * H), hist = new Uint32Array(256);
      for (let i = 0, k = 0; k < lum.length; i += 4, k++) {
        const y = (px[i] * 299 + px[i + 1] * 587 + px[i + 2] * 114) / 1000 | 0;
        lum[k] = y; hist[y]++;
      }
      let bg = 0;
      for (let v = 1; v < 256; v++) if (hist[v] > hist[bg]) bg = v;
      const dark = bg < 110;
      // Hintergrundfarbe; alles, was sich davon abhebt, wird dunkle Schrift auf Weiß
      // (so werden auch farbige Akkorde im Dark Mode gut lesbar)
      let br = 0, bgg = 0, bb = 0, bn = 0;
      for (let i = 0, k = 0; k < lum.length; i += 16, k += 4) if (Math.abs(lum[k] - bg) <= 2) { br += px[i]; bgg += px[i + 1]; bb += px[i + 2]; bn++; }
      br /= bn || 1; bgg /= bn || 1; bb /= bn || 1;
      for (let i = 0, k = 0; k < lum.length; i += 4, k++) {
        const dist = Math.max(Math.abs(px[i] - br), Math.abs(px[i + 1] - bgg), Math.abs(px[i + 2] - bb));
        const y = 255 - Math.min(255, Math.round(dist * 1.1));
        lum[k] = y; px[i] = px[i + 1] = px[i + 2] = y; px[i + 3] = 255;
      }
      g.putImageData(d, 0, 0);
      return { canvas: c, W, H, lum, thr: 175, dark };
    } finally { if (url) URL.revokeObjectURL(url); }
  }

  /* ---------- Tabs: 6 gleich weit entfernte, fast durchgehende Linien ---------- */
  function findStaffs(pg, L = 6) {
    const { lum, W, H, thr } = pg;
    const bands = [];
    let cur = null;
    for (let y = 0; y < H; y++) {
      let n = 0, a = -1, b = -1;
      const row = y * W;
      for (let x = 0; x < W; x++) if (lum[row + x] < thr) { n++; if (a < 0) a = x; b = x; }
      const ok = a >= 0 && b - a > W * 0.3 && n / (b - a + 1) > 0.34;
      if (ok) {
        if (cur && y - cur.y1 <= 2) { cur.y1 = y; cur.x0 = Math.min(cur.x0, a); cur.x1 = Math.max(cur.x1, b); }
        else { cur = { y0: y, y1: y, x0: a, x1: b }; bands.push(cur); }
      }
    }
    bands.forEach(b => { b.yc = (b.y0 + b.y1) / 2; });
    const thin = bands.filter(b => b.y1 - b.y0 < H * 0.012);
    const staffs = [];
    for (let i = 0; i + L - 1 < thin.length; i++) {
      const six = thin.slice(i, i + L);
      const gaps = six.slice(1).map((b, k) => b.yc - six[k].yc);
      const med = gaps.slice().sort((a, b) => a - b)[2];
      if (med < (pg.exact ? 7 : 12) || med > H * 0.08) continue;
      if (!gaps.every(g => Math.abs(g - med) < med * 0.22)) continue;
      const x0s = six.map(b => b.x0).sort((a, b) => a - b), x1s = six.map(b => b.x1).sort((a, b) => a - b);
      if (x0s[L - 1] - x0s[0] > W * 0.12) continue;
      staffs.push({ bands: six, sp: med, x0: x0s[0], x1: x1s[L - 1], top: six[0].yc - med * 0.55, bottom: six[L - 1].yc + med * 0.55 });
      i += L - 1;
    }
    return staffs;
  }

  /* Glyphen (Bundzahlen) und Taktstriche einer Notenzeile finden */
  function staffGlyphs(pg, st) {
    const { lum, W, thr } = pg;
    const dk = (x, y) => lum[y * W + x] < thr;
    const out = [];
    st.bands.forEach((b, s) => {
      const half = st.sp * 0.44, th0 = b.y0 - 2, th1 = b.y1 + 2;
      const top = Math.round(b.yc - half), bot = Math.round(b.yc + half);
      const ink = [];
      for (let x = Math.max(0, st.x0 - Math.round(st.sp)); x <= Math.min(W - 1, st.x1 + 2); x++) {
        let n = 0;
        for (let y = top; y <= bot; y++) if ((y < th0 || y > th1) && dk(x, y)) n++;
        ink.push(n >= 2 ? x : -1);
      }
      let span = null;
      const spans = [];
      ink.forEach(x => {
        if (x < 0) { if (span && x < 0) { spans.push(span); span = null; } return; }
        if (span && x - span.x1 <= 1) span.x1 = x; else { if (span) spans.push(span); span = { x0: x, x1: x }; }
      });
      if (span) spans.push(span);
      spans.forEach(sp => {
        let y0 = 1e9, y1 = -1;
        for (let x = sp.x0; x <= sp.x1; x++) for (let y = top; y <= bot; y++) if (dk(x, y)) { if (y < y0) y0 = y; if (y > y1) y1 = y; }
        sp.s = s; sp.y0 = y0; sp.y1 = y1; sp.cx = (sp.x0 + sp.x1) / 2;
        sp.bar = (y1 - y0) > st.sp * 0.58 && (sp.x1 - sp.x0) <= Math.max(5, st.sp * 0.35);
        out.push(sp);
      });
    });
    return out;
  }

  /* Zeichenbreite einer Tab-Zeile: aus dem Abstand der Striche "-" (Monospace-Schrift),
     sonst die kleinste Breite, bei der alle Ziffern und Taktstriche auf einem Raster liegen. */
  function staffCharWidth(pg, st, glyphs) {
    const { lum, W, thr } = pg;
    const periods = [];
    st.bands.forEach(b => {
      const y = Math.round(b.yc);
      let run = -1, starts = [];
      for (let x = st.x0; x <= st.x1; x++) {
        const d = lum[y * W + x] < thr;
        if (d && run < 0) { run = x; starts.push({ x, len: 0 }); }
        if (!d && run >= 0) { starts[starts.length - 1].len = x - run; run = -1; }
      }
      for (let i = 1; i < starts.length; i++) {
        const a = starts[i - 1], c = starts[i];
        if (a.len > 2 && c.len > 2 && a.len < st.sp && Math.abs(a.len - c.len) <= 3) periods.push(c.x - a.x);
      }
    });
    if (periods.length >= 12) {
      const p = median(periods);
      const close = periods.filter(x => Math.abs(x - p) <= 2).length;
      if (close / periods.length > 0.6) return p;
    }
    const notes = glyphs.filter(g => !g.bar);
    const inkW = median(notes.map(g => g.x1 - g.x0 + 1)) || st.sp * 0.3;
    const xs = [...new Set(glyphs.map(g => Math.round(g.cx)))].sort((a, b) => a - b);
    if (xs.length < 3) return inkW / 0.75;
    for (let c = inkW * 0.95; c < inkW * 3; c += 0.25) {
      let err = 0;
      xs.forEach(x => { const q = (x - xs[0]) / c; err += Math.abs(q - Math.round(q)); });
      if (err / xs.length < 0.09) return c;
    }
    return inkW / 0.75;
  }

  /* Bundzahlen einer Notenzeile direkt aus dem Text des PDFs (auch eingeklammert oder x für abgedämpft) */
  function staffDigits(pg, st) {
    const out = [];
    pg.words.forEach(w => {
      const cy = (w.y0 + w.y1) / 2;
      if (cy < st.top - st.sp * 0.2 || cy > st.bottom + st.sp * 0.2 || !/^[\d()<>\[\]xX]+$/.test(w.t)) return;
      let s = 0;
      st.bands.forEach((b, k) => { if (Math.abs(b.yc - cy) < Math.abs(st.bands[s].yc - cy)) s = k; });
      let cur = null;
      w.s.forEach(sy => {
        if (!/[\dxX]/.test(sy.t)) { cur = null; return; }
        if (cur && sy.x0 - cur.x1 < (sy.x1 - sy.x0) * 0.5) { cur.t += sy.t; cur.x1 = sy.x1; }
        else { cur = { s, t: sy.t.toLowerCase(), x0: sy.x0, x1: sy.x1 }; out.push(cur); }
      });
    });
    out.forEach(g => { g.cx = (g.x0 + g.x1) / 2; });
    return out.filter(g => g.t === 'x' || (/^\d{1,2}$/.test(g.t) && +g.t <= 24));
  }
  /* Gedruckte Tab (Notensatz) → Text-Tab. Im Notensatz stehen längere Töne weiter auseinander, aber nicht im
     gleichen Verhältnis: Der Abstand zum kleinsten Abstand der Zeile ergibt den Notenwert (ungefähr). */
  function typedStaff(st, notes, bars, startX) {
    const xs = [];
    notes.slice().sort((a, b) => a.cx - b.cx).forEach(n => { const c = xs[xs.length - 1]; if (c && n.cx - c.x < st.sp * 0.5) c.ns.push(n); else xs.push({ x: n.cx, ns: [n] }); });
    const barX = [];
    bars.filter(b => b.cx > startX + st.sp).sort((a, b) => a.cx - b.cx).forEach(b => { const c = barX[barX.length - 1]; if (c && b.cx - c.x < st.sp * 0.6) c.n++; else barX.push({ x: b.cx, n: 1 }); });
    const lim = barX.filter(b => b.n >= 4).map(b => b.x);
    if (!lim.length || st.x1 - lim[lim.length - 1] > st.sp * 1.5) lim.push(st.x1);
    const gaps = [];
    xs.forEach((c, i) => { const nx = xs[i + 1]; if (nx && !lim.some(b => b > c.x && b < nx.x)) gaps.push(nx.x - c.x); });
    gaps.sort((a, b) => a - b);
    const g0 = gaps[Math.floor(gaps.length * 0.1)] || st.sp * 2;
    const steps = d => { const r = d / g0; return r < 1.3 ? 1 : r < 1.8 ? 2 : r < 2.15 ? 3 : r < 3 ? 4 : r < 3.8 ? 6 : 8; };
    const cell = notes.some(n => n.t.length > 1) ? 3 : 2;
    const lines = ['e|', 'B|', 'G|', 'D|', 'A|', 'E|'];
    let from = startX;
    lim.forEach(b => {
      const inBar = xs.filter(c => c.x > from && c.x < b);
      const len = inBar.map((c, i) => steps((inBar[i + 1] ? inBar[i + 1].x : b) - c.x));
      inBar.forEach((c, i) => lines.forEach((l, s) => { const n = c.ns.find(q => q.s === s); lines[s] += (n ? n.t : '').padEnd(len[i] * cell, '-'); }));
      if (!inBar.length) lines.forEach((l, s) => { lines[s] += '-'.repeat(cell * 4); });
      lines.forEach((l, s) => { lines[s] += '|'; });
      from = b;
    });
    return { lines, notes: notes.length, y: st.top, x: st.x0, x1: st.x1, engraved: true };
  }

  /* Text-Tabs im PDF- oder Word-Text: Zeilen wie e|--3--0--| Zeichen für Zeichen übernehmen */
  function textTabs(pg) {
    const segs = [];
    rowsOf(pg.words).forEach(r => {
      let cur = null;
      r.ws.forEach(w => {
        const cw = (w.x1 - w.x0) / w.t.length;
        if (cur && w.x0 - cur.x1 < (cur.tab ? 9 : 40) * cw) { cur.t += ' '.repeat(Math.max(1, Math.round((w.x0 - cur.x1) / cw))) + w.t; cur.x1 = w.x1; cur.ws.push(w); }
        else { cur = { t: w.t, x0: w.x0, x1: w.x1, y0: r.y0, y1: r.y1, ws: [w] }; segs.push(cur); }
        cur.tab = /[-–]{3,}/.test(cur.t);
      });
    });
    const tabs = [], used = new Set();
    const isTab = s => Sheet.isTabLine(s.t);
    segs.forEach((s, i) => {
      if (used.has(s) || !isTab(s)) return;
      const blk = [s];
      const under = a => segs.find(n => !used.has(n) && !blk.includes(n) && n.y0 > a.y0 + (a.y1 - a.y0) * 0.4 && n.y0 - a.y1 < (a.y1 - a.y0) * 1.1 && Math.abs(n.x0 - a.x0) < (a.y1 - a.y0) * 3 && isTab(n));
      for (let n = under(s); n && blk.length < 6; n = under(n)) blk.push(n);
      if (blk.length < 4) return;
      blk.forEach(b => used.add(b));
      const x0 = Math.min(...blk.map(b => b.x0)), cw = (s.x1 - s.x0) / s.t.length, h = s.y1 - s.y0;
      // Zählzeiten oder „PM---“ direkt darüber bleiben bei der Tab
      const note = segs.find(n => !used.has(n) && n.y1 <= s.y0 + h * 0.4 && s.y0 - n.y1 < h * 1.1 && n.x0 >= x0 - cw && n.x0 < s.x1 && Sheet.isTabNote(n.t));
      const lines = blk.map(b => b.t);
      if (note) { used.add(note); lines.unshift(' '.repeat(Math.max(0, Math.round((note.x0 - x0) / cw))) + note.t); }
      tabs.push({ lines, notes: 1, y: (note || s).y0, x: x0, x1: Math.max(...blk.map(b => b.x1)), y0: (note || s).y0, y1: blk[blk.length - 1].y1, len: Math.max(...blk.map(b => b.t.length)) });
    });
    const gone = new Set([...used].flatMap(s => s.ws));
    pg.words = pg.words.filter(w => !gone.has(w));
    return tabs;
  }

  /* Notenzeile → Text-Tab (6 Zeilen) */
  async function readStaff(pg, st) {
    let glyphs = staffGlyphs(pg, st);
    const typed = pg.exact ? staffDigits(pg, st) : [];
    if (typed.length) glyphs = glyphs.filter(g => g.bar && !typed.some(t => t.s === g.s && g.cx > t.x0 - 2 && g.cx < t.x1 + 2)).concat(typed);
    const bars = glyphs.filter(g => g.bar);
    // Beginn der Zeile: erster Taktstrich; davor steht die Saitenbezeichnung (e, B, G …)
    const firstBars = [0, 1, 2, 3, 4, 5].map(s => bars.filter(g => g.s === s).sort((a, b) => a.x0 - b.x0)[0]).filter(g => g && g.x0 - st.x0 < st.sp * 1.5);
    let startX;
    if (firstBars.length >= 3) startX = median(firstBars.map(g => g.cx));
    else {
      // Ohne Taktstrich: erste Glyphe ganz links ist die Saitenbezeichnung
      const firsts = [0, 1, 2, 3, 4, 5].map(s => glyphs.filter(g => g.s === s).sort((a, b) => a.x0 - b.x0)[0]).filter(Boolean);
      startX = firsts.length >= 4 && firsts.every(g => g.x0 - st.x0 < st.sp * 0.8) ? median(firsts.map(g => g.x1)) + 2 : st.x0;
    }
    const notes = glyphs.filter(g => !g.bar && g.x0 > startX);
    if (!notes.length) return { lines: [], notes: 0, y: st.top };
    if (typed.length) return typedStaff(st, notes, bars, startX);
    const cw = staffCharWidth(pg, st, glyphs.filter(g => g.cx >= startX - 2));
    // Alle Glyphen nebeneinander in eine saubere Zeile setzen und als eine Textzeile erkennen lassen
    const gh = Math.max(...notes.map(g => g.y1 - g.y0 + 1));
    const scale = gh < 34 ? 40 / gh : 1;
    const gap = Math.round(gh * 0.45 * scale), pad = Math.round(gh * 1.5 * scale);
    // Die erste Glyphe kommt doppelt an den Anfang: Tesseract übersieht gern das erste Zeichen einer Zeile
    const list = [Object.assign({}, notes[0], { dummy: true })].concat(notes);
    let cx = pad;
    list.forEach(g => { g.px0 = cx; cx += Math.round((g.x1 - g.x0 + 1) * scale) + gap; });
    const c = document.createElement('canvas');
    c.width = cx + pad; c.height = Math.round(gh * scale) + 2 * pad;
    const g2 = c.getContext('2d');
    g2.fillStyle = '#fff'; g2.fillRect(0, 0, c.width, c.height);
    const id = g2.getImageData(0, 0, c.width, c.height), px = id.data;
    list.forEach(g => {
      for (let y = g.y0; y <= g.y1; y++) for (let x = g.x0; x <= g.x1; x++) {
        const v = pg.lum[y * pg.W + x];
        if (v > 235) continue;
        const X0 = Math.round(g.px0 + (x - g.x0) * scale), Y0 = Math.round(pad + (y - g.y0 + (gh - (g.y1 - g.y0 + 1)) / 2) * scale);
        for (let dy = 0; dy < Math.ceil(scale); dy++) for (let dx = 0; dx < Math.ceil(scale); dx++) {
          const k = ((Y0 + dy) * c.width + X0 + dx) * 4;
          if (k >= 0 && k < px.length) px[k] = px[k + 1] = px[k + 2] = Math.min(px[k], v);
        }
      }
    });
    g2.putImageData(id, 0, 0);
    const w = await getWorker(workerLang || 'eng');
    await w.setParameters({ tessedit_pageseg_mode: '7', tessedit_char_whitelist: '0123456789hpbrx/~' });
    const words = [];
    try {
      const { data } = await w.recognize(c, {}, { blocks: true, text: false });
      (data.blocks || []).forEach(bl => (bl.paragraphs || []).forEach(p => (p.lines || []).forEach(l => (l.words || []).forEach(wd => (wd.symbols || []).forEach(sy => words.push({ t: sy.text, cx: (sy.bbox.x0 + sy.bbox.x1) / 2 }))))));
    } finally { await w.setParameters({ tessedit_char_whitelist: '' }); }
    const cells = [];
    notes.forEach(g => {
      const mine = words.filter(x => x.cx >= g.px0 - gap / 2 && x.cx <= g.px0 + (g.x1 - g.x0 + 1) * scale + gap / 2);
      if (!mine.length) return;
      let t = mine.map(x => x.t).join('').replace(/[^\dx]/g, '');
      if (!t) return;
      if (t !== 'x') t = t.replace(/x/g, '').slice(0, 2);
      if (!t) return;
      cells.push({ s: g.s, col: Math.max(1, Math.round((g.cx - startX) / cw - (t.length > 1 ? 0.5 : 0))), t });
    });
    // Benachbarte Einzelziffern ohne Strich dazwischen = zweistellige Zahl (z. B. 1 und 2 → 12)
    cells.sort((a, b) => a.s - b.s || a.col - b.col);
    for (let i = 1; i < cells.length; i++) {
      const a = cells[i - 1], b = cells[i];
      if (a.s === b.s && b.col - a.col === 1 && a.t.length === 1 && b.t.length === 1 && +(a.t + b.t) <= 24) { a.t += b.t; cells.splice(i--, 1); }
    }
    const barCols = [...new Set(bars.filter(g => g.cx > startX + cw * 0.5).map(g => Math.round((g.cx - startX) / cw)))];
    const L = Math.max(Math.round((st.x1 - startX) / cw), ...cells.map(c => c.col + c.t.length), ...barCols, 1);
    const names = ['e', 'B', 'G', 'D', 'A', 'E'];
    const lines = names.map((n, s) => {
      const arr = new Array(L + 1).fill('-');
      arr[0] = '|';
      barCols.forEach(k => { if (k <= L) arr[k] = '|'; });
      cells.filter(c => c.s === s).forEach(c => { for (let k = 0; k < c.t.length; k++) if (c.col + k <= L) arr[c.col + k] = c.t[k]; });
      return n + arr.join('');
    }).map((l, _, all) => (all.every(x => /\|-{1,2}$/.test(x)) ? l.replace(/-+$/, '') : l));   // Reststrich hinter dem letzten Taktstrich
    return { lines, notes: cells.length, y: st.top, x: st.x0, x1: st.x1 };
  }

  /* ---------- Grafiken: Strumming-Pfeile und Griffbilder ----------
     Chord-Seiten zeigen das Anschlagmuster meist als Pfeile (↓ ↑) über Zählzeiten (1 & 2 & …) und die
     Akkorde als Griffbilder. Beides wird hier direkt im Bild gesucht: Pfeile werden in das Muster
     übersetzt, Griffbilder und ihre Beschriftung aus dem Text entfernt. */
  function components(pg) {
    if (pg.comps) return pg.comps;
    const { W, H, lum, thr } = pg;
    const lab = new Int32Array(W * H), comps = [], st = [];
    for (let i = 0; i < W * H; i++) {
      if (lab[i] || lum[i] >= thr) continue;
      const id = comps.length + 1;
      let x0 = W, x1 = 0, y0 = H, y1 = 0, n = 0;
      lab[i] = id; st.push(i);
      while (st.length) {
        const p = st.pop(), y = (p / W) | 0, x = p - y * W;
        n++;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        for (let yy = Math.max(0, y - 1); yy <= Math.min(H - 1, y + 1); yy++) {
          for (let xx = Math.max(0, x - 1); xx <= Math.min(W - 1, x + 1); xx++) {
            const q = yy * W + xx;
            if (!lab[q] && lum[q] < thr) { lab[q] = id; st.push(q); }
          }
        }
      }
      comps.push({ id, x0, x1, y0, y1, n, w: x1 - x0 + 1, h: y1 - y0 + 1 });
    }
    pg.lab = lab; pg.comps = comps;
    return comps;
  }

  // Pfeil? Schmaler, gerader Schaft und an einem Ende eine symmetrische, spitz zulaufende Spitze.
  function arrowShape(pg, c) {
    if (c.h < 11 || c.h > pg.W * 0.12 || c.w < 3 || c.h < c.w * 0.9) return null;
    const fill = c.n / (c.w * c.h);
    if (fill < 0.08 || fill > 0.7) return null;
    const { W, lab } = pg, wid = [], cen = [];
    for (let y = c.y0; y <= c.y1; y++) {
      let a = -1, b = -1;
      for (let x = c.x0; x <= c.x1; x++) if (lab[y * W + x] === c.id) { if (a < 0) a = x; b = x; }
      wid.push(b - a + 1); cen.push((a + b) / 2);
    }
    const h = c.h, maxW = Math.max(...wid), s = median(wid);
    if (s > maxW * 0.5) return null;
    const head = wid.map(v => v >= Math.max(maxW * 0.6, s * 1.8));
    const a = head.indexOf(true), b = head.lastIndexOf(true);
    if (a < 0) return null;
    for (let k = a; k <= b; k++) if (wid[k] < maxW * 0.4) return null;
    if (b - a + 1 > h * 0.5) return null;
    let dir, shaft, apex;
    if (a >= h * 0.35 && h - 1 - b <= h * 0.3) { dir = 'D'; shaft = wid.slice(0, a); apex = wid.slice(b + 1); }
    else if (b <= h * 0.65 && a <= h * 0.3) { dir = 'U'; shaft = wid.slice(b + 1); apex = wid.slice(0, a); }
    else return null;
    if ((dir === 'D' ? wid[h - 1] : wid[0]) > maxW * 0.55) return null;
    // Spitze als Dreieck: von der breitesten Stelle zum Ende hin gleichmäßig schmaler (nicht wie bei „t“ oder „y“ ein Sprung)
    const m = dir === 'D' ? wid.lastIndexOf(maxW) : wid.indexOf(maxW);
    const taper = dir === 'D' ? wid.slice(m) : wid.slice(0, m + 1).reverse();
    if (taper.length < Math.max(3, h * 0.12)) return null;
    for (let k = 1; k < taper.length; k++) if (taper[k - 1] - taper[k] > maxW * 0.45 || taper[k] - taper[k - 1] > 1) return null;
    // Schaft: schmal und überall gleich breit
    const sw = shaft.slice().sort((p, q) => p - q), lo = sw[Math.floor(sw.length * 0.1)], hi = sw[Math.ceil(sw.length * 0.9) - 1];
    if (shaft.length < h * 0.35 || hi > maxW * 0.4 || hi - lo > Math.max(2, maxW * 0.15)) return null;
    // die Spitze wird zum Ende hin schmaler (ein Kreuz wie † hat dort einen gleich breiten Strich)
    if (apex.length >= 4 && Math.max(...apex) - Math.min(...apex) <= 1) return null;
    const sc = dir === 'D' ? cen.slice(0, a) : cen.slice(b + 1), scx = median(sc);
    if (sc.filter(v => Math.abs(v - scx) > Math.max(1.5, s)).length > sc.length * 0.15) return null;
    const hc = cen.slice(a, b + 1).reduce((t, v) => t + v, 0) / (b - a + 1);
    if (Math.abs(hc - scx) > Math.max(1.5, maxW * 0.15)) return null;
    return { dir, x: scx, y0: c.y0, y1: c.y1, h, id: c.id };
  }

  // Gleich große Pfeile nebeneinander bilden ein Anschlagmuster
  function arrowBands(pg) {
    // sicher erkannte Wörter enthalten keine Pfeile
    const sure = (pg.words || []).filter(w => w.c >= 85 && /^[A-Za-zÄÖÜäöüß']{3,}[.,!?]?$/.test(w.t));
    const inWord = a => sure.some(w => a.x > w.x0 && a.x < w.x1 && (a.y0 + a.y1) / 2 > w.y0 && (a.y0 + a.y1) / 2 < w.y1);
    const arrows = components(pg).map(c => arrowShape(pg, c)).filter(Boolean)
      .filter(a => !inWord(a) && !pg.staffs.some(st => a.y1 > st.top - 4 && a.y0 < st.bottom + 4))
      .sort((p, q) => p.y0 - q.y0);
    const rows = [];
    arrows.forEach(a => {
      const cy = (a.y0 + a.y1) / 2;
      const r = rows.find(r => Math.abs(r.cy - cy) < r.h * 0.35 && a.h > r.h * 0.7 && a.h < r.h * 1.4);
      if (r) r.items.push(a); else rows.push({ cy, h: a.h, items: [a] });
    });
    const bands = [];
    rows.forEach(r => {
      r.items.sort((p, q) => p.x - q.x);
      const gaps = r.items.slice(1).map((a, k) => a.x - r.items[k].x);
      const g = median(gaps.filter(v => v > r.h * 0.3)) || r.h;
      let cur = [r.items[0]];
      const flush = () => { if (cur.length >= 2) bands.push({ items: cur, h: median(cur.map(a => a.h)), y0: Math.min(...cur.map(a => a.y0)), y1: Math.max(...cur.map(a => a.y1)), x0: cur[0].x, x1: cur[cur.length - 1].x }); };
      r.items.slice(1).forEach((a, k) => { if (gaps[k] > Math.max(g * 4.5, r.h * 6)) { flush(); cur = []; } cur.push(a); });
      flush();
    });
    return bands;
  }

  // Bildausschnitt einzeln lesen (Koordinaten zurück ins Gesamtbild umgerechnet)
  async function ocrCrop(pg, w, box, { psm = '7', wl = '', mask = [] } = {}) {
    const x0 = Math.max(0, Math.floor(box.x0)), y0 = Math.max(0, Math.floor(box.y0));
    const x1 = Math.min(pg.W - 1, Math.ceil(box.x1)), y1 = Math.min(pg.H - 1, Math.ceil(box.y1));
    if (x1 - x0 < 4 || y1 - y0 < 4) return [];
    if (pg.exact) return pg.words.filter(o => (o.x0 + o.x1) / 2 > x0 && (o.x0 + o.x1) / 2 < x1 && (o.y0 + o.y1) / 2 > y0 && (o.y0 + o.y1) / 2 < y1).sort((a, b) => a.x0 - b.x0);
    const sc = y1 - y0 < 40 ? 2 : 1;
    const c = document.createElement('canvas');
    c.width = (x1 - x0 + 1) * sc; c.height = (y1 - y0 + 1) * sc;
    const g = c.getContext('2d');
    g.drawImage(pg.canvas, x0, y0, x1 - x0 + 1, y1 - y0 + 1, 0, 0, c.width, c.height);
    g.fillStyle = '#fff';
    mask.forEach(m => g.fillRect((m.x0 - x0 - 1) * sc, (m.y0 - y0 - 1) * sc, (m.x1 - m.x0 + 3) * sc, (m.y1 - m.y0 + 3) * sc));
    await w.setParameters({ tessedit_pageseg_mode: psm, tessedit_char_whitelist: wl });
    const { data } = await w.recognize(c, {}, { blocks: true, text: false });
    const out = [];
    (data.blocks || []).forEach(bl => (bl.paragraphs || []).forEach(p => (p.lines || []).forEach(l => (l.words || []).forEach(wd => {
      const t = (wd.text || '').trim();
      if (!t) return;
      out.push({ t, c: wd.confidence, x0: x0 + wd.bbox.x0 / sc, x1: x0 + wd.bbox.x1 / sc, y0: y0 + wd.bbox.y0 / sc, y1: y0 + wd.bbox.y1 / sc,
        s: (wd.symbols || []).map(sy => ({ t: sy.text, x0: x0 + sy.bbox.x0 / sc, x1: x0 + sy.bbox.x1 / sc })) });
    }))));
    return out;
  }

  // Muster aus einer Pfeilreihe: Zählzeiten darunter geben das Raster, die Zeile darüber Name und Tempo
  async function readStrum(pg, band, w) {
    const bh = band.h, comps = components(pg);
    const arrowIds = new Set(band.items.map(a => a.id));
    const xa = band.x0 - bh * 1.5, xb = band.x1 + bh * 2;
    const inX = c => c.x1 > xa && c.x0 < xb;
    // Beschriftung der Zählzeiten: kleine Zeichen direkt unter den Pfeilen
    const lbl = comps.filter(c => !arrowIds.has(c.id) && inX(c) && c.y0 > band.y1 - bh * 0.1 && c.y0 < band.y1 + bh * 0.9 && c.h > bh * 0.15 && c.h < bh * 0.75 && c.w < bh * 0.6 && c.n > 4);
    let labels = [];
    if (lbl.length >= 2) {
      const top = Math.min(...lbl.map(c => c.y0));
      const line = lbl.filter(c => c.y0 < top + bh * 0.3);
      line.sort((a, b) => a.x0 - b.x0);
      line.forEach(c => { const g = labels[labels.length - 1]; if (g && c.x0 - g.x1 < bh * 0.12) { g.x1 = Math.max(g.x1, c.x1); g.y1 = Math.max(g.y1, c.y1); } else labels.push({ x0: c.x0, x1: c.x1, y0: c.y0, y1: c.y1 }); });
    }
    const labelBox = labels.length ? { x0: labels[0].x0 - 4, x1: labels[labels.length - 1].x1 + 4, y0: Math.min(...labels.map(l => l.y0)) - 3, y1: Math.max(...labels.map(l => l.y1)) + 3 } : null;
    // Ziffern der Zählzeiten lesen (1 & 2 & … oder 1 & a 2 & a …)
    let digits = [], perBeat = 0;
    if (labelBox && labels.length >= 2) {
      const ws = await ocrCrop(pg, w, labelBox, { psm: '7', wl: '123456789&+ea' });
      ws.forEach(x => (x.s && x.s.length ? x.s : [x]).forEach(sy => { if (/^[1-9]$/.test(sy.t)) digits.push({ v: +sy.t, x: (sy.x0 + sy.x1) / 2 }); }));
      digits.sort((p, q) => p.x - q.x);
      const d1 = digits.findIndex(d => d.v === 1), d2 = digits.findIndex(d => d.v === 2);
      if (d1 >= 0 && d2 > d1) perBeat = labels.filter(l => (l.x0 + l.x1) / 2 >= digits[d1].x - 2 && (l.x0 + l.x1) / 2 < digits[d2].x - 2).length;
    }
    let run = [];
    digits.forEach(d => { if (!run.length) { if (d.v === 1) run = [d]; } else if (d.v === run[run.length - 1].v + 1) run.push(d); });
    const items = band.items.map(a => ({ x: a.x, c: a.dir }));
    items.sort((p, q) => p.x - q.x);
    // Raster: Abstand eines Schlags (B) und Lage der „1“ (x1)
    let B, x1, bpb = 4, sub0 = 0;
    const lx = labels.map(l => (l.x0 + l.x1) / 2);
    const lgap = median(lx.slice(1).map((x, k) => x - lx[k]));
    if (run.length >= 2) {
      B = (run[run.length - 1].x - run[0].x) / (run[run.length - 1].v - run[0].v);
      x1 = run[0].x; bpb = Math.max(2, run[run.length - 1].v);
      if (perBeat === 3) sub0 = 3;
      // Ziffer am Ende nicht gelesen, aber es gibt weitere Zählzeiten: Takt verlängern
      const nBeats = Math.round((lx[lx.length - 1] - x1) / B + 0.45);
      if (labels.length >= 4 && nBeats > bpb && nBeats <= 6 && !digits.some(d => d.v === 1 && d.x > run[run.length - 1].x)) bpb = nBeats;
    } else if (labels.length >= 4 && lgap > 0) {
      // Zählzeiten nicht lesbar: jede Beschriftung ist eine Achtel, die erste ist die „1“
      B = lgap * 2; x1 = lx[0]; bpb = Math.max(2, Math.min(6, Math.round(labels.length / 2)));
    }
    let best = null;
    if (!B) {
      // ohne Zählzeiten (z. B. „↓ ↓↑ ↑↓↑“ als Text): größere Lücke = Leerzeichen, dann wie „D DU UDU“ lesen
      const gaps = items.slice(1).map((a, k) => a.x - items[k].x);
      const g0 = Math.min(...gaps);
      const str = items.map((a, k) => (k && gaps[k - 1] > g0 * 1.25 ? ' ' : '') + a.c).join('');
      best = window.Strum ? Strum.fromText(str, 4) : null;
    }
    for (const sub of best ? [] : sub0 ? [sub0] : [2, 4, 3]) {
      const n = bpb * sub, arr = new Array(n).fill('-');
      let ok = true;
      items.forEach(a => {
        const pos = (a.x - x1) / B * sub;
        if (pos < -0.35 || pos > n - 0.5) return;
        const k = Math.max(0, Math.round(pos));
        if (arr[k] !== '-' || Math.abs(pos - k) > 0.3) ok = false; else arr[k] = a.c;
      });
      if (ok) { best = arr.join(''); break; }
    }
    if (!best || !/[DU]/.test(best)) return null;
    // Name und Tempo über den Pfeilen, z. B. "ALL 86 bpm", "CHORUS 120 bpm" (Akzentzeichen direkt über den Pfeilen auslassen)
    const txt = pg.exact ? pg.words.filter(o => inX(o) && o.y1 < band.y0 + bh * 0.1 && o.y0 > band.y0 - bh * 3 && !/^[>^.]+$/.test(o.t)) : comps.filter(c => !arrowIds.has(c.id) && inX(c) && c.y1 < band.y0 - bh * 0.1 && c.y0 > band.y0 - bh * 3 && c.h > bh * 0.3 && c.h < bh * 1.1 && c.n > 6);
    let label = '', bpm = 0, top = band.y0 - bh * 0.7;
    if (txt.length) {
      const low = txt.reduce((a, b) => (b.y1 > a.y1 ? b : a));
      const line = txt.filter(c => c.y1 > low.y0 + (low.y1 - low.y0) * 0.3 && c.y0 < low.y1);
      const box = { x0: Math.min(...line.map(c => c.x0)) - 6, x1: Math.max(...line.map(c => c.x1)) + 6, y0: Math.min(...line.map(c => c.y0)) - 4, y1: Math.max(...line.map(c => c.y1)) + 4 };
      const ws = await ocrCrop(pg, w, box, { psm: '7' });
      const t = ws.map(x => x.t).join(' ');
      const m = /(\d{2,3})\s*b\s*p\s*m/i.exec(t);
      if (m || /^[A-Za-zÄÖÜäöü]+( \d)?$/.test(t.trim())) {
        if (m) bpm = +m[1];
        label = t.replace(/\d{2,3}\s*b\s*p\s*m.*$/i, '').replace(/[^A-Za-zÄÖÜäöüß0-9 -]/g, '').trim();
        top = box.y0;
      }
    }
    // Balken unter den Zählzeiten
    const lowEnd = labelBox ? labelBox.y1 : band.y1;
    const beams = comps.filter(c => inX(c) && c.y0 > lowEnd - 2 && c.y0 < lowEnd + bh * 0.6 && c.h < bh * 0.6);
    const bottom = Math.max(lowEnd, ...beams.map(c => c.y1)) + 3;
    return { p: best, bpb, label, bpm, zone: { x0: xa - bh, x1: xb + bh, y0: top, y1: bottom }, y: band.y0 };
  }

  // Notensysteme (5 Linien): alles darin sind Notenzeichen, kein Text
  function musicZones(pg) {
    return findStaffs(pg, 5).filter(z => !pg.staffs.some(st => z.top < st.bottom && z.bottom > st.top) && !pg.tabs.some(t => t.y0 < z.bottom && t.y1 > z.top))
      .map(z => ({ x0: 0, x1: pg.W, y0: z.top - z.sp * 0.6, y1: z.bottom + z.sp * 0.6 }));
  }

  // Griffbilder: gitterförmige Flächen deutlich größer als ein Buchstabe
  function gridZones(pg, rowH, cw) {
    return components(pg)
      .filter(c => c.w >= cw * 2.5 && c.h >= rowH * 2.3 && c.w < pg.W * 0.3 && c.h < pg.W * 0.45 && c.n / (c.w * c.h) < 0.4)
      .map(c => ({ x0: c.x0 - cw * 1.3, x1: c.x1 + cw * 1.3, y0: c.y0 - rowH * 2.6, y1: c.y1 + rowH * 1.4 }));
  }

  /* ---------- Text: Wörter → Zeilen → Chord-Sheet ---------- */
  const isChord = t => !!(Sheet.normalize(t, false) || Sheet.normalize(t, true));
  const FIX = { '0': 'D', 'O': 'D', '6': 'G', '8': 'B', '€': 'E', '¢': 'C', 'Q': 'G' };
  let exact = false;   // Seite mit echtem Text: Zeichen nicht „korrigieren“
  function fixChord(t) {
    if (exact) return t.replace(/[,.;:!?'`’‘´"“”*]+$/, '').replace(/^['`’‘"“”]+/, '');
    let s = t.replace(/[,.;:!?'`’‘´"“”]+$/, '').replace(/^['`’‘"“”]+/, '').replace(/rn/g, 'm').replace(/[|]/g, '');
    if (FIX[s]) s = FIX[s];
    if (/^([ACDEFG])([acdefg])$/.test(s) && s[0].toLowerCase() === s[1]) s = s[0];
    s = s.replace(/^([A-H])([#b]?)rn/, '$1$2m').replace(/^([A-H][#b]?)M$/, '$1m').replace(/add[og]$/i, 'add9');
    // Ziffern, die wie Buchstaben aussehen, am Anfang eines Akkords (67 → G7, 0m → Dm)
    if (!isChord(s)) { const t2 = s.replace(/^6(?=[\dm#bsad])/, 'G').replace(/^0(?=[\dm#bsad])/, 'D').replace(/^8(?=[\dm#bsad])/, 'B'); if (isChord(t2)) s = t2; }
    return s;
  }
  const NOISE = /^(\|+|-+|\/+|x\d+|\(x\d+\)|\d+x|N\.?C\.?|\*+|%|:|\.{2,}|\(|\))$/i;

  // Wörter an großen Lücken zwischen Buchstaben trennen (z. B. "DF" → "D", "F") und doppelte Symbole entfernen
  function splitWords(words, cw) {
    if (exact) return words;
    const out = [];
    words.forEach(w => {
      if (!w.s || w.s.length < 2) { out.push(w); return; }
      const syms = [];
      w.s.forEach(sy => {
        const prev = syms[syms.length - 1];
        // Doppelerkennung (z. B. "C" als "Cc"): gleicher Buchstabe fast an derselben Stelle
        if (prev && sy.t.toLowerCase() === prev.t.toLowerCase() && prev.x1 - sy.x0 > Math.min(sy.x1 - sy.x0, prev.x1 - prev.x0) * 0.5) return;
        syms.push(sy);
      });
      let cur = null;
      syms.forEach(sy => {
        if (cur && sy.x0 - cur.x1 > cw * 0.75) { out.push(cur); cur = null; }
        if (!cur) cur = { t: '', c: w.c, x0: sy.x0, x1: sy.x1, y0: w.y0, y1: w.y1, s: [] };
        cur.t += sy.t; cur.x1 = sy.x1; cur.s.push(sy);
      });
      if (cur) out.push(cur);
    });
    return out;
  }

  function median(a) { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; }

  function rowsOf(words) {
    const rows = [];
    words.slice().sort((a, b) => (a.y0 + a.y1) - (b.y0 + b.y1)).forEach(w => {
      const cy = (w.y0 + w.y1) / 2, h = w.y1 - w.y0;
      const r = rows.find(r => Math.abs(r.cy - cy) < Math.max(h, r.h) * 0.5);
      if (r) { r.ws.push(w); r.y0 = Math.min(r.y0, w.y0); r.y1 = Math.max(r.y1, w.y1); }
      else rows.push({ cy, h, y0: w.y0, y1: w.y1, ws: [w] });
    });
    rows.forEach(r => { r.ws.sort((a, b) => a.x0 - b.x0); r.h = median(r.ws.map(w => w.y1 - w.y0)); });
    return rows.sort((a, b) => a.cy - b.cy);
  }

  // Zeichenposition in der Textzeile, die unter x liegt (Leerzeichen zwischen Wörtern zählen mit)
  function charIndexAt(lyricWords, x, cw) {
    const cells = [];
    let idx = 0;
    lyricWords.forEach((w, wi) => {
      if (wi) { cells.push({ x0: lyricWords[wi - 1].x1, x1: w.x0, i: idx }); idx += 1; }
      const syms = w.s && w.s.length === w.t.length ? w.s : w.t.split('').map((ch, k) => ({ x0: w.x0 + (w.x1 - w.x0) * k / w.t.length, x1: w.x0 + (w.x1 - w.x0) * (k + 1) / w.t.length }));
      syms.forEach((sy, k) => cells.push({ x0: sy.x0, x1: sy.x1, i: idx + k }));
      idx += w.t.length;
    });
    // erste Zelle, in deren linker Hälfte (oder davor) x liegt
    for (const c of cells) if (x < c.x0 + Math.max(2, (c.x1 - c.x0) * 0.5)) return c.i;
    const last = lyricWords[lyricWords.length - 1];
    return idx + Math.max(1, Math.round((x - last.x1) / cw - 0.3));
  }

  function chordRowInfo(r) {
    const toks = r.ws.map(w => ({ w, t: fixChord(w.t) })).filter(x => x.t && !NOISE.test(x.t));
    if (!toks.length) return null;
    const good = toks.filter(x => isChord(x.t));
    if (!good.length || good.length / toks.length < 0.6) return null;
    return toks;
  }

  // Typische Verwechslungen im Liedtext: 0h → Oh, | → I
  const lyricWord = w => exact ? w.t : w.t.replace(/^0(?=[a-zäöüß])/, 'O').replace(/^[|]$/, 'I').replace(/^l$/, 'I');

  function sectionFix(t) {
    const m = /^[\[({]?\s*(intro|verse|chorus|bridge|outro|pre-?chorus|refrain|strophe|solo|interlude|instrumental|zwischenspiel|coda|hook|tag|ending|riff)\s*(\d*)\s*[\])}]?\s*:?$/i.exec(t.trim());
    return m ? `[${m[1][0].toUpperCase()}${m[1].slice(1).toLowerCase()}${m[2] ? ' ' + m[2] : ''}]` : null;
  }

  const META = /^(capo|kapo|kapodaster|tuning|stimmung|key|tonart|difficulty|schwierigkeit|tempo|bpm|time|takt|taktart|author|autor|level|strumming|strum)\b/i;
  const HEADING = /^(chords?(\s+used)?|used chords|akkorde|akkordgriffe|griffbilder|strumming(\s+patterns?)?|strum(\s+patterns?)?|anschlag(smuster)?|schlagmuster|(guitar\s+)?standard\s+tuning)\s*:?$/i;
  const PAGE_JUNK = /^(page|seite)\s*\d+\s*(\/|of|von)\s*\d+$|^\d+\s*\/\s*\d+$|(^|\s)(https?:\/\/)?[\w-]+(\.[\w-]+)*\.(com|de|net|org|at|ch|io|co)(\/\S*)?$/i;
  const LOGO = /^(ultimate|guitar|com|ultimate\s*guitar(\s*com)?|ultimate-guitar(\.com)?)$/i;
  const rowText = r => r.ws.map(w => w.t).join(' ');

  /* Zweispaltige Seiten (z. B. Druckansicht): rechte Spalte hinter die linke hängen.
     Erkennt eine Spalte daran, dass viele Zeilen genau an derselben Stelle weiter rechts beginnen
     und keine Zeile über diese Stelle hinweg läuft. */
  function columnize(words, cw, W) {
    const rows = rowsOf(words);
    const firsts = rows.map(r => r.ws[0].x0).sort((a, b) => a - b);
    const leftM = firsts[Math.floor(firsts.length * 0.2)] || 0;
    const regions = [];
    let free = rows.slice();
    for (let iter = 0; iter < 4 && free.length > 6; iter++) {
      const starts = [];
      free.forEach(r => r.ws.forEach((w, k) => {
        if (k && w.x0 - r.ws[k - 1].x1 < cw * 2.5) return;
        if (w.x0 < leftM + W * 0.22) return;
        starts.push({ x: w.x0, r });
      }));
      let best = null;
      starts.forEach(st => {
        const near = starts.filter(o => Math.abs(o.x - st.x) < cw * 0.8);
        const rs = [...new Set(near.map(o => o.r))];
        if (rs.length >= 4 && (!best || rs.length > best.rs.length)) best = { x: Math.min(...near.map(o => o.x)), rs };
      });
      if (!best) break;
      const X = best.x - cw * 0.4;
      // Spalte nur, wenn links davon überall ein breiter leerer Streifen ist und rechts auch Text (nicht nur Akkorde) beginnt
      const crosses = r => r.ws.some(w => w.x0 < X - cw * 0.3 && w.x1 > X - cw * 2.2);
      const idx = best.rs.map(r => free.indexOf(r)).sort((a, b) => a - b);
      let i0 = idx[0], i1 = idx[idx.length - 1];
      const span = free.slice(i0, i1 + 1);
      const bad = span.filter(crosses).length;
      const textStarts = best.rs.filter(r => { const ws = r.ws.filter(w => w.x0 >= X); return ws.length && !ws.every(w => isChord(fixChord(w.t))); }).length;
      if (bad > Math.max(0, span.length * 0.08) || best.rs.length < span.length * 0.2 || textStarts < 2) { free = free.filter(r => !best.rs.includes(r)); continue; }
      // nach unten erweitern: linke Spalte kann länger sein als die rechte
      const rowH = median(span.map(r => r.h)) || cw * 2;
      while (i1 + 1 < free.length && !crosses(free[i1 + 1]) && free[i1 + 1].y0 - free[i1].y1 < rowH * 2.2 && !PAGE_JUNK.test(rowText(free[i1 + 1]))) i1++;
      const ya = free[i0].y0 - 1, yb = free[i1].y1 + 1;
      regions.push({ X, ya, yb, D: yb - ya + rowH * 2 });
      free = free.slice(0, i0).concat(free.slice(i1 + 1));
    }
    regions.sort((a, b) => a.ya - b.ya);
    const map = (x, y) => {
      let dy = 0, dx = 0;
      regions.forEach(R => { if (y > R.yb) dy += R.D; else if (y >= R.ya && x >= R.X) { dy += R.D; dx = leftM - R.X - cw * 0.4; } });
      return { dx, dy };
    };
    if (!regions.length) return { words, map: () => ({ dx: 0, dy: 0 }), n: 0 };
    const out = words.map(w => {
      const { dx, dy } = map(w.x0, (w.y0 + w.y1) / 2);
      if (!dx && !dy) return w;
      return Object.assign({}, w, { x0: w.x0 + dx, x1: w.x1 + dx, y0: w.y0 + dy, y1: w.y1 + dy, s: w.s ? w.s.map(sy => Object.assign({}, sy, { x0: sy.x0 + dx, x1: sy.x1 + dx })) : w.s });
    });
    return { words: out, map, n: regions.length };
  }

  /* mode: 'first' = erstes Bild (Titel, Interpret suchen), sonst Fortsetzung */
  function buildPage(pg, first) {
    exact = !!pg.exact;
    try { return buildPage0(pg, first); } finally { exact = false; }
  }
  function buildPage0(pg, first) {
    const inStaff = w => pg.staffs.some(st => (w.y0 + w.y1) / 2 > st.top - 4 && (w.y0 + w.y1) / 2 < st.bottom + 4);
    const inZone = w => { const cx = (w.x0 + w.x1) / 2, cy = (w.y0 + w.y1) / 2; return (pg.zones || []).some(z => cx > z.x0 && cx < z.x1 && cy > z.y0 && cy < z.y1); };
    let words = pg.words.filter(w => !inStaff(w) && !inZone(w) && (w.c > 25 || /[A-Za-z0-9]{2,}/.test(w.t)));
    // Zeichenbreite aus längeren Wörtern
    const cw = median(words.filter(w => w.t.length >= 3 && /^[A-Za-zÄÖÜäöüß',]+$/.test(w.t)).map(w => (w.x1 - w.x0) / w.t.length)) || 20;
    words = splitWords(words, cw);
    const col = columnize(words, cw, pg.W);
    words = col.words;
    let rows = rowsOf(words);
    const hMed = median(rows.map(r => r.h)) || 30;
    const left = median(rows.map(r => r.ws[0].x0).sort((a, b) => a - b).slice(0, Math.max(3, rows.length >> 2)));
    // Zeichenabstand (bei Schreibmaschinenschrift genau): Abstand der Wortanfänge / Zeichen inkl. Leerzeichen
    const pitches = [];
    rows.forEach(r => r.ws.slice(1).forEach((w, k) => { const a = r.ws[k]; if (a.t.length >= 2 && w.x0 - a.x1 < cw * 1.8) pitches.push((w.x0 - a.x0) / (a.t.length + 1)); }));
    const pitch = pitches.length >= 6 ? median(pitches) : cw * 1.06;
    const isStatus = r => !exact && r.cy < pg.W * 0.16 && r.ws.some(w => /^\d{1,2}[:.]\d{2}$/.test(w.t) || /^\d{1,3}%$/.test(w.t) || /^(5G|4G|LTE|3G)$/i.test(w.t));
    // Bedienelemente entfernen: Statusleiste, Seitenzahlen, Adresszeile, Überschriften wie „CHORDS“,
    // weit verteilte Knopf-Beschriftungen, Einzelsymbole, reine Ziffernzeilen (Griff-Fingersätze, Zählzeiten)
    rows = rows.filter(r => {
      const t = rowText(r);
      if (isStatus(r)) return false;
      if (PAGE_JUNK.test(t) || HEADING.test(t)) return false;
      if (META.test(t)) return true;
      if (chordRowInfo(r) || r.ws.some(w => isChord(fixChord(w.t)))) return true;
      const gaps = r.ws.slice(1).map((w, k) => w.x0 - r.ws[k].x1);
      if (!exact && r.ws.length >= 2 && r.ws.length <= 6 && Math.min(...gaps) > cw * 3.5) return false;
      if (r.ws.every(w => /^[\d×xX·.,:;()\/&+%-]+$/.test(w.t))) return false;
      if (!r.ws.some(w => (exact ? /\p{L}/u : /[A-Za-zÄÖÜäöüß0-9]{2,}/).test(w.t))) return false;
      return true;
    });
    const isContent = r => !META.test(rowText(r)) && (chordRowInfo(r) || sectionFix(rowText(r)));
    // Kopfbereich (vor dem ersten Akkord bzw. Abschnitt): Logo-Schrift und Knöpfe am rechten Rand entfernen
    let headEnd = rows.findIndex(isContent);
    if (headEnd < 0) headEnd = Math.min(rows.length, 6);
    for (let i = 0; i < headEnd; i++) {
      const r = rows[i];
      if (r.ws.every(w => LOGO.test(w.t))) { r.ws = []; continue; }
      if (META.test(rowText(r)) || r.ws[0].x0 > pg.W * 0.4) continue;
      // ab einer großen Lücke in der rechten Bildhälfte (Logo, Knöpfe) abschneiden
      const cut = r.ws.findIndex((w, k) => k && w.x0 > pg.W * 0.55 && w.x0 - r.ws[k - 1].x1 > cw * 6);
      const keep = cut > 0 ? r.ws.slice(0, cut) : r.ws;
      if (keep.length !== r.ws.length) { r.ws = keep; r.y0 = Math.min(...keep.map(w => w.y0)); r.y1 = Math.max(...keep.map(w => w.y1)); }
    }
    rows = rows.filter(r => r.ws.length);
    headEnd = rows.findIndex(isContent);
    if (headEnd < 0) headEnd = Math.min(rows.length, 6);
    // Titel und Interpret: „Titel Chords by Interpret“, sonst große Schrift, sonst die oberste Zeile
    let title = '', artist = '';
    if (first) {
      const head = rows.slice(0, headEnd).filter(r => !META.test(rowText(r)) && r.ws[0].x0 < pg.W * 0.5 && r.ws.some(w => /[A-Za-zÄÖÜäöüß]{2,}/.test(w.t)));
      let tr = null, extra = [];
      const TB = /^(.+?)\s+(?:chords|tabs?|akkorde|ukulele chords|bass tabs?|guitar pro|chords\s*&\s*tabs?)\s+(?:by|von)\s+(.+)$/i;
      for (let k = 0; k < head.length && !tr; k++) {
        const r = head[k], nx = head[k + 1];
        const cands = [[r]];
        // „Titel Chords“ / „by Interpret“ über zwei Zeilen umbrochen
        if (nx && nx.y0 - r.y1 < r.h * 1.2 && (/(chords|tabs?|akkorde)(\s+(by|von))?$/i.test(rowText(r)) || /^(by|von)\b/i.test(rowText(nx)))) cands.unshift([r, nx]);
        for (const rs of cands) {
          const m = TB.exec(rs.map(rowText).join(' '));
          if (m) { title = m[1]; artist = m[2]; tr = rs[0]; extra = rs.slice(1); break; }
        }
      }
      if (!tr) {
        const big = head.filter(r => r.h > hMed * 1.3).sort((a, b) => b.h - a.h)[0];
        tr = big || head[0] || null;
        if (tr) {
          title = rowText(tr).replace(/\s+(chords|tabs?|akkorde)$/i, '');
          // langer Titel in zwei Zeilen
          let i = rows.indexOf(tr);
          const cont = rows[i + 1];
          if (big && cont && i + 1 < headEnd && cont.h > tr.h * 0.85 && cont.y0 - tr.y1 < tr.h * 0.8 && !META.test(rowText(cont))) {
            title += ' ' + rowText(cont); rows.splice(i + 1, 1);
          }
          const nx = rows[i + 1];
          if (nx && i + 1 < headEnd && nx.ws.length <= 6 && !META.test(rowText(nx)) && nx.y0 - tr.y1 < hMed * 2.2) {
            artist = rowText(nx).replace(/^(by|von)\s+/i, '');
            rows.splice(i + 1, 1);
          }
        }
      }
      if (tr) {
        // alles oberhalb des Titels ist Bedienoberfläche
        rows = rows.filter(r => r !== tr && !extra.includes(r) && r.cy >= tr.cy);
      }
      title = title.replace(/\s{2,}/g, ' ').trim(); artist = artist.replace(/\s{2,}/g, ' ').trim();
    }
    // Zeilen in Text umwandeln
    const out = [];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const meta = META.test(rowText(r));
      const chordToks = meta ? null : chordRowInfo(r);
      if (chordToks) {
        const nx = rows[i + 1];
        const pairs = nx && !chordRowInfo(nx) && !META.test(rowText(nx)) && nx.y0 - r.y1 < hMed * 1.3 && !sectionFix(rowText(nx));
        let line = '';
        chordToks.forEach(({ w, t }) => {
          let pos = pairs ? charIndexAt(nx.ws, w.x0, pitch) : Math.max(0, Math.round((w.x0 - left) / pitch));
          if (line.length && pos <= line.length) pos = line.length + 1;
          line = line.padEnd(pos, ' ') + t;
        });
        out.push({ y: r.cy, t: line, chords: pairs ? null : chordToks });
        if (pairs) { out.push({ y: nx.cy, t: nx.ws.map(lyricWord).join(' ') }); i++; }
        continue;
      }
      let t = r.ws.map(lyricWord).join(' ');
      const sec = sectionFix(t);
      if (sec) { out.push({ y: r.cy, t: '', blank: true }); t = sec; }
      out.push({ y: r.cy, t });
      // Leerzeile bei großem Abstand (neuer Abschnitt)
      const nx = rows[i + 1];
      if (nx && nx.y0 - r.y1 > hMed * 1.6 && !chordRowInfo(nx)) out.push({ y: r.cy + 1, t: '', blank: true });
    }
    pg.tabs.forEach(tb => {
      const y = tb.y + col.map(tb.x || 0, tb.y).dy;
      out.push({ y, t: '', blank: true });
      tb.lines.forEach((l, k) => out.push({ y: y + 0.1 + k * 0.01, t: l, tab: k === 0 ? tb : null }));
      out.push({ y: y + 0.2, t: '', blank: true });
    });
    out.sort((a, b) => a.y - b.y);
    // Akkordnamen dicht über einer Tab gehören zu ihr: keine Leerzeile dazwischen, Spalten nach der Tab ausrichten
    for (let i = out.length - 1; i > 0; i--) {
      const tb = out[i].tab;
      if (!tb) continue;
      let j = i - 1;
      while (j >= 0 && out[j].blank) j--;
      if (j < 0 || !out[j].chords || out[i].y - out[j].y > hMed * 3.5) continue;
      let line = '';
      out[j].chords.forEach(({ w, t }) => {
        const pos = Math.max(0, Math.round((w.x0 - tb.x) / Math.max(1, tb.x1 - tb.x) * (tb.len || tb.lines[0].length)));
        line = line.padEnd(line ? Math.max(pos, line.length + 1) : pos, ' ') + t;
      });
      out[j].t = line;
      out.splice(j + 1, i - j - 1);
    }
    const lines = [];
    out.forEach(o => { if (o.blank && (!lines.length || lines[lines.length - 1] === '')) return; lines.push(o.blank ? '' : o.t.replace(/\s+$/, '')); });
    while (lines.length && lines[lines.length - 1] === '') lines.pop();
    return { lines, title, artist, cw, columns: col.n };
  }

  /* Mehrere Screenshots zusammensetzen: Überlappung finden und nur einmal übernehmen */
  const key = l => l.toLowerCase().replace(/[^a-z0-9äöüß#]/g, '');
  function similar(a, b) {
    if (!a || !b) return false;
    if (a === b) return true;
    if (Math.abs(a.length - b.length) > Math.max(2, a.length * 0.2)) return false;
    let same = 0;
    const n = Math.min(a.length, b.length);
    for (let i = 0; i < n; i++) if (a[i] === b[i]) same++;
    return same / Math.max(a.length, b.length) > 0.8;
  }
  function overlap(prev, next) { const b = bestOverlap(prev, next); return b ? b.m : 0; }
  function merge(prev, next) {
    const best = bestOverlap(prev, next);
    if (!best) return prev.concat([''], next);
    return prev.slice(0, best.cutPrev).concat(next.slice(best.startNext));
  }
  function bestOverlap(prev, next) {
    const P = prev.map((l, i) => ({ k: key(l), i })).filter(x => x.k);
    const N = next.map((l, i) => ({ k: key(l), i })).filter(x => x.k);
    let best = null;
    for (let a = Math.max(0, P.length - 60); a < P.length; a++) {
      for (let b = 0; b < Math.min(N.length, 40); b++) {
        let m = 0, chars = 0;
        while (a + m < P.length && b + m < N.length && similar(P[a + m].k, N[b + m].k)) { chars += P[a + m].k.length; m++; }
        if (!m) continue;
        const goodEnough = m >= 2 || chars >= 18;
        // Überlappung muss bis kurz vor das Ende des vorigen Bildes reichen (danach kommt höchstens Menü)
        if (goodEnough && P.length - (a + m) <= 4 && (!best || m > best.m || (m === best.m && b < best.b))) best = { a, b, m };
      }
    }
    if (!best) return null;
    best.cutPrev = P[best.a + best.m - 1].i + 1; best.startNext = N[best.b + best.m - 1].i + 1;
    return best;
  }

  /* Akkordzeilen, in denen einzelne Wörter keine Akkorde ergeben (z. B. „(63“ statt „C“), noch einmal
     nur mit Akkord-Zeichen lesen lassen */
  async function refineChordRows(pg, w) {
    const rows = rowsOf(pg.words);
    const todo = rows.filter(r => {
      const toks = r.ws.map(x => fixChord(x.t)).filter(t => t && !NOISE.test(t));
      const good = toks.filter(isChord).length;
      return toks.length >= 2 && good < toks.length && good / toks.length >= 0.5 && r.ws.length <= 14;
    });
    if (!todo.length || todo.length > 25) return;
    await w.setParameters({ tessedit_pageseg_mode: '7', tessedit_char_whitelist: 'ABCDEFGHabcdefghmjisudn#0123456789/()+' });
    try {
      for (const r of todo) {
        const pad = Math.round(r.h * 0.5);
        const x0 = Math.max(0, Math.min(...r.ws.map(x => x.x0)) - pad), x1 = Math.min(pg.W - 1, Math.max(...r.ws.map(x => x.x1)) + pad);
        const y0 = Math.max(0, r.y0 - pad), y1 = Math.min(pg.H - 1, r.y1 + pad);
        const c = document.createElement('canvas');
        c.width = x1 - x0 + 1; c.height = y1 - y0 + 1;
        c.getContext('2d').drawImage(pg.canvas, x0, y0, c.width, c.height, 0, 0, c.width, c.height);
        const { data } = await w.recognize(c, {}, { blocks: true, text: false });
        const nw = [];
        (data.blocks || []).forEach(b => (b.paragraphs || []).forEach(p => (p.lines || []).forEach(l => (l.words || []).forEach(wd => {
          if (wd.text && wd.text.trim()) nw.push({ t: wd.text.trim(), c: wd.confidence, x0: wd.bbox.x0 + x0, x1: wd.bbox.x1 + x0, y0: wd.bbox.y0 + y0, y1: wd.bbox.y1 + y0, s: (wd.symbols || []).map(sy => ({ t: sy.text, x0: sy.bbox.x0 + x0, x1: sy.bbox.x1 + x0 })) });
        }))));
        const ok = nw.filter(x => isChord(fixChord(x.t))).length;
        const before = r.ws.filter(x => isChord(fixChord(x.t))).length;
        if (ok > before) { pg.words = pg.words.filter(x => !r.ws.includes(x)).concat(nw); }
      }
    } finally { await w.setParameters({ tessedit_pageseg_mode: '3', tessedit_char_whitelist: '' }); }
  }

  /* Tesseract übersieht manchmal einzelne, weit eingerückte Wörter (oft genau die Akkorde über dem Text).
     Tinte, die zu keinem erkannten Wort gehört, wird deshalb Zeile für Zeile noch einmal gelesen. */
  async function recoverMissed(pg, w) {
    const words = pg.words;
    if (!words.length) return;
    const rowH = median(words.map(x => x.y1 - x.y0)) || 20;
    const cw = median(words.filter(x => x.t.length >= 3 && /^[A-Za-z]+$/.test(x.t)).map(x => (x.x1 - x.x0) / x.t.length)) || 10;
    const buckets = new Map();
    words.forEach(x => { for (let b = Math.floor(x.y0 / 50); b <= Math.floor(x.y1 / 50); b++) { if (!buckets.has(b)) buckets.set(b, []); buckets.get(b).push(x); } });
    const covered = c => {
      for (let b = Math.floor(c.y0 / 50); b <= Math.floor(c.y1 / 50); b++) for (const x of buckets.get(b) || []) if (c.x1 >= x.x0 - 3 && c.x0 <= x.x1 + 3 && c.y1 >= x.y0 - 3 && c.y0 <= x.y1 + 3) return true;
      return false;
    };
    const inZone = c => { const cx = (c.x0 + c.x1) / 2, cy = (c.y0 + c.y1) / 2; return pg.zones.some(z => cx > z.x0 && cx < z.x1 && cy > z.y0 && cy < z.y1) || pg.staffs.some(st => cy > st.top - 4 && cy < st.bottom + 4); };
    const cand = components(pg).filter(c => c.h >= rowH * 0.4 && c.h <= rowH * 1.5 && c.w <= cw * 8 && c.n >= 8 && !covered(c) && !inZone(c))
      .sort((a, b) => (a.y0 + a.y1) - (b.y0 + b.y1));
    // erst Zeilen bilden, dann innerhalb der Zeile von links nach rechts zu Wörtern zusammenfassen
    const lines = [];
    cand.forEach(c => {
      const cy = (c.y0 + c.y1) / 2;
      const ln = lines.find(l => Math.abs(l.cy - cy) < rowH * 0.6);
      if (ln) ln.cs.push(c); else lines.push({ cy, cs: [c] });
    });
    const boxes = [];
    lines.forEach(ln => {
      ln.cs.sort((a, b) => a.x0 - b.x0);
      let cur = null;
      ln.cs.forEach(c => {
        if (cur && c.x0 - cur.x1 < cw * 1.6) { cur.x1 = Math.max(cur.x1, c.x1); cur.y0 = Math.min(cur.y0, c.y0); cur.y1 = Math.max(cur.y1, c.y1); }
        else { cur = { x0: c.x0, x1: c.x1, y0: c.y0, y1: c.y1 }; boxes.push(cur); }
      });
    });
    const todo = boxes.filter(b => b.y1 - b.y0 >= rowH * 0.55).slice(0, 40);
    if (!todo.length) return;
    await w.setParameters({ tessedit_pageseg_mode: '7' });
    try {
      for (const b of todo) {
        const pad = Math.round(rowH * 0.6);
        const x0 = Math.max(0, b.x0 - pad), x1 = Math.min(pg.W - 1, b.x1 + pad), y0 = Math.max(0, b.y0 - pad), y1 = Math.min(pg.H - 1, b.y1 + pad);
        const c = document.createElement('canvas');
        c.width = x1 - x0 + 1; c.height = y1 - y0 + 1;
        c.getContext('2d').drawImage(pg.canvas, x0, y0, c.width, c.height, 0, 0, c.width, c.height);
        const read = async () => {
          const { data } = await w.recognize(c, {}, { blocks: true, text: false });
          const got = [];
          (data.blocks || []).forEach(bl => (bl.paragraphs || []).forEach(p => (p.lines || []).forEach(l => (l.words || []).forEach(wd => {
            const t = (wd.text || '').trim();
            if (!t || !/[A-Za-z0-9]/.test(t) || wd.confidence < (isChord(fixChord(t)) ? 30 : 55)) return;
            got.push({ t, c: wd.confidence, x0: wd.bbox.x0 + x0, x1: wd.bbox.x1 + x0, y0: wd.bbox.y0 + y0, y1: wd.bbox.y1 + y0,
              s: (wd.symbols || []).map(sy => ({ t: sy.text, x0: sy.bbox.x0 + x0, x1: sy.bbox.x1 + x0 })) });
          }))));
          return got;
        };
        let got = await read();
        const chords = g => g.filter(x => isChord(fixChord(x.t))).length;
        // kurze Stücke sind meist Akkorde: notfalls nur mit Akkord-Zeichen lesen
        if (b.x1 - b.x0 < cw * 10 && (!got.length || chords(got) < got.length)) {
          await w.setParameters({ tessedit_char_whitelist: 'ABCDEFGHabcdefghmjisudn#0123456789/()+' });
          const alt = await read();
          await w.setParameters({ tessedit_char_whitelist: '' });
          if (chords(alt) > chords(got)) got = alt;
        }
        words.push(...got);
      }
    } finally { await w.setParameters({ tessedit_pageseg_mode: '3', tessedit_char_whitelist: '' }); }
  }

  /* Wiederkehrende Kopf- und Fußzeilen einer mehrseitigen Datei (Titel, Adresse, Seitenzahl) entfernen */
  function dropRunningHeads(pages) {
    const seen = new Map();
    pages.forEach((pg, n) => {
      if (!pg.H) return;
      const rows = rowsOf(pg.words), inTop = r => r.y1 < pg.H * 0.08, inFoot = r => r.y0 > pg.H * 0.92;
      // Eine Kopf- oder Fußzeile steht mit Abstand zum Lied. Direkt am Text ist es eine Liedzeile, die sich nur wiederholt.
      const apart = (i, step, zone) => {
        for (let k = i; rows[k] && zone(rows[k]); k += step) {
          const nx = rows[k + step];
          if (!nx || (step > 0 ? nx.y0 - rows[k].y1 : rows[k].y0 - nx.y1) > rows[k].h * 1.2) return true;
        }
        return false;
      };
      pg.edge = rows.map((r, i) => ({ r, top: inTop(r), ok: inTop(r) ? apart(i, 1, inTop) : inFoot(r) && apart(i, -1, inFoot) })).filter(e => e.ok);
      pg.edge.forEach(e => { e.k = (e.top ? 'o' : 'u') + rowText(e.r).toLowerCase().replace(/\d+/g, '#'); });
      new Set(pg.edge.map(e => e.k)).forEach(k => { if (!seen.has(k)) seen.set(k, new Set()); seen.get(k).add(n); });
    });
    pages.forEach((pg, n) => (pg.edge || []).forEach(({ r, top, k }) => {
      const t = rowText(r), num = /^[-–\s]*(?:page|seite|s\.)?\s*\d{1,3}[-–\s]*$/i.test(t);
      // Überschriften wie „[Strophe 2]“ und Akkordzeilen gehören immer zum Lied
      const song = chordRowInfo(r) || sectionFix(t) || /^\[[^\]]+\]$/.test(t);
      const again = seen.get(k).size >= Math.max(2, pages.length / 2) && !song && (!top || n > 0);
      if (num || again) { const gone = new Set(r.ws); pg.words = pg.words.filter(w => !gone.has(w)); }
    }));
  }
  /* Seiten einer Datei schließen direkt aneinander an (ohne Überlappung suchen: ein Refrain darf zweimal vorkommen) */
  function joinPages(prev, next) {
    const last = prev[prev.length - 1] || '', first = next[0] || '';
    const chordRow = l => { const t = l.trim().split(/\s+/).filter(x => x && !NOISE.test(x)); return t.length > 0 && t.every(isChord); };
    return prev.concat(chordRow(last) && first && !chordRow(first) ? [] : [''], next);
  }

  const wordsOf = data => {
    const out = [];
    (data.blocks || []).forEach(b => (b.paragraphs || []).forEach(p => (p.lines || []).forEach(l => (l.words || []).forEach(wd => {
      if (!wd.text || !wd.text.trim()) return;
      out.push({ t: wd.text.trim(), c: wd.confidence, x0: wd.bbox.x0, y0: wd.bbox.y0, x1: wd.bbox.x1, y1: wd.bbox.y1,
        s: (wd.symbols || []).map(s => ({ t: s.text, x0: s.bbox.x0, x1: s.bbox.x1 })) });
    }))));
    return out;
  };

  /* Bilder → Chord-Sheet-Text */
  const readSong = (files, opt) => readPages(files.map(f => ({ open: async () => ({ src: f }) })), opt);

  /* Seiten → Chord-Sheet-Text. Eine Seite: { open() → { src: Bild oder Canvas, words: Wörter mit Position oder null },
     doc: Datei, zu der die Seite gehört (leer bei einzelnen Bildern), label } */
  async function readPages(list, { lang = 'eng', onProgress, signal } = {}) {
    const say = (msg, p) => onProgress && onProgress(msg, p);
    const pages = [];
    let tabCount = 0;
    for (let i = 0; i < list.length; i++) {
      if (signal && signal.stop) throw Object.assign(new Error('Abgebrochen'), { cancelled: true });
      const pre = list[i].label || (list.length > 1 ? `Bild ${i + 1} von ${list.length}: ` : '');
      say(pre + 'wird vorbereitet …', i / list.length);
      const p = await list[i].open();
      const pg = p.src ? await prepare(p.src) : { W: p.W, H: 0 };
      pg.doc = list[i].doc || null;
      pg.exact = !!p.words;
      pg.tabs = []; pg.zones = []; pg.strums = []; pg.staffs = [];
      let w = null;
      if (pg.exact) {
        pg.words = p.words;
        pg.tabs = textTabs(pg);
        tabCount += pg.tabs.length;
      }
      if (p.src) pg.staffs = findStaffs(pg).filter(st => !pg.tabs.some(t => t.y0 < st.bottom && t.y1 > st.top));
      if (!pg.exact) {
        say(pre + 'Texterkennung wird geladen …', i / list.length);
        progressCb = m => {
          if (/load|initializ/i.test(m.status || '') && m.progress < 1) say('Texterkennung wird geladen … (nur beim ersten Mal, ca. 5 MB)', i / list.length);
          if (m.status === 'recognizing text') say(pre + 'Text wird gelesen …', (i + m.progress * 0.85) / list.length);
        };
        w = await getWorker(lang);
        await w.setParameters({ tessedit_pageseg_mode: '3', preserve_interword_spaces: '1', user_defined_dpi: '300', tessedit_char_whitelist: '' });
        const { data } = await w.recognize(pg.canvas, {}, { blocks: true, text: false });
        pg.words = wordsOf(data);
        await refineChordRows(pg, w);
      } else await new Promise(r => setTimeout(r));   // Anzeige nachkommen lassen
      progressCb = null;
      for (const st of pg.staffs) {
        say(pre + 'Tab wird gelesen …', (i + 0.9) / list.length);
        try { const tb = await readStaff(pg, st); if (tb.notes) { pg.tabs.push(tb); tabCount++; } } catch (e) { console.warn(e); }
      }
      // Strumming-Pfeile und Griffbilder im Bild suchen
      if (p.src) try {
        if (pg.exact) pg.zones.push(...musicZones(pg));
        const rowH = median(pg.words.map(w => w.y1 - w.y0)) || 20;
        const cw = median(pg.words.filter(w => w.t.length >= 3 && /^[A-Za-z]+$/.test(w.t)).map(w => (w.x1 - w.x0) / w.t.length)) || 10;
        for (const b of arrowBands(pg)) {
          pg.zones.push({ x0: b.x0 - b.h, x1: b.x1 + b.h, y0: b.y0 - 2, y1: b.y1 + 2 });
          say(pre + 'Strumming-Pattern wird gelesen …', (i + 0.92) / list.length);
          const st = await readStrum(pg, b, w);
          if (st) { pg.strums.push(st); pg.zones.push(st.zone); }
        }
        pg.zones.push(...gridZones(pg, rowH, cw));
        if (!pg.exact) {
          await w.setParameters({ tessedit_pageseg_mode: '3', tessedit_char_whitelist: '' });
          say(pre + 'Text wird noch einmal geprüft …', (i + 0.95) / list.length);
          await recoverMissed(pg, w);
        }
      } catch (e) { console.warn(e); }
      pg.lab = pg.comps = null;
      if (pg.canvas) pg.canvas.width = pg.canvas.height = 1;
      if (p.src instanceof HTMLCanvasElement) p.src.width = p.src.height = 1;
      pg.lum = null;
      pages.push(pg);
    }
    progressCb = null;
    [...new Set(pages.map(p => p.doc).filter(Boolean))].forEach(d => dropRunningHeads(pages.filter(p => p.doc === d)));
    pages.forEach(pg => { pg.built = buildPage(pg, false); });
    // Reihenfolge: wie ausgewählt, außer die Überlappungen einzelner Bilder passen in einer anderen Reihenfolge besser
    let order = pages.map((_, i) => i);
    if (pages.length > 1 && pages.length <= 5 && !pages.some(p => p.doc)) {
      const sc = pages.map(a => pages.map(b => a === b ? 0 : overlap(a.built.lines, b.built.lines)));
      let best = { o: order, v: order.slice(1).reduce((v, x, k) => v + sc[order[k]][x], 0) };
      (function perm(rest, cur) {
        if (!rest.length) { const v = cur.slice(1).reduce((t, x, k) => t + sc[cur[k]][x], 0); if (v > best.v) best = { o: cur, v }; return; }
        rest.forEach((x, k) => perm(rest.slice(0, k).concat(rest.slice(k + 1)), cur.concat(x)));
      })(order, []);
      order = best.o;
    }
    const ordered = order.map(i => pages[i]);
    // Titel nur auf dem ersten Bild suchen (bei den anderen wäre die oberste Zeile Liedtext)
    const head = ordered[0] ? buildPage(ordered[0], true) : { lines: [], title: '', artist: '' };
    let lines = head.lines;
    for (let i = 1; i < ordered.length; i++) lines = (ordered[i].doc ? joinPages : merge)(lines, ordered[i].built.lines);
    // Anschlagmuster vom Bild als Kopfzeilen, die der Chord-Sheet-Leser versteht
    const strums = [];
    ordered.forEach(pg => pg.strums.forEach(st => { if (!strums.some(o => o.p === st.p && o.label === st.label)) strums.push(st); }));
    const meta = [];
    const bpm = (strums.find(st => st.bpm) || {}).bpm;
    if (bpm) meta.push(`Tempo: ${bpm} bpm`);
    if (strums.length) {
      const isRef = st => /chorus|refrain/i.test(st.label);
      const main = strums.find(st => /^(all|alle|main|whole song|ganzes lied)$/i.test(st.label)) || strums.find(st => !isRef(st)) || strums[0];
      if (main.bpb !== 4) meta.push(`Time: ${main.bpb}/4`);
      meta.push(`Strumming: ${main.p}`);
      strums.filter(st => st !== main && st.bpb === main.bpb).forEach(st => meta.push(`Strumming (${isRef(st) ? 'Chorus' : (st.label || 'Teil').replace(/\b\w/g, c => c.toUpperCase()).replace(/\B\w+/g, w => w.toLowerCase())}): ${st.p}`));
    }
    say('Fertig', 1);
    const text = (meta.length ? meta.join('\n') + '\n' : '') + lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    return { text: text.trim(), title: head.title || '', artist: head.artist || '', tabs: tabCount, pages: pages.length, engraved: pages.some(p => p.tabs.some(t => t.engraved)),
      strum: strums.length ? { n: strums.length, bpm: bpm || 0 } : null };
  }

  return { readSong, readPages, release, _internal: { merge, buildPage, fixChord, findStaffs, staffGlyphs, prepare, readStaff, getWorker, arrowBands, readStrum, components, arrowShape, columnize } };
})();
