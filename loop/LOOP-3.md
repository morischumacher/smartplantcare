# Loop 3 – Gefährliche Fehler beheben (im heutigen Aussehen)

Vor dem Umbau der Oberfläche. Art: software. Freigabe Moritz: 2026-12-29. Fortschritt: `PROGRESS-3.md`.

## Ziel

Keine Anzeige und keine Menge der App führt dazu, dass eine Pflanze falsch gegossen oder ein Problem übersehen wird.

## Definition of Done

- [x] D1 Zu nass (3 Tage über dem Maximum) heißt nirgends „Alles gut“, auch nicht auf Widget und Uhr; keine Menge vorgegeben.
- [x] D2 Nach einem eingetragenen Gießen fordert die App 24 Stunden lang kein zweites. Danach ohne Anstieg: erst Finger, keine Menge.
- [x] D3 Kommt am Sensor kaum etwas an, steigt der nächste Vorschlag nie über die letzte Menge.
- [x] D4 Ein Sensor, der 6 Stunden schweigt, wird auf Widget, Uhr und App gemeldet; eine Pflanze ohne Sensor nicht.
- [x] D5 Zu kalt / zu warm steht in der App, an Raum und Pflanze, ohne zusätzliche Push-Nachrichten.
- [x] D6 Die Zahl im Widget sagt dasselbe wie die Überschrift.
- [x] D7 Eintragen: Zeile bleibt stehen, „Rückgängig“; ohne Netz gemerkt und später genau einmal gesendet; keine festen 250 ml.
- [x] D8 Gießtag: heute zu trocken heißt „heute“, nicht „zwischendurch“; gegossen oder noch voll heißt fertig.
- [x] D9 `make check` grün, auch Integration und E2E in der CI; unabhängige Prüfung ohne offene Blocker.
- [x] D10 Moritz hat gemergt (2026-12-29). Das Widget-Skript ersetzt er nicht mehr: Widget und Uhr werden nach Loop 4 neu gebaut.

## Grenzen

Keine Migration, keine Änderung an gespeicherten Daten, kein neues Aussehen. Alte Clients müssen weiter funktionieren:
`status` behält seine vier Werte, Neues steht in eigenen Feldern (`problem`, `last_reading_at`).
Nicht hier: Verlauf hängt am Sensor statt an der Pflanze (braucht eine Migration), Urlaubsliste, Uhr-Code.
