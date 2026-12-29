# Fortschritt Loop 3

| Datum | Schritt | Ergebnis |
|---|---|---|
| 2026-12-29 | Rechenkern | D2, D3, D8 in `watering.ts` und `schedule.ts`. **Bewusst geänderter Test:** „three hours later the sensor counts again“ verlangte das zweite Gießen, jetzt 24 Std. Ruhe. Im Topfgrößen-Test ein plausibler Anstieg statt eines, der jetzt als „kaum angekommen“ gilt |
| 2026-12-29 | Übersicht | `problem.ts` neu. In der Kurzansicht stehen zu nass und stumm als Meldung des Raums: Widget und Uhr zeigen sie ohne Update. Gateway aus ⇒ keine Einzelmeldungen |
| 2026-12-29 | Web-App | Liste „Bitte anschauen“, `DueList` mit Rückgängig, `outbox.ts` für Einträge ohne Netz (Server erkennt Doppeltes an Pflanze + Zeitpunkt) |
| 2026-12-29 | Durchgespielt | Mit erfundenen Daten bei 390 px. Gefunden und behoben: „Rückgängig“ nach dem Nachsenden löschte nichts; der Netz-Hinweis schob die Liste weg. Kein Überlauf bei 320/390/1280 |
