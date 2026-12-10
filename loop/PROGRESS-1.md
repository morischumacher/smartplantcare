# Progress Loop 1

## Stand
| Punkt | Status | Beleg |
|---|---|---|
| P0 Branch statt `main` | ✓ | Branch `claude/homebase-aufnahme`; `/ship` und CLAUDE.md „Arbeitsweise“ auf Branch + PR |
| P1 Abhängigkeiten | ~ | web: `npm audit` 0; Deno-Importe noch nicht exakt gepinnt |
| P2 Prüfbefehl | ~ | `make check` grün; Gegenprobe je Stufe rot (I2); Format-Stufe fehlt noch |
| P3 CI | ~ | `.github/workflows/ci.yml`; CI-Lauf siehe I2; Branch-Schutz = Checkliste Moritz |
| P4 Secrets/Leck-Scan | ✓ | gitleaks 8.24.2 (SHA-256) + `.githooks/pre-commit`; `tools/check-leaks.mjs` + 8 Tests; Gegenproben I2 |
| P5–P19 | offen | – |

## Fragen an Moritz (mit Voreinstellung)
| # | Frage | Voreinstellung |
|---|---|---|
| – | (alle Startfragen am 2026-12-10 mit Voreinstellung bestätigt) | – |

## Neue Abhängigkeiten
| Paket | Grund |
|---|---|

## Iterationslog
### I1 (2026-12-10) – Spec, Ausgangsmessung
- Spec angelegt; Ausgangsmessung siehe LOOP „Eingabe“. Befunde: `node --test supabase/functions/` scheitert unter
  Node 22 (Verzeichnis statt Glob) ⇒ im Prüfbefehl Glob verwenden; `tsc` braucht vorher `next typegen`;
  Deno-Importe nur auf Major gepinnt (`npm:@supabase/supabase-js@2`, `npm:@anthropic-ai/sdk@1`) ⇒ P1.

### I2 (2026-12-10) – Prüfbefehl, CI, gitleaks, Leck-Scan, `/ship`
- `make check` (gitleaks → Leck-Scan → Backend → Scriptable → Firmware → Web: ESLint 0 Warnungen, `next typegen` +
  `tsc`, Unit, Build mit Fake-Env). Garmin gilt nicht (kein SDK in CI).
- Gegenprobe je Stufe, jeweils rot aus dem richtigen Grund: gitleaks (Fake-GitHub-Token, 2 Funde), Leck-Scan
  (Fake-`sb_secret_`), Backend und Scriptable (rot-Test), Web `tsc` (TS2322), Web ESLint (`no-unused-vars`),
  Firmware (Exit-Code 1). Ein eigener Test war zuerst rot aus falschem Grund (Pfad `secrets.yaml` ist selbst
  verboten) – Testpfad korrigiert.
- Keine neue Abhängigkeit (gitleaks als gepinntes Binary, nicht als Paket).
