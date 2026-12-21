# Projektkontext: Saitenweg (Gitarren-Lern-App)

Diese Datei hält den Stand des Projekts fest, damit jede neue Sitzung sofort weiß, worum es geht.
Sie wird bei jeder Änderung aktualisiert. **Zuletzt aktualisiert: 22.12.2026 (Version 2.8)**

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
- Wunsch (21.12.2026): Wenn wieder an der App entwickelt wird, Stufe auf **„sehr hoch“** stellen.
- Strumming: pro Lied soll das **Muster aus dem Original** angezeigt werden, Alternativen erst danach (nicht überall dieselben 3 Muster).
- Neue Lieder sollen sich **per Screenshot** hinzufügen lassen; Tabs ebenso.

## Entscheidungen

| Thema | Entscheidung | Warum |
|---|---|---|
| Plattform | Web-App als PWA (installierbar am iPhone, läuft offline) | Ein Code für Mac und Handy, kein App-Store nötig |
| Hosting | GitHub Pages, Repo `Niklaslinder-creator/Saitenweg` (öffentlich), URL `https://niklaslinder-creator.github.io/Saitenweg/` | Kostenlos; iPhone braucht https fürs Mikrofon |
| Technik | Reines HTML/CSS/JS, kein Build. Einzige Bibliothek: Tesseract.js 7 (Apache-2.0) für die Screenshot-Erkennung, liegt selbst gehostet in `vendor/tesseract/` | Läuft überall, leicht später zu ändern; keine fremden Server nötig |
| Daten | Nur `localStorage` auf dem Gerät, Export/Import als JSON | Kein Server, kein Konto, privat |
| Tonerkennung | YIN (Einzeltöne; Stimmgerät mit langem Fenster und Kalman-Filter für die Nadel), Chroma-Vektor + Akkordvorlagen (Akkorde), Stimmung wird berücksichtigt. Seit 2.3: Hoch-/Tiefpass vor der Tonhöhe, Schwelle passt sich dem gemessenen Raumrauschen an, ausklingende Töne werden weiterverfolgt (Hysterese), YIN auf halber Abtastrate + Verfeinerung (60 Messungen/s) | Läuft komplett lokal; opkp fand die alte Erkennung zu unempfindlich |
| Lieder | Gemeinfreie Lieder eingebaut; bekannte Lieder per **Chord-Sheet-Import** (Text bleibt auf dem Gerät) | Songtexte sind urheberrechtlich geschützt |
| Anschlag pro Lied | Jedes Lied hat `rhythms`: erster Eintrag = Original (★), danach leichtere Variante und Alternativen; Muster können je Abschnitt wechseln (`parts`, z. B. Refrain). Die allgemeine Musterliste ist nur noch unter „Weitere Muster …“ | Wunsch von opkp: das Original-Muster statt immer derselben Auswahl |
| Muster bekannter Lieder | `js/data-rhythms.js`: kleine Liste (ca. 18 Lieder) mit Richtwerten für Muster, Takt und Tempo; wird beim Import über Titel/Interpret gefunden. Sonst: Muster aus dem Sheet („Strumming: D DU UDU“), antippen oder per Mikrofon vorspielen | Keine KI/kein Server; Anschlag steht selten in Chord-Sheets |
| Screenshot-Import | Texterkennung lokal im Browser (Tesseract, Sprachdaten Englisch/Deutsch ca. 4,3 MB, werden erst beim ersten Gebrauch geladen und dann offline gecacht). Akkorde werden über die Wortpositionen im Bild an die richtige Silbe gesetzt (Zeichenabstand aus den Wortanfängen), mehrere Screenshots über überlappende Zeilen zusammengesetzt; Tabs (6 Linien) werden im Bild gesucht und Ziffer für Ziffer gelesen. Seit 2.6: **Strumming-Pfeile** werden als Formen im Bild erkannt (Schaft + dreieckige Spitze), das Raster kommt aus den Zählzeiten darunter (1 & 2 &, auch 16tel, Triolen, 3/4), Name und Tempo aus der Zeile darüber („CHORUS 96 bpm“); das Ergebnis steht als `Strumming: …`/`Tempo: …` oben im Text. Zweispaltige Seiten werden Spalte für Spalte gelesen, Griffbilder, Seitenzahlen, Logo und Statusleiste entfernt, übersehene einzelne Akkorde in einem zweiten Durchgang nachgelesen. Farben: alles, was sich vom Hintergrund abhebt, wird zu Schrift (farbige Akkorde im Dark Mode) | Wunsch von opkp; keine KI-API |
| Tab-Tempo | Tempo im Tab-Player in BPM statt Prozent, frei von 20 bis 240 BPM (bzw. 2,5× Original), pro Tab gespeichert; Originaltempo, Notenwert eines Schritts (1/16, 1/8, 1/4, Triole) und Takt pro Tab änderbar. Text-Tabs werden Takt für Takt gelesen (jeder Takt eine ganze Zahl von Schritten, kein Holpern an Taktstrichen); 16 Schritte im 4/4-Takt = Sechzehntel wird erkannt und beim Import automatisch eingestellt, bei alten Tabs gibt es einen Hinweis mit Knopf | opkp (21.12.): bei About Today war bei 117 BPM Schluss und es klang zu langsam. Ursache: Grenze 130 % vom Tab-Tempo (90) und Sechzehntel als Achtel gelesen |
| Muster in Tabs | `js/patterns.js`: gleiche Takte = Baustein (A, B, C), fast gleiche mit gleichem Akkord = Variante (A′); rechte Hand = Rhythmus + Finger (Bass-Saiten p, G i, H m, e a), unabhängig vom Akkord; Akkord je Takt aus den Tönen (Melodien bekommen keinen Akkord); Akkordfolge über kürzeste Periode; Teile = direkt wiederholte Folgen (ab 4 Takten darf ein Takt abweichen). Daraus „Schritt für Schritt“: rechte Hand auf leeren Saiten, Bausteine, Folgen, Übergänge, alles. Übungen laufen nahtlos in Schleife, Tempo-Treppe +5 % je Durchgang ab 80 % Treffern bis zum Original | Wunsch von opkp: wiederkehrende Muster (gleiche Akkorde, gleiches Picking) vorher lernen, damit schnelle Tabs lesbar werden |
| Tabs und Akkorde in einem Lied | Eine Zeitleiste für beides (`Sheet.timeline` mit `opt.tabs`): Aufeinanderfolgende Tab-Zeilen eines Abschnitts sind ein Tab-Teil (`Sheet.tabGroups`), `Tabs.forSong` erkennt den Notenwert und passt jeden Tab-Takt an die Takte des Liedes an (Auftakt, zu kurze oder zu breite Takte), damit die Akkorde danach auf der Eins einsetzen. Akkordnamen **direkt** über einer Tab benennen nur deren Griffe (keine eigene Zeit), nach einer Leerzeile sind es eigene Akkorde. „x2“ wird wiederholt. Anderes Capo/andere Tonart: Bünde werden umgerechnet. Wertung: jeder Teil zählt nach seiner Länge. Tab-Übungen aus Liedern heißen `st_g<Nr>_<Lied>` | Wunsch von opkp (22.12.): Lieder, in denen ein Solo oder Riff in Akkorde übergeht, am Stück spielen |
| Ton-Selbstheilung | `AudioEngine.ready()` vor jedem Start (prüft, ob die Audio-Uhr läuft; sonst anhalten+fortsetzen, sonst Kontext neu bauen), Prüfung 2×/s und Neuaufbau beim nächsten Antippen; Wachhund im Tab-Player startet neu, wenn die Uhr steht; Mikrofon-Anfrage nur einmal gleichzeitig; Start-Knopf gegen Doppeltippen geschützt; Texterkennung wird beim Verlassen von „Lied hinzufügen“ freigegeben | opkp (21.12.): nach dem Einfügen einer Tab spielte „Abspielen“ nicht, erst nach Neustart der App. Bekannter iOS-Fehler (WebKit-Bugs 263627, 273511): Audio-Kontext hängt nach App-Wechsel |
| Timing bei Chord-Sheets | „Schläge pro Akkord“ (2/4/8) einstellbar | Chord-Sheets enthalten keine Dauer |
| Referenz | YouTube-Link pro Lied, eingebettet über youtube-nocookie, wird erst auf Knopfdruck geladen | Einbetten ist erlaubt, Datenschutz |
| Design | Themen „Holz“ (dunkel, Standard) und „Papier“ (hell), Serifen-Überschriften, Notenlinien-Motiv | Wunsch: musikalischer, weniger Sci-Fi |
| Notennamen | Standard deutsch (H statt B), umschaltbar | opkp schreibt Deutsch |
| Name | „Saitenweg“ ist Arbeitstitel | opkp kann ihn jederzeit ändern |

## Stand (Version 2.8)

Arbeitsordner: `/mnt/project-files/gitarren-app/` (Projektdateien) und Git-Repo (siehe oben). Kopie am Mac: `~/IdeaProjects/Saitenweg/` (Stand von Version 1.0, wird bei Gelegenheit aktualisiert).

Fertig:
- **Start**: Tagestraining (täglich neu erzeugter Plan aus 7 Punkten, ca. 15 Min, Bonus-XP), Tagesziel, Streak, Level/XP, Wochenübersicht, Lernpfad-Vorschau
- **Lernpfad**: 44 Schritte in 3 Kapiteln (Erste Schritte, Sicher begleiten, Weiterkommen). Kapitel 3 für opkps Niveau: Noten lesen, Tonleitern, Picking-Stücke, eigenes Lied, Barré, Tonfolgen-Echo. Willkommen mit 4 Niveaustufen.
- **Lieder**: 13 gemeinfreie Stücke (u. a. Danny Boy mit C7, Fm, D7, G7; Bar-Format unterstützt Abschnitte und [Akkord]-Marker im Text); Chord-Sheet-Import (Akkorde über Text, ChordPro `[C]`, Abschnitte, Capo/Tuning/Titel erkennen, deutsche Akkordnamen); Versionen Original/ohne Capo/leichter mit Capo/vereinfacht; Transponieren; **Anschlag wie im Original pro Lied** (mit leichterer Variante, Alternativen, eigenem Muster, je Abschnitt verschieden, Achtel/16tel/Triolen, Basston); **Lied per Screenshots hinzufügen** (übernimmt Titel, Interpret, Capo, Tempo und das Strumming-Pattern vom Bild); Muster-Editor (antippen, Text, per Mikrofon vorspielen); Tabs im Lied mit Griffbrett üben; **Tab-Teile und Akkorde laufen beim Mitspielen in einer Spur ineinander über** (abschaltbar, Notenwert einstellbar), Ablauf-Leiste mit Start ab jedem Teil, „+ Tab-Teil“ fügt eine eigene oder kopierte Tab ins Lied ein; Textfeld mit „Alles löschen“ und „Rückgängig“; Mitspielen mit Lauflinie, Textzeile, Einzählen, Mikrofon-Wertung, Begleitung; Auto-Scroll; YouTube-Referenz
- **Fingerpicking**: Tab-Player mit Griffbrett (aktueller + nächster Ton), Modi Mitspielen/Warten/Anhören, Schleife, Tempo in BPM bis 240 (pro Tab gespeichert), Tab-Einstellungen (Originaltempo, Notenwert, Takt), Hinweis bei vermutlich falschem Notenwert; **Muster in der Tab**: Bausteine A/B/C mit Farben oben in der Spur und als Ablauf-Leiste (antippen = Baustein üben), rechte Hand als Finger-Raster (p i m a), Akkordfolge mit Griffbildern und Link zum Akkordwechsel-Trainer, „Schritt für Schritt“-Liste mit Bestwerten, nahtlose Schleifen, Tempo-Treppe; 7 Stücke (p-i-m-a, Travis, Rising Sun gezupft, Ode an die Freude, Greensleeves, Für Elise, Romanze); Text-Tab-Import (Notenwert automatisch); Tab aus Screenshot (über „Lied hinzufügen“, reine Tabs werden als Fingerpicking-Stück gespeichert)
- **Üben**: Akkord-Trainer, Akkordwechsel (30/60 s, Mikro zählt automatisch), Rhythmus-Trainer (auch mit dem Muster eines Liedes, Anschlag-Erkennung per Mikrofon, misst Timing gegen Klick, kalibriert die Mikrofon-Verzögerung beim Einzählen), Aufnehmen & anhören (Aufnahmen in IndexedDB auf dem Gerät), Griffbrett-Karte (Tonleitern/Akkordtöne auf dem ganzen Hals), Was spiele ich? (Live-Erkennung von Akkord oder Einzelton), Noten-Finder, Noten spielen (Note im System lesen und spielen), Tonleitern & Tonfolgen (11 Übungen, Griffbrett zeigt die ganze Lage blass, Grundtöne umrandet), Tonfolgen-Echo (App spielt vor, du spielst nach, wird länger), Metronom, Akkord-Bibliothek
- **Theorie**: 21 Kapitel in 5 Gruppen, je Lektion + 10 Aufgaben. Grundlagen (Grundlagen/Tabs, Griffbrett, Takt & Rhythmus, Tab-Zeichen, Liedaufbau, Noten lesen), Töne & Tonleitern (Intervalle, Dur, Moll/Parallelen, Pentatonik/Blues), Akkorde (Aufbau, Farben, Slash/Umkehrungen, Barré/Powerchords verschieben), Lieder verstehen (Stufen, Akkordfolgen, Capo/Transponieren, Quintenzirkel, 12-Takt-Blues), Gehör (Gehörbildung, Akkordfolgen). Die 14 neuen Kapitel (`js/data-theory.js`) haben Hörbeispiele und Verweise auf passende Gitarren-Übungen; ab 70 % gilt ein Kapitel als geschafft
- **Stimmgerät**: 11 Stimmungen + chromatisch, Nadel läuft flüssig mit, solange die Saite klingt (auch beim Ausklingen), Nachstimmen während des Ausklingens ohne Sprünge (langes Messfenster + Nachführ-Filter, Anschlag-Spitze wird gedämpft), Verlauf der letzten 4 Sekunden, Pegel mit Schwellen-Strich, Empfindlichkeit direkt im Stimmgerät, Referenztöne
- **Einstellungen**: Design Holz/Papier/auto, deutsche Notennamen, Linkshänder, Klick, Tagesziel, Mikro-Empfindlichkeit, Kammerton, Sicherung
- **Getestet** (automatisch, Chrome mit simuliertem Mikrofon): alle Seiten ohne Fehler; Tonerkennung, Akkorderkennung, Warten-Modus, Echo-Erkennung; alle Quiz-Generatoren 300× durchlaufen

## Ideen für später

- Rückmeldung von opkp zu 2.8 abwarten: Passt der Übergang Tab → Akkorde bei echten Liedern im Tempo?
- Rückmeldung von opkp am iPhone zu 2.7 abwarten: spielt „Abspielen“ nach App-Wechsel jetzt zuverlässig? Passt das Tempo von About Today mit Schritt = 1/16 und ca. 105 BPM?

- Erkennung von Ab- und Aufschlag (Richtung) im Rhythmus-Trainer
- Muster-Liste bekannter Lieder erweitern (`js/data-rhythms.js`)
- Tab-Screenshots in Schriften mit Ligaturen werden noch nicht sicher gelesen
- Mehr Tonleiter-Lagen (CAGED), Akkord-Umkehrungen
- Synchronisation Video ↔ Lauflinie
- Fortschritt zwischen iPhone und Mac abgleichen (z. B. per Datei)

## Verlauf

- 20.12.2026 abends: Projekt gestartet, Anforderungen aufgenommen, Prototyp 1.0 gebaut und getestet, auf den Mac gelegt.
- 20./21.12.2026 nachts: Antworten von opkp eingearbeitet → Version 2.0: Stimmungen, Chord-Sheet-Import mit Versionen, Strumming-Pattern, Fingerpicking-Tabs, neues Design, Akkordwechsel 30/60 s, Noten lesen, Tonleitern & Echo, YouTube-Referenz, Lernpfad Kapitel 3. Auf GitHub veröffentlicht. Fehler behoben: Intervall-Quiz konnte hängen bleiben.
- 21.12.2026 nachts: Version 2.1: Rhythmus-Trainer, Tagestraining, Aufnehmen & anhören, Üben-Seite neu gegliedert. Danach: Griffbrett-Karte, Akkord-Detektor, iPhone-Feinschliff (Ton nach Sperrbildschirm fortsetzen, Mikrofon neu verbinden).
- 21.12.2026 vormittags: Version 2.3: Erkennung empfindlicher (leise Töne und Akkorde, die vorher gar nicht erkannt wurden, kommen jetzt an), Stimmgerät aktualisiert laufend statt nur beim Anschlag. Gemessen mit simuliertem Mikrofon: Anzeige folgt einer Saite ca. 3,5 s statt ca. 0,3 s; keine Fehlerkennungen bei reinem Rauschen. Wunsch von opkp.
- 21.12.2026 vormittags: Version 2.4: Anschlag wie im Original für jedes Lied (alle 13 Lieder neu hinterlegt, mit leichterer Variante und Alternative, Danny Boy und Greensleeves mit eigenem Refrain-Muster), Muster-Datenbank für ca. 18 bekannte Lieder, Lied per Screenshots hinzufügen (lokale Texterkennung, auch Dark Mode, Deutsch, mehrere Bilder, Tabs), Muster-Editor mit Vorspielen, Tabs aus Liedern mit Griffbrett üben. Wunsch von opkp.
- 21.12.2026 vormittags: Version 2.5: Stimmgerät ohne Sprünge. opkp fand 2.3 „schon echt gut, aber noch etwas sprunghaft“ und will während des Ausklingens nachstimmen. Neu: Messfenster 170 ms fürs Stimmgerät, Kalman-Nachführ-Filter (Tonhöhe + Drehgeschwindigkeit) statt Median + Glättung, kurz zu hoher Anschlag wird 0,5 s lang kaum gewichtet, kein Neustart der Anzeige beim erneuten Anschlagen. Simuliertes Nachstimmen: Sprung beim erneuten Anschlag ca. 10 → 2–3 Cent, Zittern der Nadel halbiert, Verzögerung ca. 0,2 s.
- 21.12.2026 vormittags: Version 2.6: Screenshot-Import verbessert nach Test von opkp mit einem Ultimate-Guitar-Ausdruck (Yellow, zweispaltig): Strumming-Pattern und Tempo werden aus den Pfeilen im Bild übernommen, Capo und Titel („X Chords by Y“, sonst oberste Überschrift) sicher erkannt, zweispaltige Seiten in richtiger Reihenfolge, Griffbilder/Seitenzahlen/Logo raus, übersehene Akkorde nachgelesen. Getestet mit opkps Bild und 16 weiteren Testbildern (hell/dunkel, Handy, 3/4, Triolen, 16tel, Strophe/Refrain getrennt).
- 21.12.2026 abends: Version 2.7: Tab-Player nach Rückmeldung von opkp zu „About Today“ (The National, Studio-Version ca. 105 BPM laut songbpm/tunebat): Tempo frei bis 240 BPM statt max. 130 % (vorher 117 BPM bei Tab-Tempo 90), Sechzehntel werden an der Taktlänge erkannt (alte Tabs bekommen einen Hinweis mit Knopf), kein Holpern mehr an Taktstrichen, Tab-Einstellungen pro Tab. Neu: Muster-Erkennung (Bausteine, rechte Hand, Akkordfolge, Teile) mit „Schritt für Schritt“-Übungen in Schleife und Tempo-Treppe. Fehler behoben: Start konnte nach App-Wechsel am iPhone hängen (Audio-Kontext wird geprüft und repariert, Wachhund), Doppeltippen startete zwei Durchläufe, Texterkennung blieb im Speicher. Getestet mit Playwright-Chromium (eigene Test-Tabs, alle eingebauten Stücke, 21 Seiten ohne Fehler).
- 22.12.2026: Version 2.8: Tabs und Akkorde in einem Lied verbunden (vorher übersprang das Mitspielen die Tab-Teile): gemeinsame Spur, Griffbrett bei Tab-Teilen, Griffbild bei Akkorden, Hinweis „Gleich Akkorde/Tab“ im letzten Takt, Ton- und Akkord-Erkennung wechseln automatisch, Start ab jedem Abschnitt. „+ Tab-Teil“ im Editor. „Alles löschen“ und „Rückgängig“ bei Lied- und Tab-Text (bei neuen Liedern werden auch automatisch übernommene Angaben geleert). Tabs aus Liedern mit Capo werden jetzt richtig erkannt (vorher um das Capo daneben). Screenshot: Akkordnamen über einer Tab bleiben bei der Tab, Tab-Linien mit dünneren Strichen werden gefunden. Getestet mit Playwright-Chromium und simulierter Gitarre am Mikrofon (98–99 % erkannt, mit und ohne Capo), 45 Seiten ohne Fehler. Wunsch von opkp.
- 21./22.12.2026 nachts: Theorie von 7 auf 21 Kapitel erweitert (Wunsch von opkp: „schon wenig Kapitel“), neuer Lernpfad-Abschnitt „Musik verstehen“ (12 Schritte), Tagestraining nutzt alle Kapitel, Theorie rechnet immer in Standardstimmung. Noch nicht veröffentlicht: opkp möchte mehrere fertige Änderungen gemeinsam online stellen.
