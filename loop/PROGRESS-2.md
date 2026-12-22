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
| D2 UI-Prüfer 0 Blocker | offen | |
| D3 Code-Prüfer 0 kritisch | offen | |
| D4 Abnahme iPhone | offen | |
| E1 Homebase Datenschutz Passkeys | offen | |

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
| Runde | Befunde | davon Blocker/kritisch | Frage |
|---|---|---|---|

## Restrisiko
- 

## Retro
- 
