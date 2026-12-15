#!/usr/bin/env bash
# Integration + E2E gegen ein lokales Supabase (Docker) mit Fake-Daten – Teil von `make check`.
# Ohne Docker-Daemon übersprungen, außer REQUIRE_DOCKER=1 (CI). Nie gegen das gehostete Projekt.
set -euo pipefail

if ! docker info >/dev/null 2>&1; then
	if [ "${REQUIRE_DOCKER:-}" = 1 ]; then echo "check-integration: kein Docker" >&2; exit 1; fi
	echo "check-integration: übersprungen (kein Docker-Daemon; läuft in der CI)"
	exit 0
fi

SUPA="npx --yes supabase@3.5.0"
cd "$(dirname "$0")/../backend"

# Fake-Secrets für die lokalen Edge Functions (Datei ist gitignored, nie echte Werte).
if [ ! -f supabase/functions/.env ]; then
	sed "s/=change-me$/=fake-local-$(date +%s)/" supabase/functions/.env.example > supabase/functions/.env
fi

$SUPA start -x studio,imgproxy,vector,logflare,supavisor,mailpit >/dev/null
STATUS="$($SUPA status -o env)"
echo "supabase status liefert: $(echo "$STATUS" | sed 's/=.*//' | tr '\n' ' ')"
get() { echo "$STATUS" | grep -E "^$1=" | head -1 | cut -d= -f2- | tr -d '"'; }
API_URL="$(get API_URL)"
ANON="$(get ANON_KEY)"
PUB="$(get PUBLISHABLE_KEY)"; PUB="${PUB:-$ANON}"
ADMIN="$(get SECRET_KEY)"; ADMIN="${ADMIN:-$(get SERVICE_ROLE_KEY)}"

SUPABASE_URL="$API_URL" SUPABASE_ANON_KEY="$ANON" SUPABASE_ADMIN_KEY="$ADMIN" node --test 'tests/*.int.test.mjs'

docker exec -i supabase_db_smartplantcare psql -U postgres -d postgres -v ON_ERROR_STOP=1 -q < supabase/demo/demo.sql

cd ../web
export NEXT_PUBLIC_SUPABASE_URL="$API_URL" NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="$PUB"
npx next build >/dev/null
E2E_SUPABASE_URL="$API_URL" E2E_SUPABASE_ADMIN_KEY="$ADMIN" npx playwright test
