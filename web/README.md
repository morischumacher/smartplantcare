# Web-App

Next.js 16 (App Router, Cache Components, Turbopack) als PWA. Läuft auf Vercel und liest und schreibt alles über Supabase als angemeldeter Nutzer (RLS).

## Seiten

| Pfad | Inhalt |
| --- | --- |
| `/` | Heute: die Gießrunde nach Räumen, „Kurz ansehen“, wie lange das Wasser reicht |
| `/rooms` | Zuhause: je Raum Grundriss mit Pflanzen, Klima und höchstens ein Rat; neue Pflanze, neuer Raum, Archiv (`/rooms/archive`) |
| `/plants/[id]` | Verlauf (Feuchte mit Zielbereich, Temperatur, Licht; 7 oder 30 Tage), Gießen eintragen, erkanntes Gießen bestätigen, Hinweise, Gelerntes, Foto-Tagebuch mit KI-Check, Gießprotokoll |
| `/plants/new`, `/plants/[id]/settings` | Pflanze anlegen/bearbeiten, Sensoren zuordnen, Umtopfen, Archivieren |
| `/rooms/[id]` | Plan ändern, dazu Name und Hygrometer des Raums. Grundriss: Raumfotos hochladen → KI-Grundriss (`plan-room`) → anpassen und speichern. Pins in Statusfarbe, Lichthof nach Helligkeit, Tooltip mit To-dos und Abstand zu Fenster/Heizung |
| `/settings` | Mehr: Abreise, Sensoren, Gießkanne; seltener Gießtage, Nachrichten, Foto-Check, Arten, Sprache, Konto |
| `/login` | Anmelden (E-Mail + Passwort, Nutzer im Supabase-Dashboard anlegen) |

## Aufbau

- `src/lib/data.ts`: Lesen (Server Components, immer in `<Suspense>`). `summary` wird per Edge Function mit dem Token des Nutzers geholt.
- `src/app/actions.ts`: alle Schreibzugriffe als Server Actions, danach `refresh()`.
- `src/proxy.ts`: hält die Supabase-Session frisch und leitet ohne Login auf `/login`.
- Fotos werden im Browser auf max. 1600 px verkleinert und direkt in den Bucket `plant-photos` geladen.

## Lokal starten

```bash
cp .env.example .env.local   # Publishable Key aus Supabase → Project Settings → API Keys eintragen
npm install
npm run dev
```

## Vercel

Live unter **https://smartplantcare-umber.vercel.app**. Vercel-Projekt `smartplantcare` (Konto moritz-schumachers-projects), mit dem GitHub-Repo verbunden: jeder Push auf `main` wird deployt. **Root Directory** `web`, Umgebungsvariablen `NEXT_PUBLIC_SUPABASE_URL` und `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (Production, Preview, Development). `MOS_LOGIN=1` (nur Production) zeigt „Mit Mo’s Konto anmelden“ über die zentrale Anmeldung; ohne die Variable bleibt alles wie bisher, Passkey und Passwort bleiben immer als Ersatzweg. `web-ifc.wasm` kopiert das `postinstall`-Skript beim Build nach `public/`.
