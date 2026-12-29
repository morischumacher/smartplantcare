# Fortschritt Loop 3

| Datum | Schritt | Ergebnis |
|---|---|---|
| 2026-12-29 | Rechenkern | D2, D3, D8 in `watering.ts` und `schedule.ts`. **Bewusst geänderter Test:** „three hours later the sensor counts again“ verlangte das zweite Gießen, jetzt 24 Std. Ruhe. Im Topfgrößen-Test ein plausibler Anstieg statt eines, der jetzt als „kaum angekommen“ gilt |
| 2026-12-29 | Übersicht | `problem.ts` neu. In der Kurzansicht stehen zu nass und stumm als Meldung des Raums: Widget und Uhr zeigen sie ohne Update. Gateway aus ⇒ keine Einzelmeldungen |
| 2026-12-29 | Web-App | Liste „Bitte anschauen“, `DueList` mit Rückgängig, `outbox.ts` für Einträge ohne Netz (Server erkennt Doppeltes an Pflanze + Zeitpunkt) |
| 2026-12-29 | Durchgespielt | Mit erfundenen Daten bei 390 px. Gefunden und behoben: „Rückgängig“ nach dem Nachsenden löschte nichts; der Netz-Hinweis schob die Liste weg. Kein Überlauf bei 320/390/1280 |
| 2026-12-29 | Unabhängige Prüfung | 3 Blocker, 7 „soll“, 4 Kleinigkeiten. Alte Fehler weg, aber die neue Mengen-Bremse schuf zwei neue: ein kleiner Schluck drückte die nächste Menge fast auf null, eine viel zu klein geschätzte Topfgröße verhinderte jedes Lernen |
| 2026-12-29 | Behoben | Schwacher Anstieg zählt erst ab 8 erwarteten Punkten; drei schwache, einige Anstiege gelten als Wahrheit, Menge wächst dann schrittweise. Offene Seite zeigt Erledigtes höchstens 24 Std. Erst merken, dann senden; „Rückgängig“ löscht auch, wenn nur die Antwort verloren ging; ein Sender für alle Fenster |
| 2026-12-29 | Simulation 10 Wochen | Richtig geschätzte Töpfe wie vorher. Sensor sieht nur 15 % des Anstiegs: 7 statt 64 Gießgänge |
| 2026-12-29 | Bewusst offen | Uhr meldet Pflanzen ohne Raum nicht (Räume sind dort die Zeilen) und je Raum nur den ersten Hinweis: kommt mit der neuen Uhr-Version. Altes Widget-Skript zählt Hinweise mit, bis es ersetzt ist |
| 2026-12-29 | CI | Grün samt Integration und E2E auf `42ffb28`. Die 3 Blocker sind behoben und selbst nachgeprüft (Simulation, Labor, neue Tests), vom Prüfer nicht erneut gelesen |
