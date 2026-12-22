# Mo’s Standard M2: genau ein Prüfbefehl für alle Teil-Stacks, hart verkettet (Make bricht beim ersten Fehler ab).
# Garmin gilt nicht (kein Connect-IQ-SDK in CI, siehe CLAUDE.md).
SHELL := bash
.SHELLFLAGS := -euo pipefail -c
FAKE_ENV := NEXT_PUBLIC_SUPABASE_URL=$${NEXT_PUBLIC_SUPABASE_URL:-http://127.0.0.1:54321} \
	NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=$${NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:-sb_publishable_fake}

.PHONY: check check-secrets check-leaks check-design check-backend check-scriptable check-firmware check-web check-integration hooks

check: check-secrets check-leaks check-design check-backend check-scriptable check-firmware check-web check-integration
	@echo "check: alles grün"

check-secrets:
	bash scripts/install-gitleaks.sh
	.tools/gitleaks dir . --no-banner --redact --config .gitleaks.toml

check-leaks:
	node --test 'tools/*.test.mjs'
	node tools/check-leaks.mjs

check-design:
	node tools/check-design.mjs
	node tools/make-icon.mjs
	node tools/check-look-app.mjs
	node tools/check-contrast-app.mjs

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
	bash scripts/integration.sh

hooks:
	git config core.hooksPath .githooks
