# Progress Loop 1

## Stand
| Punkt | Status | Beleg |
|---|---|---|
| P0 Branch statt `main` | ~ | Branch `claude/homebase-aufnahme`; `/ship` noch nicht umgestellt |
| P1–P19 | offen | – |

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
