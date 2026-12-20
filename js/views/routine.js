window.Views = window.Views || {};

Views.routine = function (el) {
  function render() {
    const r = Routine.today();
    el.innerHTML = `
      <div class="card hero">
        <div class="row">${UI.ring(r.done.length / r.items.length, `${r.done.length}/${r.items.length}`, 'var(--good)')}
          <div class="grow"><h3 style="margin:0 0 4px">Dein Training für heute</h3>
            <div class="small muted">Ca. ${r.items.reduce((a, i) => a + i.min, 0)} Minuten: Aufwärmen, Technik, Gehör, Theorie und zum Schluss ein Lied. Der Plan passt sich jeden Tag deinem Fortschritt an.</div></div></div>
      </div>
      <div class="path">${Routine.html()}</div>
      <p class="small muted center">Tipp: Arbeite die Punkte von oben nach unten ab. Ein Punkt wird abgehakt, sobald du ihn öffnest.</p>
      <button class="btn ghost block small" id="rtNew">Neuen Plan erstellen</button>`;
    el.querySelectorAll('[data-r]').forEach(a => a.addEventListener('click', () => Routine.markDone(a.dataset.r)));
    el.querySelector('#rtNew').onclick = () => { Routine.renew(); render(); UI.toast('Neuer Plan für heute'); };
  }
  render();
};
