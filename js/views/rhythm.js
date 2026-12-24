window.Views = window.Views || {};

/* ---------- Rhythmus-Trainer: Anschlagmuster zum Klick, die App misst das Timing ---------- */
PRACTICE['rhythm'] = function (el, ctx) {
  ctx.setTitle('Rhythmus-Trainer');
  const { ICON, esc } = UI;
  const q = ctx.query || {};
  const S = Object.assign({ p: 'pop', bpm: 70, bars: 4 }, JSON.parse(sessionStorage.getItem('rhyOpt') || '{}'));
  if (q.p) S.p = q.p;
  const MAX = 220; // schnellstes Tempo, z. B. für Riptide im Original
  if (q.bpm) S.bpm = Math.max(40, Math.min(MAX, +q.bpm || 70));
  const save = () => sessionStorage.setItem('rhyOpt', JSON.stringify(S));
  const PATS = Strum.PATTERNS.filter(p => p.bpb === 4 || p.bpb === 3);
  // Muster aus einem Lied (über den Link „Mit Mikrofon üben“)
  if (q.pat && Strum.valid(q.pat, +q.bpb || 4)) {
    const custom = { id: 'c:' + q.pat, p: q.pat, bpb: +q.bpb || 4, name: q.name || 'Muster aus dem Lied', desc: Strum.arrows(q.pat) };
    PATS.unshift(custom);
    S.p = custom.id;
  }
  let pat = PATS.find(p => p.id === S.p) || PATS[0];
  let clock = null, raf = 0, running = false;

  function setup() {
    stop();
    const best = (Store.s.rhythm || {})[pat.id];
    el.innerHTML = `
      <div class="lesson">Schlag das Muster zum Klick. Die App hört, <b>wann</b> du anschlägst, und zeigt dir, ob du im Takt bist. Ob ab oder auf, erkennt sie nicht, darauf achtest du selbst. Während des Einzählens bitte nicht spielen: Da misst die App die Verzögerung deines Mikrofons.</div>
      <div class="chips" id="rPats">${PATS.map(p => `<span class="chip ${p.id === pat.id ? 'on' : ''}" data-p="${esc(p.id)}">${p.id.startsWith('c:') ? '★ ' : ''}${esc(p.name)}</span>`).join('')}</div>
      <div class="card" style="margin-top:12px">
        <div id="rPat">${Strum.html(pat)}</div>
        <p class="small muted" style="margin:10px 0 0">${esc(pat.desc)}${best ? ` · Bestes Ergebnis: <b style="color:var(--text)">${best} %</b>` : ''}</p>
        ${/[Bbx]/.test(pat.p) ? '<p class="small muted" style="margin:4px 0 0">B/b = Basston (zählt wie ein Anschlag) · ✕ = abgedämpft</p>' : ''}
      </div>
      <div class="card">
        <div class="row"><b class="grow">Tempo</b><span id="rBpmV">${S.bpm} BPM</span></div>
        <input type="range" id="rBpm" min="40" max="${MAX}" step="2" value="${S.bpm}" style="margin:12px 0 6px">
        <div class="row" style="margin-top:8px"><b class="grow">Takte</b>
          <div class="seg" style="margin:0;width:auto">${[2, 4, 8].map(n => `<button data-b="${n}" class="${S.bars === n ? 'on' : ''}" style="padding:7px 14px">${n}</button>`).join('')}</div></div>
        <div class="row" style="margin-top:10px"><span class="grow small muted">Erst anhören, wie es klingt</span><button class="btn small ghost" id="rHear">${ICON.sound} Anhören</button></div>
      </div>
      <button class="btn primary block" id="rGo">${ICON.mic} Start</button>`;
    el.querySelectorAll('#rPats .chip').forEach(c => c.onclick = () => { pat = PATS.find(p => p.id === c.dataset.p); S.p = pat.id; save(); setup(); });
    el.querySelector('#rBpm').oninput = e => { S.bpm = +e.target.value; save(); el.querySelector('#rBpmV').textContent = S.bpm + ' BPM'; };
    el.querySelectorAll('[data-b]').forEach(b => b.onclick = () => { S.bars = +b.dataset.b; save(); el.querySelectorAll('[data-b]').forEach(x => x.classList.toggle('on', x === b)); });
    let hear = null;
    el.querySelector('#rHear').onclick = e => {
      if (hear) { hear.stop(); hear = null; e.currentTarget.innerHTML = `${ICON.sound} Anhören`; return; }
      AudioEngine.ensure();
      const btn = e.currentTarget;
      hear = Strum.player({ pattern: pat, bpm: S.bpm, getMidis: () => chordMidis('G'), onStep: i => { const v = el.querySelector('#rPat'); if (v) v.innerHTML = Strum.html(pat, i); } });
      btn.innerHTML = `${ICON.pause} Stopp`;
      setTimeout(() => { if (hear) { hear.stop(); hear = null; if (btn.isConnected) { btn.innerHTML = `${ICON.sound} Anhören`; el.querySelector('#rPat').innerHTML = Strum.html(pat); } } }, Math.max(2, Strum.barsOf(pat.p).length) * pat.bpb * 60000 / S.bpm + 200);
    };
    el.querySelector('#rGo').onclick = () => { if (hear) { hear.stop(); hear = null; } UI.micGate(el, 'Damit die App hört, wann du anschlägst.', run); };
  }

  function run() {
    // Felder pro Takt; ein Muster über mehrere Takte läuft immer vollständig durch
    const patBars = Strum.barsOf(pat.p), cells = patBars.join(''), nBars = Math.ceil(S.bars / patBars.length) * patBars.length;
    const bpb = pat.bpb, sub = Strum.subOf(pat), slots = bpb * sub, slotDur = 60 / S.bpm / sub;
    const ci = Strum.countIn(S.bpm, bpb), ciSlots = ci.beats * sub; // Einzählen
    const total = nBars * slots;
    const clicks = [], expected = [], ciOnsets = [], onsets = [];
    let firstT = 0, endT = 0, cal = null, finished = false, curBar = -1;

    el.innerHTML = `
      <div class="row"><span class="muted grow" id="rInfo">Einzählen …</span><span class="muted" id="rBar"></span></div>
      <div class="card" style="padding:18px 12px">
        <div class="count-in" id="rCount" style="position:static;font-size:64px;text-align:center;min-height:80px"></div>
        <div id="rPat">${Strum.html(pat)}</div>
        <div class="rtl" id="rTl">${patBars[0].split('').map((c, i) => `<i class="${c === '-' ? 'rest' : ''}" style="left:${(i + 0.5) / slots * 100}%"></i>`).join('')}</div>
      </div>
      <p class="small muted center">Punkte auf der Linie zeigen deine Anschläge. Mitte der Striche = genau im Takt.</p>
      <button class="btn ghost block" id="rStop">Abbrechen</button>`;
    el.querySelector('#rStop').onclick = () => { stop(); setup(); };

    AudioEngine.ensure();
    AudioEngine.resetOnsets();
    running = true;
    clock = AudioEngine.createClock({
      bpm: S.bpm, beatsPerBar: bpb, subdiv: sub, clicks: false,
      onSchedule: (k, t) => {
        if (k > ciSlots + total) return;
        if (k % (sub * Strum.clickEvery(S.bpm, bpb)) === 0 && k < ciSlots + total || k % sub === 0 && k < ciSlots && ci.label(k / sub)) { AudioEngine.click(t, (k / sub) % bpb === 0, true); clicks.push(t); }
        if (k === ciSlots) firstT = t;
        if (k >= ciSlots && k < ciSlots + total) {
          const sl = k - ciSlots, c = cells[sl % cells.length];
          if (c !== '-') expected.push({ t, sl, c, bar: Math.floor(sl / slots) });
        }
        if (k === ciSlots + total) endT = t;
      },
      onBeat: k => {
        if (!running) return;
        if (k < ciSlots) {
          const n = k % sub === 0 && ci.label(k / sub);
          if (n) el.querySelector('#rCount').textContent = n;
          return;
        }
        if (k === ciSlots) { el.querySelector('#rCount').textContent = ''; el.querySelector('#rInfo').textContent = 'Jetzt du!'; }
        const sl = k - ciSlots;
        if (sl >= total) return;
        const bar = Math.floor(sl / slots);
        if (bar !== curBar) { curBar = bar; el.querySelectorAll('#rTl b').forEach(d => d.remove()); el.querySelector('#rBar').textContent = `Takt ${bar + 1} von ${nBars}`;
          el.querySelectorAll('#rTl i').forEach((x, i) => x.classList.toggle('rest', patBars[bar % patBars.length][i] === '-')); }
        el.querySelector('#rPat').innerHTML = Strum.html(pat, sl % cells.length);
      },
    }).start();

    function calibrate() {
      // Klicks, die das Mikrofon während des Einzählens gehört hat → Verzögerung und Lautstärke des Klicks
      const ci = clicks.filter(t => t < firstT);
      const pairs = [];
      ci.forEach(t => { const o = ciOnsets.find(x => x.t > t - 0.01 && x.t < t + 0.3); if (o) pairs.push({ d: o.t - t, level: o.level }); });
      if (pairs.length < 3 || ciOnsets.length > ci.length + 1) return null;
      const sorted = pairs.map(x => x.d).sort((a, b) => a - b);
      if (sorted[sorted.length - 1] - sorted[0] > 0.03) return null;
      return { lat: sorted[Math.floor(sorted.length / 2)], level: Math.max(...pairs.map(x => x.level)) };
    }

    (function loop() {
      if (!running) return;
      raf = requestAnimationFrame(loop);
      const now = AudioEngine.ctx.currentTime;
      const got = AudioEngine.pollOnsets();
      got.forEach(o => {
        if (!firstT || o.t < firstT - slotDur * 0.5) { ciOnsets.push(o); return; }
        if (endT && o.t > endT + 0.3) return;
        // Klick-Echo ausfiltern (nur wenn kalibriert): leise Onsets genau dort, wo der Klick ankommt
        if (cal && o.level < cal.level * 1.6 && clicks.some(t => Math.abs(o.t - (t + cal.lat)) < 0.018)) return;
        onsets.push(o);
        // Live-Punkt im aktuellen Takt
        const lat = cal ? cal.lat : 0.06;
        const rel = (o.t - lat - firstT) / (slots * slotDur);
        const bar = Math.floor(rel + 0.5 / slots);
        if (bar === curBar) {
          const x = (rel - bar) * 100 + 50 / slots;
          const tl = el.querySelector('#rTl');
          if (tl) tl.insertAdjacentHTML('beforeend', `<b style="left:${Math.max(0, Math.min(100, x))}%"></b>`);
        }
      });
      if (firstT && cal === null && now > firstT) cal = calibrate() || false;
      if (endT && now > endT + 0.35 && !finished) { finished = true; stop(); results(); }
    })();

    function results() {
      // Verzögerung: aus dem Einzählen oder (ohne Klick-Echo, z. B. mit Kopfhörern) aus dem Median der Abweichungen
      let lat = cal ? cal.lat : null;
      if (lat === null) {
        const devs = expected.map(e => { let b = null; onsets.forEach(o => { const d = o.t - e.t; if (d > -0.1 && d < 0.3 && (b === null || Math.abs(d - 0.06) < Math.abs(b - 0.06))) b = d; }); return b; }).filter(d => d !== null).sort((a, b) => a - b);
        lat = devs.length ? Math.max(0, Math.min(0.3, devs[Math.floor(devs.length / 2)])) : 0.06;
      }
      const tol = Math.min(0.12, slotDur * 0.45);
      const used = new Set();
      const res = expected.map(e => {
        let bi = -1, bd = 1;
        onsets.forEach((o, i) => { if (used.has(i)) return; const d = o.t - lat - e.t; if (Math.abs(d) < Math.abs(bd)) { bd = d; bi = i; } });
        if (bi >= 0 && Math.abs(bd) <= tol) { used.add(bi); return { e, dev: bd, q: Math.abs(bd) < 0.035 ? 2 : Math.abs(bd) < 0.07 ? 1 : 0.5 }; }
        return { e, dev: null, q: 0 };
      });
      const extra = onsets.filter((o, i) => !used.has(i) && o.t - lat > firstT - tol && o.t - lat < endT);
      const hits = res.filter(r => r.dev !== null);
      const pts = res.reduce((a, r) => a + (r.q === 2 ? 1 : r.q === 1 ? 0.8 : r.q === 0.5 ? 0.5 : 0), 0);
      const score = expected.length ? Math.max(0, Math.round(100 * (pts - extra.length * 0.25) / expected.length)) : 0;
      const mean = hits.length ? hits.reduce((a, r) => a + r.dev, 0) / hits.length : 0;
      const spread = hits.length ? Math.round(1000 * hits.reduce((a, r) => a + Math.abs(r.dev - mean), 0) / hits.length) : 0;
      const tend = Math.abs(mean) < 0.015 ? 'genau auf dem Punkt' : mean < 0 ? `im Schnitt ${Math.round(-mean * 1000)} ms zu früh (du eilst)` : `im Schnitt ${Math.round(mean * 1000)} ms zu spät (du schleppst)`;
      Store.s.rhythm = Store.s.rhythm || {};
      const prev = Store.s.rhythm[pat.id] || 0;
      if (score > prev) Store.s.rhythm[pat.id] = score;
      Store.save();
      const xp = 4 + Math.round(score / 12);
      Store.addXp(xp);
      const rows = [];
      for (let b = 0; b < nBars; b++) {
        rows.push(`<div class="rres">${patBars[b % patBars.length].split('').map((c, i) => {
          const r = res.find(x => x.e.sl === b * slots + i);
          const cls = c === '-' ? 'rest' : !r || r.dev === null ? 'miss' : r.q === 2 ? 'good' : r.q === 1 ? 'ok' : 'off';
          const tip = r && r.dev !== null ? `${r.dev > 0 ? '+' : ''}${Math.round(r.dev * 1000)} ms` : c === '-' ? '' : 'verpasst';
          return `<span class="${cls}" title="${tip}">${{ D: '↓', U: '↑', x: '✕', B: 'B', b: 'b' }[c] || ''}</span>`;
        }).join('')}</div>`);
      }
      el.innerHTML = `
        <div class="card hero center fade-in" style="padding:24px 16px">
          ${UI.ring(score / 100, score + '%', score >= 80 ? 'var(--good)' : score >= 50 ? 'var(--accent)' : 'var(--bad)')}
          <h3 style="margin:12px 0 4px">${score >= 90 ? 'Groovt richtig!' : score >= 70 ? 'Sehr ordentlich!' : score >= 45 ? 'Wird schon!' : 'Langsamer probieren'}</h3>
          <p class="muted small" style="margin:0">${score > prev && prev ? 'Neuer Rekord! · ' : ''}+${xp} XP</p>
        </div>
        <div class="row center" style="justify-content:space-around;margin:6px 0 14px">
          <div class="stat"><b>${hits.length}/${expected.length}</b><span>Anschläge getroffen</span></div>
          <div class="stat"><b>±${spread} ms</b><span>Streuung</span></div>
          <div class="stat"><b>${extra.length}</b><span>zu viel</span></div>
        </div>
        <div class="card"><b>Timing</b><p class="small" style="margin:6px 0 10px">Du warst ${tend}.${spread > 45 ? ' Versuch, die Hand gleichmäßig weiterpendeln zu lassen, auch bei Pausen.' : ''}${extra.length > 2 ? ' Bei den Pausen schwingt die Hand weiter, trifft aber die Saiten nicht.' : ''}</p>
          ${rows.join('')}
          <p class="small muted" style="margin:8px 0 0"><span class="rleg good"></span> genau <span class="rleg ok"></span> knapp <span class="rleg off"></span> ungenau <span class="rleg miss"></span> verpasst${cal ? '' : ' · Mikrofon-Verzögerung geschätzt'}</p>
        </div>
        <div class="row" style="margin-top:12px"><button class="btn primary grow" id="rAgain">Nochmal</button>
          ${score >= 80 && S.bpm < MAX ? `<button class="btn grow" id="rFaster">Schneller (${Math.min(MAX, S.bpm + 6)} BPM)</button>` : ''}</div>
        <button class="btn ghost block" id="rBack" style="margin-top:8px">Anderes Muster</button>`;
      el.querySelector('#rAgain').onclick = () => run();
      const f = el.querySelector('#rFaster'); if (f) f.onclick = () => { S.bpm = Math.min(MAX, S.bpm + 6); save(); run(); };
      el.querySelector('#rBack').onclick = () => setup();
    }
  }

  function stop() {
    running = false;
    if (clock) { clock.stop(); clock = null; }
    cancelAnimationFrame(raf);
  }

  setup();
  return stop;
};
