// E2E (Mo’s Standard M7, F36): gegen den gebauten Server (`next start`), lokales Supabase mit Fake-Daten.
// Start über `make check-integration` – setzt E2E_SUPABASE_* und baut vorher mit dem lokalen Supabase.
import { defineConfig, devices } from "@playwright/test";

const PORT = 3110;

export default defineConfig({
  testDir: "tests/e2e",
  testMatch: /.*\.e2e\.ts/,
  globalSetup: "./tests/e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    locale: "de-DE",
    timezoneId: "Europe/Vienna",
    storageState: "tests/e2e/.auth/state.json",
    trace: "off",
  },
  projects: [
    { name: "handy", use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 }, hasTouch: true } },
    { name: "laptop", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } },
  ],
  webServer: {
    command: `npx next start -p ${PORT} -H 127.0.0.1`,
    url: `http://127.0.0.1:${PORT}/login`,
    reuseExistingServer: false,
    // MOS_LOGIN: Login-Seite mit zentraler Anmeldung prüfen (Bilder, axe). TZ wie auf Vercel; der Browser läuft in Wien, so fallen Zeitzonen-Fehler auf
    env: { TZ: "UTC", MOS_LOGIN: "1" },
    timeout: 60_000,
  },
});
