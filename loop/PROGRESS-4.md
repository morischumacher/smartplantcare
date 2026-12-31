# Progress 4 – Umbau der Oberfläche

## Etappe 1: Navigation und Heute

| Datum | Was | Ergebnis |
|---|---|---|
| 2026-12-29 | Navigation (`nav.tsx`, `.pc-tabs`): Heute, Zuhause, Mehr; Sprache und Pflanzenarten unter Mehr | neue Seite `/rooms`, alle alten Adressen bleiben |
| 2026-12-29 | Heute (`today.tsx`, Logik `lib/today.ts`, Blatt `amount-sheet.tsx`) ersetzt `due-list.tsx` | Runde nach Räumen, ein Hauptknopf, Rückgängig, Mitnehmen, „Kurz ansehen“, Reichweite |
| 2026-12-29 | Mengen in 50-ml-Schritten (`pourable` in `_shared/schedule.ts`) | App, Widget und Uhr nennen dieselbe Menge; keine Änderung an den Feldern |
| 2026-12-29 | CI, erster Lauf | 1 von 257 rot: am Laptop rückte die Liste, als die Überschrift zweizeilig wurde → feste Höhe |
| 2026-12-29 | Unabhängige Prüfung | 6 Blocker, 9 Sollte: Doppeltipp durch das Blatt hindurch, Sensor 3–6 Std. still = Pflanze weg, Einträge nach Neuladen vergessen, „Alle“ und App zu, Rückgängig beim Senden, „Stimmt“ ohne Rückgängig → behoben, seine Testfälle grün. Nachprüfung: kein Blocker, 2 Sollte (abgelehnter Eintrag nach „Verwerfen“ und nach Neuladen) → behoben |

## Etappe 2: Pflanze

| Datum | Was | Ergebnis |
|---|---|---|
| 2026-12-31 | Migration `plant_history`: `sensor_assignments`, `dismissed_waterings`, `plant_history()` | in Postgres 16 mit Fake-Daten geprüft; nur Neues, keine Messwerte berührt |
| 2026-12-31 | Diagnose (`_shared/diagnosis.ts`), Pflanzenseite (`plant-view.tsx`, `strip.tsx`), gemeinsamer Kern mit Heute (`entries.ts`, `detected.tsx`) | ersetzt `watering.tsx`, 7/30-Tage-Umschalter, alte Fotoliste |
| 2026-12-31 | Unabhängige Prüfung | 1 Blocker (Tauchbad bei feuchter Erde), 2 Sollte (Ändern ohne Netz, Schädlinge hinter „zu dunkel“), 7 Kann → behoben bis auf: das Zeitfeld nutzt die Zeit des Geräts, die Liste Wien |

## Entscheidungen

- Ein Eintrag im Browser überbrückt nur die Zeit, bis der Server ihn kennt (`seen`). Danach gilt der Server, sonst
  bliebe eine Pflanze nach dem Löschen auf ihrer Seite als „eingetragen“ stehen.
- Nach einem Tipp, der etwas verschiebt, ruhen Eintragen und Rückgängig 0,8 s. „Rückgängig“ steht nie dort, wo der
  Hauptknopf war.
- Alle Einträge einer Runde stehen zuerst im Ausgangsspeicher, dann wird gesendet; jeder wird vorher neu gelesen.
- „Zu dunkel“ ist keine Aufgabe für heute (gilt monatelang) und steht nur bei der Pflanze und unter Zuhause.
- „War kein Gießen“ und die Gießkanne brauchen neue Spalten und kommen mit Etappe 2 und 3.
