/* Offline-Cache: die App funktioniert nach dem ersten Öffnen auch ohne Internet.
   Texterkennung, PDF-Leser und Noten-Leser (vendor/, zusammen ca. 8 MB) werden nicht vorab geladen, sondern beim ersten Gebrauch
   (dann landet sie über den fetch-Handler ebenfalls im Cache). */
const CACHE = 'saitenweg-v15';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/music.js', 'js/store.js', 'js/audio.js', 'js/ui.js', 'js/data-chords.js', 'js/data-songs.js', 'js/data-rhythms.js', 'js/ocr.js', 'js/path.js', 'js/routine.js', 'js/sheet.js', 'js/strum.js', 'js/tabs.js', 'js/patterns.js', 'js/scales.js', 'js/notation.js', 'js/data-theory.js', 'js/lyrics.js', 'js/spots.js', 'js/repertoire.js', 'js/backup.js', 'js/wake.js',
  'js/views/home.js', 'js/views/tuner.js', 'js/views/songs.js', 'js/views/drill.js', 'js/views/video.js', 'js/views/practice.js', 'js/views/theory.js', 'js/views/picking.js', 'js/views/scales.js', 'js/views/rhythm.js', 'js/views/routine.js', 'js/views/record.js', 'js/views/tools.js', 'js/app.js',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
  'js/data-songs-known.js', 'js/score.js', 'js/files.js',
];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && !k.startsWith('saitenweg-vendor')).map(k => caches.delete(k)))));
  self.clients.claim();
});
// Netzwerk zuerst und am Zwischenspeicher des Browsers vorbei (GitHub Pages erlaubt ihm sonst 10 Minuten lang die alte Fassung), sonst Cache.
// Ausnahme: die Bibliotheken in vendor/ ändern sich nie, die kommen direkt aus dem Cache.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  // Fremde Server (Songtext-Suche) nicht zwischenspeichern: Texte liegen im Speicher der App, eine Suche soll immer frisch sein
  if (new URL(e.request.url).origin !== self.location.origin) return;
  if (e.request.url.includes('/vendor/')) {
    e.respondWith(caches.open('saitenweg-vendor-1').then(c => c.match(e.request).then(hit => hit || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }))));
    return;
  }
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
