window.Views = window.Views || {};

Views.tuner = function (el) {
  const { ICON } = UI;
  let raf = 0, mode = 'guitar', lockedString = -1;
  const hist = [];
  const doneStrings = new Set();
  let inTuneSince = 0;

  function gaugeSvg() {
    let ticks = '';
    for (let c = -50; c <= 50; c += 5) {
      const a = (c / 50) * 60 * Math.PI / 180;
      const r1 = c % 25 === 0 ? 118 : 126, r2 = 136;
      const x1 = 160 + r1 * Math.sin(a), y1 = 170 - r1 * Math.cos(a);
      const x2 = 160 + r2 * Math.sin(a), y2 = 170 - r2 * Math.cos(a);
      ticks += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${c === 0 ? 'g-good' : 'g-tick'}" stroke-width="${c % 25 === 0 ? 3 : 2}" stroke-linecap="round"/>`;
    }
    return `<svg viewBox="0 0 320 190">
      <path d="M ${160 - 145 * Math.sin(Math.PI / 3)} ${170 - 145 * Math.cos(Math.PI / 3)} A 145 145 0 0 1 ${160 + 145 * Math.sin(Math.PI / 3)} ${170 - 145 * Math.cos(Math.PI / 3)}" class="g-track" stroke-width="10" fill="none" stroke-linecap="round"/>
      <path id="tzone" d="M ${160 - 145 * Math.sin(Math.PI / 30)} ${170 - 145 * Math.cos(Math.PI / 30)} A 145 145 0 0 1 ${160 + 145 * Math.sin(Math.PI / 30)} ${170 - 145 * Math.cos(Math.PI / 30)}" class="g-good" stroke-width="10" fill="none" stroke-linecap="round" opacity=".35"/>
      ${ticks}
      <text x="40" y="186" class="g-lbl" font-size="13" font-weight="700">♭ tiefer</text>
      <text x="280" y="186" class="g-lbl" font-size="13" font-weight="700" text-anchor="end">höher ♯</text>
      <g id="needle" style="transition: transform .12s ease-out; transform-origin: 160px 170px">
        <line x1="160" y1="170" x2="160" y2="44" style="stroke:var(--accent)" stroke-width="4" stroke-linecap="round"/>
        <circle cx="160" cy="170" r="9" style="fill:var(--accent)"/>
      </g>
    </svg>`;
  }

  function layout() {
    el.innerHTML = `
      <div class="seg"><button data-m="guitar" class="on">Gitarre (Standard)</button><button data-m="chrom">Chromatisch</button></div>
      <div class="tuning-row" id="tTunings">${Music.TUNINGS.map(t => `<button class="chip ${t.id === Music.tuning.id ? 'on' : ''}" data-t="${t.id}">${t.name}</button>`).join('')}</div>
      <div class="small muted center" id="tTuningInfo" style="margin-top:2px">${tuningInfo()}</div>
      <div class="tuner">
        <div class="gauge">${gaugeSvg()}</div>
        <div class="note-big" id="tNote">–</div>
        <div class="hz" id="tHz">Spiel eine Saite an</div>
        <div class="hint" id="tHint"></div>
        <div class="strings" id="tStrings">${stringButtons()}</div>
        <p class="small muted center" id="tInfo">Die App erkennt automatisch, welche Saite du spielst. Tippe auf eine Saite für den Referenzton.</p>
        <div style="width:100%;max-width:380px;margin-top:6px"><div class="meter"><i id="tLvl"></i></div><div class="small muted center" style="margin-top:4px">Lautstärke</div></div>
      </div>`;
    el.querySelectorAll('.seg button').forEach(b => b.onclick = () => {
      mode = b.dataset.m;
      el.querySelectorAll('.seg button').forEach(x => x.classList.toggle('on', x === b));
      el.querySelector('#tStrings').classList.toggle('hidden', mode !== 'guitar');
      el.querySelector('#tTunings').classList.toggle('hidden', mode !== 'guitar');
      el.querySelector('#tTuningInfo').classList.toggle('hidden', mode !== 'guitar');
      el.querySelector('#tInfo').classList.toggle('hidden', mode !== 'guitar');
    });
    bindStrings();
    el.querySelectorAll('#tTunings .chip').forEach(c => c.onclick = () => {
      Store.s.settings.tuning = c.dataset.t; Store.save();
      Music.setTuning(c.dataset.t);
      doneStrings.clear(); lockedString = -1; hist.length = 0;
      el.querySelectorAll('#tTunings .chip').forEach(x => x.classList.toggle('on', x === c));
      el.querySelector('#tStrings').innerHTML = stringButtons();
      el.querySelector('#tTuningInfo').innerHTML = tuningInfo();
      bindStrings();
      UI.toast('Stimmung: ' + Music.tuning.name);
    });
    const on = el.querySelector('#tTunings .chip.on');
    if (on) on.scrollIntoView({ inline: 'center', block: 'nearest' });
    loop();
  }

  function stringButtons() {
    return [0, 1, 2, 3, 4, 5].map(i => `<button class="string-btn ${doneStrings.has(i) ? 'done' : ''}" data-s="${i}" title="Tippen: Referenzton und Saite festhalten">${Music.stringLabel(i)}</button>`).join('');
  }
  function tuningInfo() {
    const t = Music.tuning;
    const names = t.midis.map(m => Music.midiName(m, t.shift < 0)).join(' · ');
    return t.shift ? `${names} · Griffe bleiben gleich, alles klingt ${t.shift === -1 ? 'einen Halbton' : 'einen Ganzton'} tiefer` : names;
  }
  function bindStrings() {
    el.querySelectorAll('.string-btn').forEach(b => {
      b.onclick = () => {
        const i = +b.dataset.s;
        AudioEngine.playMidi(Music.OPEN_STRINGS[i], 0, 0.7);
        lockedString = lockedString === i ? -1 : i;
        el.querySelectorAll('.string-btn').forEach(x => x.classList.toggle('target', +x.dataset.s === lockedString));
      };
    });
  }

  let lastT = 0;
  function loop(t = 0) {
    raf = requestAnimationFrame(loop);
    if (t - lastT < 33) return;
    lastT = t;
    const p = AudioEngine.detectPitch();
    if (!p) return;
    const lvl = el.querySelector('#tLvl');
    if (lvl) lvl.style.width = Math.min(100, p.rms * 600) + '%';
    if (!p.freq || p.clarity < 0.8) {
      if (hist.length) hist.shift();
      if (!hist.length) {
        el.querySelector('#tHint').textContent = '';
        el.querySelector('#tNote').classList.remove('in-tune');
      }
      return;
    }
    hist.push(p.freq);
    if (hist.length > 5) hist.shift();
    const sorted = hist.slice().sort((a, b) => a - b);
    const f = sorted[Math.floor(sorted.length / 2)];
    const a4 = Store.s.settings.a4;
    const mf = 69 + 12 * Math.log2(f / a4);

    let targetMidi, label, sIdx = -1;
    if (mode === 'guitar') {
      if (lockedString >= 0) sIdx = lockedString;
      else {
        let best = 1e9;
        Music.OPEN_STRINGS.forEach((m, i) => { const d = Math.abs(mf - m); if (d < best) { best = d; sIdx = i; } });
      }
      targetMidi = Music.OPEN_STRINGS[sIdx];
      label = Music.pcName(targetMidi % 12, Music.tuning.shift < 0);
    } else {
      targetMidi = Math.round(mf);
      label = Music.pcName(targetMidi % 12);
    }
    let cents = (mf - targetMidi) * 100;
    const shown = Math.max(-50, Math.min(50, cents));
    el.querySelector('#needle').style.transform = `rotate(${(shown / 50) * 60}deg)`;
    const noteEl = el.querySelector('#tNote');
    noteEl.innerHTML = `${label}<sub>${Math.floor(targetMidi / 12) - 1}</sub>`;
    el.querySelector('#tHz').textContent = `${f.toFixed(1)} Hz · ${cents > 0 ? '+' : ''}${cents.toFixed(0)} Cent`;
    const hint = el.querySelector('#tHint');
    const ok = Math.abs(cents) < 5;
    noteEl.classList.toggle('in-tune', ok);
    el.querySelector('.gauge').classList.toggle('ok', ok);
    if (Math.abs(cents) > 300) hint.innerHTML = '<span style="color:var(--warn)">Weit weg – stimmst du die richtige Saite?</span>';
    else if (ok) hint.innerHTML = '<span style="color:var(--good)">Perfekt gestimmt ✓</span>';
    else if (cents < 0) hint.innerHTML = '<span style="color:var(--blue)">Etwas zu tief – Saite spannen ↑</span>';
    else hint.innerHTML = '<span style="color:var(--bad)">Etwas zu hoch – Saite lockern ↓</span>';

    if (mode === 'guitar') {
      el.querySelectorAll('.string-btn').forEach(b => b.classList.toggle('target', +b.dataset.s === sIdx));
      if (ok) {
        if (!inTuneSince) inTuneSince = t;
        if (t - inTuneSince > 900 && !doneStrings.has(sIdx)) {
          doneStrings.add(sIdx);
          el.querySelector(`.string-btn[data-s="${sIdx}"]`).classList.add('done');
          UI.vibrate(30);
          if (doneStrings.size === 6) {
            UI.toast(`Alle Saiten gestimmt (${Music.tuning.name})! 🎸 +10 XP`);
            Store.addXp(10);
            Store.s.tuned++; Store.save();
          }
        }
      } else inTuneSince = 0;
    }
  }

  UI.micGate(el, 'Damit das Stimmgerät hören kann, was du spielst. Der Ton bleibt auf deinem Gerät, es wird nichts aufgenommen oder gesendet.', layout);
  return () => cancelAnimationFrame(raf);
};
