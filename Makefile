# Mo’s Standard M2: genau ein Prüfbefehl für alle Teil-Stacks, hart verkettet (Make bricht beim ersten Fehler ab).
# Garmin gilt nicht (kein Connect-IQ-SDK in CI, siehe CLAUDE.md).
SHELL := bash
.SHELLFLAGS := -euo pipefail -c
FAKE_ENV := NEXT_PUBLIC_SUPABASE_URL=$${NEXT_PUBLIC_SUPABASE_URL:-http://127.0.0.1:54321} \
	NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=$${NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:-sb_publishable_fake}

.PHONY: check check-secrets check-leaks check-backend check-scriptable check-firmware check-web hooks

check: check-secrets check-leaks check-backend check-scriptable check-firmware check-web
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

hooks:
	git config core.hooksPath .githooks
