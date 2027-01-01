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

## Etappe 3: Zuhause und Mehr

| Datum | Was | Ergebnis |
|---|---|---|
| 2026-12-31 | Zuhause (`app/rooms`, `room-plan.tsx`, Logik `lib/home.ts`) | Plan mit Bildern und Namen, Klima, ein Rat je Raum; ersetzt `plant-card.tsx`, `room-plants.tsx`, „Einstellungen, Räume“ |
| 2026-12-31 | Migration `can_size`: Spalte `care_settings.can_ml` | leer, in Postgres 16 geprüft; `lib/can.ts` rechnet die Anteile |
| 2026-12-31 | Mehr, Sensoren, Konto, Neue Pflanze | Zeilen mit Stand; stumme zuerst; Foto, Name, Topf, Raum, Sensor, Rest zugeklappt |
| 2026-12-31 | Eigene Prüfung | Der Grundriss lag über der Leiste unten (der Name für den Seitenübergang bildet eine eigene Ebene) → Rang gesetzt, E2E-Test tastet die Leiste beim Scrollen ab |
| 2026-12-31 | Unabhängige Prüfung (`db5f287`): 1 Blocker, 3 Sollte, 8 Kann | behoben: Kannen-Anteil nur, wenn er höchstens 15 % neben den ml liegt (Test über alle Größen); kein Pfeil durch Wände; „Besser“ nennt den mildesten passenden Raum, nie einen über 28 °C; freie stumme Sensoren gelten nicht als sendend; Archivieren ohne Netz meldet sich; Rückgängig auch direkt nach dem Einstecken |
| 2026-12-31 | Offen gelassen (Kann) | sehr volle kleine Räume (Nummern berühren sich selten), Schrift ab 24 px im Plan, kein Hinweis, wenn der Sensor beim Rückgängig schon woanders steckt |

## Etappe 4: Abreise

| Datum | Was | Ergebnis |
|---|---|---|
| 2027-01-01 | Rechnung `web/src/lib/trip.ts` (ersetzt `sitter.ts`) | Besuchstage, Mengen, „nicht gießen“; stimmt mit der von Hand gerechneten Tabelle überein; 1.500 Zufalls-Haushalte durchgespielt |
| 2027-01-01 | Seite `settings/vacation`, `trip-planner.tsx`, Text `trip-text.ts` | Plan ohne Speichern; eintragen, ändern, löschen mit Rückgängig; Liste teilen oder kopieren; Hinweis auf Heute ab drei Tage vorher |
| 2027-01-01 | Unabhängige Prüfung | 3 Blocker, behoben: kleine Obergrenze (Pflanze vertrocknete ohne Hinweis), laufende Reise (was jetzt trocken ist, fehlte in der Liste), Winterruhe auf langen Reisen (nie gegossen). Dazu S1–S6 und die meisten Kleinigkeiten; die Notiz ist wieder da |
| 2027-01-01 | Nachprüfung | kein Blocker offen; zwei kleine Funde behoben (empfindliche Pflanze heute trocken, neu planen nach dem Löschen) |
| 2027-01-01 | Zufallstest geschärft | 3.000 Haushalte mit kleinen Obergrenzen, Sättigung, Winterruhe, bis 90 Tage; vor der Korrektur rot |

## Entscheidungen

- Besuche höchstens eine Woche auseinander; ein oder zwei Besuche gleichmäßig verteilt, ab drei immer derselbe Wochentag.
  Trocknet eine Pflanze schneller (Sommer), kürzer. Pflanzen, die keine drei Tage schaffen, bestimmen den Takt nicht.
- Vor der Abreise werden alle aufgefüllt, wenn das einen Besuch spart.

- 25 % Luftfeuchte und mehr beim Heizen (Oktober bis April) ist kein Alarm in der App. Widget und Uhr behalten ihre
  Meldung, bis sie neu gebaut werden.

- Ein Eintrag im Browser überbrückt nur die Zeit, bis der Server ihn kennt (`seen`). Danach gilt der Server, sonst
  bliebe eine Pflanze nach dem Löschen auf ihrer Seite als „eingetragen“ stehen.
- Nach einem Tipp, der etwas verschiebt, ruhen Eintragen und Rückgängig 0,8 s. „Rückgängig“ steht nie dort, wo der
  Hauptknopf war.
- Alle Einträge einer Runde stehen zuerst im Ausgangsspeicher, dann wird gesendet; jeder wird vorher neu gelesen.
- „Zu dunkel“ ist keine Aufgabe für heute (gilt monatelang) und steht nur bei der Pflanze und unter Zuhause.
- „War kein Gießen“ und die Gießkanne brauchen neue Spalten und kommen mit Etappe 2 und 3.
