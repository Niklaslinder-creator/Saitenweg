# Projektkontext: Saitenweg (Gitarren-Lern-App)

Diese Datei hält den Stand des Projekts fest, damit jede neue Sitzung sofort weiß, worum es geht.
Sie wird bei jeder Änderung aktualisiert. **Zuletzt aktualisiert: 21.12.2026, vormittags (Version 2.3)**

## Ziel (Wünsche von opkp)

- Gitarren-App „alles in einem“: Lieder lernen **und** die Bausteine dafür üben (Akkorde, Tonfolgen, Tonleitern), dazu Theorie und **Noten lesen**.
- Vorbild: **Strum** (Mitspielen mit Lauflinie, App hört zu), aber eigenes Design.
- **Sehr gute Benutzeroberfläche**; Design eher **musikalisch/warm statt Sci-Fi**.
- **Tonerkennung über das Mikrofon** ist sehr wichtig; nichts soll man während des Spielens von Hand antippen müssen.
- Zunächst **nur für den eigenen Gebrauch**, Gerät: **iPhone** (und Mac).
- **Keine Bindung an Claude/KI-API**: eigenständiges Projekt. Für Änderungen kommt opkp später wieder.

## Über opkp

- „Guter Beginner“: spielt seit ca. **9 Monaten**, **Rechtshänder**.
- Will Lieder mit vielen Akkorden lernen (Akkorde passend zum Text + Strumming-Pattern), mit **Versionen: Original, mit Capo, ohne Capo, vereinfacht**.
- Will **Fingerpicking-Lieder nach Tabs** mit Anzeige, welche Saiten gespielt werden.
- Stimmgerät muss **andere Stimmungen** können (z. B. Halbton tiefer).
- Originalaufnahme muss nicht mitlaufen; ein **Referenzvideo** ist willkommen.
- Wunsch zur Nutzung: Wenn das Projekt-Guthaben aufgebraucht ist, Aufwand wieder auf „mittel“ stellen (Wochenlimit schonen).

## Entscheidungen

| Thema | Entscheidung | Warum |
|---|---|---|
| Plattform | Web-App als PWA (installierbar am iPhone, läuft offline) | Ein Code für Mac und Handy, kein App-Store nötig |
| Hosting | GitHub Pages, Repo `Niklaslinder-creator/Saitenweg` (öffentlich), URL `https://niklaslinder-creator.github.io/Saitenweg/` | Kostenlos; iPhone braucht https fürs Mikrofon |
| Technik | Reines HTML/CSS/JS, keine Bibliotheken, kein Build | Läuft überall, leicht später zu ändern |
| Daten | Nur `localStorage` auf dem Gerät, Export/Import als JSON | Kein Server, kein Konto, privat |
| Tonerkennung | YIN (Einzeltöne), Chroma-Vektor + Akkordvorlagen (Akkorde), Stimmung wird berücksichtigt. Seit 2.3: Hoch-/Tiefpass vor der Tonhöhe, Schwelle passt sich dem gemessenen Raumrauschen an, ausklingende Töne werden weiterverfolgt (Hysterese), YIN auf halber Abtastrate + Verfeinerung (60 Messungen/s) | Läuft komplett lokal; opkp fand die alte Erkennung zu unempfindlich |
| Lieder | Gemeinfreie Lieder eingebaut; bekannte Lieder per **Chord-Sheet-Import** (Text bleibt auf dem Gerät) | Songtexte sind urheberrechtlich geschützt |
| Timing bei Chord-Sheets | „Schläge pro Akkord“ (2/4/8) einstellbar | Chord-Sheets enthalten keine Dauer |
| Referenz | YouTube-Link pro Lied, eingebettet über youtube-nocookie, wird erst auf Knopfdruck geladen | Einbetten ist erlaubt, Datenschutz |
| Design | Themen „Holz“ (dunkel, Standard) und „Papier“ (hell), Serifen-Überschriften, Notenlinien-Motiv | Wunsch: musikalischer, weniger Sci-Fi |
| Notennamen | Standard deutsch (H statt B), umschaltbar | opkp schreibt Deutsch |
| Name | „Saitenweg“ ist Arbeitstitel | opkp kann ihn jederzeit ändern |

## Stand (Version 2.3)

Arbeitsordner: `/mnt/project-files/gitarren-app/` (Projektdateien) und Git-Repo (siehe oben). Kopie am Mac: `~/IdeaProjects/Saitenweg/` (Stand von Version 1.0, wird bei Gelegenheit aktualisiert).

Fertig:
- **Start**: Tagestraining (täglich neu erzeugter Plan aus 7 Punkten, ca. 15 Min, Bonus-XP), Tagesziel, Streak, Level/XP, Wochenübersicht, Lernpfad-Vorschau
- **Lernpfad**: 44 Schritte in 3 Kapiteln (Erste Schritte, Sicher begleiten, Weiterkommen). Kapitel 3 für opkps Niveau: Noten lesen, Tonleitern, Picking-Stücke, eigenes Lied, Barré, Tonfolgen-Echo. Willkommen mit 4 Niveaustufen.
- **Lieder**: 13 gemeinfreie Stücke (u. a. Danny Boy mit C7, Fm, D7, G7; Bar-Format unterstützt Abschnitte und [Akkord]-Marker im Text); Chord-Sheet-Import (Akkorde über Text, ChordPro `[C]`, Abschnitte, Capo/Tuning/Titel erkennen, deutsche Akkordnamen); Versionen Original/ohne Capo/leichter mit Capo/vereinfacht; Transponieren; 14 Anschlagmuster zum Anhören; Mitspielen mit Lauflinie, Textzeile, Einzählen, Mikrofon-Wertung, Begleitung; Auto-Scroll; YouTube-Referenz
- **Fingerpicking**: Tab-Player mit Griffbrett (aktueller + nächster Ton), Modi Mitspielen/Warten/Anhören, Schleife, Tempo; 7 Stücke (p-i-m-a, Travis, Rising Sun gezupft, Ode an die Freude, Greensleeves, Für Elise, Romanze); Text-Tab-Import
- **Üben**: Akkord-Trainer, Akkordwechsel (30/60 s, Mikro zählt automatisch), Rhythmus-Trainer (Anschlag-Erkennung per Mikrofon, misst Timing gegen Klick, kalibriert die Mikrofon-Verzögerung beim Einzählen), Aufnehmen & anhören (Aufnahmen in IndexedDB auf dem Gerät), Griffbrett-Karte (Tonleitern/Akkordtöne auf dem ganzen Hals), Was spiele ich? (Live-Erkennung von Akkord oder Einzelton), Noten-Finder, Noten spielen (Note im System lesen und spielen), Tonleitern & Tonfolgen (11 Übungen, Griffbrett zeigt die ganze Lage blass, Grundtöne umrandet), Tonfolgen-Echo (App spielt vor, du spielst nach, wird länger), Metronom, Akkord-Bibliothek
- **Theorie**: 7 Themen mit Lektion + je 10 Aufgaben (Grundlagen/Tabs, Griffbrett, Noten lesen, Intervalle, Gehörbildung, Akkordaufbau, Tonarten/Stufen)
- **Stimmgerät**: 11 Stimmungen + chromatisch, Nadel läuft flüssig mit, solange die Saite klingt (auch beim Ausklingen), Verlauf der letzten 4 Sekunden, Pegel mit Schwellen-Strich, Empfindlichkeit direkt im Stimmgerät, Referenztöne
- **Einstellungen**: Design Holz/Papier/auto, deutsche Notennamen, Linkshänder, Klick, Tagesziel, Mikro-Empfindlichkeit, Kammerton, Sicherung
- **Getestet** (automatisch, Chrome mit simuliertem Mikrofon): alle Seiten ohne Fehler; Tonerkennung, Akkorderkennung, Warten-Modus, Echo-Erkennung; alle Quiz-Generatoren 300× durchlaufen

## Ideen für später

- Erkennung von Ab- und Aufschlag (Richtung) im Rhythmus-Trainer
- Mehr Tonleiter-Lagen (CAGED), Akkord-Umkehrungen
- Synchronisation Video ↔ Lauflinie
- Fortschritt zwischen iPhone und Mac abgleichen (z. B. per Datei)

## Verlauf

- 20.12.2026 abends: Projekt gestartet, Anforderungen aufgenommen, Prototyp 1.0 gebaut und getestet, auf den Mac gelegt.
- 20./21.12.2026 nachts: Antworten von opkp eingearbeitet → Version 2.0: Stimmungen, Chord-Sheet-Import mit Versionen, Strumming-Pattern, Fingerpicking-Tabs, neues Design, Akkordwechsel 30/60 s, Noten lesen, Tonleitern & Echo, YouTube-Referenz, Lernpfad Kapitel 3. Auf GitHub veröffentlicht. Fehler behoben: Intervall-Quiz konnte hängen bleiben.
- 21.12.2026 vormittags: Version 2.3: Erkennung empfindlicher (leise Töne und Akkorde, die vorher gar nicht erkannt wurden, kommen jetzt an), Stimmgerät aktualisiert laufend statt nur beim Anschlag. Gemessen mit simuliertem Mikrofon: Anzeige folgt einer Saite ca. 3,5 s statt ca. 0,3 s; keine Fehlerkennungen bei reinem Rauschen. Wunsch von opkp.
- 21.12.2026 nachts: Version 2.1: Rhythmus-Trainer, Tagestraining, Aufnehmen & anhören, Üben-Seite neu gegliedert. Danach: Griffbrett-Karte, Akkord-Detektor, iPhone-Feinschliff (Ton nach Sperrbildschirm fortsetzen, Mikrofon neu verbinden).
