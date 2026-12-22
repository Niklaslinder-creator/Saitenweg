/* Dateien als Lied einlesen: PDF (mehrere Seiten), Bilder, Text/ChordPro, Word, OpenDocument, RTF, Webseiten,
   Guitar Pro und MusicXML. Alles läuft auf dem Gerät, nichts wird hochgeladen.

   Die meisten PDFs enthalten echten Text mit genauen Positionen. Den nimmt die App direkt (fehlerfrei und schnell)
   und setzt die Akkorde mit derselben Logik wie bei Screenshots (js/ocr.js) über die richtigen Silben.
   Nur gescannte Seiten gehen durch die Texterkennung. Word & Co. werden dafür zeilenweise „gesetzt“, damit
   Akkorde, die mit Leerzeichen oder Tabulatoren ausgerichtet sind, auch in Schriften wie Arial richtig sitzen.
   Bibliotheken (erst beim ersten Gebrauch geladen): pdf.js in vendor/pdfjs, alphaTab in vendor/alphatab. */
window.Files = (function () {
  const url = p => new URL('vendor/' + p, location.href).href;
  const median = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
  const fail = msg => { const e = new Error(msg); e.user = true; return e; };
  const ext = f => (/\.([a-z0-9]+)$/i.exec(f.name || '') || [0, ''])[1].toLowerCase();

  /* ---------- Welche Art Datei? Zuerst am Inhalt, dann an der Endung ---------- */
  const IMG = /^(png|jpe?g|webp|gif|bmp|heic|heif|avif|tiff?)$/;
  async function kindOf(file) {
    const b = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
    const s = String.fromCharCode(...b), e = ext(file);
    if (s.includes('%PDF-')) return 'pdf';
    if (/^image\/(?!svg)/.test(file.type) || IMG.test(e)) return 'image';
    if (/^.?FICHIER GUITAR PRO/.test(s) || /^BCF[SZ]/.test(s)) return 'score';
    if (s.startsWith('PK\x03\x04')) return 'zip';
    if (s.startsWith('{\\rtf')) return 'rtf';
    if (s.startsWith('\xD0\xCF\x11\xE0')) throw fail('Alte Word-Dateien (.doc) kann die App nicht lesen. Speichere sie als .docx oder PDF, dann klappt es.');
    if (/^MThd/.test(s)) throw fail('MIDI-Dateien enthalten keine Bünde und Akkordnamen. Am besten nimmst du eine Guitar-Pro-Datei oder ein PDF.');
    const t = decode(b);
    if (/<score-(partwise|timewise)/.test(t) || e === 'musicxml') return 'score';
    if (e === 'xml' && /<\?xml/.test(t)) return 'score';
    if (/<!doctype html|<html[\s>]/i.test(t) || /^(html?|xhtml)$/.test(e)) return 'html';
    // Steuerzeichen (außer bei UTF-16) sprechen gegen eine Textdatei
    const utf16 = (b[0] === 0xFF && b[1] === 0xFE) || (b[0] === 0xFE && b[1] === 0xFF);
    if (!utf16 && b.filter(x => x < 9 || (x > 13 && x < 32 && x !== 27)).length > b.length * 0.01) return 'unknown';
    return 'text';
  }

  /* Bytes → Text: UTF-8, UTF-16 mit Kennung, sonst Windows-Zeichensatz (alte .txt/.crd-Dateien) */
  function decode(bytes) {
    if (bytes[0] === 0xFF && bytes[1] === 0xFE) return new TextDecoder('utf-16le').decode(bytes);
    if (bytes[0] === 0xFE && bytes[1] === 0xFF) return new TextDecoder('utf-16be').decode(bytes);
    // am Ende des Stücks darf ein Zeichen abgeschnitten sein (stream), sonst gilt: ungültiges UTF-8 = alter Zeichensatz
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes, { stream: true }); }
    catch (e) { return new TextDecoder('windows-1252').decode(bytes); }
  }
  const cleanText = t => t.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').replace(/[\u200b\u200c\u200d\u00ad]/g, '').replace(/♯/g, '#').replace(/♭/g, 'b').replace(/\n{3,}/g, '\n\n').replace(/[ \t]+$/gm, '').replace(/^\n+|\s+$/g, '');

  /* ---------- ZIP (Word, OpenDocument, Guitar Pro 7/8, gepacktes MusicXML) ---------- */
  async function unzip(buf) {
    const v = new DataView(buf), n = buf.byteLength;
    let e = n - 22;
    while (e >= 0 && e > n - 65558 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0 || v.getUint32(e, true) !== 0x06054b50) throw fail('Die Datei ist beschädigt und lässt sich nicht öffnen.');
    const files = new Map();
    let p = v.getUint32(e + 16, true);
    for (let i = v.getUint16(e + 10, true); i > 0 && p + 46 <= n && v.getUint32(p, true) === 0x02014b50; i--) {
      const nl = v.getUint16(p + 28, true);
      files.set(new TextDecoder().decode(new Uint8Array(buf, p + 46, nl)), { method: v.getUint16(p + 10, true), size: v.getUint32(p + 20, true), at: v.getUint32(p + 42, true) });
      p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
    const bytes = async name => {
      const f = files.get(name);
      if (!f) return null;
      const from = f.at + 30 + v.getUint16(f.at + 26, true) + v.getUint16(f.at + 28, true);
      const raw = new Uint8Array(buf, from, f.size);
      if (!f.method) return raw;
      if (!window.DecompressionStream) throw fail('Dafür ist das iPhone-System zu alt (nötig ist iOS 16.4). Als PDF exportiert klappt es trotzdem.');
      return new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    };
    return { names: [...files.keys()], bytes, text: async name => { const b = await bytes(name); return b ? new TextDecoder().decode(b) : null; } };
  }

  /* ---------- Gesetzter Text → Wörter mit Positionen (Form wie bei der Texterkennung) ---------- */
  const ctx2d = document.createElement('canvas').getContext('2d');
  // Breite jedes Zeichens in der Schrift, auf die tatsächliche Gesamtbreite gestreckt
  function charWidths(str, font, total) {
    const ch = [...str];
    let w;
    if (!font) w = ch.map(() => 1);
    else { ctx2d.font = font; w = ch.map(c => ctx2d.measureText(c).width); }
    const sum = w.reduce((a, b) => a + b, 0) || 1, k = total === undefined ? 1 : total / sum;
    return { ch, w: w.map(x => x * k) };
  }
  // Zeichen [{t, x0, x1, base, fs}] einer Schreibrichtung → Wörter; Leerzeichen trennen
  function wordsFrom(runs) {
    const words = [];
    runs.forEach(chars => {
      let cur = null;
      chars.forEach(c => {
        if (/\s/.test(c.t)) { cur = null; return; }
        if (!cur) { cur = { t: '', c: 100, x0: c.x0, x1: c.x1, base: c.base, fs: c.fs, s: [] }; words.push(cur); }
        cur.t += c.t; cur.x1 = c.x1;
        // auch Zeichen aus zwei Einheiten bekommen gleich viele Plätze wie Text
        for (let k = 0; k < c.t.length; k++) cur.s.push({ t: c.t[k], x0: c.x0, x1: c.x1 });
      });
    });
    words.forEach(w => { w.y0 = w.base - w.fs * 0.74; w.y1 = w.base + w.fs * 0.2; });
    // Stücke eines Worts (Unterschneidung, „C“ + hochgestelltes „maj7“) wieder verbinden
    words.sort((a, b) => a.base - b.base || a.x0 - b.x0);
    const out = [];
    words.forEach(w => {
      for (let i = out.length - 1; i >= 0 && w.base - out[i].base < Math.max(w.fs, out[i].fs) * 0.6; i--) {
        const p = out[i], [a, b] = p.x0 <= w.x0 ? [p, w] : [w, p], gap = b.x0 - a.x1, fs = Math.max(p.fs, w.fs), dy = Math.abs(w.base - p.base);
        if (Math.abs(gap) > fs * 0.14 || w.t === p.t && Math.abs(w.x0 - p.x0) < 2) continue;
        if (dy > fs * 0.08 && !(b.fs < a.fs * 0.95 && /^[A-H]/.test(a.t) && Sheet.isChord(a.t + b.t))) continue;
        Object.assign(p, { t: a.t + b.t, s: a.s.concat(b.s), x0: a.x0, x1: b.x1, base: a.base, fs: a.fs, y0: a.y0, y1: a.y1 });
        return;
      }
      // Fettdruck durch doppeltes Drucken: dasselbe Wort (fast) an derselben Stelle nur einmal
      if (out.some(p => p.t === w.t && Math.abs(p.x0 - w.x0) < w.fs * 0.12 && Math.abs(p.base - w.base) < w.fs * 0.12)) return;
      out.push(w);
    });
    return out;
  }

  /* ---------- PDF ---------- */
  let pdfjs = null;
  async function loadPdf() {
    if (pdfjs) return pdfjs;
    try { pdfjs = await import(url('pdfjs/pdf.min.js')); }
    catch (e) { console.warn(e); throw fail('Der PDF-Leser konnte nicht geladen werden. Beim ersten Mal braucht es Internet.'); }
    pdfjs.GlobalWorkerOptions.workerSrc = url('pdfjs/pdf.worker.min.js');
    return pdfjs;
  }
  async function openPdf(file) {
    const lib = await loadPdf();
    try {
      return await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false, enableXfa: false, standardFontDataUrl: url('pdfjs/fonts/'), verbosity: 0 }).promise;
    } catch (e) {
      if (e && e.name === 'PasswordException') throw fail(`„${file.name}“ ist mit einem Passwort geschützt. Speichere das PDF ohne Passwort und versuch es noch einmal.`);
      console.warn(e);
      throw fail(`„${file.name}“ lässt sich nicht öffnen. Vielleicht ist die Datei beschädigt.`);
    }
  }

  /* Wie viel der Seite bedecken Bilder, und ist der Text unsichtbar (Scan mit unterlegter Texterkennung)? */
  function pageMakeup(ops, OPS, view) {
    const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
    let m = [1, 0, 0, 1, 0, 0], area = 0, mode = 0, hidden = 0, shown = 0, paths = 0;
    const st = [];
    const IMGS = [OPS.paintImageXObject, OPS.paintInlineImageXObject, OPS.paintImageMaskXObject];
    ops.fnArray.forEach((fn, i) => {
      const a = ops.argsArray[i];
      if (fn === OPS.save) st.push([m, mode]);
      else if (fn === OPS.restore) { const p = st.pop(); if (p) [m, mode] = p; }
      else if (fn === OPS.transform) m = mul(m, a);
      else if (fn === OPS.paintFormXObjectBegin) { st.push([m, mode]); if (a && a[0]) m = mul(m, a[0]); }
      else if (fn === OPS.paintFormXObjectEnd) { const p = st.pop(); if (p) [m, mode] = p; }
      else if (IMGS.includes(fn)) area += Math.abs(m[0] * m[3] - m[1] * m[2]);
      else if (fn === OPS.constructPath) paths++;
      else if (fn === OPS.setTextRenderingMode) mode = a[0];
      else if (fn === OPS.showText) { const n = (a[0] || []).length; if (mode === 3) hidden += n; else shown += n; }
    });
    return { image: area / ((view[2] - view[0]) * (view[3] - view[1])), hidden: hidden > shown, paths };
  }

  // Ist der Text einer Seite brauchbar? (manche PDFs haben nur Zeichensalat statt Buchstaben)
  function goodText(words) {
    const all = words.map(w => w.t).join('');
    if (all.length < 12) return false;
    if ((all.match(/[\p{L}\p{N}\p{P}\p{S}]/gu) || []).length / all.length < 0.9 || /\uFFFD/.test(all) && all.split('\uFFFD').length > all.length * 0.05) return false;
    const long = words.filter(w => /^\p{L}{3,}$/u.test(w.t));
    return long.length < 20 || long.filter(w => /[aeiouyäöüáéíóúàèâêôåæø]/i.test(w.t)).length / long.length > 0.6;
  }

  async function pdfPage(doc, n) {
    const page = await doc.getPage(n), lib = pdfjs;
    try {
      const tc = await page.getTextContent();
      // quer beschriftete Seiten aufrecht stellen
      const turn = { 0: 0, 90: 0, 180: 0, 270: 0 };
      const v0 = page.getViewport({ scale: 1 });
      tc.items.forEach(it => { if (!it.str || !it.str.trim()) return; const t = lib.Util.transform(v0.transform, it.transform); turn[(Math.round(Math.atan2(t[1], t[0]) / Math.PI * 2) * 90 + 360) % 360] += it.str.length; });
      const main = +Object.entries(turn).sort((a, b) => b[1] - a[1])[0][0];
      const rotation = (page.rotate - main + 360) % 360;
      const base = page.getViewport({ scale: 1, rotation });
      const sized = w => page.getViewport({ scale: Math.min(w / base.width, w * 3 / base.height), rotation });
      let vp = sized(1400);
      const makeup = pageMakeup(await page.getOperatorList(), lib.OPS, page.view);

      // Schreibmaschinenschrift erkennt man daran, dass alle Zeichen gleich breit sind
      const ratios = {};
      tc.items.forEach(it => { if (it.str && it.str.trim().length > 1) (ratios[it.fontName] = ratios[it.fontName] || []).push(it.width / [...it.str].length / Math.hypot(it.transform[0], it.transform[1])); });
      const mono = f => { const r = ratios[f] || [], m = median(r); return (tc.styles[f] || {}).fontFamily === 'monospace' || (r.length > 4 && r.every(x => Math.abs(x - m) < m * 0.012)); };
      const runs = [];
      tc.items.forEach(it => {
        if (!it.str) return;
        const t = lib.Util.transform(vp.transform, it.transform), fs = Math.hypot(t[2], t[3]);
        if (Math.abs(Math.atan2(t[1], t[0])) > 0.05 || fs < 4) return;   // schräge Wasserzeichen
        const str = it.str.replace(/[\uE000-\uF8FF\u0000-\u001f]/g, ' ').replace(/♯/g, '#').replace(/♭/g, 'b').replace(/\u00ad/g, '');   // Notenzeichen aus Musikschriften
        const { ch, w } = charWidths(str, mono(it.fontName) ? null : `${fs}px ${(tc.styles[it.fontName] || {}).fontFamily || 'sans-serif'}`, it.width * vp.scale);
        let x = t[4];
        runs.push(ch.map((c, k) => { const o = { t: c, x0: x, x1: x + w[k], base: t[5], fs }; x += w[k]; return o; }));
      });
      const words = wordsFrom(runs), len = words.reduce((k, w) => k + w.t.length, 0);
      // fast leere Seite (z. B. die letzte Zeile des Lieds): nicht für einen Scan halten
      const bare = len < 40 && makeup.image < 0.02 && makeup.paths < 40;
      const scan = !bare && (makeup.hidden || (makeup.image > 0.4 && len < 150) || !goodText(words));
      if (scan) vp = sized(2200);   // die Texterkennung braucht für kleine Schrift mehr Auflösung
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(vp.width); canvas.height = Math.round(vp.height);
      await page.render({ canvasContext: canvas.getContext('2d', { willReadFrequently: true }), viewport: vp, background: '#fff' }).promise;
      return { src: canvas, words: scan ? null : words };
    } finally { page.cleanup(); }
  }

  /* ---------- Absätze [{runs: [{t, font, size, bold}], tabs: [Pt]}] → Seite mit Wortpositionen ---------- */
  const MONO = /courier|mono|consol|menlo|monaco|typewriter|fixed|terminal/i;
  const cssFont = (font, size, bold) => `${bold ? 'bold ' : ''}${size}px ${font ? `"${font.replace(/["\\]/g, '')}", ` : ''}${MONO.test(font || '') ? 'monospace' : /times|serif|georgia|garamond|cambria|roman|palatino|book/i.test(font || '') && !/sans/i.test(font || '') ? 'serif' : 'sans-serif'}`;
  function typeset(paras) {
    const plain = paras.map(p => p.runs.map(r => r.t).join(''));
    const total = plain.join('').length;
    // durchgehend Schreibmaschinenschrift, oder Akkorde in [Klammern]: der Text stimmt schon Zeichen für Zeichen
    const mono = paras.reduce((n, p) => n + p.runs.reduce((k, r) => k + (MONO.test(r.font || '') ? r.t.length : 0), 0), 0);
    if (mono > total * 0.9 || (plain.join('\n').match(/\[[A-H][#b]?[^\]\s]{0,7}\][^\s[]/g) || []).length > 3) return { text: plain.join('\n') };
    const runs = [], S = 2;   // 2 Bildpunkte je Pt
    let y = 0;
    paras.forEach(p => {
      const size = Math.max(6, ...p.runs.filter(r => r.t.trim()).map(r => r.size || 11));
      let x = 0, chars = [];
      const end = () => { y += size * S * 1.25; chars.forEach(c => { c.base = y; }); runs.push(chars); chars = []; x = 0; };
      p.runs.forEach(r => [...r.t].forEach(c => {
        if (c === '\n') { end(); return; }
        if (c === '\t') { const pt = x / S; x = ((p.tabs || []).find(t => t > pt + 1) || (Math.floor(pt / 36 + 0.02) + 1) * 36) * S; chars.push({ t: ' ', x0: x, x1: x, fs: size * S }); return; }
        const font = cssFont(r.font, (r.size || 11) * S, r.bold);
        if (ctx2d.font !== font) ctx2d.font = font;
        const w = ctx2d.measureText(c).width;
        chars.push({ t: c === '♯' ? '#' : c === '♭' ? 'b' : c, x0: x, x1: x + w, fs: (r.size || 11) * S });
        x += w;
      }));
      end();
    });
    const words = wordsFrom(runs);
    return { words, W: Math.max(600, ...words.map(w => w.x1)) };
  }

  const xml = t => new DOMParser().parseFromString(t, 'application/xml');
  const kids = (el, name) => [...el.children].filter(c => c.localName === name);
  const kid = (el, name) => (el ? kids(el, name)[0] : null);

  /* Word (.docx) */
  async function readDocx(zip) {
    const doc = xml(await zip.text('word/document.xml'));
    const at = (el, n) => (el ? el.getAttribute('w:' + n) : null);
    const styleX = await zip.text('word/styles.xml'), styles = new Map();
    let base = { font: '', size: 10, bold: false }, normal = null;
    const themeX = await zip.text('word/theme/theme1.xml');
    const minor = themeX ? (/<a:minorFont>\s*<a:latin typeface="([^"]+)"/.exec(themeX) || [])[1] : '';
    const props = (rPr, from) => {
      if (!rPr) return from;
      const f = kid(rPr, 'rFonts'), sz = kid(rPr, 'sz'), b = kid(rPr, 'b');
      return { font: (f && (at(f, 'ascii') || (at(f, 'asciiTheme') ? minor : ''))) || from.font, size: sz ? +at(sz, 'val') / 2 : from.size, bold: b ? !/^(0|false)$/.test(at(b, 'val') || '1') : from.bold };
    };
    if (styleX) {
      const sx = xml(styleX), dd = sx.getElementsByTagName('w:rPrDefault')[0];
      base = props(dd && kid(dd, 'rPr'), base);
      [...sx.getElementsByTagName('w:style')].forEach(s => { styles.set(at(s, 'styleId'), s); if (at(s, 'type') === 'paragraph' && at(s, 'default') === '1') normal = at(s, 'styleId'); });
    }
    const styled = (id, from, depth = 0) => { const s = styles.get(id); if (!s || depth > 8) return from; const b = kid(s, 'basedOn'); return props(kid(s, 'rPr'), b ? styled(at(b, 'val'), from, depth + 1) : from); };
    const paras = [];
    [...doc.getElementsByTagName('w:p')].forEach(p => {
      if (p.closest('Fallback')) return;
      const pPr = kid(p, 'pPr'), ps = pPr && kid(pPr, 'pStyle');
      const pf = styled(ps ? at(ps, 'val') : normal, base);
      const tabs = pPr && kid(pPr, 'tabs') ? kids(kid(pPr, 'tabs'), 'tab').filter(t => at(t, 'val') !== 'clear').map(t => +at(t, 'pos') / 20).sort((a, b) => a - b) : [];
      const runs = [];
      [...p.getElementsByTagName('w:r')].forEach(r => {
        if (r.closest('p') !== p || r.closest('Fallback')) return;   // Textfelder kommen als eigener Absatz
        const rPr = kid(r, 'rPr'), rs = rPr && kid(rPr, 'rStyle');
        const f = props(rPr, rs ? styled(at(rs, 'val'), pf) : pf);
        let t = '';
        [...r.children].forEach(c => { if (c.localName === 't') t += c.textContent; else if (c.localName === 'tab') t += '\t'; else if (c.localName === 'br' || c.localName === 'cr') t += '\n'; else if (c.localName === 'noBreakHyphen') t += '-'; });
        if (t) runs.push(Object.assign({ t }, f));
      });
      paras.push({ runs, tabs });
    });
    // Bilder im Dokument (eingefügte Screenshots), in der Reihenfolge des Textes
    const rels = new Map(), relX = await zip.text('word/_rels/document.xml.rels');
    if (relX) [...xml(relX).getElementsByTagName('Relationship')].forEach(r => rels.set(r.getAttribute('Id'), r.getAttribute('Target')));
    const images = [...new Set([...doc.getElementsByTagName('a:blip')].filter(b => !b.closest('Fallback')).map(b => rels.get(b.getAttribute('r:embed'))).filter(Boolean))].map(t => t.startsWith('/') ? t.slice(1) : 'word/' + t);
    return { paras, images };
  }

  /* OpenDocument (.odt) */
  async function readOdt(zip) {
    const c = xml(await zip.text('content.xml')), sX = await zip.text('styles.xml'), styles = new Map();
    const get = (el, n) => { for (const a of el ? el.attributes : []) if (a.localName === n) return a.value; return null; };
    let base = { font: '', size: 12, bold: false };
    const own = (st, from) => {
      const tp = kid(st, 'text-properties');
      if (!tp) return from;
      const sz = parseFloat(get(tp, 'font-size') || '');
      return { font: (tp.getAttribute('style:font-name') || tp.getAttribute('fo:font-family') || from.font || '').replace(/['"]/g, ''), size: sz && !/%/.test(get(tp, 'font-size')) ? sz : from.size, bold: tp.hasAttribute('fo:font-weight') ? tp.getAttribute('fo:font-weight') === 'bold' : from.bold };
    };
    [sX && xml(sX), c].filter(Boolean).forEach(d => {
      [...d.getElementsByTagName('style:default-style')].forEach(s => { if (s.getAttribute('style:family') === 'paragraph') base = own(s, base); });
      [...d.getElementsByTagName('style:style')].forEach(s => styles.set(s.getAttribute('style:name'), s));
    });
    const look = (id, from, depth = 0) => { const s = styles.get(id); if (!s || depth > 8) return from; const p = s.getAttribute('style:parent-style-name'); return own(s, p ? look(p, from, depth + 1) : from); };
    const paras = [];
    const text = [...c.getElementsByTagName('*')].filter(e => (e.nodeName === 'text:p' || e.nodeName === 'text:h') && !e.closest('annotation'));
    text.forEach(p => {
      const runs = [];
      (function walk(el, f) {
        el.childNodes.forEach(n => {
          if (n.nodeType === 3) { if (n.data) runs.push(Object.assign({ t: n.data.replace(/[\n\r\t]+ */g, ' ') }, f)); return; }
          const nm = n.nodeName;
          if (nm === 'text:s') runs.push(Object.assign({ t: ' '.repeat(+(n.getAttribute('text:c') || 1)) }, f));
          else if (nm === 'text:tab') runs.push(Object.assign({ t: '\t' }, f));
          else if (nm === 'text:line-break') runs.push(Object.assign({ t: '\n' }, f));
          else if (nm === 'text:span' || nm === 'text:a') walk(n, look(n.getAttribute('text:style-name'), f));
        });
      })(p, look(p.getAttribute('text:style-name'), base));
      paras.push({ runs, tabs: [] });
    });
    const images = [...new Set([...c.getElementsByTagName('draw:image')].map(i => i.getAttribute('xlink:href')).filter(Boolean))];
    return { paras, images };
  }

  /* RTF (TextEdit, WordPad) */
  function readRtf(src) {
    const paras = [], fonts = {}, stack = [];
    let st = { f: null, fs: 12, b: false, skip: false, dest: '', uc: 1 }, runs = [], eat = 0, fontId = null, def = null;
    const cp = +(/\\ansicpg(\d+)/.exec(src) || [0, 1252])[1];
    let dec; try { dec = new TextDecoder('windows-' + cp); } catch (e) { dec = new TextDecoder(cp === 10000 ? 'macintosh' : 'windows-1252'); }
    const put = t => {
      if (st.dest === 'font') { if (fontId !== null) fonts[fontId] = (fonts[fontId] || '') + t.replace(/;.*$/, ''); return; }
      if (st.skip) return;
      const last = runs[runs.length - 1];
      if (last && last.f === st.f && last.size === st.fs && last.bold === st.b) last.t += t; else runs.push({ t, f: st.f, size: st.fs, bold: st.b });
    };
    const flush = () => { paras.push({ runs, tabs: [] }); runs = []; };
    const re = /\\([a-z]+)(-?\d+)? ?|\\'([0-9a-f]{2})|\\([^a-z])|([{}])|[\r\n]+|([^\\{}\r\n]+)/gi;
    let m;
    while ((m = re.exec(src))) {
      if (m[5] === '{') { stack.push(Object.assign({}, st)); continue; }
      if (m[5] === '}') { st = stack.pop() || st; eat = 0; continue; }
      if (m[3]) { if (eat) eat--; else put(dec.decode(new Uint8Array([parseInt(m[3], 16)]))); continue; }
      if (m[4]) {
        if (m[4] === '*') st.skip = true;
        else if (m[4] === '~') put(' ');
        else if (m[4] === '\n' || m[4] === '\r') { if (!st.skip) flush(); }
        else if (/[\\{}]/.test(m[4])) put(m[4]);
        else if (m[4] === '_') put('-');
        continue;
      }
      if (m[6]) { let t = m[6]; if (eat) { const k = Math.min(eat, t.length); t = t.slice(k); eat -= k; } if (t) put(t); continue; }
      if (!m[1]) continue;
      const n = m[2] === undefined ? null : +m[2];
      switch (m[1]) {
        case 'par': case 'sect': case 'page': case 'row': if (!st.skip) flush(); break;
        case 'line': put('\n'); break;
        case 'tab': case 'cell': put('\t'); break;
        case 'f': if (st.dest === 'font') { fontId = n; fonts[n] = ''; } else st.f = n; break;
        case 'deff': def = n; break;
        case 'fs': st.fs = n / 2; break;
        case 'b': st.b = n !== 0; break;
        case 'plain': st.b = false; st.fs = 12; break;
        case 'uc': st.uc = n; break;
        case 'u': put(String.fromCharCode(n < 0 ? n + 65536 : n)); eat = st.uc; break;
        case 'fonttbl': st.dest = 'font'; break;
        case 'colortbl': case 'stylesheet': case 'info': case 'pict': case 'header': case 'footer': case 'headerl': case 'footerl': case 'headerr': case 'footerr': case 'fldinst': case 'listtext': st.skip = true; break;
        case 'endash': put('–'); break; case 'emdash': put('—'); break;
        case 'lquote': put('‘'); break; case 'rquote': put('’'); break; case 'ldblquote': put('“'); break; case 'rdblquote': put('”'); break;
      }
    }
    if (runs.length) flush();
    paras.forEach(p => p.runs.forEach(r => { r.font = (fonts[r.f === null ? def : r.f] || '').replace(/-(Bold|Regular|Italic|Roman)\w*$/i, '').trim(); }));
    return { paras, images: [] };
  }

  /* Gespeicherte Webseite: <pre> mit dem Lied, sonst der sichtbare Text */
  function readHtml(src) {
    const d = new DOMParser().parseFromString(src, 'text/html');
    d.querySelectorAll('script,style,noscript,template,nav,svg,button,select').forEach(e => e.remove());
    d.querySelectorAll('br').forEach(b => b.replaceWith('\n'));
    const h1 = d.querySelector('h1');
    const head = ((h1 && h1.textContent) || d.title || '').replace(/\s+/g, ' ').trim();
    const pre = [...d.querySelectorAll('pre')].map(p => p.textContent).filter(t => t.trim());
    if (pre.length) return { text: pre.join('\n\n'), head };
    const out = [];
    const BLOCK = /^(P|DIV|H\d|LI|TR|SECTION|ARTICLE|HEADER|FOOTER|MAIN|UL|OL|TABLE|BLOCKQUOTE)$/;
    let line = '';
    const flush = () => { if (line.trim()) out.push(line.replace(/\s+$/, '')); else if (out.length && out[out.length - 1]) out.push(''); line = ''; };
    (function walk(el) {
      el.childNodes.forEach(n => {
        if (n.nodeType === 3) { const parts = n.data === '\n' ? ['', ''] : [n.data.replace(/[\r\n]+\s*/g, ' ')]; parts.forEach((t, k) => { if (k) { out.push(line.replace(/\s+$/, '')); line = ''; } line += t; }); return; }
        if (n.nodeType !== 1) return;
        const b = BLOCK.test(n.nodeName);
        if (b && line.trim()) flush();
        walk(n);
        if (b) { if (line.trim()) flush(); if (/^(P|H\d|SECTION|UL|TABLE)$/.test(n.nodeName)) flush(); }
      });
    })(d.body);
    flush();
    return { text: out.join('\n'), head };
  }

  /* ---------- Titel und Interpret ---------- */
  const TITLE_BY = /^(.+?)\s+(?:chords|tabs?|akkorde|ukulele chords|chords\s*&\s*tabs?)\s+(?:by|von)\s+(.+?)(?:\s*[@|].*)?$/i;
  function splitHead(s) {
    s = String(s || '').replace(/\s+/g, ' ').trim();
    const m = TITLE_BY.exec(s) || /^(.+?)\s+(?:by|von)\s+(.+)$/i.exec(s);
    return m ? { title: m[1].trim(), artist: m[2].trim() } : { title: s.replace(/\s+(chords|tabs?|akkorde)$/i, ''), artist: '' };
  }
  const fromName = f => splitHead((f.name || '').replace(/\.[a-z0-9]+$/i, '').replace(/\s*\(\d+\)$/, '').replace(/[_+]+/g, ' ').replace(/([a-zäöüß])-(?=[a-zäöüß])/gi, (m, a, i, all) => (/\s/.test(all) ? m : a + ' ')));
  /* Bei reinem Text: Die Zeilen vor dem ersten Akkord bzw. Abschnitt sind Titel und Interpret, wenn es höchstens drei sind */
  function headOf(text) {
    const p = Sheet.parse(text);
    if (p.title) return { text, title: p.title, artist: p.artist || '' };
    const rows = text.split('\n'), head = [];
    const META = /^(capo|kapo|tuning|stimmung|key|tonart|difficulty|schwierigkeit|tempo|bpm|time|takt|strumming|strum|\{|\[|#)/i;
    let i = 0;
    for (; i < rows.length && head.length < 4; i++) {
      const t = rows[i].trim();
      if (!t) { if (head.length) { const nx = rows.slice(i).find(r => r.trim()); if (nx && !META.test(nx.trim()) && head.length > 1) break; } continue; }
      if (META.test(t) || Sheet.isTabLine(rows[i]) || t.split(/\s+/).filter(x => Sheet.isChord(x)).length >= t.split(/\s+/).length * 0.6 || /\[[A-H][^\]]{0,8}\]/.test(t)) break;
      if (/^(verse|strophe|chorus|refrain|intro|bridge)\b/i.test(t)) break;
      // Text, über dem keine Akkorde stehen, aber gleich darunter welche für die nächste Zeile: gehört noch zum Kopf
      head.push(i);
    }
    if (!head.length || head.length > 3 || rows[head[0]].trim().length > 80) return { text, title: '', artist: '' };
    const a = splitHead(rows[head[0]]);
    const drop = [head[0]];
    if (!a.artist && head[1] !== undefined && head[1] - head[0] <= 2 && rows[head[1]].trim().length <= 50) { a.artist = rows[head[1]].trim().replace(/^(by|von)\s+/i, ''); drop.push(head[1]); }
    return { text: rows.filter((_, k) => !drop.includes(k)).join('\n').replace(/^\n+/, ''), title: a.title, artist: a.artist };
  }

  /* ---------- Alles zusammen ----------
     opt: { lang, onProgress(Text, 0–1), range: {from, to}, askRange(Seitenzahl) → {from, to} | null, track, signal: {stop} }
     Ergebnis wie OCR.readSong, dazu { docs, pdfPages, scanned, tracks, track, notes: [Hinweise] } */
  const ASK_FROM = 9;   // so viele PDF-Seiten sind meist ein ganzes Liederbuch
  async function read(files, opt = {}) {
    const say = (m, p) => opt.onProgress && opt.onProgress(m, p);
    const parts = [], docs = [], out = { notes: [], pdfPages: 0, scanned: 0, tracks: null, files: files.length };
    say(files.length > 1 ? 'Dateien werden geöffnet …' : 'Datei wird geöffnet …', 0);
    try {
      for (const file of files) {
        let kind = await kindOf(file), zip = null;
        if (kind === 'zip') {
          zip = await unzip(await file.arrayBuffer());
          const has = n => zip.names.includes(n);
          if (has('word/document.xml')) kind = 'docx';
          else if (zip.names.some(n => /score\.gpif$/.test(n)) || has('META-INF/container.xml')) kind = 'score';
          else if (has('content.xml')) kind = 'odt';
          else if (has('QuickLook/Preview.pdf')) { parts.push(...await pdfParts(new File([await zip.bytes('QuickLook/Preview.pdf')], file.name), opt, docs, out)); continue; }
          else if (zip.names.some(n => /\.iwa$/.test(n))) throw fail('Pages-Dateien kann die App nicht direkt lesen. Öffne sie in Pages und tippe auf Teilen → Exportieren → PDF.');
          else throw fail(`„${file.name}“ ist ein ZIP-Archiv. Entpacke es zuerst und wähle dann die Dateien darin aus.`);
        }
        const text = t => { const h = headOf(cleanText(t)); parts.push({ kind: 'text', text: h.text, title: h.title, artist: h.artist, file }); };
        if (kind === 'image') parts.push({ kind: 'page', open: async () => ({ src: file }), file });
        else if (kind === 'pdf') parts.push(...await pdfParts(file, opt, docs, out));
        else if (kind === 'score') {
          let bytes = new Uint8Array(await file.arrayBuffer());
          // gepacktes MusicXML (.mxl): die Notendatei steht im Inhaltsverzeichnis des Archivs
          const box = zip && await zip.text('META-INF/container.xml'), root = box && (/full-path="([^"]+)"/.exec(box) || [])[1];
          if (root) bytes = await zip.bytes(root) || bytes;
          const isXml = !!root || (!zip && /^(musicxml|xml)$/.test(ext(file))) || (!zip && /<score-/.test(decode(bytes.slice(0, 1024))));
          const r = await Score.read(bytes, { track: opt.track, name: file.name, say, xml: isXml });
          out.tracks = r.tracks; out.track = r.track; out.notes.push(...r.notes);
          parts.push({ kind: 'text', text: r.text, title: r.title, artist: r.artist, file, score: true });
        } else if (kind === 'text') text(decode(new Uint8Array(await file.arrayBuffer())));
        else if (kind === 'html') {
          const h = readHtml(decode(new Uint8Array(await file.arrayBuffer())));
          text(h.text);
          const p = parts[parts.length - 1], t = splitHead(h.head);
          if (h.head && (t.artist || !p.title)) Object.assign(p, t);
        } else if (kind === 'docx' || kind === 'odt' || kind === 'rtf') {
          const d = kind === 'docx' ? await readDocx(zip) : kind === 'odt' ? await readOdt(zip) : readRtf(new TextDecoder('windows-1252').decode(await file.arrayBuffer()));
          const len = d.paras.reduce((n, p) => n + p.runs.reduce((k, r) => k + r.t.trim().length, 0), 0);
          if (len < 80 && d.images.length) {
            // Dokument, das nur aus eingefügten Bildern besteht
            for (const n of d.images) { const b = await zip.bytes(n); if (b && IMG.test((/\.(\w+)$/.exec(n) || [])[1])) parts.push({ kind: 'page', open: async () => ({ src: new Blob([b]) }), file }); }
          } else {
            const t = typeset(d.paras);
            if (t.text !== undefined) text(t.text); else parts.push({ kind: 'page', doc: file, open: async () => t, file });
          }
        } else throw fail(`Mit „${file.name}“ kann die App nichts anfangen. Es gehen PDF, Bilder, Text, ChordPro, Word, OpenDocument, RTF, Guitar Pro und MusicXML.`);
      }
      return Object.assign(out, await join(parts, opt, say, out));
    } finally { docs.forEach(d => d.destroy()); }
  }
  async function pdfParts(file, opt, docs, out) {
    if (opt.onProgress) opt.onProgress('PDF wird geöffnet …', 0);
    const doc = await openPdf(file);
    docs.push(doc);
    const n = doc.numPages;
    let r = opt.range || { from: 1, to: n };
    if (!opt.range && n >= ASK_FROM && opt.askRange) { r = await opt.askRange(n, file); if (!r) throw Object.assign(fail(''), { cancelled: true }); }
    const from = Math.max(1, Math.min(n, r.from)), to = Math.max(from, Math.min(n, r.to));
    out.pdfPages = Math.max(out.pdfPages, n); out.range = { from, to };
    return Array.from({ length: to - from + 1 }, (_, i) => ({ kind: 'page', doc: file, file, label: `Seite ${i + 1} von ${to - from + 1}: `, open: async () => { const p = await pdfPage(doc, from + i); if (!p.words) out.scanned++; return p; } }));
  }

  /* Seiten und Texte in der gewählten Reihenfolge zu einem Lied verbinden */
  async function join(parts, opt, say, info) {
    const res = { text: '', title: '', artist: '', tabs: 0, pages: 0, strum: null };
    const chunks = [];
    for (let i = 0; i < parts.length;) {
      let r;
      if (parts[i].kind === 'text') r = parts[i++];
      else {
        let k = i;
        while (k < parts.length && parts[k].kind === 'page') k++;
        r = await OCR.readPages(parts.slice(i, k), { lang: opt.lang, onProgress: opt.onProgress, signal: opt.signal });
        res.pages += k - i; res.tabs += r.tabs; res.strum = res.strum || r.strum; res.engraved = res.engraved || r.engraved;
        i = k;
      }
      chunks.push(r.text);
      if (!res.title && r.title) { res.title = r.title; res.artist = res.artist || r.artist || ''; }
    }
    res.text = chunks.filter(Boolean).join('\n\n');
    // kein Titel gefunden: der Dateiname ist meist der Liedtitel (nicht bei Fotos wie IMG_1234)
    const f = parts[0] && parts[0].file;
    if (!res.title && f && !(/^image\//.test(f.type) || IMG.test(ext(f)))) { const n = fromName(f); if (/\p{L}{2}/u.test(n.title)) { res.title = n.title; res.artist = res.artist || n.artist; } }
    res.tabs = Sheet.parse(res.text).sections.reduce((n, s) => n + s.lines.filter(l => l.tab).length, 0);
    say('Fertig', 1);
    return res;
  }

  return { read, kindOf, _internal: { typeset, headOf, unzip, readRtf, readHtml, fromName, splitHead, wordsFrom } };
})();
