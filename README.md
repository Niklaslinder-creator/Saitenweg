# Saitenweg – deine Gitarren-Lern-App

Eine Lern-App für Gitarre, ähnlich wie Strum: Lieder mitspielen, Fingerpicking nach Tabs, Tonleitern,
Akkorde üben, Noten lesen, Theorie lernen, Gitarre stimmen. Die App hört über das Mikrofon zu und erkennt
Töne und Akkorde. **Alles läuft lokal im Browser** – keine Anmeldung, kein eigener Server, keine KI-Verbindung
(auch PDFs, Dateien und Screenshots werden direkt auf dem Gerät gelesen). Nur fehlende Songtexte holt die App aus dem Internet (siehe unten).
Dein Fortschritt wird nur auf deinem Gerät gespeichert.

## Am iPhone

Die App liegt auf GitHub Pages: **https://niklaslinder-creator.github.io/Saitenweg/**

1. Link in **Safari** öffnen.
2. Teilen-Symbol → **„Zum Home-Bildschirm“**. Danach startet sie wie eine normale App, auch offline.
3. Beim ersten Üben nach dem Mikrofon fragen lassen → „Erlauben“.
4. Stummschalter am iPhone aus, sonst hörst du Klick und Gitarrenklang nicht.

Neue Versionen lädt die App automatisch, wenn du sie mit Internet öffnest (eventuell einmal schließen und neu öffnen).

Fortschritt und eigene Lieder liegen pro Gerät (iPhone und Mac getrennt). Übertragen geht über
Einstellungen → „Sicherung exportieren“ / „importieren“. Am iPhone „In Dateien sichern“ wählen, zum Beispiel in iCloud Drive. Die App erinnert ab und zu daran.

## Am Mac

1. Doppelklick auf **„Saitenweg starten.command“**.
   Beim ersten Mal fragt macOS evtl. nach: Rechtsklick → „Öffnen“ → „Öffnen“.
2. Der Browser öffnet sich mit der App. Beim ersten Üben fragt er nach dem Mikrofon → „Erlauben“.

Oder einfach den GitHub-Pages-Link oben im Browser öffnen.

## Was drin ist

| Bereich   | Funktionen |
|-----------|-----------|
| Start     | **Tagestraining** (täglicher Plan, ca. 15 Min), Tagesziel, Streak, Level, Wochenübersicht, Lernpfad mit 56 Schritten in 4 Kapiteln |
| Lieder    | **Bibliothek mit 107 Einträgen**, nach Genre, Schwierigkeit und Suche filterbar: 70 bekannte Lieder (Country, Folk, Rock, Pop …) mit Akkorden, Ablauf, Tempo und Anschlag, aber ohne Text (geschützt), 35 gemeinfreie Lieder mit Text und 2 Übungen, alle Lieder mit YouTube-Referenzvideo; **Lied aus PDF, Datei oder Screenshots hinzufügen** (PDF mit allen Seiten auf einmal, auch gescannt; Bilder, Text, ChordPro, Word, OpenDocument, RTF, Webseiten, Guitar Pro und MusicXML; Akkorde, Text, Abschnitte, Capo, Tempo, Strumming-Pattern und Tabs werden erkannt, auch aus mehreren Bildern und zweispaltigen Seiten) oder Chord-Sheet einfügen; **Anschlag wie im Original** (54 der 70 bekannten Lieder nach der Aufnahme, der Rest als passende Begleitung gekennzeichnet), **jeder Akkord mit seinem eigenen Muster**, auch von Akkord zu Akkord verschieden, dazu leichtere Variante und Alternativen, Muster je Abschnitt (z. B. Refrain), eigenes Muster antippen oder vorspielen; Versionen Original / ohne Capo / leichter mit Capo / vereinfacht; Transponieren; Mitspielen mit Lauflinie, Text und Mikrofon-Wertung; **Tabs und Akkorde in einem Lied**: Riffs, Intros und Soli laufen beim Mitspielen an ihrer Stelle mit und gehen direkt in die Akkorde über, eigene Tabs lassen sich in Lieder einfügen, Start ab jedem Abschnitt; YouTube-Referenzvideo pro Lied |
| Fingerpicking | Tab-Player mit Griffbrett-Anzeige (welche Saite, welcher Bund), Modi Mitspielen / Warten auf mich / Anhören; Tempo frei bis 240 BPM, Originaltempo und Notenwert pro Tab einstellbar (Sechzehntel werden an der Taktlänge erkannt); **Muster**: die App zerlegt jede Tab in Bausteine (A, B, C …), zeigt das Zupfmuster der rechten Hand und die Akkordfolge, jeder Baustein, jede Folge und die rechte Hand allein (leere Saiten) lassen sich in Schleife üben, auf Wunsch mit **Tempo-Treppe** bis zum Originaltempo; 7 Übungen und Stücke; Text-Tabs einfügen; Tabs aus Liedern und Screenshots üben |
| Mitsingen | Fehlt einem Lied oder einer Tab der Text, lädt die App ihn zu Titel und Interpret aus der freien Datenbank [LRCLIB](https://lrclib.net). Bei Tabs laufen die Wörter unter den Tönen mit, bei Akkord-Liedern stehen sie unter den Akkorden. Kurze Zupfmuster wiederholen sich, bis das Lied zu Ende ist; „Zeilen antippen“ passt den Text von Hand an; „Alle Texte jetzt laden“ in den Einstellungen für unterwegs |
| Üben      | Akkord-Trainer, Akkordwechsel (30 oder 60 s, zählt per Mikrofon), **Rhythmus-Trainer** (misst dein Strumming-Timing), **Tonleitern & Tonfolgen** (11 Übungen), **Tonfolgen-Echo**, Noten-Finder, Noten spielen (vom Notenblatt), **Griffbrett-Karte**, **Was spiele ich?** (Akkord-Erkennung live), **Aufnehmen & anhören**, Metronom, Akkord-Bibliothek |
| Theorie   | 21 Kapitel mit Erklärung und je 10 Aufgaben: **Grundlagen** (Tabs, Griffbrett, Rhythmus, Tab-Zeichen, Liedaufbau, Noten lesen), **Tonleitern** (Intervalle, Dur, Moll, Pentatonik), **Akkorde** (Aufbau, Farben, Slash-Akkorde, Barré verschieben), **Lieder verstehen** (Stufen, Akkordfolgen, Capo, Quintenzirkel, Blues), **Gehör**; viele Kapitel mit Hörbeispielen |
| Stimmen   | Stimmgerät mit 11 Stimmungen (Standard, Halbton/Ganzton tiefer, Drop D/C#/C, Open G/D/E/C, DADGAD), chromatisch |
| Einstellungen | Design Holz/Papier/automatisch, deutsche Notennamen (H/B), Linkshänder, Tagesziel, Mikrofon-Empfindlichkeit, Kammerton, Sicherung |

## Songtexte und Datenschutz

Songtexte sind meist urheberrechtlich geschützt. Deshalb liegen sie nicht in diesem Repo, sondern die App lädt sie erst auf dem
Gerät und speichert sie nur dort. Übertragen werden dabei nur Titel und Interpret an lrclib.net. Unter Einstellungen → „Songtexte“
lässt sich das automatische Laden abschalten.

## Technik (für später)

Reines HTML/CSS/JavaScript ohne Build-Schritt. Drei Bibliotheken liegen in `vendor/` und werden erst beim
ersten Gebrauch geladen, danach gehen sie auch offline:

- [Tesseract.js](https://github.com/naptha/tesseract.js) 7 (Apache-2.0): Texterkennung für Screenshots und gescannte Seiten
- [PDF.js](https://github.com/mozilla/pdf.js) 4.10.38 (Apache-2.0), „legacy“-Fassung für ältere iPhones: PDF-Seiten
- [alphaTab](https://alphatab.net) 1.9.0 (MPL-2.0): liest Guitar Pro und MusicXML (nur der Leser, gezeichnet wird mit eigenem Code)

Eigene Dateien:

- `js/audio.js` – Mikrofon, Tonhöhenerkennung (YIN), Akkorderkennung (Chroma + Vorlagen), Gitarrenklang (Karplus-Strong), Taktgeber
- `js/music.js` – Musiktheorie, Stimmungen, Akkordnamen (auch deutsch: H, Fis, Es)
- `js/sheet.js` – Chord-Sheet-Parser, Transponieren, Capo-Versionen, Vereinfachen
- `js/tabs.js` – Tab-Parser (Text-Tabs mit Takt-Raster, eingebaute Stücke), `js/patterns.js` – Muster-Erkennung in Tabs (Bausteine, Zupfmuster, Akkordfolge)
- `js/strum.js` – Anschlagmuster (Achtel/16tel/Triolen, Basston, Vorspielen per Mikrofon), `js/data-rhythms.js` – Muster bekannter Lieder für den Import (aus der Bibliothek abgeleitet),
- `js/ocr.js` – Screenshot-Erkennung (Akkorde an die richtige Silbe, Bilder und Spalten zusammensetzen, Strumming-Pfeile und Tabs lesen), `js/tabs.js` – Tab-Stücke und Text-Tab-Import, `js/scales.js` – Tonleitern
- `js/spots.js`, `js/views/drill.js` – schwere Akkordwechsel pro Lied merken und in Schleife üben
- `js/repertoire.js` – „Lerne ich gerade“ / „Kann ich“ und Auffrischen
- `js/backup.js`, `js/wake.js` – Sicherung mit Erinnerung, Bildschirm beim Spielen anlassen
- `js/views/video.js` – zum Originalvideo mitspielen (lädt dafür die Player-Schnittstelle von YouTube)
- `js/lyrics.js` – Songtexte: Suche bei LRCLIB, Zeitmarken in Schläge umrechnen, Text auf Akkorde und Tabs verteilen, Karaoke-Anzeige
- `js/notation.js` – Notensystem als SVG, `js/path.js` – Lernpfad, `js/routine.js` – Tagestraining
- `js/store.js` – Fortschritt in `localStorage`
- `js/data-chords.js` – Griffbilder, `js/data-songs.js` – gemeinfreie Lieder und Genres, `js/data-songs-known.js` – bekannte Lieder ohne Text
- `js/files.js` – Dateien einlesen (Art erkennen, PDF-Text mit Positionen, Word & Co. setzen, Titel suchen), `js/score.js` – Guitar Pro und MusicXML in Text-Tab mit Zählzeiten umwandeln
- `js/views/*` – die einzelnen Bildschirme, `js/app.js` – Navigation
- `sw.js` + `manifest.webmanifest` – installierbar & offline (PWA)

Bei jeder Veröffentlichung `CACHE` in `sw.js` und `APP_VERSION` in `js/views/home.js` erhöhen, damit Handys die neue Version laden.
