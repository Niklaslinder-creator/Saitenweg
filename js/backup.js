/* Sicherung: Lieder und Fortschritt liegen nur auf diesem Gerät. Die App erinnert deshalb ab und zu daran, eine Datei abzulegen.
   Am iPhone öffnet sich das Teilen-Menü („In Dateien sichern“ → iCloud Drive), sonst wird die Datei heruntergeladen.
   Store.s.backup = { at: letzte Sicherung, sig: Umfang damals, later: nicht vor diesem Zeitpunkt wieder erinnern } */
window.Backup = (function () {
  const DAY = 864e5, EVERY = 14;
  const st = () => (Store.s.backup = Store.s.backup || {});
  const count = () => (Store.s.mySongs || []).length + (Store.s.myTabs || []).length;
  // Umfang der Daten: nur erinnern, wenn seit der letzten Sicherung etwas dazugekommen ist
  const sig = () => count() + ':' + Store.s.xp;

  function due() {
    const b = st(), now = Date.now();
    if (b.later && now < b.later) return false;
    if (b.at) return now - b.at >= EVERY * DAY && b.sig !== sig();
    return count() > 0 || Object.keys(Store.s.days).length >= 3;   // erst, wenn es etwas zu verlieren gibt
  }
  function done() { Object.assign(st(), { at: Date.now(), sig: sig(), later: 0 }); Store.save(); }
  function later() { st().later = Date.now() + 7 * DAY; Store.save(); }
  function when() {
    const at = st().at;
    if (!at) return 'Noch keine Sicherung gemacht.';
    const d = Math.round((new Date().setHours(12, 0, 0, 0) - new Date(at).setHours(12, 0, 0, 0)) / DAY);
    return `Letzte Sicherung: ${d <= 0 ? 'heute' : d === 1 ? 'gestern' : `vor ${d} Tagen`}.`;
  }

  /* true = gesichert, false = abgebrochen. Muss direkt aus einem Antippen heraus aufgerufen werden (sonst sperrt iOS das Teilen). */
  async function run() {
    const name = 'saitenweg-sicherung-' + Store.today() + '.json', json = Store.exportJson();
    const touch = window.matchMedia('(pointer: coarse)').matches;
    let file = null;
    try { file = new File([json], name, { type: 'application/json' }); } catch (e) {}
    if (touch && file && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); done(); return true; }
      catch (e) { if (e.name === 'AbortError') return false; }   // Menü geschlossen; bei anderen Fehlern: herunterladen
    }
    const a = document.createElement('a'), url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    a.href = url; a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    done();
    return true;
  }

  function card() {
    if (!due()) return '';
    const n = count();
    return `<div class="card" id="bkCard" style="margin-top:10px"><b>Zeit für eine Sicherung</b>
      <p class="small muted" style="margin:4px 0 12px">${n ? `${n === 1 ? 'Dein eigenes Lied' : `Deine ${n} eigenen Lieder und Tabs`} und dein` : 'Dein'} Fortschritt ${n ? 'liegen' : 'liegt'} nur auf diesem Gerät. Tippe auf „Sichern“ und wähle am iPhone „In Dateien sichern“, dann zum Beispiel iCloud Drive.</p>
      <div class="row"><button class="btn small ghost grow" id="bkLater">Später</button><button class="btn small primary grow" id="bkGo">Sichern</button></div></div>`;
  }
  function bind(root) {
    const c = root.querySelector('#bkCard');
    if (!c) return;
    c.querySelector('#bkLater').onclick = () => { later(); c.remove(); UI.toast('Ich erinnere dich in einer Woche wieder.', 2400); };
    c.querySelector('#bkGo').onclick = async () => { if (await run()) { c.remove(); UI.toast('Gesichert'); } };
  }

  // Den Browser bitten, die Daten nicht von sich aus zu löschen
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  // Speicher voll o. Ä.: nicht stillschweigend weitermachen
  let warned = 0;
  window.addEventListener('savefail', () => {
    if (Date.now() - warned < 60000) return;
    warned = Date.now();
    UI.toast('Achtung: Das konnte nicht gespeichert werden, der Speicher ist voll. Mach am besten gleich eine Sicherung in den Einstellungen.', 6000);
  });

  return { due, run, when, card, bind };
})();
