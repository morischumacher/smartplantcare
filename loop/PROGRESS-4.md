# Progress 4 – Umbau der Oberfläche

## Etappe 1: Navigation und Heute

| Datum | Was | Ergebnis |
|---|---|---|
| 2026-12-29 | Navigation (`nav.tsx`, `.pc-tabs`): Heute, Zuhause, Mehr; Sprache und Pflanzenarten unter Mehr | neue Seite `/rooms`, alle alten Adressen bleiben |
| 2026-12-29 | Heute (`today.tsx`, Logik `lib/today.ts`, Blatt `amount-sheet.tsx`) ersetzt `due-list.tsx` | Runde nach Räumen, ein Hauptknopf, Rückgängig, Mitnehmen, „Kurz ansehen“, Reichweite |
| 2026-12-29 | Mengen in 50-ml-Schritten (`pourable` in `_shared/schedule.ts`) | App, Widget und Uhr nennen dieselbe Menge; keine Änderung an den Feldern |

## Entscheidungen

- Ein Eintrag im Browser überbrückt nur die Zeit, bis der Server ihn kennt (`seen`). Danach gilt der Server, sonst
  bliebe eine Pflanze nach dem Löschen auf ihrer Seite als „eingetragen“ stehen.
- Nach einem Tipp ruht der Knopf, der an derselben Stelle erscheint, 0,8 s – in beide Richtungen.
- „War kein Gießen“ und die Gießkanne brauchen neue Spalten und kommen mit Etappe 2 und 3.
