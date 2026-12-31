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

- [x] E1 Unten am Handy drei Bereiche in Daumennähe, am Laptop links. Jede bisherige Seite ist weiter erreichbar.
- [x] E2 Heute beginnt mit einem Satz: wie viele gießen, wen nicht. „Alles versorgt“ steht nur da, wenn nichts offen ist.
- [x] E3 Zu nass steht vor der Runde. Die Runde ist nach Räumen geordnet.
- [x] E4 Ein Tipp trägt alle geplanten ein, einzeln geht auch, Menge änderbar. Rückgängig je Pflanze und für die letzte Eintragung.
- [x] E5 Nach einem Tipp rückt nichts nach; ein zweiter oder dritter Tipp trägt nichts Falsches ein und macht nichts rückgängig.
- [x] E6 Bald fällige Pflanzen lassen sich mitnehmen. Ohne Menge und bei „kaum angekommen“ gibt es keine Ein-Tipp-Menge.
- [x] E7 „Kurz ansehen“: stummer Sensor, zu kalt oder warm, Raumluft, erkanntes Gießen, je mit Grund und Schritt.
- [x] E8 „Als Nächstes“ zeigt je Pflanze, wie lange das Wasser reicht, und den nächsten Gießtag.
- [x] E9 Deutsch und Englisch, hell und dunkel, 320 bis 1440 px ohne Überlauf, axe 0 Verstöße, `make check` und CI grün.
- [x] E10 Unabhängige Prüfung ohne offene Blocker.

## Definition of Done, Etappe 2

- [x] P1 Der Verlauf gehört zur Pflanze: Zieht ein Sensor um, behält jede Pflanze ihre Zeit. Die Migration legt nur Neues an.
- [x] P2 Oben steht, was zu tun ist (gießen mit Menge, nicht gießen, nichts, erst prüfen, weiß ich nicht). Die Feuchte ist ein Wort mit Lage in ihrem Bereich, die Zahl steht klein daneben.
- [x] P3 „Was hat sie?“ nennt höchstens eine Ursache, einen Schritt und einen Tag, und nur, wenn etwas ist.
- [x] P4 Verlauf seit Oktober oder April und über ein Jahr, mit Fotos und Gießgängen; Textfassung je Woche.
- [x] P5 Jeder Eintrag lässt sich ändern (Menge, Zeitpunkt, lief raus) und löschen. „War kein Gießen“ fragt nicht wieder und ist zurücknehmbar.
- [x] P6 Mehrfach-Tipp trägt nichts doppelt ein, nichts rutscht.
- [x] P7 Alles andere liegt zugeklappt unter „Mehr über sie“; keine Funktion ist verloren (bewusst weg: 30-Tage-Ansicht für Temperatur und Licht, ersetzt durch den langen Verlauf der Feuchte).
- [x] P8 Deutsch und Englisch, hell und dunkel, 320 bis 1440 px, axe 0 Verstöße, `make check` und CI grün.
- [x] P9 Unabhängige Prüfung ohne offene Blocker. Widget und Uhr bekommen dieselben Felder wie bisher.

## Definition of Done, Etappe 3

- [ ] Z1 Zuhause zeigt je Raum zuerst den Grundriss: Pflanzen mit Bild, Name und Zustand, Fenster und Heizung. Kein Name überdeckt einen anderen; passt es nicht, stehen Nummern im Plan und die Namen darunter.
- [ ] Z2 Je Raum das Klima und höchstens ein Rat. „Näher ans Fenster“ zeigt nie auf die Heizung. 31 % Luft beim Heizen ist kein Alarm, auf Heute nicht und auf Zuhause nicht.
- [ ] Z3 Raum ohne Plan: Pflanzen auf einem Brett, dazu „Grundriss anlegen“. Plan, Name, Hygrometer und Löschen liegen auf einer Seite je Raum; „Einstellungen, Räume“ entfällt.
- [ ] Z4 Neue Pflanze: Foto, Name, Durchmesser, Raum, freier Sensor; alles andere zugeklappt.
- [ ] Z5 Archivieren ist sofort zurücknehmbar, samt Sensor. Das Archiv steht am Ende von Zuhause.
- [ ] Z6 Mehr: Abreise, Sensoren, Meine Kanne oben, Seltenes darunter, jede Zeile mit ihrem Stand. Sensoren: stumme zuerst.
- [ ] Z7 Kanne freiwillig: ohne Größe überall nur ml, mit Größe zusätzlich Anteile der Kanne auf Heute. Migration nur eine neue, leere Spalte; die App läuft auch, solange die Spalte fehlt.
- [ ] Z8 Alte Adressen leiten um, keine Funktion ist verloren (bewusst weg: Spartipps bei den KI-Kosten).
- [ ] Z9 Deutsch und Englisch, hell und dunkel, 320 bis 1440 px, axe 0 Verstöße, `make check` und CI grün.
- [ ] Z10 Unabhängige Prüfung ohne offene Blocker. Widget und Uhr bekommen dieselben Felder wie bisher.

## Grenzen

Keine Migration in Etappe 1. Feste Gießtage bleiben. Aussehen nur aus `--m-…`. Nur erfundene Daten.
