# Progress Loop 1

## Stand
| Punkt | Status | Beleg |
|---|---|---|
| P0 Branch statt `main` | ✓ | Branch `claude/homebase-aufnahme`; `/ship` und CLAUDE.md „Arbeitsweise“ auf Branch + PR |
| P1 Abhängigkeiten | ✓ | web: `npm audit` 0 (CI-Schritt `--audit-level=high`), Lockfile; Deno-Importe exakt (`tools/deno-pins.test.mjs`, rot vor dem Pin) |
| P2 Prüfbefehl | ~ | `make check` grün; Gegenprobe je Stufe rot (I2); Format-Stufe fehlt noch |
| P3 CI | ✓ | `.github/workflows/ci.yml`, grün nach jedem Push; Ruleset auf `main` aktiv (API 2026-12-10: keine Löschung, kein Force-Push, Pull Request, Pflicht-Check `check`) |
| P4 Secrets/Leck-Scan | ✓ | gitleaks 8.24.2 (SHA-256) + `.githooks/pre-commit`; `tools/check-leaks.mjs` + 8 Tests; Gegenproben I2 |
| P5 Logs (M6) | ✓ | `_shared/log.ts` (Allowlist: fn, status, code, count, error_name) + 5 Tests; alle 12 Aufrufe umgestellt; Gegenprobe I5 |
| P6 Signups aus (L-6) | ✓ | lokal aus + Test in CI (Gegenprobe rot, I3); gehostet gemessen: Workflow „Live“ Lauf 48516380752 (2026-12-10) `disable_signup: true`, `anonymous_users: false` |
| P7 Cookies/Origin/Rate-Limit | ✓ | Cookie-Optionen zentral + Unit-Test; **E2E nach echter Anmeldung**: alle `sb-`-Cookies host-only, Secure, Lax, `/` (I16); Origin: Next prüft Server Actions selbst; Rate-Limit Supabase 30/5 Min je IP (*Auslegung* I11) |
| P8 ohne Anmeldung nichts (M14) | ✓ | `web/tests/server.int.test.mjs` (14 Seiten → `/login`, Action-POST umgeleitet); `requireUser()` in 36 Actions + `actions-auth.test.ts`; RLS-Test in `backend/tests`; Gegenproben I6 |
| P10 Header | ✓ | HSTS (2 Jahre), nosniff, COOP, CORP, Referrer-Policy, X-Frame-Options, Permissions-Policy + Tests; **CSP mit Nonce** je Aufruf (I13); E2E (I16): alle 15 Seiten angemeldet, beide Größen, 0 CSP-Verstöße |
| P9 Leitplanken/Agenten-Doku (M1/M11/M12) | ✓ | CLAUDE.md beginnt mit Leitplanken (Einstufung, L1–L6, Logs, Login, „gilt nicht“), Befehle/Umgebung aktualisiert; `AGENTS.md`; Test `tools/agent-docs.test.mjs` (alte CLAUDE.md: 11 Probleme) |
| P11 E2E + axe (M7) | ✓ | 122 E2E in der CI: 15 Seiten × handy/laptop angemeldet, CSP, Überlauf mit Ersatzschrift, Cookies; **axe 0 Verstöße in allen 60 Ansichten, Pflicht** (I19/I20, Gegenprobe Branch `claude/gegenprobe-axe`) |
| P12 Design (M8) | ~ | `web/vendor/mos-design/` (Kopie Homebase `d0eed84`) + `check-design` (Lock + unsichere Inhalte, 3 Tests); Tokens in `globals.css`, `data-mos-app`; Blatt-Zeichen als App-Icon/Apple-Icon/Kopfzeile/Login (`make-icon` prüft Gleichstand); Name „Plant Care“; Kontrast über axe (0 Verstöße) |
| P13 Lader L2 (M16/E1) | ✓ | `components/loader.tsx` (L2 aus `marks.js`, SMIL, `role="status"` + Text, still bei reduzierter Bewegung, erst nach 300 ms); ersetzt 16 Skelette und 2 pulsierende Texte; Test „kein anderer Lader“ (vorher 3 rot) |
| P21 F39 aktuelle Daten | ✓ | Realtime, Rückkehr, Ziehen (Web-App), Knopf; E2E `refresh.e2e.ts` grün (129/129 + 1 übersprungen); Gegenprobe rot (I23) |
| P14 Sprachen EN/DE (M9) | ✓ | Web-App komplett zweisprachig (I24–I36): Wörterbücher `src/lib/i18n/messages.ts` (gleiche Schlüssel und Platzhalter per Test), Sprache aus Cookie/Gerät/Englisch, Umschalter in der Kopfzeile; Wächter-Test: keine deutschen Texte außerhalb der Wörterbücher (`PENDING` leer). *Rest:* Hinweise aus dem Backend (z. B. „Luft zu feucht – lüften“) und `photo_request.message` kommen fertig deutsch ⇒ nächste Schleife; Push, Widget, Garmin bleiben deutsch (vereinbart) |
| P15 UI-Prüfer | ✓ | I38: Runde mit CI-Bildschirmfotos, 15 Befunde, 12 behoben, 3 begründet offen |
| P19 Code-Prüfer | ✓ | I37: unabhängiger Subagent, 0 kritisch/hoch, 7 Punkte behoben, RLS nur für Besitzer |
| P16 Adresse | ~ | `plantcare.momacher.com` live (Live-Workflow: DNS, Zertifikat, `/login` 200); 308 von `*.vercel.app` (nur Produktion) mit Pfad+Query im Proxy + Test (I26); Homebase: `check-live` prüft Login/HSTS/CSP/Umleitung (5 Tests, Live auf Branch: Plant-Care-Teil grün), `apps.json` `live: true` – Homebase-PR #8 |
| M10 Passkeys | ~ | Code: Anmelden mit Passkey (Login), Einrichten (Einstellungen), RP-ID = `plantcare.momacher.com`; offen: Moritz schaltet in Supabase ein, richtet am iPhone ein | P21 = Auto-Reload + Ziehen zum Neuladen (Wunsch Moritz) |
| **P20 alte Supabase-Schlüssel (Frist 2026-12-31)** | ✓ | Code umgestellt (`_shared/keys.ts`, Test „keine Function liest alte Variablen“ rot → grün, I7); offen: Moritz prüft vor dem Merge `SUPABASE_SECRET_KEYS` in den Function-Secrets, nach dem Merge alte Schlüssel abschalten |

## Nächster Schritt
PR #6, #7, #8 gemergt. Als Nächstes Etappe 2b: P12 Design (`vendor/mos-design/`, Tokens, Kontrast) zusammen mit axe → 0 (P11), dann P13 Lader L2 und P21/F39. Vorher (erledigt): P7 Cookies/Origin/Rate-Limit → P10 CSP → P9
CLAUDE.md-Leitplanken → P11 E2E mit Playwright + axe gegen lokales Supabase mit Fake-Daten (Login-Konto per Admin-API).

## Checkliste P18 – Konten auf Passkey (Moritz)
Für jedes Konto: Anmeldung per **Passkey**, zweiter Faktor in **Apple Passwörter**, nie im selben Tresor wie das Passwort.
| Konto | Wo | Erfolg |
|---|---|---|
| Supabase | Account → Security *(aus dem Gedächtnis)* | Passkey/2FA aktiv |
| Vercel | Account Settings → Authentication | Passkey gelistet |
| GitHub | Settings → Password and authentication → Passkeys | Passkey gelistet |
| Anthropic Console | Settings → Security *(aus dem Gedächtnis)* | 2FA aktiv |
| Plant Care selbst | Einstellungen → „Passkey einrichten“ (nach PR #10 + Supabase-Schalter) | Anmeldung per Face ID |

## Fragen an Moritz (mit Voreinstellung)
| # | Frage | Voreinstellung |
|---|---|---|
| – | (alle Startfragen am 2026-12-10 mit Voreinstellung bestätigt) | – |
| 1 ✓ A (Moritz, 2026-12-10) | CSP: strenge Regel mit Nonces (Teil-Vorrendern/„Cache Components“ aus, jede Seite rendert pro Aufruf) oder Teil-Vorrendern behalten und Skripte mit `unsafe-inline` erlauben? | Nonces (A) – die Seiten holen ihre Daten ohnehin pro Aufruf (`connection()` in 14 Dateien, kein `use cache`) |

## Checkliste für Moritz (Anbieter-Klicks)
0. *(später, keine Eile)* Supabase → Authentication → Sign In / Providers → **Email**: Mindestlänge Passwort auf 12 (lokal schon 12). Erfolg: Feld zeigt 12.
1. **Supabase → Projekt → Authentication → (Configuration) Sign In / Providers**, oben „User Signups“ (belegt: Supabase-Doku „General configuration“, 2026-12-10; Direktlink `https://supabase.com/dashboard/project/zvymcgkkjrfxqoartwrp/auth/providers`): „Allow new users to sign up“ **aus**, „Allow anonymous sign-ins“ aus lassen, speichern. Erfolg: Workflow „Live“ wird grün.
2. **GitHub → smartplantcare → Settings → Secrets and variables → Actions → Tab „Variables“ → „New repository variable“** (keine Environment-Variable – der Workflow nutzt kein Environment): Name `SUPABASE_PUBLISHABLE_KEY`, Wert = Publishable Key (`sb_publishable_…`) aus Supabase → Project Settings → API Keys → Tab „Publishable and secret API keys“ (Direktlink `https://supabase.com/dashboard/project/zvymcgkkjrfxqoartwrp/settings/api-keys`; belegt durch Supabase-Doku, 2026-12-10). Gibt es dort nur „Create new API keys“: anlegen ist laut Doku gefahrlos, die alten Schlüssel laufen weiter. Erfolg: Workflow „Live“ läuft durch.
4. **Vor dem Merge von Etappe 1b:** Supabase → Edge Functions → **Secrets**: steht dort `SUPABASE_SECRET_KEYS`? (Doku: wird angelegt, sobald die neuen API-Schlüssel existieren.) Erfolg: Eintrag sichtbar.
5. **Nach dem Merge + 1 Tag ohne Fehler:** Supabase → Project Settings → API Keys → Tab „Legacy API Keys“ → alte Schlüssel deaktivieren (umkehrbar laut Doku). Erfolg: Widget, Push, Foto-Check laufen weiter.
3. *(Repo laut API öffentlich, 2026-12-10 – Rulesets damit kostenlos)* **GitHub → Settings → Rules → Rulesets → New branch ruleset** für `main`: Pflicht-Check `check`, kein Force-Push, keine Löschung, Pull Request nötig (öffentliches Repo ⇒ kostenlos). Erfolg: Push auf `main` wird abgelehnt.

## Neue Abhängigkeiten
| Paket | Grund |
|---|---|
| `@playwright/test` 1.63.0 (dev, exakt) | Browser-Tests (CSP, E2E, M7); passt zum vorinstallierten Chromium |
| `@axe-core/playwright` 4.14.1 (dev, exakt) | axe-Prüfung im E2E (M7/F1) |
| `playwright-core` 1.63.0 (dev, exakt) | sonst zieht axe 1.65.2 nach (Typfehler, zwei Browser-Versionen) |

## Iterationslog
### I1 (2026-12-10) – Spec, Ausgangsmessung
- Spec angelegt; Ausgangsmessung siehe LOOP „Eingabe“. Befunde: `node --test supabase/functions/` scheitert unter
  Node 22 (Verzeichnis statt Glob) ⇒ im Prüfbefehl Glob verwenden; `tsc` braucht vorher `next typegen`;
  Deno-Importe nur auf Major gepinnt (`npm:@supabase/supabase-js@2`, `npm:@anthropic-ai/sdk@1`) ⇒ P1.

### I2 (2026-12-10) – Prüfbefehl, CI, gitleaks, Leck-Scan, `/ship`
- `make check` (gitleaks → Leck-Scan → Backend → Scriptable → Firmware → Web: ESLint 0 Warnungen, `next typegen` +
  `tsc`, Unit, Build mit Fake-Env). Garmin gilt nicht (kein SDK in CI).
- Gegenprobe je Stufe, jeweils rot aus dem richtigen Grund: gitleaks (Fake-GitHub-Token, 2 Funde), Leck-Scan
  (Fake-`sb_secret_`), Backend und Scriptable (rot-Test), Web `tsc` (TS2322), Web ESLint (`no-unused-vars`),
  Firmware (Exit-Code 1). Ein eigener Test war zuerst rot aus falschem Grund (Pfad `secrets.yaml` ist selbst
  verboten) – Testpfad korrigiert.
- Keine neue Abhängigkeit (gitleaks als gepinntes Binary, nicht als Paket).

### I3 (2026-12-10) – L-6 Registrierung, Zugriff ohne Anmeldung
- Lokal `[auth.email] enable_signup = false` (war `true`). Integrationstest gegen lokales Supabase (CLI 3.5.0,
  gepinnt über `npx`): `/auth/v1/settings` meldet `disable_signup`, `signUp` scheitert, 7 Tabellen liefern ohne
  Anmeldung nichts. Stufe `check-integration`: ohne Docker übersprungen, in der CI Pflicht (`REQUIRE_DOCKER=1`) –
  *Auslegung*: die Cloud-Sitzung hat keinen Docker-Daemon, der Prüfbefehl bleibt derselbe.
- Gehostet: Workflow „Live“ (täglich) liest `disable_signup` ohne Konto; braucht die Variable aus der Checkliste.
- CI grün (Lauf 48511845879). „Live“ rot aus dem erwarteten Grund: Variable fehlt (Lauf 48511845952).
- Gegenprobe auf Branch `claude/gegenprobe-signup` (nicht mergen; Moritz darf ihn löschen):
  1. `[auth.email] enable_signup = true` ⇒ CI **grün** (48511867171). Kein zahnloser Test: der Hauptschalter
     `[auth] enable_signup = false` hält die Registrierung zu – die Gegenprobe hatte den falschen Schalter.
  2. `[auth] enable_signup = true` ⇒ CI **rot**, genau „Registrierung abgeschaltet“ und „signUp scheitert“
     (48512305107). ✓
- Lehre: maßgeblich ist der Hauptschalter (im Dashboard „Allow new users to sign up“); „Live“ misst genau ihn.

### I4 (2026-12-10) – Deno-Importe gepinnt (M13)
- Test `tools/deno-pins.test.mjs` (läuft in `check-leaks`): vorher rot mit 11 losen Importen, danach grün.
- `@supabase/supabase-js@2.118.0` (= Web-Lockfile), `@anthropic-ai/sdk@1.14.0` (neueste 1.x, die ≥ 2 Wochen alt ist;
  `fallbacks` in `messages.d.ts` vorhanden). *Hinweis für Moritz:* nach dem Merge laufen die Edge Functions mit
  diesen Versionen (bisher die jeweils neueste 1.x/2.x) – einmal Foto-Check ausprobieren.

### I5 (2026-12-10) – Logger mit Allowlist (M6)
- Vorher: `console.error` mit ganzen Fehlerobjekten, Anthropic-Fehlertexten und dem Antworttext von ntfy (kann
  Pflanzennamen enthalten). Jetzt nur noch `logError(event, {fn, status, code, error})` → eine JSON-Zeile ohne Meldung.
- Test „keine Edge Function loggt an log.ts vorbei“ war rot (12 Stellen), danach grün. Gegenprobe: Meldung absichtlich
  ins Log ⇒ 3 Tests rot. Web-App loggt nicht (`console.` kommt in `web/src` nicht vor).
- Antworten an Clients enthalten nur feste Texte (`HttpError` mit eigenen Meldungen, sonst „internal error“).

### I6 (2026-12-10) – ohne Anmeldung nichts (M14), Sicherheits-Header
- Befund: Server Actions sind über jede Route aufrufbar, auch über `/login`, die der Proxy ohne Sitzung durchlässt.
  Daten schützte bisher nur RLS. Jetzt prüft jede Action außer `signIn`/`signOut` zuerst `requireUser()`
  (`getClaims`, sonst Umleitung). Test über den TypeScript-Parser: vorher rot (36 fehlend), jetzt grün.
- `web/tests/server.int.test.mjs` gegen `next start` mit Fake-Env: alle Seiten ohne Anmeldung → `/login`, `/login` 200,
  7 Header auf `/login` und `/`. Header-Tests vorher rot (14), danach grün. Gegenprobe Proxy (`/settings` offen) ⇒
  8 Tests rot.
- Falle: `server.kill()` beendet nur `npx`, `next-server` lief weiter und bediente den alten Build ⇒ Test startet den
  Server in eigener Prozessgruppe und bricht ab, wenn der Port schon belegt ist.
- CSP ohne `unsafe-*` braucht bei Next 16 Nonces (dynamisches Rendern) oder Hashes – eigener Schritt (P10 bleibt ~).

### I7 (2026-12-10) – Merge Etappe 1, neue Supabase-Schlüssel (P20)
- PR #6 gemergt (Moritz); CI und „Live“ auf `main` grün; Gegenprobe-Branch gelöscht. Der Commit mit dem
  Live-Ergebnis kam nach dem Merge – geht mit dem nächsten PR mit. Ruleset auf `main`: per API **keins** aktiv
  (`rules/branches/main` leer) – Frage an Moritz.
- Befund: alle 6 Edge Functions lasen `SUPABASE_SERVICE_ROLE_KEY`; laut Supabase gelten die alten Schlüssel bis Ende
  2026. Jetzt `secretKey()` aus `SUPABASE_SECRET_KEYS["default"]`, ohne Rückfall auf den alten Schlüssel (Fehler
  soll sofort auffallen). Test vorher rot (6 Dateien), danach 89/89 grün. supabase-js 2.118 erkennt `sb_secret_`
  (Quelle `dist/index.mjs`). Übrige Wege nutzen keine alten Schlüssel: Web = Publishable Key, Widget/Garmin =
  Read-Token, Gateway = Device-Secret, pg_cron = eigenes Secret.

### I8 (2026-12-10) – Ruleset, Secret vorhanden
- Moritz: `SUPABASE_SECRET_KEYS` steht in den Function-Secrets (Default-Secret). Ruleset per API belegt aktiv.
- PR #7 `mergeable_state: clean`. Abschalten der alten Schlüssel: nach dem Merge und einem Tag ohne Fehler.

### I9 (2026-12-10) – PR #7 gemergt
- Merge 09:52 UTC, CI auf `main` grün (`c9fb5f9`). Moritz: „durch die App geklickt, alles funktioniert“.
  Nach dem Deploy (Moritz): Foto-Check ausgewertet ⇒ `analyze-photo` mit neuem Schlüssel ✓; Atom Lite zeigt beim
  Knopfdruck grün (= `ingest` hat angenommen) ✓. Widget nutzt Moritz nicht (`summary` damit ungetestet, Garmin nutzt
  ihn auch). Offen: eine Push-Nachricht (`notify`), dann alte Schlüssel abschalten (Frist 2026-12-31).
- Rückmeldung Moritz: das Scriptable-Widget ist „hässlich“ und ungenutzt – Frage für später: verbessern oder streichen?
  Voreinstellung: bleibt unverändert, nicht Teil dieser Schleife.
- Moritz: Sensoren senden, App zeigt „gerade eben“ ⇒ `ingest` bestätigt. Neuer Wunsch ⇒ P21 (Auto-Reload bzw. Ziehen
  zum Neuladen; Ursache: PWA im Modus `standalone` hat kein Browser-Ziehen, die App lädt nirgends von selbst neu).
- Moritz: Push über ntfy **nicht in Gebrauch** (ntfy-App bräuchte Premium). `notify` läuft weiter per pg_cron, nutzt
  denselben `secretKey()` wie die geprüften Functions. Folgen: Push-Hinweistexte nicht übersetzen (P14), ntfy in der
  Datenschutzerklärung nur als „optional, derzeit nicht genutzt“ (P17). Frage für später: `notify` + Cron entfernen?
  Voreinstellung: bleibt, schadet nicht.
- Alte Schlüssel: Freigabe an Moritz zum **Deaktivieren** (nicht Löschen); alle 6 Functions nutzen denselben Helper,
  zwei davon (`analyze-photo`, `ingest`) live bestätigt.

### I10 (2026-12-10) – Leitplanken (M1/M11)
- Kontingent vor der Iteration: 73 % (frisch gemessen 11:08 UTC).
- CLAUDE.md: Abschnitt „Leitplanken“ zuerst; Befehle (`make check`, Supabase-CLI gepinnt, Glob für Node 22) und
  „Umgebung (Cloud-Sitzungen)“. Root-`AGENTS.md` verweist auf CLAUDE.md. Test gegen die alte Fassung: 11 Probleme.

### I11 (2026-12-10) – Cookies (L-3a)
- `@supabase/ssr` setzt standardmäßig kein `Secure`. Jetzt `COOKIE_OPTIONS` (Secure, Lax, `/`, ohne `domain`) in
  Proxy, Server- und Browser-Client; Test prüft Optionen und dass jeder Client sie übergibt (vorher 3 rot).
  *Restrisiko:* Safari nimmt `Secure`-Cookies über `http://localhost` evtl. nicht an – lokale Entwicklung in Chrome.
- Lokales Mindest-Passwort 6 → 12 (`config.toml`); gehostet = Checkliste Punkt 0.
- L-7 „Sperre nach Fehlversuchen“: Supabase sperrt keine Konten, nur Rate-Limit je IP (30/5 Min) – *Auslegung:*
  genügt für ein Ein-Personen-Konto bis Passkeys (P7 bleibt ~ bis zum E2E-Beleg der Cookies).

### I12 (2026-12-10) – CSP-Messung
- Versuch: CSP `script-src 'self'` + Next-SRI (`experimental.sri`, laut Next-Doku Weg ohne Nonces). Gemessen in
  Chromium gegen `next start`: `/login` hydriert **nicht** – 8 Inline-Skripte (RSC-Daten `self.__next_f`) blockiert,
  dazu 2 Inline-Styles. SRI deckt nur externe Dateien (7/11 mit `integrity`). Versuch zurückgenommen, nichts committet;
  Entwurf `buildCsp()` liegt in der Sitzung bereit.
- Wege: (A) Nonce je Aufruf über den Proxy – Next hängt ihn an seine Skripte, verlangt aber dynamisches Rendern;
  Teil-Vorrendern (PPR/`cacheComponents`) ist laut Next-Doku damit **nicht vereinbar**. (B) `unsafe-inline` für
  Skripte – verstößt gegen P10/Mo’s Standard. Inline-`style`-Attribute (14 Stellen, Recharts) brauchen in beiden
  Wegen `style-src-attr 'unsafe-inline'` (keine Skriptausführung möglich) – *Auslegung*, im Test erlaubt.
- Frage 1 an Moritz (Voreinstellung A).

### I13 (2026-12-10) – CSP mit Nonce (Weg A)
- Moritz: Weg A. `cacheComponents`/`partialPrefetching` aus; Root-Layout liest `headers()` ⇒ alle Seiten dynamisch.
  Proxy erzeugt je Aufruf einen Nonce (`src/lib/csp.ts`), setzt CSP auf Anfrage und Antwort (auch Umleitungen).
  `script-src 'self' 'nonce-…' 'strict-dynamic' 'wasm-unsafe-eval'`, `style-src-attr 'unsafe-inline'` (*Auslegung* I12).
- `web/tests/csp.int.test.mjs` (Chromium gegen `next start`): vorher rot (statisches `/login` ohne Nonce), danach
  grün. Gegenprobe Nonce aus `script-src` entfernt ⇒ Browser-Test rot; dabei Test 1 als zu weich erkannt (fand den
  Nonce in `style-src`) und auf `script-src` verschärft. CI installiert Chromium (`playwright install`).

### I14 (2026-12-10) – E2E-Gerüst gegen lokales Supabase
- `scripts/integration.sh` (aus `make check-integration`): Supabase 3.5.0 mit Edge Runtime (nötig: Startseite liest
  `summary`), Fake-`.env` für Functions, Backend-Integration, `demo.sql`, Build gegen das lokale Projekt, Playwright.
- `web/playwright.config.ts` (handy 390×844 mit Touch, laptop 1280×800, gebauter Server), `global-setup.ts`
  (Test-Konto per Admin-API, Login über die echte Seite), `app.e2e.ts`: je Seite Laden ohne CSP-Verstoß, kein
  Überlauf mit Ersatzschrift, axe hell/dunkel als **Ausgangsmessung** (gemeldet, noch nicht verlangt), Cookie-Attribute.
- Lokal nicht ausführbar (kein Docker) ⇒ erster Lauf in der CI.

### I15 (2026-12-10) – E2E-Login: Fehler aus I3 gefunden
- E2E-Anmeldung scheiterte: `422 email_provider_disabled`. Ursache: in I3 hatte ich `[auth.email] enable_signup` auf
  `false` gesetzt – lokal schaltet das die **E-Mail-Anmeldung ganz ab**, nicht nur die Registrierung. Zurück auf `true`;
  die Registrierung sperrt weiterhin `[auth] enable_signup = false` (Gegenprobe I3). Gehostet nicht betroffen
  („Live“: `external.email: true`, `disable_signup: true`).
- `auth.int.test.mjs` prüft jetzt zusätzlich `external.email = true`. Erst der E2E-Test über die echte Anmeldung hat
  den Fehler gezeigt – die Einzeltests waren grün.
- Weitere Fixes im Setup: gültige Test-E-Mail (`.invalid` wird abgelehnt), 422 nur bei „existiert schon“ hinnehmen,
  direkte Anmeldung als Vorbedingung mit Fehlercode.

### I16 (2026-12-10) – E2E grün, axe-Ausgangsmessung
- CI grün: 122 E2E (15 Seiten × handy/laptop: angemeldet laden ohne CSP-Verstoß, kein Überlauf; Cookie-Test).
- axe (Standard-Regelsatz), 15 Seiten × 2 Größen × hell/dunkel = 60 Ansichten, **keine ohne Verstoß**:
  `color-contrast` in 59, `region` (Inhalt außerhalb von Landmarken) in 30, `select-name` (Auswahl ohne Namen) in 8.
  Schwelle bleibt 0 (F1); die Tests melden bis dahin nur. Kontrast hängt am Design-Umbau (P12), daher dort beheben.

### I17 (2026-12-10) – PR #8 gemergt
- Merge 11:52 UTC (von Moritz geöffnet, ohne Beschreibung), CI auf `main` grün (`287acb5`).
- Moritz nach dem Deploy: gegossen und eingetragen (Server Action mit `requireUser()` + CSP im Echtbetrieb ✓),
  durchgeklickt, „passt alles“. Nicht ausdrücklich bestätigt: HEIC-Upload, IFC-Scan, Wikimedia-Bilder – Restrisiko,
  bis Moritz sie einmal nutzt (Symptom wäre „Refused to …“ in der Konsole).

### I18 (2026-12-10) – Design-Paket, Zeichen, Name
- Moritz: HEIC-Upload vom iPhone funktioniert; alte Supabase-Schlüssel **deaktiviert** ⇒ P20 ✓ (Code + Abschalten).
- `web/vendor/mos-design/` (tokens.css, marks.js, Lock) unverändert kopiert; `tools/check-design.mjs` + Gegenproben
  (geänderte Datei ⇒ Lock rot; externes `url()` ⇒ Fund trotz passendem Lock). `web/vendor/package.json` (ESM) liegt
  bewusst **außerhalb** von `mos-design/`, sonst bräche der Lock.
- Zeichen: `Mark` (React) aus `marks.js`; `icon.svg` erzeugt `tools/make-icon.mjs` (vorher rot: altes Icon), Apple-Icon
  aus derselben Quelle. Screenshots Login hell/dunkel selbst angesehen: Zeichen klar, Kachel grün.
- Name nach PLAN §1 (E13): „Plant Care“ statt „Mo'sSmartPlantCare“ in Kopfzeile, Titel, Manifest, Test-Push; Test.
- Gegenprobe Name-Test (beim ersten Lauf grün): alter Kurzname im Manifest ⇒ genau dieser Test rot. E2E gibt jetzt je
  axe-Fund Farbpaar/Verhältnis/Selektor aus (Grundlage für die Kontrast-Behebung).

### I19 (2026-12-10) – Kontrast und Landmarken (axe)
- Auswertung der axe-Details (615 Kontrast-Funde): fast alle `#7a7568` (stone-500, Zweittext) – liegt genau in der Mitte,
  zu dunkel im Dunklen (bis 3,03:1) und zu hell im Hellen (3,91:1). Fix: stone-500 hell `#68635a` (min. 5,09:1 auf allen
  gemessenen hellen Flächen), im Dunkeln `#a09b8e` (min. 5,03:1); 19× `text-stone-400` (2,61:1 auf Weiß) → `text-stone-500`;
  dunkler Knopf: weiße Schrift auf `#348152` (4,76:1) statt `#0b2115` (3,54:1), Hover dunkler statt heller.
- `region` (30): Tab-Leiste unten ist jetzt `<nav aria-label="Hauptnavigation">`; `select-name` (8): Pflanzenart-Auswahl
  mit `aria-label`.
- Ergebnis CI (6a2aceb): **0 von 60 Ansichten mit Verstößen**. axe ab jetzt Pflicht (`expect(ids).toEqual([])`).
- Gegenprobe axe (Branch `claude/gegenprobe-axe`, alter Zweittext `#7a7568` hell): CI **rot, 29 Tests** (die hellen axe-Tests); `a6311cb` mit Fix: 122/122 grün.

### I21 (2026-12-10) – Lader L2
- Vorher: graue pulsierende Skelette (`Skeleton`, 16 Stellen) und pulsierende Texte bei KI-Schritten. Jetzt **ein** Lader
  `Loader` (L2 „Wachsen“ nach `design/prototyp.html` der Homebase, Blatt-Form, Farbe Grün), mit Text, `role="status"`;
  reservierte Höhe bleibt (`className`). Test `loader.test.ts`: vorher 3 rot, jetzt grün.
- Selbst angesehen (Komponente einzeln gerendert, Bilder bei 100/700/1100/1700 ms): unsichtbar bis 300 ms, dann Umriss
  und wachsende Ringe mit Text.
- *Auslegung:* „mindestens 600 ms sichtbar“ lässt sich bei Suspense-Platzhaltern nicht erzwingen (React tauscht sie,
  sobald die Daten da sind); gilt für Abläufe, die die App selbst steuert. Knöpfe mit „…“ statt Verb ⇒ P15.

### I22 (2026-12-10) – F39: aktuelle Daten ohne Handgriff (P21)
- Migration `20261210130000_realtime_readings.sql`: `readings` in die Realtime-Publikation (geht mit dem Merge live;
  RLS gilt für Realtime genauso). `components/live-refresh.tsx`: Realtime-INSERT ⇒ Neuladen (gebündelt 2 s), Rückkehr in
  die App nach > 30 s ⇒ Neuladen, Ziehen nach unten (nur als installierte Web-App, ab 70 px), Knopf „Aktualisieren“ in
  der Kopfzeile. `router.refresh()` lädt nur Server-Daten neu, Getipptes bleibt.
- E2E `refresh.e2e.ts`: Realtime (Fake-Messwert per Admin-API), Sichtbarkeit, Knopf + Getipptes bleibt, Ziehen (CDP-Touch:
  20 px ⇒ nichts, 160 px ⇒ Neuladen). Lokal ohne Docker nicht lauffähig ⇒ erster Lauf in der CI.
- Erster CI-Lauf: 3 rot. Realtime abonnierte vor dem Laden der Sitzung ⇒ als „anonym“, RLS lieferte nichts (Fix:
  `getSession` + `realtime.setAuth` vor `subscribe`). Ziehen: Testschalter vor Seitenaufbau gesetzt (Fix: Prüfung je
  Berührung). Danach `136e2d5`: 129 grün, 1 übersprungen (Ziehen nur „handy“).

### I23 (2026-12-10) – Gegenprobe F39
- Branch `claude/gegenprobe-refresh` (ohne Realtime-Migration, Auslöser 10 px statt 70): CI rot, genau die 3 erwarteten
  Tests (Realtime handy/laptop, Ziehen „kleine Bewegung nicht“). Branch darf gelöscht werden.

### I24 (2026-12-10) – Englisch: Grundgerüst + Rahmen (P14)
- Moritz: PR #9 gemergt, Auto-Reload funktioniert, Gegenprobe-Branches gelöscht. Domain-Checkliste (P16) liegt im
  privaten Homebase-Repo (`docs/research/plantcare-domain-checkliste.md`, Registrar per RDAP + Vercel-Doku belegt).
- Eigenes kleines i18n statt Bibliothek (keine neue Abhängigkeit): `locale.ts` (Cookie `lang` > Accept-Language >
  Englisch), `messages.ts` (de + en, Typ erzwingt gleiche Struktur), `server.ts`/`client.tsx`, `setLocale` (ohne
  `requireUser`, setzt nur das Sprach-Cookie, auch auf der Anmeldeseite). `<html lang>` folgt der Sprache.
- Übersetzt: Layout, Kopfzeile + Tab-Leiste, Anmeldung (auch die Fehlermeldung der Action), Fehler- und 404-Seite,
  Lader, Auto-Reload, Manifest (nur EN, nicht sprachabhängig).
- `i18n.test.ts`: Sprachwahl, Platzhalter, gleiche Schlüssel, keine deutschen Texte außerhalb der Wörterbücher –
  32 Dateien als `PENDING`; Gegenprobe (deutscher Text in übersetzter Datei) ⇒ rot. E2E Sprachwechsel neu.
- *Auslegung:* Hinweise aus dem Backend (Gießen, Klima) zeigt die Web-App später über ihren `code` übersetzt; Push,
  Widget, Garmin bleiben Deutsch (Spec).

### I25 (2026-12-10) – Adresse plantcare.momacher.com
- Moritz: Seite auf dem iPhone unter der neuen Adresse nicht erreichbar. Vercel (nur gelesen): Domain am Projekt,
  `verified: true`, CNAME gesetzt (`configuredBy: CNAME`, Nameserver beim Registrar), `misconfigured: false`,
  Zertifikat-Prüfung `http-01` angenommen. Workflow „Live“ prüft jetzt zusätzlich DNS + HTTPS + `/login` = 200.

### I26 (2026-12-10) – Passkeys, kanonische Adresse
- Moritz: Adresse geht (lokaler DNS-Zwischenspeicher hielt NXDOMAIN). Wunsch: Passkeys (Mo’s Standard M10; Plant Care
  hatte die Ausnahme L-3a „Stufe 1“, weil Supabase-Passkeys unbelegt waren). Supabase-Doku „Passkey authentication“:
  experimentell, ab supabase-js 2.105 (wir: 2.118, Passkeys dort standardmäßig an), RP-ID im Dashboard; ein Wechsel der
  RP-ID macht alle Passkeys ungültig ⇒ RP-ID fest = voller Hostname `plantcare.momacher.com` (PLAN L-1).
- `components/passkey.tsx`: `signInWithPasskey` auf der Anmeldeseite, `registerPasskey` in den Einstellungen; Texte DE/EN.
  Passwort bleibt Ersatzweg (L-7). *Restrisiko:* kein E2E mit virtuellem Authenticator (RP-ID ist ein Hostname, die
  E2E laufen auf 127.0.0.1) – Abnahme durch Moritz am iPhone.
- Proxy: Produktion unter `*.vercel.app` ⇒ 308 auf `plantcare.momacher.com` mit Pfad + Query (Passkeys gelten nur dort);
  Vorschau-Deployments ausgenommen. Test `canonical.test.ts`.

### I27 (2026-12-10) – Homebase-Integration
- Homebase (Branch `claude/trusting-fermat-hzoorz`, PR #8): Datenschutz-Abschnitt Plant Care EN/DE; `check-live` um
  Plant Care erweitert (Tests vorher 5 rot); `apps.json` `live: true`. „Live“ auf dem Branch: genau 1 Befund – Startseite
  verlinkt Plant Care noch nicht (kommt mit dem Merge) – zugleich Gegenprobe der Kachel-Prüfung.
- Kontingent 79 %.
- Moritz: Supabase-Passkeys eingestellt – RP-ID `plantcare.momacher.com`, Origin `https://plantcare.momacher.com` (laut Kopie aus dem Dashboard); Display Name `smartplantcare` ⇒ Vorschlag `Plant Care`.

### I28 (2026-12-10) – Englisch Paket 2: Formatierung und Beschriftungen
- `format.ts` sprachabhängig (Zahlen, Datum, relative Zeit; Zeitzone Europe/Vienna), Status-, Licht-, Erd- und
  Foto-Anlass-Beschriftungen in die Wörterbücher; `components/labels.tsx` zeigt sie in Server- und Client-Komponenten.
- Der Deutsch-Detektor übersah Wörter wie „Bodenfeuchte“ ⇒ Wortliste erweitert; `plant-card.tsx`, `ui.tsx` dadurch neu
  auf `PENDING` (Liste vorher zu klein – *Restrisiko:* der Detektor ist eine Heuristik, nicht vollständig).

### I29 (2026-12-10) – Englisch Paket 3: Aufgaben-Zeilen
- `todos.ts` (Gießen, bestätigen, Tagebuch-Foto …) und `plant-card.tsx` (jetzt Client-Komponente) zweisprachig.
- *Restrisiko/Auslegung:* Hinweise aus dem Backend (`hints[].message`, z. B. „Luft zu feucht (65 %) – lüften“) kommen
  als fertiger deutscher Text mit Werten; Englisch dafür braucht Parameter vom Backend ⇒ nächste Schleife.

### I30 (2026-12-10) – Englisch Paket 4: Übersicht
- `app/page.tsx` (Übersicht: Zähler, stille Sensoren, Urlaub, „braucht Wasser“, Gießtag, Raumklima, Willkommen)
  zweisprachig; Lader-Texte per Schlüssel (`LoaderText`). Homebase-PR #8: Kachel-Link-Prüfung nur auf `main`
  (sonst vergleicht sie die ausgelieferte Seite mit dem Branch-`apps.json`) ⇒ CI + Live grün.
- I31: Pflanzen-Detailseite zweisprachig (gelernte Werte, Messwerte, Gießen, Tagebuch, Protokoll). Backend-Text `photo_request.message` bleibt deutsch (s. I29).
- I32: Gieß-Bausteine (`watering.tsx`: Formular, erkanntes Gießen, Protokoll, schnelles Gießen) und `confirm-button.tsx` zweisprachig. Offen: 27 Dateien (Einstellungen, Räume, Arten, Formulare, Raumkarte, Fotos).
- I33: Einstellungs-Übersicht und Installations-Hinweis zweisprachig. Offen: 25 Dateien (Unterseiten der Einstellungen, Räume, Arten, Formulare, Raumkarte, Fotos, KI-Vorschläge).
- I34: 10 weitere Dateien zweisprachig (Urlaub, Arten, Neue Pflanze, Archiv, Räume, Benachrichtigungen, Raumseite, Diagramme, Feuchte-Balken, Bildfehler). **Offen: 15 Dateien** – größere Formulare (Pflanze, Raumkarte, Einstellungs-Formulare), Arten-Detail, Sensoren, Gießtage, KI-Kosten, Fotos, KI-Vorschläge, Server-Action-Meldungen.
- I35: Sensoren, Gießtage, Arten-Detail, Pflanzen-Einstellungen, Fotos, erkannte Pflanzen, KI-Kosten und Gießliste (Urlaub, jetzt in der Sprache der Oberfläche) zweisprachig. `tsconfig`: `allowImportingTsExtensions` (Laufzeit-Importe in `lib/` brauchen `.ts`, damit `node --test` sie lädt). **Offen: 7 Dateien** – Server-Action-Meldungen (`actions.ts`), Pflanzen-Formulare, Einstellungs-Formulare, Arten-Auswahl, Grundriss, Raumkarten-Editor, IFC-Plan.
- I36: Arten-Auswahl, Einstellungs-Formulare, Pflanzen-Formulare, Server-Aktions-Meldungen, Grundriss, IFC-Import (Möbelnamen in der Sprache der Oberfläche) und Raumkarten-Editor zweisprachig ⇒ **`PENDING` leer, P14 ✓**. Smartplantcare-PR #11 offen.

### I37 (2026-12-10) – Moritz: „heute fertig, auch über 85 %“
- 85-%-Grenze von Moritz aufgehoben (Nachricht 10.12. nachmittags). UI-Prüfer-Runde mit Bildschirmfotos auf Moritz' Wunsch
  auf **Sonntag** verschoben (kostet viel); die CI legt die Fotos schon jetzt als Artefakt `screens` ab (alle Seiten, DE/EN, handy/laptop).
- Benachrichtigungen: ntfy ist optional, keine Warnung mehr in den Einstellungen.
- Backend-Hinweise auf Englisch: die App formuliert Hinweise über ihren `code` (zu kalt/zu warm mit `params`), Push/Widget/Garmin
  bleiben deutsch. Test: jeder Code und Foto-Anlass aus dem Backend hat DE+EN-Text (Gegenprobe: ein fehlender EN-Text ⇒ rot).
- **P19 Code-Prüfer** (unabhängiger Subagent): nichts Kritisches/Hohes. Behoben: Diagramm-Datum in der App-Sprache + Zeitzone,
  deutsche Reste im Grundriss, Text „Sensor still“, Realtime-Kanal nach Abbau, Neuladen nur nach echter Abwesenheit > 30 s
  (E2E + Negativfall, Gegenprobe-Branch `claude/gegenprobe-sichtbar`), Weiterleitungen behalten erneuerte Sitzungs-Cookies,
  Passkey-Fehler bleiben im Formular. **RLS nur für das Besitzer-Konto** (`private.is_owner()`, Migration bricht bei mehr als
  einem Konto ab statt zu raten; Integrationstest mit zweitem Konto, Gegenprobe-Branch `claude/gegenprobe-besitzer`).
  CI grün (`2ef6da3`/`93adabd`); Gegenproben rot genau am neuen Test: „kurz weg (2 s) lädt nicht neu“ (handy+laptop) bzw. „zweites Konto sieht nichts“.
  Nicht übernommen: `[auth.email] enable_signup = false` – schaltet die E-Mail-Anmeldung ganz ab (früher in der CI gesehen: `email_provider_disabled`), der Test dazu bleibt.

### I38 (2026-12-13) – P15 UI-Prüfer-Runde (Sonntag, Wochenkontingent neu)
- Bildschirmfotos aus der CI (Artefakt `screens`; Host des Artefakt-Speichers im Environment freigegeben) → unabhängiger
  UI-Prüfer (24 Ausschnitte: alle Seiten Handy EN, Stichproben DE und Laptop). 15 Befunde, behoben:
  deutsche Reste (Ziel, Gemessen, archiviert, zuletzt gesehen, Grundriss, Lade-Text der Karte, Winter-Hinweis jetzt aus
  `winter` statt Backend-Text), doppelter Zurück-Link auf der Artseite, Zahlen ohne Sprache (`num`/`date`/`relTime` haben
  **keinen deutschen Standard mehr** – TypeScript findet jede vergessene Stelle), doppelte Wochentage auf der Zeitachse
  (ein Tick pro Tag), Licht-Achse „1.5k“, Mehrzahl („waterings: 1“), einheitlich „floor plan“, Brotkrume „Plants“,
  „Last watered …“, „ran out at the bottom?“, Tippflächen ≥ 44 px auf Touch (`tap`), deaktivierte Knöpfe besser lesbar,
  Hinweis „erst Raumfotos“ über dem Knopf, Pflanzenname vor Artname, „(max. … lx)“ ohne Umbruch, Titel „Edit <Name>“.
- Wächter erweitert: Detektor kennt jetzt auch Gemessen/archiviert/zuletzt/gesehen/Grundriss/Ziel/… (vorher 6 Dateien
  übersehen ⇒ mit dem erweiterten Wörterbuch rot, nach den Korrekturen grün).
- Bewusst offen: Pflegetexte der Arten sind nur deutsch (Daten, nicht UI – eigenes Feld später); „Bearbeiten zeigt keine Art“
  liegt an den Demo-Daten (Pflanze ohne Art-Verknüpfung), kein Fehler; Status „All good“ trotz offener Bestätigung ist eine
  Produktfrage an Moritz.

## Davor: Halt bei 84 % (aufgehoben, s. I37)
Stand: alles gepusht, `make check` grün. Weiter am Sonntag um 14 Uhr – die Sitzung setzt dann automatisch fort.
Nächster Schritt dann, in dieser Reihenfolge:
1. CI von PR #11 prüfen (bei Rot zuerst reparieren).
2. P19 Code-Prüfer (unabhängiger Subagent, Fokus Sicherheit/Auth/RLS) und P15 UI-Prüfer-Runden (Screenshots handy/laptop, DE/EN).
3. Backend-Hinweise mit Parametern statt fertigem deutschem Text (für Englisch), eigene kleine Schleife.
4. Zeile „Benachrichtigungen“ in den Einstellungen: ntfy wird nicht genutzt ⇒ keine Warnung mehr zeigen.
