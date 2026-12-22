/* Wiederverwendbare Oberflächen-Bausteine */
window.UI = (function () {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let toastTimer = null;
  function toast(msg, ms = 1800) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), ms);
  }

  function vibrate(p) { if (navigator.vibrate) try { navigator.vibrate(p); } catch (e) {} }

  /* Griffbild als SVG */
  function chordSvg(name) {
    const c = getChord(name);
    if (!c) return `<svg viewBox="0 0 120 150"><text x="60" y="80" class="dia-txt" text-anchor="middle" font-size="12">kein Griffbild</text></svg>`;
    const played = c.frets.filter(f => f > 0);
    const maxF = played.length ? Math.max(...played) : 0;
    const minF = played.length ? Math.min(...played) : 0;
    const base = maxF > 4 ? minF : 1;
    const lefty = Store.s.settings.lefty;
    const X = i => 20 + (lefty ? 5 - i : i) * 16, Y0 = 30, FH = 22;
    let s = `<svg viewBox="0 0 120 150">`;
    // Bünde
    for (let f = 0; f <= 5; f++) {
      const y = Y0 + f * FH;
      s += `<rect x="20" y="${y - (f === 0 && base === 1 ? 2 : 0.5)}" width="80" height="${f === 0 && base === 1 ? 4 : 1}" class="${f === 0 && base === 1 ? 'dia-nut' : 'dia-grid'}"/>`;
    }
    // Saiten
    for (let i = 0; i < 6; i++) s += `<rect x="${X(i) - 0.6}" y="${Y0}" width="1.2" height="${5 * FH}" class="dia-grid"/>`;
    if (base > 1) s += `<text x="${lefty ? 112 : 8}" y="${Y0 + FH * 0.65}" class="dia-txt" font-size="11" text-anchor="middle" font-weight="700">${base}</text>`;
    // Barré
    if (c.barre) {
      const y = Y0 + (c.barre.fret - base + 0.5) * FH;
      const x1 = Math.min(X(c.barre.from), X(c.barre.to)), x2 = Math.max(X(c.barre.from), X(c.barre.to));
      s += `<rect x="${x1 - 7}" y="${y - 7}" width="${x2 - x1 + 14}" height="14" rx="7" class="dia-dot"/>`;
    }
    c.frets.forEach((f, i) => {
      const x = X(i);
      if (f < 0) s += `<text x="${x}" y="21" class="dia-x" font-size="12" text-anchor="middle" font-weight="700">×</text>`;
      else if (f === 0) s += `<circle cx="${x}" cy="17" r="4.5" class="dia-open" stroke-width="1.6"/>`;
      else {
        const y = Y0 + (f - base + 0.5) * FH;
        const inBarre = c.barre && f === c.barre.fret && i >= c.barre.from && i <= c.barre.to && c.fingers[i] === 1;
        if (!inBarre) s += `<circle cx="${x}" cy="${y}" r="7.5" class="dia-dot"/>`;
        if (c.fingers[i] && !inBarre) s += `<text x="${x}" y="${y + 4}" class="dia-ink" font-size="10.5" text-anchor="middle" font-weight="800">${c.fingers[i]}</text>`;
      }
    });
    s += `</svg>`;
    return s;
  }
  function chordDiagram(name, size) {
    const cls = size === true || size === 'large' ? ' large' : size === 'small' ? ' small' : '';
    return `<div class="chord-diagram${cls}"><div class="name">${esc(Music.displayChord(name))}</div>${chordSvg(name)}</div>`;
  }

  /* Griffbrett: marks = [{s: Saitenindex 0(tiefes E)..5, f: Bund, color, label}] */
  /* Griffbrett. frets = Anzahl sichtbarer Bünde, from = erster sichtbarer Bund (1 = ab Sattel). */
  function fretboardSvg(marks = [], frets = 12, from = 1) {
    from = Math.max(1, from || 1);
    const W = 120 + frets * 52, H = 170, L = 46, R = 10, T = 18, B = 26;
    const fw = (W - L - R) / frets;
    const lefty = Store.s.settings.lefty;
    const fx = x => lefty ? W - x : x;
    const rx = (x, w) => lefty ? W - x - w : x;
    const sy = i => T + (5 - i) * ((H - T - B) / 5); // hohe e-Saite oben
    const slot = f => L + (f - from + 0.5) * fw;
    let s = `<svg viewBox="0 0 ${W} ${H}">`;
    s += `<rect x="${rx(L, W - L - R)}" y="${T - 6}" width="${W - L - R}" height="${H - T - B + 12}" rx="6" fill="#2a2018"/>`;
    [3, 5, 7, 9, 15, 17].forEach(f => { if (f >= from && f < from + frets) s += `<circle cx="${fx(slot(f))}" cy="${(T + H - B) / 2}" r="5" fill="#4a3a2a"/>`; });
    if (12 >= from && 12 < from + frets) { const x = fx(slot(12)); s += `<circle cx="${x}" cy="${T + (H - T - B) * 0.3}" r="5" fill="#4a3a2a"/><circle cx="${x}" cy="${T + (H - T - B) * 0.7}" r="5" fill="#4a3a2a"/>`; }
    for (let k = 0; k <= frets; k++) {
      const x = L + k * fw, nut = k === 0 && from === 1;
      s += `<rect x="${rx(x - (nut ? 2.5 : 1), nut ? 5 : 2)}" y="${T - 6}" width="${nut ? 5 : 2}" height="${H - T - B + 12}" fill="${nut ? '#e9e2d0' : '#8a8f9e'}"/>`;
      if (k < frets) s += `<text x="${fx(L + (k + 0.5) * fw)}" y="${H - 6}" class="dia-txt" font-size="11" text-anchor="middle" ${from > 1 && k === 0 ? 'font-weight="800"' : ''}>${from + k}</text>`;
    }
    for (let i = 0; i < 6; i++) {
      s += `<rect x="${rx(L, W - L - R)}" y="${sy(i) - (1.6 - i * 0.2)}" width="${W - L - R}" height="${3.2 - i * 0.4}" fill="#cfd3de"/>`;
      s += `<text x="${fx(10)}" y="${sy(i) + 4}" class="dia-txt" font-size="12" font-weight="700" text-anchor="middle">${Music.stringLabel(i)}</text>`;
    }
    marks.forEach(m => {
      if (m.f !== 0 && (m.f < from || m.f >= from + frets)) return;
      const x = fx(m.f === 0 ? L - 17 : slot(m.f));
      if (m.ghost) {
        s += `<circle cx="${x}" cy="${sy(m.s)}" r="10" style="fill:#3a2d22;stroke:${m.root ? 'var(--accent)' : '#6b5a48'}" stroke-width="${m.root ? 2.4 : 1.4}"/>`;
        if (m.label) s += `<text x="${x}" y="${sy(m.s) + 4}" style="fill:${m.root ? '#f1c37f' : '#cbb89c'}" font-size="10.5" font-weight="700" text-anchor="middle">${esc(m.label)}</text>`;
        return;
      }
      s += `<circle cx="${x}" cy="${sy(m.s)}" r="11" style="fill:${m.color || 'var(--accent)'};stroke:var(--card)" stroke-width="2"/>`;
      if (m.label) s += `<text x="${x}" y="${sy(m.s) + 4}" style="fill:#1b120b" font-size="11" font-weight="800" text-anchor="middle">${esc(m.label)}</text>`;
    });
    s += `</svg>`;
    return s;
  }
  /* Passender Ausschnitt für eine Liste von Bünden: ab Sattel, wenn tief genug, sonst ab der Lage. */
  function fretWindow(fretList, minFrets = 5) {
    const fr = fretList.filter(f => f > 0);
    const max = Math.max(0, ...fr), min = fr.length ? Math.min(...fr) : 1;
    const hasOpen = fretList.some(f => f === 0);
    if (hasOpen || max <= 6) return { from: 1, frets: Math.min(15, Math.max(minFrets, max)) };
    const from = Math.max(1, min - 1);
    return { from, frets: Math.min(15, Math.max(minFrets, max - from + 2)) };
  }

  function ring(pct, label, color = 'var(--accent)') {
    const r = 36, c = 2 * Math.PI * r;
    return `<div class="ring"><svg viewBox="0 0 84 84"><circle cx="42" cy="42" r="${r}" class="ring-bg" stroke-width="8" fill="none"/>
      <circle cx="42" cy="42" r="${r}" style="stroke:${color}" stroke-width="8" fill="none" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - Math.min(1, pct))}"/></svg>
      <div class="lbl">${label}</div></div>`;
  }

  const ICON = {
    mic: '<svg viewBox="0 0 24 24"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0014 0M12 17v5M8 22h8"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z" fill="currentColor"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><path d="M7 4h3v16H7zM14 4h3v16h-3z" fill="currentColor"/></svg>',
    sound: '<svg viewBox="0 0 24 24"><path d="M11 5L6 9H2v6h4l5 4zM15.5 8.5a5 5 0 010 7M19 5a10 10 0 010 14"/></svg>',
    chord: '<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 8h16M9 3v18M15 3v18"/></svg>',
    note: '<svg viewBox="0 0 24 24"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>',
    swap: '<svg viewBox="0 0 24 24"><path d="M7 7h13l-4-4M17 17H4l4 4"/></svg>',
    metro: '<svg viewBox="0 0 24 24"><path d="M8 3h8l4 18H4zM12 15l5-9"/></svg>',
    ear: '<svg viewBox="0 0 24 24"><path d="M6 9a6 6 0 1112 0c0 4-4 5-4 8a3 3 0 01-6 0"/><path d="M9 9a3 3 0 016 0"/></svg>',
    book: '<svg viewBox="0 0 24 24"><path d="M4 19.5V5a2 2 0 012-2h14v16H6.5a2.5 2.5 0 000 5H20"/></svg>',
    key: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18"/></svg>',
    flame: '<svg viewBox="0 0 24 24"><path d="M12 22c4 0 7-3 7-7 0-5-5-7-5-12-3 2-4 5-4 7-1-1-2-2-2-4-2 2-3 5-3 9 0 4 3 7 7 7z"/></svg>',
    file: '<svg viewBox="0 0 24 24"><path d="M14 3H6a1 1 0 00-1 1v16a1 1 0 001 1h12a1 1 0 001-1V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/></svg>',
    camera: '<svg viewBox="0 0 24 24"><path d="M4 7h3l2-3h6l2 3h3a1 1 0 011 1v11a1 1 0 01-1 1H4a1 1 0 01-1-1V8a1 1 0 011-1z"/><circle cx="12" cy="13" r="4"/></svg>',
    edit: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/></svg>',
    gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 01-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 010-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 014 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 010 4h-.1a1.7 1.7 0 00-1.5 1z"/></svg>',
  };

  /* Mikrofon-Freigabe-Hinweis: ruft onReady() auf, sobald das Mikro läuft */
  function micGate(container, text, onReady) {
    if (AudioEngine.micActive()) { onReady(); return; }
    container.innerHTML = `<div class="mic-off fade-in"><div class="mic-big">${ICON.mic}</div>
      <h3>Mikrofon einschalten</h3><p class="muted">${esc(text)}</p>
      <button class="btn primary" id="micGo">${ICON.mic} Mikrofon erlauben</button>
      <p class="small muted" id="micErr"></p></div>`;
    $('#micGo', container).onclick = async () => {
      try { await AudioEngine.startMic(); onReady(); }
      catch (e) { $('#micErr', container).textContent = 'Kein Zugriff: ' + (e.message || e.name) + '. Prüfe die Mikrofon-Berechtigung im Browser.'; }
    };
  }

  return { $, $$, esc, toast, vibrate, chordSvg, chordDiagram, fretboardSvg, fretWindow, ring, ICON, micGate };
})();
