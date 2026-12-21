/* Texterkennung (OCR) für Screenshots von Chord-Sheets und Tabs.
   Läuft komplett auf dem Gerät: Tesseract als WebAssembly (vendor/tesseract, Apache-2.0).
   Die ca. 5 MB werden erst geladen, wenn man zum ersten Mal ein Bild einfügt, und dann offline gespeichert.

   Ablauf pro Bild: Graustufen → Tab-Notenzeilen im Bild suchen (6 gleich weit entfernte Linien) →
   Text mit Wort-Positionen erkennen → Zeilen bilden → Akkordzeilen über den passenden Buchstaben
   der Textzeile ausrichten → Tabs als Text-Tab nachbauen. Mehrere Screenshots werden an der
   Überlappung zusammengesetzt. */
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
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Ein Bild konnte nicht gelesen werden.')); i.src = url; });
      const w0 = img.naturalWidth, h0 = img.naturalHeight;
      const sc = w0 > 1500 ? 1500 / w0 : w0 < 900 ? Math.min(2.2, 1100 / w0) : 1;
      const c = document.createElement('canvas');
      const W = c.width = Math.round(w0 * sc), H = c.height = Math.round(h0 * sc);
      const g = c.getContext('2d', { willReadFrequently: true });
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
      for (let i = 0, k = 0; k < lum.length; i += 4, k++) {
        const y = dark ? 255 - lum[k] : lum[k];
        lum[k] = y; px[i] = px[i + 1] = px[i + 2] = y; px[i + 3] = 255;
      }
      g.putImageData(d, 0, 0);
      const bgL = dark ? 255 - bg : bg;
      return { canvas: c, W, H, lum, thr: Math.max(90, bgL - 80), phone: h0 / w0 > 1.7, dark };
    } finally { URL.revokeObjectURL(url); }
  }

  /* ---------- Tabs: 6 gleich weit entfernte, fast durchgehende Linien ---------- */
  function findStaffs(pg) {
    const { lum, W, H, thr } = pg;
    const bands = [];
    let cur = null;
    for (let y = 0; y < H; y++) {
      let n = 0, a = -1, b = -1;
      const row = y * W;
      for (let x = 0; x < W; x++) if (lum[row + x] < thr) { n++; if (a < 0) a = x; b = x; }
      const ok = a >= 0 && b - a > W * 0.3 && n / (b - a + 1) > 0.42;
      if (ok) {
        if (cur && y - cur.y1 <= 2) { cur.y1 = y; cur.x0 = Math.min(cur.x0, a); cur.x1 = Math.max(cur.x1, b); }
        else { cur = { y0: y, y1: y, x0: a, x1: b }; bands.push(cur); }
      }
    }
    bands.forEach(b => { b.yc = (b.y0 + b.y1) / 2; });
    const thin = bands.filter(b => b.y1 - b.y0 < H * 0.012);
    const staffs = [];
    for (let i = 0; i + 5 < thin.length; i++) {
      const six = thin.slice(i, i + 6);
      const gaps = six.slice(1).map((b, k) => b.yc - six[k].yc);
      const med = gaps.slice().sort((a, b) => a - b)[2];
      if (med < 12 || med > H * 0.08) continue;
      if (!gaps.every(g => Math.abs(g - med) < med * 0.22)) continue;
      const x0s = six.map(b => b.x0).sort((a, b) => a - b), x1s = six.map(b => b.x1).sort((a, b) => a - b);
      if (x0s[5] - x0s[0] > W * 0.12) continue;
      staffs.push({ bands: six, sp: med, x0: x0s[0], x1: x1s[5], top: six[0].yc - med * 0.55, bottom: six[5].yc + med * 0.55 });
      i += 5;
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

  /* Notenzeile → Text-Tab (6 Zeilen) */
  async function readStaff(pg, st) {
    const glyphs = staffGlyphs(pg, st);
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
    });
    return { lines, notes: cells.length, y: st.top };
  }

  /* ---------- Text: Wörter → Zeilen → Chord-Sheet ---------- */
  const isChord = t => !!(Sheet.normalize(t, false) || Sheet.normalize(t, true));
  const FIX = { '0': 'D', 'O': 'D', '6': 'G', '8': 'B', '€': 'E', '¢': 'C', 'Q': 'G' };
  function fixChord(t) {
    let s = t.replace(/[,.;:!?'`’‘´"“”]+$/, '').replace(/^['`’‘"“”]+/, '').replace(/rn/g, 'm').replace(/[|]/g, '');
    if (FIX[s]) s = FIX[s];
    if (/^([ACDEFG])([acdefg])$/.test(s) && s[0].toLowerCase() === s[1]) s = s[0];
    s = s.replace(/^([A-H])([#b]?)rn/, '$1$2m').replace(/^([A-H][#b]?)M$/, '$1m');
    // Ziffern, die wie Buchstaben aussehen, am Anfang eines Akkords (67 → G7, 0m → Dm)
    if (!isChord(s)) { const t2 = s.replace(/^6(?=[\dm#bsad])/, 'G').replace(/^0(?=[\dm#bsad])/, 'D').replace(/^8(?=[\dm#bsad])/, 'B'); if (isChord(t2)) s = t2; }
    return s;
  }
  const NOISE = /^(\|+|-+|\/+|x\d+|\(x\d+\)|\d+x|N\.?C\.?|\*+|%|:|\.{2,}|\(|\))$/i;

  // Wörter an großen Lücken zwischen Buchstaben trennen (z. B. "DF" → "D", "F") und doppelte Symbole entfernen
  function splitWords(words, cw) {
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
  const lyricWord = w => w.t.replace(/^0(?=[a-zäöüß])/, 'O').replace(/^[|]$/, 'I').replace(/^l$/, 'I');

  function sectionFix(t) {
    const m = /^[\[({]?\s*(intro|verse|chorus|bridge|outro|pre-?chorus|refrain|strophe|solo|interlude|instrumental|zwischenspiel|coda|hook|tag|ending|riff)\s*(\d*)\s*[\])}]?\s*:?$/i.exec(t.trim());
    return m ? `[${m[1][0].toUpperCase()}${m[1].slice(1).toLowerCase()}${m[2] ? ' ' + m[2] : ''}]` : null;
  }

  function buildPage(pg, first) {
    const inStaff = w => pg.staffs.some(st => (w.y0 + w.y1) / 2 > st.top - 4 && (w.y0 + w.y1) / 2 < st.bottom + 4);
    let words = pg.words.filter(w => !inStaff(w) && (w.c > 25 || /[A-Za-z0-9]{2,}/.test(w.t)));
    // Zeichenbreite aus längeren Wörtern
    const cw = median(words.filter(w => w.t.length >= 3 && /^[A-Za-zÄÖÜäöüß',]+$/.test(w.t)).map(w => (w.x1 - w.x0) / w.t.length)) || 20;
    words = splitWords(words, cw);
    let rows = rowsOf(words);
    const hMed = median(rows.map(r => r.h)) || 30;
    const left = median(rows.map(r => r.ws[0].x0).sort((a, b) => a - b).slice(0, Math.max(3, rows.length >> 2)));
    // Bedienelemente entfernen: Statusleiste, weit verteilte Knopf-Beschriftungen, Einzelsymbole
    rows = rows.filter(r => {
      if (pg.phone && r.cy < pg.H * 0.055) return false;
      if (chordRowInfo(r) || r.ws.some(w => isChord(fixChord(w.t)))) return true;
      const gaps = r.ws.slice(1).map((w, k) => w.x0 - r.ws[k].x1);
      if (r.ws.length >= 2 && r.ws.length <= 6 && Math.min(...gaps) > cw * 3.5) return false;
      if (!r.ws.some(w => /[A-Za-zÄÖÜäöüß0-9]{2,}/.test(w.t))) return false;
      return true;
    });
    // Titel und Interpret: große Schrift oben auf dem ersten Bild
    let title = '', artist = '';
    if (first) {
      const topRows = rows.filter(r => r.cy < pg.H * 0.35).slice(0, 8);
      const big = topRows.filter(r => r.h > hMed * 1.35 && !chordRowInfo(r)).sort((a, b) => b.h - a.h)[0];
      for (const r of topRows) {
        const m = /^(.+?)\s+(?:chords|tabs?|akkorde|ukulele chords|bass tabs?)\s+(?:by|von)\s+(.+)$/i.exec(r.ws.map(w => w.t).join(' '));
        if (m) { title = m[1]; artist = m[2]; rows.splice(rows.indexOf(r), 1); break; }
      }
      if (!title && big) {
        title = big.ws.map(w => w.t).join(' ').replace(/\s+(chords|tab|akkorde)$/i, '');
        const i = rows.indexOf(big);
        const nx = rows[i + 1];
        if (nx && nx.ws.length <= 5 && !chordRowInfo(nx) && !sectionFix(nx.ws.map(w => w.t).join(' ')) && nx.y0 - big.y1 < hMed * 2.2 && !/capo|tuning|key|stimmung/i.test(nx.ws.map(w => w.t).join(' '))) {
          artist = nx.ws.map(w => w.t).join(' ');
          rows.splice(i + 1, 1);
        }
        rows.splice(i, 1);
        // alles oberhalb des Titels ist Bedienoberfläche
        rows = rows.filter(r => r.cy > big.cy);
      }
    }
    // Zeilen in Text umwandeln
    const out = [];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const chordToks = chordRowInfo(r);
      if (chordToks) {
        const nx = rows[i + 1];
        const pairs = nx && !chordRowInfo(nx) && nx.y0 - r.y1 < hMed * 1.3 && !sectionFix(nx.ws.map(w => w.t).join(' '));
        let line = '';
        chordToks.forEach(({ w, t }) => {
          let pos = pairs ? charIndexAt(nx.ws, w.x0, cw) : Math.max(0, Math.round((w.x0 - left) / cw));
          if (line.length && pos <= line.length) pos = line.length + 1;
          line = line.padEnd(pos, ' ') + t;
        });
        out.push({ y: r.cy, t: line });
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
      out.push({ y: tb.y, t: '', blank: true });
      tb.lines.forEach((l, k) => out.push({ y: tb.y + 0.1 + k * 0.01, t: l }));
      out.push({ y: tb.y + 0.2, t: '', blank: true });
    });
    out.sort((a, b) => a.y - b.y);
    const lines = [];
    out.forEach(o => { if (o.blank && (!lines.length || lines[lines.length - 1] === '')) return; lines.push(o.blank ? '' : o.t.replace(/\s+$/, '')); });
    while (lines.length && lines[lines.length - 1] === '') lines.pop();
    return { lines, title, artist, cw };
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

  /* Öffentliche Funktion: Bilder → Chord-Sheet-Text */
  async function readSong(files, { lang = 'eng', onProgress } = {}) {
    const say = (msg, p) => onProgress && onProgress(msg, p);
    say('Texterkennung wird geladen …', 0);
    let loadingShown = false;
    progressCb = m => {
      if (/load|initializ/i.test(m.status || '') && m.progress < 1) { if (!loadingShown) { loadingShown = true; } say('Texterkennung wird geladen … (nur beim ersten Mal, ca. 5 MB)', m.progress || 0); }
    };
    await getWorker(lang);
    const pages = [];
    let tabCount = 0;
    for (let i = 0; i < files.length; i++) {
      const pre = files.length > 1 ? `Bild ${i + 1} von ${files.length}: ` : '';
      say(pre + 'wird vorbereitet …', i / files.length);
      const pg = await prepare(files[i]);
      pg.staffs = findStaffs(pg);
      progressCb = m => { if (m.status === 'recognizing text') say(pre + 'Text wird gelesen …', (i + m.progress * 0.85) / files.length); };
      const w = await getWorker(lang);
      await w.setParameters({ tessedit_pageseg_mode: '3', preserve_interword_spaces: '1', user_defined_dpi: '300', tessedit_char_whitelist: '' });
      const { data } = await w.recognize(pg.canvas, {}, { blocks: true, text: false });
      pg.words = [];
      (data.blocks || []).forEach(b => (b.paragraphs || []).forEach(p => (p.lines || []).forEach(l => (l.words || []).forEach(wd => {
        if (!wd.text || !wd.text.trim()) return;
        pg.words.push({ t: wd.text.trim(), c: wd.confidence, x0: wd.bbox.x0, y0: wd.bbox.y0, x1: wd.bbox.x1, y1: wd.bbox.y1,
          s: (wd.symbols || []).map(s => ({ t: s.text, x0: s.bbox.x0, x1: s.bbox.x1 })) });
      }))));
      await refineChordRows(pg, w);
      pg.tabs = [];
      for (const st of pg.staffs) {
        progressCb = null;
        say(pre + 'Tab wird gelesen …', (i + 0.9) / files.length);
        try { const tb = await readStaff(pg, st); if (tb.notes) { pg.tabs.push(tb); tabCount++; } } catch (e) { console.warn(e); }
      }
      pages.push(buildPage(pg, true));
      pg.canvas.width = pg.canvas.height = 1; pg.lum = null;
    }
    progressCb = null;
    // Reihenfolge: wie ausgewählt, außer die Überlappungen passen in einer anderen Reihenfolge besser
    let order = pages.map((_, i) => i);
    if (pages.length > 1 && pages.length <= 5) {
      const sc = pages.map(a => pages.map(b => a === b ? 0 : overlap(a.lines, b.lines)));
      let best = { o: order, v: order.slice(1).reduce((v, x, k) => v + sc[order[k]][x], 0) };
      (function perm(rest, cur) {
        if (!rest.length) { const v = cur.slice(1).reduce((t, x, k) => t + sc[cur[k]][x], 0); if (v > best.v) best = { o: cur, v }; return; }
        rest.forEach((x, k) => perm(rest.slice(0, k).concat(rest.slice(k + 1)), cur.concat(x)));
      })(order, []);
      order = best.o;
    }
    const ordered = order.map(i => pages[i]);
    let lines = ordered[0] ? ordered[0].lines : [];
    for (let i = 1; i < ordered.length; i++) lines = merge(lines, ordered[i].lines);
    const head = ordered.find(p => p.title) || {};
    say('Fertig', 1);
    return { text: lines.join('\n').replace(/\n{3,}/g, '\n\n').trim(), title: head.title || '', artist: head.artist || '', tabs: tabCount, pages: pages.length };
  }

  return { readSong, release, _internal: { merge, buildPage, fixChord, findStaffs, staffGlyphs, prepare, readStaff, getWorker } };
})();
