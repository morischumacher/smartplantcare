# Loop 1 – Plant Care auf Mo’s Standard und unter plantcare.momacher.com

Diese Datei steuert die Schleife. Jede Iteration beginnt damit, diese Datei und `loop/PROGRESS-1.md` zu lesen –
nicht das Chat-Gedächtnis. Methode: Skill `loop-engineering` (v14). Spec im Tandem: Moritz hat ZIEL und PRÜFSIGNAL
am 2026-12-10 mit „Voreinstellungen passen alle“ bestätigt.

## Schleifenart
software – `references/arten/software.md` gelesen: ja

## Ziel
Plant Care erreicht in Backend und Frontend die Qualität von Finances, nutzt die Ladeanimation L2 überall
einheitlich, ist auf Mo’s Standard (M1–M16), spricht Deutsch und Englisch und läuft unter
`plantcare.momacher.com`.

## Eingabe
- Dieses Repo ab Commit `9e05d0f`; `CLAUDE.md`, `PLAN.md`; Fake-Daten `backend/supabase/demo/demo.sql`.
- Mo’s Standard M1–M16 und Vorlagen (CLAUDE.md, ci.yml, gitleaks), gemeinsames Design `vendor/mos-design/` – als
  Kopie aus dem Homebase-Repo (keine Laufzeit-Verbindung).
- Ausgangsmessung (2026-12-10, Node 22.23): Backend 80/80, Scriptable 11/11, Web 7/7, Firmware grün, ESLint 0,
  `tsc` grün nach `next typegen`, `next build` grün mit Fake-Env, `npm audit` (web) 0 Befunde. Kein E2E, keine CI.
- Umgebung: Cloud-Sitzung; Vercel- und Supabase-Hosts sind gesperrt ⇒ Messungen gegen echte Adressen nur in
  GitHub Actions. Docker und g++ vorhanden, Deno und Garmin-SDK nicht.
- Einstufung: **nicht sensibel** (entschieden). Ein Konto (Moritz). Fotos zeigen nur Pflanzen.

## Definition of Done (Prüfsignal)
Jeder Punkt wird in PROGRESS abgehakt – mit Beleg. Jede neue Prüfung war einmal rot (Gegenprobe).
- [ ] P0 Arbeit nur auf Branch `claude/homebase-aufnahme`, nie Push auf `main` (Auto-Deploy von Vercel und
      Supabase); Skill `/ship` auf Branch + Pull Request umgestellt.
- [ ] P1 M13: `npm audit` je Paket ohne hohe Befunde; Lockfiles vollständig; Deno-Importe exakt gepinnt.
- [ ] P2 M2: `make check` im Wurzelverzeichnis, hart verkettet über web, backend, scriptable, firmware; Garmin
      „gilt nicht“ (kein SDK in CI) mit Begründung in CLAUDE.md; Gegenprobe je Stufe.
- [ ] P3 M3: CI mit demselben Befehl, Werkzeuge gepinnt, `permissions: contents: read`, grün nach jedem Push;
      Branch-Schutz auf `main` als Checkliste für Moritz.
- [ ] P4 M4/M5: gitleaks gepinnt + Pre-Commit-Hook; eigener Leck-Scan (Read-Token, Ingest-Secret, Service-/Secret-
      Key); Gegenprobe mit Fake-Schlüssel.
- [ ] P5 M6: Logger mit Feld-Allowlist in allen Edge Functions; Test mit eingebautem Leck.
- [ ] P6 M10 L-6: Signups gehostet aus (Beleg aus CI: `GET /auth/v1/settings` → `disable_signup: true`), lokal aus;
      Test „signUp mit anon-Key scheitert“.
- [ ] P7 M10 L-3a/L-5/L-7: Cookie-Attribut-Test (host-only, Secure); Origin-Prüfung bei Änderungen; Rate-Limit/Sperre.
- [ ] P8 M14: ohne Sitzung ⇒ `/login` bzw. 401 für jede Route, Server Action und jeden API-Weg (Test).
- [ ] P9 M1/M11/M12: CLAUDE.md mit Leitplanken nach Vorlage, AGENTS.md verweist; Loop-Dateien.
- [ ] P10 Header: CSP ohne `unsafe-*`, HSTS, COOP, CORP – Test je Header.
- [ ] P11 M7: E2E gegen den gebauten Server mit lokalem Supabase + Fake-Daten; axe 0 Verstöße in 390×844 und
      1280×800, hell und dunkel; kein seitliches Scrollen mit Ersatzschrift.
- [ ] P12 M8: `vendor/mos-design/` + Lock + `check:design`; `check:contrast` über die eigenen Paare; Blatt-Zeichen als
      App-Icon.
- [ ] P13 M16: Lader L2 „Wachsen“ über **eine** Komponente überall, wo geladen wird; Prüfung „kein anderer Lader“.
- [ ] P14 M9: Web-App EN + DE vollständig, `check:messages`; Push, Widget und Garmin bleiben Deutsch (Begründung in
      CLAUDE.md).
- [ ] P15 M16: Checkliste `frontend.md` bestätigt; Bildmatrix (hell/dunkel, Handy/Laptop, leer/Fehler/lädt) als
      Skript; UI-Prüfer max. 3 Runden, Befunde nach Schwere, 0 Blocker; Abnahme Moritz am iPhone.
- [ ] P16 M15: `plantcare.momacher.com` live (Checkliste Moritz: Domain im Vercel-Projekt, DNS-Eintrag);
      `*.vercel.app` → 308 mit Pfad + Query; Prüfung von außen täglich grün.
- [ ] P17 Datenschutz: Abschnitt Plant Care auf `momacher.com/privacy` (Empfänger: Supabase, Vercel, Anthropic, ntfy,
      Wikimedia); Fuß der App verlinkt Impressum und Datenschutz – hinter Schalter, umgelegt nach grüner Live-Prüfung.
- [ ] P18 Konten auf Passkeys: Checkliste für Moritz (Supabase, Vercel, GitHub, Anthropic, ntfy; zweiter Faktor in
      Apple Passwörter, nie 1Password).
- [ ] P20 **Vor 2026-12-31:** Edge Functions von `SUPABASE_SERVICE_ROLE_KEY` auf den neuen Secret Key
      (`SUPABASE_SECRET_KEYS`) umstellen – laut Supabase-Doku laufen die alten Schlüssel Ende 2026 aus; Test, dass
      kein Code mehr die alten Variablen liest. Abschalten der alten Schlüssel = Checkliste Moritz.
- [ ] P21 Mo’s Standard F39 – aktuelle Daten ohne Handgriff (Wunsch Moritz, 2026-12-10): neue Messwerte erscheinen von selbst (Realtime auf
      neue Messungen, sonst Abruf beim Zurückkehren in die App) **und** Ziehen nach unten lädt neu (die App läuft als
      PWA `standalone`, dort fehlt das Ziehen des Browsers); E2E je Weg, Lader L2 beim Neuladen.
- [ ] P19 Frische Prüfer: Code-Prüfer (+ UI-Prüfer) max. 3 Runden, 0 Blocker.

## Grenzen
- Nie auf `main` pushen, nie mergen; Moritz merged per Pull Request. Pull Requests nur je Etappe.
- Keine echten Daten ansehen; keine Migration und kein Deploy gegen das gehostete Projekt; nichts löschen.
- Keine Klicks bei Anbietern (Vercel, Supabase, GitHub-Einstellungen, DNS, Käufe) – nur Checklisten für Moritz.
- Das Repo ist öffentlich: keine internen Details anderer Apps, keine Secrets, keine echten Messwerte.
- Firmware, Garmin, Scriptable nur so weit anfassen, wie Prüfbefehl und Leitplanken es brauchen.
- Neue Abhängigkeiten nur mit Begründung in PROGRESS.

## Abbruch
- Fertig, wenn alle Punkte abgehakt sind; Prüfer max. 3 Runden je Art.
- Wochenkontingent ≥ 85 % ⇒ anhalten, Stand und nächster Schritt in PROGRESS („Angehalten: Wochenkontingent 85 %“).
- Fragen mit Voreinstellung in PROGRESS sammeln; Kauf/DNS/Hosting nur nach Moritz.

## Offene Fragen (vorher geklärt, 2026-12-10: alle Voreinstellungen bestätigt)
| Frage | Entscheidung |
|---|---|
| Eigene Domain für Plant Care? | keine, nur `*.vercel.app` |
| Eine Schleife oder zwei Teile? | eine |
| Englisch für Push/Widget/Garmin? | nein, nur die Web-App wird zweisprachig |
| Weitere Nutzer? | nein, ein Konto |
| Personen auf Fotos? | nein ⇒ nicht sensibel |
| Pull Requests im App-Repo? | ja, je Etappe; Moritz merged |

## Ablauf je Iteration
1. LOOP + PROGRESS lesen; Wochenkontingent prüfen.
2. Nächsten offenen DoD-Punkt wählen (Reihenfolge P0 → P19 nach Risiko).
3. Bearbeiten, Test zuerst.
4. Gegen das Kriterium prüfen, Gegenprobe; abhaken oder Grund notieren.
5. `make check && git commit && git push` – hart verkettet; danach CI per API prüfen.
