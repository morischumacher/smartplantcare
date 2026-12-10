# Smart Plant Monitor

Eigenes System zur Pflanzenüberwachung: BLE-Sensoren → ESPHome-Gateway → Supabase → Web-App, iPhone-Widget, Garmin-Glance. Der vollständige Projektplan steht in [PLAN.md](PLAN.md) – bei Fragen zu Features und Reihenfolge dort nachsehen.
Die App folgt **Mo’s Standard** (M1–M16 + Frontend-Checkliste); gearbeitet wird in Schleifen (`loop/LOOP-<n>.md` +
`loop/PROGRESS-<n>.md`) nach dem Skill `loop-engineering`.

## Leitplanken (gelten immer, gehen Bequemlichkeit und Design vor)

- **Einstufung:** nicht sensibel – Pflanzen, Räume, Messwerte, keine Personen. Bedingung: Fotos zeigen nur Pflanzen.
- **L1 Datenort:** Messwerte, Pflanzen, Räume, Fotos und Raumscans liegen in Supabase (EU, eu-west-1), die Web-App auf
  Vercel. Kein eigener Server. Diese Dienste und Anthropic sind die einzigen Empfänger.
- **L2 Wer sieht die Daten:** nur das eine Konto. Konten nur auf Einladung (Registrierung aus; Test
  `backend/tests/auth.int.test.mjs`, täglich gemessen vom Workflow „Live“). RLS auf allen Tabellen; jede Server Action
  prüft zuerst `requireUser()`. Der Secret Key existiert nur in den Edge Functions.
- **L3 Cloud-KI:** Claude bekommt Pflanzenfotos, Raumfotos/-scans und Artnamen – sonst nichts. Agenten und Tests
  arbeiten nur mit Fake-Daten, nie mit echten Messwerten oder Fotos.
- **L4 Fake-Daten:** `backend/supabase/demo/demo.sql` (Aufräumen: `demo_cleanup.sql`), in Tests erfundene Werte.
  **Das Repo ist öffentlich:** keine Secrets, Tokens, echten MAC-Adressen oder Messwerte, keine internen Details
  anderer Apps (Leck-Scan `tools/check-leaks.mjs`, gitleaks).
- **L5 Unveränderlich:** deployte Migrationen nie ändern; Rohmesswerte (`readings`) nicht nachträglich ändern; im
  gehosteten Projekt nichts löschen oder migrieren ohne Moritz. **Nie auf `main` pushen** – `main` deployt sofort.
- **L6 Formate:** Zeit als `timestamptz` in UTC, Anzeige in Europe/Vienna; Datum in Daten `YYYY-MM-DD`; Einheiten im
  Spaltennamen (`pot_volume_l`, `amount_ml`).
- **Logs:** nur über `backend/supabase/functions/_shared/log.ts` (Feld-Allowlist) – nie Namen, Freitext, Fehlertexte.
- **Login:** Supabase-Passwort (Ausnahme „Stufe 1“ für nicht sensible Apps), Cookies host-only, keine geteilten
  Sitzungen mit anderen Apps; Passkeys folgen.
- **Gilt nicht (mit Grund):** Garmin-Build im Prüfbefehl (kein Connect-IQ-SDK in der CI); Englisch nur in der
  Web-App – Push (ntfy, derzeit ungenutzt), Scriptable-Widget und Garmin bleiben Deutsch (Platz auf der Uhr, ungenutzt).

## Ziele (Kernfunktionen)

- **Lernen aus dem Gießen:** pro Pflanze ml pro Prozentpunkt Feuchteanstieg, Austrocknungsrate, Prognose nächster Gießzeitpunkt; getrennt nach Jahreszeit; Urlaubsgießen zählt nicht als Lernwert
- **Pflanzen mit Topfgröße und Raum**, Gruppierung pro Raum mit einem Hygrometer
- **Aktive Hinweise:** Gießen, Luftfeuchte (befeuchten / lüften), Temperatur, Licht, Dünger, Sensor-Ausfall
- **Automatische Winterruhe** je nach Pflanzenart, Datum und Messwerten (keine manuelle Einstellung)
- **Urlaubsmodus** mit Vorab-Gießplan, nur kritischen Warnungen, optional Gieß-Liste für Vertretung
- Später: automatische Luftbefeuchtung über Shelly Plug S Gen3 (Hysterese, Schutzzeiten)

## Architektur

```
Flower Care (HHCCJCY01) ─┐
Govee H5075 ─────────────┼─ BLE ─▶ Atom Lite / ESPHome ─ HTTPS POST ─▶ Supabase Edge Function `ingest`
                         ┘                                                   │
                                                                   Postgres (readings, plants, …)
                                                                             │
                              Edge Function `summary` (read-only, Read-Token) ◀──┤
                                 │                                           │
                 Scriptable-Widget, Garmin-Glance          Web-App (PWA, Supabase Auth)
                                                           ntfy-Push über `notify` (pg_cron, 15 Min.)
```

- Supabase (Free Tier) ist die einzige Datenquelle, kein Homeserver.
- Clients mit wenig Logik (Scriptable, Garmin) lesen nur `summary`.
- Die gesamte Fachlogik (Gieß-Empfehlung, Hinweise, Winterruhe) lebt im Backend, nicht in den Clients. Reine Logik liegt in `backend/supabase/functions/_shared/` ohne Deno-/Supabase-Imports, damit sie mit `node --test` testbar ist.
- Umtopfen = neue Zeile in `pots`; Lernen nutzt nur Daten der aktuellen Topf-Periode, die vorherige dient (skaliert) als Startwert.
- Pflanzenarten (`species`) liefern Startwerte für neue Pflanzen; die Werte der Pflanze selbst bleiben maßgeblich und werden durch Lernen angepasst.
- KI-Funktionen nutzen Claude über `@anthropic-ai/sdk` (Modell `claude-opus-5-5`, `fallbacks: "default"`).

## Ordnerstruktur

| Ordner | Inhalt |
| --- | --- |
| `firmware/` | ESPHome-YAML für den M5Stack Atom Lite |
| `backend/supabase/` | Supabase-Projekt `zvymcgkkjrfxqoartwrp` (eu-west-1): `migrations/` (SQL), `functions/` (Deno Edge Functions); Deploy automatisch per GitHub-Integration bei Push auf `main` |
| `web/` | Web-App: Next.js 16 (App Router, Cache Components) als PWA auf Vercel, Supabase Auth; Doku zur Next-Version in `web/node_modules/next/dist/docs/` |
| `scriptable/` | JavaScript für das iPhone-Widget |
| `garmin/` | Connect-IQ-Projekt (Monkey C) für den Forerunner 165 |

## Konventionen

- **Sprache:** Code, Bezeichner, DB-Tabellen/-Spalten und Commits auf Englisch; Doku und UI-Texte auf Deutsch.
- **Einheiten:** Feuchte in %, Temperatur in °C, Licht in lux, Leitfähigkeit in µS/cm, Wasser in ml, Topfvolumen in Litern. Spaltennamen tragen die Einheit, wo sie nicht offensichtlich ist (`pot_volume_l`, `amount_ml`).
- **Zeit:** immer `timestamptz` in UTC speichern; Umrechnung nach Europe/Berlin erst in den Clients.
- **Datenbank:** Schemaänderungen nur als neue Datei in `backend/supabase/migrations/` (nie alte Migrationen ändern, sobald sie deployt sind). RLS ist auf allen Tabellen aktiv.
- **Secrets:** nie ins Repo. Lokal in `backend/supabase/functions/.env` (gitignored), produktiv per `supabase secrets set`.
- **Sensoren** werden über ihre BLE-MAC-Adresse (Großbuchstaben, mit Doppelpunkten) identifiziert. Die Firmware erkennt Sensoren automatisch (keine MACs im YAML), unbekannte MACs legt `ingest` als neue Sensoren an.
- **Firmware:** BLE-Auswertung liegt in `firmware/plant_ble.h` ohne ESPHome-Abhängigkeiten, damit sie am Mac testbar ist; das YAML ruft sie nur auf.
- Vor größeren Entscheidungen (Framework, neue Dienste, Datenmodell-Umbauten) nachfragen.
- Nach jedem Umsetzungsschritt `make check`, dann committen und auf einen **Branch** pushen – ohne Rückfrage, solange alles grün ist; **nie auf `main`** (deployt sofort Supabase und Vercel), Moritz merged per Pull Request. Ablauf im Skill `/ship` (`.claude/skills/ship/`). Einmalig `make hooks` (gitleaks vor jedem Commit).

## Befehle

```bash
make check                                 # Prüfsignal jeder Schleife: gitleaks, Leck-Scan, alle Teil-Stacks, Build, Server-Test, Integration (Docker)
make hooks                                 # einmalig: gitleaks vor jedem Commit
```

```bash
cd backend
npx supabase@3.5.0 start                   # lokale Supabase (Docker)
npx supabase@3.5.0 db reset                # Migrationen neu anwenden
npx supabase@3.5.0 functions serve --env-file supabase/functions/.env
node --test 'supabase/functions/**/*.test.ts'   # Unit-Tests (Glob nötig ab Node 22)
```

```bash
cd firmware
test/run.sh                                # Unit-Tests für die BLE-Auswertung (plant_ble.h)
esphome run plant-gateway.yaml             # Firmware bauen + flashen (USB oder OTA)
```

```bash
cd web
npm run dev                                # http://localhost:3000, braucht web/.env.local
npm run build && npm run lint && npm test   # test: IFC-Umrechnung (src/lib/*.test.ts)
```

## Umgebung (Cloud-Sitzungen)

- `gh` nur als `env -u GH_TOKEN gh api …` (REST). Kein Docker-Daemon ⇒ `check-integration` wird lokal übersprungen und
  läuft in der CI (`REQUIRE_DOCKER=1`). Vercel- und Supabase-Hosts sind gesperrt ⇒ Messungen gegen das echte Projekt
  nur im Workflow „Live“. Die Mac-Hooks in `.claude/settings.json` (graphify) gibt es dort nicht.

## Stand

- [x] Schritt 1: Schema + `ingest`
- [x] Schritt 2: ESPHome auf dem Atom Lite – läuft im WLAN und sendet an `ingest`; Knopf = sofort senden, LED = Status (siehe `firmware/README.md`); Updates per OTA an `plant-gateway.local`
- [x] Schritt 3: `summary` + Gieß-Logik (Lernen, Umtopfen, Gießen erkennen), Foto-Tagebuch + KI-Check (`analyze-photo`)
- [x] Schritt 4: Web-App – live auf https://smartplantcare-umber.vercel.app (Vercel-Projekt `smartplantcare`, Root `web`, Deploy bei Push auf `main`)
- [x] Schritt 5: ntfy – `notify` per pg_cron alle 15 Min., Topic und Ruhezeit in der Web-App (Einstellungen)
- [x] Schritt 6: Scriptable – Widget läuft auf dem iPhone (`node --test scriptable/test/`)
- [x] Schritt 7: Garmin – läuft auf der Forerunner 165 Music als private Beta-App im Connect IQ Store (USB-Sideload per OpenMTP klappt am Mac nicht; neue Versionen als `.iq` exportieren und dort hochladen, siehe `garmin/README.md`)

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.
