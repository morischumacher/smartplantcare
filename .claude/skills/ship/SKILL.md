---
name: ship
description: Prüft das ganze Projekt mit `make check`, committet und pusht auf einen Branch (nie auf main – main deployt Supabase und Vercel); Moritz merged per Pull Request. Nutzen, wenn ein Umsetzungsschritt fertig ist oder der Nutzer "ship", "commit", "push" oder "raus damit" sagt.
---

# Ship

Bringt den aktuellen Stand sicher auf einen Branch: `make check && git commit && git push` – hart verkettet. Nicht nachfragen, solange alles grün ist. **Nie auf `main` pushen**: ein Push auf `main` deployt sofort Migrationen, Edge Functions und die Web-App. Moritz merged per Pull Request.

## 1. Was hat sich geändert?

```bash
git status --short
git diff --stat HEAD
```

Nichts geändert → melden „Nichts zu shippen“ und aufhören.

Prüfen, dass keine Secrets dabei sind (`.env`, `secrets.yaml`, Tokens, Keys im Diff). Wenn doch: nicht committen, Nutzer warnen.

## 2. Alles prüfen

```bash
make check
```

Prüft gitleaks, Leck-Scan, Backend, Scriptable, Firmware und Web (Lint, Typen, Unit, Build) – hart verkettet. `garmin/` hat keine automatischen Tests: im Commit erwähnen, dass eine neue `.iq` hochgeladen werden muss (siehe `garmin/README.md`).

**Rot?** Fehler beheben und erneut prüfen. Wenn der Fehler nicht offensichtlich zur aktuellen Änderung gehört: stoppen, nichts committen, dem Nutzer den Fehler zeigen.

## 3. Extra-Checks

- Neue Datei in `backend/supabase/migrations/`? Sicherstellen, dass keine bereits deployte Migration verändert wurde (`git diff --name-status HEAD -- backend/supabase/migrations/` darf nur `A` zeigen). Sonst stoppen.
- Geänderte Edge Function oder Web-App: Nach dem Merge auf `main` wird automatisch deployt – im Abschluss erwähnen.

## 4. Committen

- Nur die zur Aufgabe gehörenden Dateien stagen (`git add <pfade>`), nicht blind `git add -A`.
- Commit-Nachricht auf Englisch im Stil der bisherigen Commits: kurze Betreffzeile (Was für den Nutzer anders ist), Leerzeile, Stichpunkte mit Details.
- Mit der Attributionszeile abschließen, die in der Session vorgegeben ist.

## 5. Pushen

Auf `main`? Erst einen Branch anlegen (`git switch -c <thema>`). Dann:

```bash
git push -u origin HEAD
```

Danach den CI-Lauf prüfen und anbieten, einen Pull Request zu öffnen. Push abgelehnt (Remote ist weiter): `git pull --rebase`, `make check` erneut, dann pushen. Bei Konflikten stoppen und melden.

## 6. Abschluss

Eine kurze Meldung auf Deutsch: was getestet wurde (grün), Commit-Betreff, gepusht ja/nein, was nach dem Merge deployt wird, und ob der Nutzer noch etwas tun muss (z. B. Garmin-Upload, Firmware per OTA flashen).
