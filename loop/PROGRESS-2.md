# Fortschritt Loop 2

## Status DoD
| Punkt | Status | Verweis |
|---|---|---|
| A1 Design-Paket + Lock | erfüllt | `web/vendor/mos-design/` = Homebase `5b0c402`; Gegenprobe: angehängte Zeile ⇒ check-design rc 1 |
| A2 Verteilung trifft Plant Care | erfüllt | Verweis `vendor` → `web/vendor/mos-design`; `sync-design.ts`: „unveraendert“; ohne Verweis: „ohne-system“ (rc 3) |
| A3 Schriften selbst gehostet | läuft | `web/public/fonts` + `@font-face`; `next/font/google` entfernt; Build-Beleg fehlt noch |
| A4 Theme auf --m-, momacher.css global | läuft | `@theme` nur Rollen (paper, ink, … signal), Schriftstufen = System; Palette-Klassen per Skript umgeschrieben, `dark:` entfernt |
| A5 Zeichen Blatt + Icons | läuft | `mark.tsx`, `icon.svg` (make-icon), Apple-Icon, Manifest; Ansicht 192/32/16 fehlt |
| A6 Kontrast eigener Paare | offen | |
| B1 check-look CSS + Klassen | erfüllt | `tools/check-look.ts` (Homebase, unverändert) + `tools/check-look-app.mjs` (aus Cookbook, Selbsttest); erster Lauf 37 Funde (rot), danach 0; in `make check-design` |
| B2 bestehende Tests grün | offen | |
| C1 Rahmen (Kopf, Reiter, Seitenleiste) | läuft | `layout.tsx` (m-page m-app, luftig), `nav.tsx` (m-head, m-nav, m-side__more), Wortmarke im Fuß; Tab-Leiste unten entfernt |
| C2 Übersicht | läuft | `page.tsx`: m-section, m-list/m-item, water_now = `.m-now`, Hinweise als `.m-agent`; `plant-card.tsx` = m-item mit Feuchte in Mono; Bild fehlt |
| C3 Pflanze | läuft | Kopf m-section, Messwerte `.m-rows`, Feuchte `.m-band` (Ziel getönt, Marke = Wert), Hinweise `.m-agent`, Verlauf `.m-chart`; Bild fehlt |
| C4 Räume + Grundriss | offen | |
| C5 Arten, neue Pflanze, Pflanzen-Einstellungen | offen | |
| C6 Einstellungen, Login, Fehler | offen | |
| C7 Zustände leer/lädt/Fehler | läuft | Lader = `.m-loading` (Test angepasst) |
| D1 Bilder angesehen + Moritz gezeigt | wartet auf Moritz | CI-Bilder Lauf 51111519072 angesehen (Übersicht, Pflanze, 390 px); Funde behoben: Knopf-Symbol, Art-Zeile, Name abgeschnitten, Werte-Spalten, Graph-Abstände |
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

## Prüfer-Runden
| Runde | Befunde | davon Blocker/kritisch | Frage |
|---|---|---|---|

## Restrisiko
- 

## Retro
- 
