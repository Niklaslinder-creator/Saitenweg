# Projektkontext: Saitenweg (Gitarren-Lern-App)

Diese Datei hält den Stand des Projekts fest, damit jede neue Sitzung sofort weiß, worum es geht.
Sie wird bei jeder Änderung aktualisiert. **Zuletzt aktualisiert: 20.12.2026, nachts**

## Ziel (Wünsche von opkp)

- Gitarren-App zum Lernen: neue Lieder lernen, Theorie-Aufgaben, Übungen.
- Vorbild: **Strum** (Mitspielen mit Lauflinie, App hört zu).
- **Sehr gute Benutzeroberfläche** ist das Wichtigste.
- **Tonerkennung über das Mikrofon** ist sehr wichtig.
- Zunächst **nur für den eigenen Gebrauch**.
- Handy-App gern, aber nur wenn es nicht unnötig kompliziert wird.
- **Keine Bindung an Claude/KI-API**: eigenständiges Projekt, das fertig wird. Für Änderungen kommt opkp später wieder.

## Entscheidungen

| Thema | Entscheidung | Warum |
|---|---|---|
| Plattform | Web-App als PWA (installierbar am Handy, läuft offline) | Ein Code für Mac und Handy, kein App-Store nötig |
| Technik | Reines HTML/CSS/JS, keine Bibliotheken, kein Build | Läuft überall, leicht später zu ändern, keine Abhängigkeiten |
| Daten | Nur `localStorage` auf dem Gerät, Export/Import als JSON | Kein Server, kein Konto, privat |
| Tonerkennung | YIN-Algorithmus (Einzeltöne), Chroma-Vektor + Akkordvorlagen (Akkorde) | Läuft komplett lokal im Browser |
| Lieder | Nur gemeinfreie/traditionelle Lieder mitgeliefert + **Lied-Editor** für eigene Lieder | Songtexte bekannter Lieder sind urheberrechtlich geschützt |
| Notennamen | Standard deutsch (H statt B), umschaltbar | opkp schreibt Deutsch |
| Name | Arbeitstitel „Saitenweg“ | noch offen, opkp gefragt |

## Stand (Version 1.0, Prototyp)

Ordner: `/mnt/project-files/gitarren-app/` (Projektdateien). Start am Mac: `Saitenweg starten.command`.

Fertig:
- Start: Tagesziel, Streak, Level/XP, Wochenübersicht, „Weiter lernen“
- Lieder: 9 Stücke (2 Übungen, Kumbaya, Saints, Amazing Grace, Stille Nacht, Oh Susanna, Scarborough Fair, House of the Rising Sun); Mitspielen mit Lauflinie, Einzählen, Tempo 50–120 %, Mikrofon-Wertung pro Akkord, Begleitung; Ergebnis + XP
- Lied-Editor: Akkordzeile + Textzeile, `C|G` für geteilte Takte, deutsche Namen (H7, Fis, Es), Vorschau mit Griffbildern
- Üben: Akkord-Trainer (3 Stufen, schwache Akkorde öfter), Akkordwechsel 1 Minute (Mikro oder Tippen, Rekorde), Noten-Finder (60-s-Runde), Metronom (Tap-Tempo, 2/3/4/6), Akkord-Bibliothek (27 Griffe)
- Theorie: 6 Themen mit Kurzlektion + je 10 Aufgaben (Grundlagen/Tabs, Griffbrett, Intervalle, Gehörbildung, Akkordaufbau, Tonarten/Stufen)
- Stimmgerät: Standard + chromatisch, Nadel, Cent-Anzeige, Referenztöne, Saiten werden abgehakt
- Einstellungen: deutsche Notennamen, Linkshänder, Klick, Tagesziel, Mikro-Empfindlichkeit, Kammerton, Sicherung
- Getestet: alle Seiten ohne Fehler; Tonerkennung (A-Saite) und Akkorderkennung (C-Dur) mit simulierten Gitarrenklängen

## Offene Fragen an opkp (gestellt am 20.12.)

1. Spielniveau? (Anfänger / ein paar Akkorde / länger)
2. iPhone oder Android? → Hosting fürs Handy (GitHub Pages, kostenlos, https)
3. Welche Lieder? (eigene per Editor möglich)
4. Rechts- oder Linkshänder? (Modus ist eingebaut)
5. Name „Saitenweg“ ok?

## Ideen für später

- Lernpfad mit Lektionen in fester Reihenfolge (wie ein Kurs)
- Anschlagmuster-Trainer mit Rhythmus-Erkennung
- Zupfmuster / Tabs mit Einzelton-Erkennung
- Lieder per Akkord-Transponierung / Kapodaster
- Echte Aufnahme-Funktion zum Selbst-Anhören

## Verlauf

- 20.12.2026: Projekt gestartet, Anforderungen aufgenommen, Prototyp 1.0 gebaut und getestet.
