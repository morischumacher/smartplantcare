# Mo’s Standard M2: genau ein Prüfbefehl für alle Teil-Stacks, hart verkettet (Make bricht beim ersten Fehler ab).
# Garmin gilt nicht (kein Connect-IQ-SDK in CI, siehe CLAUDE.md).
SHELL := bash
.SHELLFLAGS := -euo pipefail -c
SUPABASE := npx --yes supabase@3.5.0
FAKE_ENV := NEXT_PUBLIC_SUPABASE_URL=$${NEXT_PUBLIC_SUPABASE_URL:-http://127.0.0.1:54321} \
	NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=$${NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:-sb_publishable_fake}

.PHONY: check check-secrets check-leaks check-backend check-scriptable check-firmware check-web check-integration hooks

check: check-secrets check-leaks check-backend check-scriptable check-firmware check-web check-integration
	@echo "check: alles grün"

check-secrets:
	bash scripts/install-gitleaks.sh
	.tools/gitleaks dir . --no-banner --redact --config .gitleaks.toml

check-leaks:
	node --test 'tools/*.test.mjs'
	node tools/check-leaks.mjs

check-backend:
	cd backend && node --test 'supabase/functions/**/*.test.ts'

check-scriptable:
	cd scriptable && node --test 'test/*.mjs'

check-firmware:
	bash firmware/test/run.sh

check-web:
	cd web && npx eslint --max-warnings 0 .
	cd web && npx next typegen && npx tsc --noEmit
	cd web && node --test 'src/lib/*.test.ts'
	cd web && $(FAKE_ENV) npx next build
	cd web && $(FAKE_ENV) node --test 'tests/*.int.test.mjs'

# Gegen ein lokales Supabase (Docker). Ohne Docker-Daemon übersprungen – außer REQUIRE_DOCKER=1 (CI).
check-integration:
	if ! docker info >/dev/null 2>&1; then \
		if [ "$${REQUIRE_DOCKER:-}" = 1 ]; then echo "check-integration: kein Docker" >&2; exit 1; fi; \
		echo "check-integration: übersprungen (kein Docker-Daemon; läuft in der CI)"; exit 0; fi; \
	cd backend && $(SUPABASE) start -x studio,imgproxy,vector,logflare,supavisor,edge-runtime,realtime,mailpit >/dev/null && \
	eval "$$($(SUPABASE) status -o env | grep -E '^(API_URL|ANON_KEY)=')" && \
	SUPABASE_URL="$$API_URL" SUPABASE_ANON_KEY="$$ANON_KEY" node --test 'tests/*.int.test.mjs'

hooks:
	git config core.hooksPath .githooks
