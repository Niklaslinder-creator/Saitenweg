# Saitenweg – deine Gitarren-Lern-App

Eine Lern-App für Gitarre, ähnlich wie Strum: Lieder mitspielen, Akkorde üben, Theorie lernen, Gitarre stimmen.
Die App hört über das Mikrofon zu und erkennt Töne und Akkorde. **Alles läuft lokal im Browser** –
keine Anmeldung, kein Server, keine KI-Verbindung. Dein Fortschritt wird nur auf deinem Gerät gespeichert.

## Starten am Mac

1. Doppelklick auf **„Saitenweg starten.command“**.
   Beim ersten Mal fragt macOS evtl. nach: Rechtsklick → „Öffnen“ → „Öffnen“.
2. Der Browser öffnet sich mit der App. Beim ersten Üben fragt er nach dem Mikrofon → „Erlauben“.

Alternativ (ohne Terminal): `index.html` in **Chrome** öffnen. Das Mikrofon funktioniert dort meist auch direkt.

## Aufs Handy

Damit das Mikrofon am Handy funktioniert, muss die App über `https://` erreichbar sein.
Der einfachste kostenlose Weg ist GitHub Pages (Ordner hochladen, Pages einschalten).
Danach die Seite am Handy öffnen und „Zum Home-Bildschirm hinzufügen“ wählen –
dann startet sie wie eine normale App, auch offline.

## Was drin ist

| Bereich   | Funktionen |
|-----------|-----------|
| Start     | Tagesziel, Streak, Level, Wochenübersicht, „Weiter lernen“ |
| Lieder    | 9 gemeinfreie Lieder/Übungen, Mitspielen mit Lauflinie, Einzählen, Tempo, Mikrofon-Wertung, Begleitung; **eigene Lieder** per Editor |
| Üben      | Akkord-Trainer (App erkennt den Akkord), Akkordwechsel 1 Minute, Noten-Finder, Metronom mit Tap-Tempo, Akkord-Bibliothek |
| Theorie   | Grundlagen & Tabs, Töne auf dem Griffbrett, Intervalle, Gehörbildung, Akkordaufbau, Tonarten & Stufen |
| Stimmen   | Stimmgerät für Standardstimmung und chromatisch, Referenztöne |
| Einstellungen | Deutsche Notennamen (H/B), Linkshänder, Tagesziel, Mikrofon-Empfindlichkeit, Kammerton, Sicherung exportieren/importieren |

## Technik (für später)

Reines HTML/CSS/JavaScript ohne Build-Schritt und ohne Abhängigkeiten.

- `js/audio.js` – Mikrofon, Tonhöhenerkennung (YIN-Algorithmus), Akkorderkennung (Chroma-Vektor + Vorlagenvergleich), Gitarrenklang (Karplus-Strong), Metronom
- `js/music.js` – Musiktheorie (Noten, Intervalle, Akkorde, Tonarten)
- `js/store.js` – Fortschritt in `localStorage`
- `js/data-chords.js` – Griffbilder, `js/data-songs.js` – Lieder
- `js/views/*` – die einzelnen Bildschirme, `js/app.js` – Navigation
- `sw.js` + `manifest.webmanifest` – Installierbar & offline (PWA)

Ein neues Lied fest einbauen: in `js/data-songs.js` einen Eintrag nach dem gleichen Muster ergänzen.
Neue Griffe: in `js/data-chords.js`. Nach Änderungen in `sw.js` die Versionsnummer `CACHE` erhöhen.
