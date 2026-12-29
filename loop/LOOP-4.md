# Loop 4 – Umbau der Oberfläche, „die ruhige Liste“

Freigabe Moritz: 2026-12-29. Art: software. Fortschritt: `PROGRESS-4.md`. Vier Etappen, je ein Pull Request.

## Ziel

Die App ist eine Gießrunde: öffnen, abhaken, zu. Drei Bereiche: **Heute**, **Zuhause**, **Mehr**.

## Etappen

1. **Navigation und Heute** (ohne Migration)
2. **Pflanze**: Verlauf gehört zur Pflanze statt zum Sensor (Migration), langer Verlauf, „Was hat sie?“, Eintrag ändern, „War kein Gießen“
3. **Zuhause und Mehr**: Räume mit Grundriss zuerst, Gießkanne (freiwillig, ohne Größe nur ml)
4. **Abreise**: Gießliste für die Vertretung mit richtigen Mengen und Tagen

Danach eigene Schleife: Widget und Uhr neu. Bis dahin müssen die heutigen Clients weiter funktionieren.

## Definition of Done, Etappe 1

- [ ] E1 Unten am Handy drei Bereiche in Daumennähe, am Laptop links. Jede bisherige Seite ist weiter erreichbar.
- [ ] E2 Heute beginnt mit einem Satz: wie viele gießen, wen nicht. „Alles versorgt“ steht nur da, wenn nichts offen ist.
- [ ] E3 Zu nass steht vor der Runde. Die Runde ist nach Räumen geordnet.
- [ ] E4 Ein Tipp trägt alle geplanten ein, einzeln geht auch, Menge änderbar. Rückgängig je Pflanze und für die letzte Eintragung.
- [ ] E5 Nach einem Tipp rückt nichts nach; ein zweiter oder dritter Tipp trägt nichts Falsches ein und macht nichts rückgängig.
- [ ] E6 Bald fällige Pflanzen lassen sich mitnehmen. Ohne Menge und bei „kaum angekommen“ gibt es keine Ein-Tipp-Menge.
- [ ] E7 „Kurz ansehen“: stummer Sensor, zu kalt oder warm, Raumluft, erkanntes Gießen, je mit Grund und Schritt.
- [ ] E8 „Als Nächstes“ zeigt je Pflanze, wie lange das Wasser reicht, und den nächsten Gießtag.
- [ ] E9 Deutsch und Englisch, hell und dunkel, 320 bis 1440 px ohne Überlauf, axe 0 Verstöße, `make check` und CI grün.
- [ ] E10 Unabhängige Prüfung ohne offene Blocker.

## Grenzen

Keine Migration in Etappe 1. Feste Gießtage bleiben. Aussehen nur aus `--m-…`. Nur erfundene Daten.
