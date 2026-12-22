# Loop 2 – Plant Care nutzt das Design momacher

Jede Iteration beginnt mit dieser Datei und `loop/PROGRESS-2.md`, nicht mit dem Chat. Methode: Skill
`loop-engineering` v21 (Art **software, UI** – `references/arten/software.md`: zwei Prüfer, Bilder selbst ansehen).
Anwendung des Designs: Skill `momacher-design` v1.3 (Homebase `skills/momacher-design/SKILL.md`), Abschnitt 8.
Vorbild: Cookbook Loop 2 (`moscookbook/loop/LOOP-2.md`, gemergt als PR #108).

**Status:** Spec vom Agenten geschrieben (Moritz: „Yes, start Loop 2“). ZIEL und PRÜFSIGNAL sind Vorschläge –
Moritz bestätigt oder ändert; Voreinstellung: gelten.

## Schleifenart
software / UI – `references/arten/software.md` gelesen: ja.

## Ziel (Vorschlag, Voreinstellung: gilt)
„Plant Care nutzt das Design momacher (Skill momacher-design) auf allen Seiten, `check-look` grün, axe 0 und kein
Überlauf hell/dunkel bei 390 und 1280 px, Seitenleiste ab 1024 px, 0 Blocker im frischen UI-Prüfer (max. 3 Runden,
nach Schwere gezählt), Abnahme Moritz am iPhone.“

**Auslegung „nutzt das Design“:** Farben, Schrift, Stufen, Ecken, Linien und Zeichen kommen aus
`momacher.css` bzw. `momacher-marks.js` (Homebase-Kopie mit Lock). Das bisherige „Gewächshaus“ (Grün, Terrakotta,
Ocker, Fraunces, Geist, Karten, Glas-Leisten) entfällt – „ein Design für alle Apps“ (Homebase `design/marke/README.md`,
Entscheidungen Moritz 2026-12-20/21). Seiten zeigen Haarlinien statt Karten/Schatten; Kopf = Zeichen „Blatt“
(weiße Kachel, `sensitive: false`) + Name, Wortmarke „momacher“ klein im Fuß; `data-m-tone="luftig"`.
„Alle Seiten“ = alle Routen unter `web/src/app` inkl. Login, Fehler- und 404-Seite.

## Eingabe
- Homebase (nur lesen, Kopie im Scratchpad, Stand `5b0c402`): `vendor/momacher.css`, `vendor/momacher-marks.js`,
  `vendor/mos-design.lock`, `design/marke/README.md`, `design/system.html`, `design/coach/*.html` (Referenz Breite),
  `src/site.css` (Schriften), `static/fonts/` (woff2 + OFL-Lizenzen), `tools/check-look.ts`, `standard/frontend.md`
  (M16), `apps.json` (Plant Care: `sensitive: false`, `tone: luftig`, Zeichen `plantcare`),
  `design/verteilung.json` (Plant Care steht schon drin), `scripts/design-verteilen.sh` + `tools/sync-design.ts`.
- Cookbook (nur lesen): `scripts/check-look.mjs` (Prüfung der Tailwind-Klassen in `.tsx`), `src/app/globals.css`.
- Plant Care: Next 16.4.6 + Tailwind 4 (`@theme` in `web/src/app/globals.css`, Palette „Gewächshaus“),
  41 Oberflächen-Dateien (~5 800 Zeilen), alte Design-Kopie `web/vendor/mos-design/` (`tokens.css`, `marks.js`,
  geprüft von `tools/check-design.mjs`), Lader L2 (`components/loader.tsx`), Schriften über `next/font/google`.
  E2E (Playwright, 122 Fälle, axe, Überlauf mit Ersatzschrift, CSP) laufen in der CI; lokal fehlt der
  Playwright-Browser (Bilder lokal über das In-App-Browserfenster gegen `npm run dev` + lokales Supabase mit
  `demo.sql`).
- Umgebung: Mac, Docker für lokales Supabase, `gh` mit Schreibrecht, Vercel-MCP (nur lesen).

## Definition of Done (Prüfsignal)

**A – Grundlage (wirkt überall)**
- [ ] A1 Design-Paket: `web/vendor/mos-design/` = Homebase-Kopie `momacher.css`, `momacher-marks.js`,
      `mos-design.lock` (Quelle `mos-homebase@5b0c402`); alte `tokens.css`/`marks.js` entfernt; `check-design` prüft
      den Lock, rot bei einer geänderten Datei.
- [ ] A2 Verteilung trifft Plant Care: `node tools/sync-design.ts <plant-care-checkout>` aus der Homebase meldet
      „kopiert“ oder „unverändert“, **nicht** „ohne System“ (Auslegung: Verweis `vendor` → `web/vendor/mos-design`
      an der Repo-Wurzel).
- [ ] A3 Schriften Instrument Sans + IBM Plex Mono selbst gehostet (`web/public/fonts`, Lizenzen daneben),
      `@font-face` wie Homebase; `next/font/google` entfernt; gebaute Seiten enthalten keine Google-Fonts-Adresse.
- [ ] A4 Tailwind-`@theme` auf `--m-…` (Farben nach Rolle, Schrift, Ecken); Gewächshaus-Palette weg; keine Schatten,
      keine Verläufe; `momacher.css` global, `body.m-page`, `data-m-tone="luftig"`.
- [ ] A5 Zeichen „Blatt“ aus `momacher-marks.js`: Kopf, `icon.svg`, Apple-Icon, Manifest; bei 192/32/16 px gerendert
      und angesehen.
- [ ] A6 Kontrast: eigene Farb-Paare (falls es außer den System-Paaren welche gibt) hell/dunkel ≥ 4,5:1 bzw. 3:1,
      Prüfung einmal rot gesehen.

**B – Prüfungen**
- [ ] B1 `tools/check-look.ts` der Homebase unverändert über die CSS in `web/src`, dazu eine Prüfung der
      Tailwind-Klassen in `.tsx` (freie Werte mit Farbe/Länge, Palette-Farben, Schatten, Verlauf, `text-center`,
      Emojis) – beide in `make check`, beide je einmal rot gesehen. Ausnahme nur mit `look-ok: Grund`.
- [ ] B2 Bestehende Tests grün: Unit, Build, Server-Test, Integration, E2E + axe + Überlauf in der CI.

**C – Seiten aus Bausteinen**
- [ ] C1 Rahmen: `.m-head` (Zeichen, Name, Stand), `.m-nav` (Reiter) am Telefon, ab 1024 px `.m-side` +
      `.m-main` + `.m-page-title`; Wortmarke im Fuß; Sprachumschalter und Aktualisieren bleiben (F39).
- [ ] C2 Übersicht (`/`): Pflanzen als `.m-list`/`.m-item`, Zustand „jetzt gießen“ = Orange (`.m-now`) mit Text,
      „bald“ und „ok“ nur über Text; Schnell-Gießen bleibt; Hinweise als `.m-agent` („Dein Pflanzen-Assistent“).
- [ ] C3 Pflanze (`/plants/[id]`): Werte-Zeilen `.m-rows`/`.m-row` mit Band `.m-band` für den Normalbereich,
      Verlauf als `.m-chart` (keine Schrift in skalierendem SVG, Textfassung), Gießen, Fotos, Hinweise am Wert.
- [ ] C4 Räume (`/rooms/[id]`) mit Grundriss und Raum-Editor: Farben nur aus `--m-…`, Zustand der Pflanzen wie C2.
- [ ] C5 Arten, neue Pflanze, Pflanzen-Einstellungen: Formulare aus `.m-field`/`.m-btn`/`.m-actions`/`.m-alert`.
- [ ] C6 Einstellungen (alle Unterseiten), Login, Fehler- und 404-Seite.
- [ ] C7 Zustände: leer (`.m-empty`), lädt (`.m-loading` – ersetzt Lader L2), Fehler (`.m-alert` am Ort).

**D – Ansehen und Abnahme**
- [ ] D1 Bilder 390/1280/1440 hell/dunkel selbst angesehen; Moritz Übersicht + Pflanze als Bilder gezeigt, **bevor**
      C3–C6 breit ausgerollt werden.
- [ ] D2 Frischer UI-Prüfer nur auf Bildern (Verbotsliste §7 + M16), max. 3 Runden, Befunde nach Schwere; 0 Blocker.
- [ ] D3 Frischer Code-Prüfer (Diff, Auslegungen, Vertagtes), max. 2 Runden, 0 kritisch.
- [ ] D4 Abnahme Moritz am iPhone (Anleitung in PROGRESS).

**E – Homebase**
- [ ] E1 Datenschutz-Abschnitt Plant Care auf `momacher.com/privacy` prüfen (steht schon) und um Passkeys ergänzen
      (öffentlicher Schlüssel + Gerätename), als PR im Homebase-Repo; Fund „Cookbook liegt nicht im Verteilungs-Ziel“
      als Hinweis dort.

## Grenzen
- Leitplanken L1–L6 aus `CLAUDE.md`; keine Migrationen; Backend-Logik, Routen und Texte bleiben – nur Oberfläche.
  Neue Texte DE + EN im Wörterbuch.
- Nur Fake-Daten (`demo.sql`); der lokale Dev-Server zeigt auf Produktion ⇒ für Bilder **lokales Supabase**; nie
  Formulare gegen Produktion absenden.
- `web/vendor/mos-design/` nie bearbeiten; Homebase nur lesen, außer E1 (eigener Branch + PR). Fehlt ein Baustein:
  als Vorschlag für die Homebase in PROGRESS, nicht in Plant Care nachbauen – außer app-eigene Teile (Grundriss).
- Nie auf `main` pushen; Branch `claude/momacher-design`, Moritz merged per PR. Keine neue Abhängigkeit.
- Push, Scriptable-Widget und Garmin bleiben, wie sie sind (eigene Schleife, falls gewünscht).

## Abbruch
- Fertig, wenn alle DoD-Punkte abgehakt sind.
- 3 UI-Prüfer-Runden ohne 0 Blocker ⇒ Restrisiko notieren, Moritz fragen.
- Geschmacksfragen gehen an Moritz; bis zur Antwort gilt die Voreinstellung.

## Offene Fragen (vorher geklärt)
| Frage | Voreinstellung, falls keine Antwort |
|---|---|
| Das Grün und die Serifen-Überschriften verschwinden; Plant Care sieht aus wie Cookbook und Homebase (schwarz-weiß, kleines Orange). Okay? | **Beantwortet (Moritz, 2026-12-22): Grün darf an passenden Stellen bleiben** – Auslegung in PROGRESS It. 2 |
| „Gießen jetzt“ wird ein oranges Quadrat mit Text, „bald“ und „ok“ nur Text – kein Rot/Gelb/Grün mehr. Okay? | Ja (System: Farbe nur für den Zustand, Orange = jetzt) |
| Am iPhone wandern die Reiter von unten (Tab-Leiste) nach oben unter den Kopf, wie in allen momacher-Apps. Okay? | Ja (System); Bild zeigt es vor dem Ausrollen |

## Ablauf je Iteration
1. LOOP + PROGRESS lesen.
2. Nächsten offenen DoD-Punkt wählen, in PROGRESS auf `läuft` setzen.
3. Bearbeiten.
4. Gegen das Kriterium prüfen; Status in PROGRESS sofort ändern oder Grund notieren.
5. `make check` grün ⇒ committen, pushen, CI abfragen; eine Statuszeile im Chat.
