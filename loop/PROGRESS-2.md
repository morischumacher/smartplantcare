# Fortschritt Loop 2

## Status DoD
| Punkt | Status | Verweis |
|---|---|---|
| A1 Design-Paket + Lock | erfüllt | `web/vendor/mos-design/` = Homebase `5b0c402`; Gegenprobe: angehängte Zeile ⇒ check-design rc 1 |
| A2 Verteilung trifft Plant Care | erfüllt | Verweis `vendor` → `web/vendor/mos-design`; `sync-design.ts`: „unveraendert“; ohne Verweis: „ohne-system“ (rc 3) |
| A3 Schriften selbst gehostet | erfüllt | `web/public/fonts` + `@font-face`; Build ohne Google-Fonts-Adresse (`grep` über `.next/static`: 0) |
| A4 Theme auf --m-, momacher.css global | erfüllt | `momacher.css` in Ebene `components` ⇒ Tailwind-Abstände wirken; `.card` nur noch Haarlinie, Inhalt bündig |
| A5 Zeichen Blatt + Icons | erfüllt | bei 192/32/16 px angesehen, Blatt und Quadrat erkennbar |
| A6 Kontrast eigener Paare | erfüllt | `tools/check-contrast-app.mjs` in `make check-design`; Gegenprobe (Tönung 60 %) ⇒ rot |
| B1 check-look CSS + Klassen | erfüllt | `tools/check-look.ts` (Homebase, unverändert) + `tools/check-look-app.mjs` (aus Cookbook, Selbsttest); erster Lauf 37 Funde (rot), danach 0; in `make check-design` |
| B2 bestehende Tests grün | läuft | lokal grün: Unit, Build, Server-Test, E2E 133 (axe 0, Überlauf 0); CI steht aus |
| C1 Rahmen (Kopf, Reiter, Seitenleiste) | erfüllt | Bilder 390/1280/1440 hell + dunkel angesehen, siehe It. 2 |
| C2 Übersicht | erfüllt | Bilder 390/1280/1440 hell + dunkel angesehen, siehe It. 2 |
| C3 Pflanze | erfüllt | Bilder 390/1280/1440 hell + dunkel angesehen, siehe It. 2 |
| C4 Räume + Grundriss | erfüllt | `floor-plan.tsx`: feste Farben, Verlauf, Schatten, Puls entfernt; Zustand = Farbe + Form + Legende |
| C5 Arten, neue Pflanze, Pflanzen-Einstellungen | erfüllt | Arten, neue Pflanze, Pflanzen-Einstellungen: Felder/Knöpfe des Systems, bündig |
| C6 Einstellungen, Login, Fehler | erfüllt | alle Unterseiten, Login (ein oranger Knopf: Passkey), 404, Fehlerseite |
| C7 Zustände leer/lädt/Fehler | erfüllt | leer `.m-empty`, lädt `.m-loading`, Fehlerseite `.m-empty` mit Knöpfen, Formularfehler `.m-field__error` |
| D1 Bilder angesehen + Moritz gezeigt | erfüllt | Bilder an Moritz geschickt (2026-12-22); Auftrag „mach alles“ ⇒ nicht auf Antwort gewartet |
| D2 UI-Prüfer 0 Blocker | erfüllt | Runde 2: 0 Blocker, 4 wichtig, alle behoben und selbst angesehen |
| D3 Code-Prüfer 0 kritisch | erfüllt | Runde 2: 0 kritisch, 5 kleinere Folgefehler, alle behoben |
| D4 Abnahme iPhone | wartet auf Moritz | Anleitung unten |
| E1 Homebase Datenschutz Passkeys | wartet auf Moritz | Homebase-Branch `claude/pensive-johnson-ienh7k` fertig und grün; PR/Merge |

## Iterationen

### It. 0 – Spec
- Inventar: Homebase `5b0c402`, Cookbook Loop 2 als Vorbild; Datenschutz-Abschnitt Plant Care steht schon
  (`mos-homebase/src/lib/i18n.ts`, `privacy.plantcare.*`) – fehlt nur Passkeys.
- Fund: Die Verteilung (`sync-design.ts`) schreibt nach `<repo>/vendor/` und überspringt Repos ohne
  `vendor/mos-design.lock`. Cookbook hat `vendor/mos-design/…` ⇒ bekommt keine Design-PRs. Plant Care baut aus
  `web/` ⇒ Verweis an der Wurzel (A2).

### It. 1 – Stufe 1: Grundlage
- Paket, Verweis, Schriften, Theme, Zeichen, Rahmen, Lader, Graphen ohne recharts (`.m-chart`, Beschriftung HTML,
  Textfassung je Tag), Look-Prüfung.
- **Auslegung:** Rolle „orange“ heißt in Tailwind `signal` (sonst liest die Prüfung sie als Tailwind-Palette).
- **Auslegung:** `.card` wird global zur Haarlinie oben (kein Kasten); die Seiten bekommen ihre Bausteine in C2–C6.
- **Umgebung:** Lokales Supabase startet auf diesem Mac nicht (CLI 3.5.0 hat kein darwin-x64-Programm) ⇒ Bilder kommen
  aus der CI (`screens.e2e.ts`, Artefakt `screens`, 390 + 1280, hell). Dunkel + 1440 ergänze ich dort.

### It. 2 – Stufe 2 und 3: alle Seiten (2026-12-22, Cloud-Sitzung)
- **Entscheidung Moritz:** „Du kannst Smartplantcare auch grün lassen an gewissen Stellen, wenn es passt.“ **Auslegung:**
  Grün heißt nur „der Pflanze geht es gut“ – Zielbereich (Band, Graph), Status „Alles gut“, Pflanzenpunkt im Grundriss,
  Platzhalter der Arten-Bilder, gute Foto-Bewertung. Ton `--m-chart-2` aus dem System, nur als Grafik. Orange bleibt „jetzt“.
- **Fund (Ursache vieler enger Stellen):** `momacher.css` lag außerhalb der CSS-Ebenen, dadurch gewann `margin: 0` gegen jede
  Tailwind-Klasse. Jetzt `layer(components)`. **Vorschlag Homebase:** im Skill §8 für Tailwind-Apps notieren.
- **Fund (Prüfsignal zahnlos):** die E2E-Tests blieben grün, während jede Seite nur „Das hat nicht geklappt“ zeigte (200, axe 0).
  Jetzt prüft `open()` auf `[data-error-page]`; Gegenprobe: `summary` gestoppt ⇒ rot.
- **Fund:** `check-look-app` sah SVG-Farben, Verläufe, Schatten-Filter und Pillen nicht (Grundriss hatte Gelb, Verlauf, Schatten);
  5 Regeln mit Selbsttest ergänzt, alte Datei ⇒ 8 Funde.
- Deutsche Reste auf Englisch behoben (Seitentitel, „Auch“, „Bodensensor“, „eingetragen“, Brotkrume „Einstellungen“).
- Lokales Supabase läuft in der Cloud-Sitzung mit `dockerd`; die Edge-Function-Pakete müssen vorab in den Deno-Cache.

## Prüfer-Runden
- **UI Runde 1:** 1 Blocker (Schrift im Grundriss überlagert und skaliert), 14 wichtig, 5 klein. Behoben: Beschriftung im
  Grundriss als HTML fester Größe; „jetzt“ und „bald dran“ getrennt (nur „jetzt“ orange); Tagebuch und Protokoll unter die
  Graphen; Zeilen ohne Kürzung; Raumseite Pflanzen zuerst; Heizung ohne Orange; Tabelle, Zahlenformat, Sensoren
  zugeklappt, Archiv immer sichtbar. **Bewusst offen:** KI-Texte und Artennamen kommen deutsch aus der Datenbank (Backend
  tabu); Messwert oben (letzter Wert) und Graph (Stundenmittel) unterscheiden sich; Rückweg-Zeile je Seite verschieden.
- **Code Runde 1:** 1 kritisch (Tages-Etiketten im Graph standen bis 20 % neben dem richtigen Tag), 13 wichtig. Behoben mit
  Tests: `lib/chart-days.ts` (Mitternacht Wien, Zeitumstellung), Schriften ohne Anmeldung (`proxy.ts`, Server-Test),
  Browser-Fehler im E2E, Zustand im Grundriss auch als Form, schärferer Look-Prüfer, Fokus, Meldungen brechen um.
- **UI Runde 2:** 0 Blocker, 4 wichtig ⇒ Gießen auf dem Laptop neben den Messwerten (ohne Scrollen), Namen im Grundriss nie
  über Wand oder anderer Pflanze, Tagesnamen in der Tagesmitte, Abschnitte als Text-Überschrift.
- **Code Runde 2:** 0 kritisch, 5 weitere ⇒ Gieß-Quadrat mit Rand in Tinte (Orange auf Boden nur 2,8:1), neuer Sensor
  bleibt nach dem Benennen offen (im Browser geprüft), Look-Prüfer erkennt Farbnamen und `rgb()`, doppelte Linie weg.
- **Vorschlag Homebase:** `.m-chart__x` verteilt Etiketten gleichmäßig – falsch, wenn die Zeitachse nicht an einer
  Tagesgrenze beginnt; Etiketten nach Zeit setzen. Coach prüfen.
| Runde | Befunde | davon Blocker/kritisch | Frage |
|---|---|---|---|

## Abnahme am iPhone (D4)
Erst nach dem Merge auf `main` (Vercel baut dann etwa 2 Minuten).
1. Safari: `plantcare.momacher.com` öffnen, mit Passkey anmelden ⇒ Übersicht im neuen Design, Symbol mit Blatt.
2. Alte App vom Home-Bildschirm löschen, neu hinzufügen (Teilen → „Zum Home-Bildschirm“) ⇒ neues Symbol.
3. Eine Pflanze und einen Raum öffnen ⇒ Grün nur bei „Alles gut“ und Zielbereich, Orange nur bei „jetzt“.
4. Passt etwas nicht: Screenshot schicken.

## Restrisiko
- Korrekturen nach Prüferrunde 2 sind nur selbst geprüft (E2E 227 grün, Bilder angesehen), nicht mehr gegengelesen.
- Mit echten Daten und echten Fotos nicht gesehen, nur mit erfundenen.
- Beim Berühren der Graphen erscheint kein Einzelwert mehr (folgt aus C3); bei Bedarf eigene Schleife.
- KI-Texte und Artennamen bleiben auf Englisch deutsch (kommen so aus der Datenbank).

## Retro
- **Spec zu dünn:** „Karten durch Haarlinien ersetzen“ sagte nichts über Innenabstände und Kaskade – das kostete eine Runde.
- **Prüfsignal:** E2E blieb auf einer Fehlerseite grün; der Look-Prüfer übersah SVG-Farben. Beides fiel erst beim Ansehen
  auf. Schwere Befunde sanken: UI 1 → 0 Blocker, Code 1 → 0 kritisch.
- **Lektionen für den Skill** [software]: Jeder E2E-Test prüft zuerst, dass nicht die Fehlerseite steht. Browser und Server
  im Test in verschiedenen Zeitzonen laufen lassen. Demo-Daten müssen jeden Zustand zeigen, sonst prüft der UI-Prüfer nur
  den Normalfall. (Noch nicht im Skill-Repo eingetragen.)
