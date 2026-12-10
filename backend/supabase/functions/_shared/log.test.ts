// M6: Logs nur über _shared/log.ts mit Feld-Allowlist – nie Pflanzennamen, Freitext, Fehlermeldungen fremder Dienste.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { formatLog, logError } from "./log.ts";

const PFLANZE = "Monstera-im-Schlafzimmer-4711";

test("nur erlaubte Felder, Werte gekürzt auf Typ/Code", () => {
  const line = formatLog("ntfy_failed", { fn: "notify", status: 502, message: PFLANZE, body: PFLANZE, topic: PFLANZE });
  const parsed = JSON.parse(line);
  assert.deepEqual(Object.keys(parsed).sort(), ["event", "fn", "level", "status"]);
  assert.ok(!line.includes(PFLANZE));
});

test("Fehlerobjekte: nur Name und Status/Code, nie die Meldung", () => {
  const err = Object.assign(new TypeError(`kaputt bei ${PFLANZE}`), { status: 500, code: "PGRST116", details: PFLANZE });
  const line = formatLog("failed", { fn: "summary", error: err });
  assert.ok(!line.includes(PFLANZE), line);
  const parsed = JSON.parse(line);
  assert.equal(parsed.error_name, "TypeError");
  assert.equal(parsed.status, 500);
  assert.equal(parsed.code, "PGRST116");
});

test("Freitext im Ereignisnamen oder Code wird verworfen", () => {
  const line = formatLog(`failed ${PFLANZE}`, { fn: "x", code: PFLANZE, error: { code: PFLANZE } });
  assert.ok(!line.includes(PFLANZE), line);
});

test("logError schreibt genau eine Zeile über console.error", () => {
  const lines: string[] = [];
  const orig = console.error;
  console.error = (...a: unknown[]) => lines.push(a.map(String).join(" "));
  try {
    logError("failed", { fn: "ingest", error: new Error(PFLANZE) });
  } finally {
    console.error = orig;
  }
  assert.equal(lines.length, 1);
  assert.ok(!lines[0].includes(PFLANZE));
});

test("keine Edge Function loggt an log.ts vorbei", () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const files = execFileSync("git", ["ls-files", "*.ts"], { cwd: root }).toString().split("\n").filter(Boolean);
  const offenders = files.filter(
    (f) => !f.endsWith(".test.ts") && f !== "_shared/log.ts" && /console\.(log|error|warn|info|debug)\s*\(/.test(readFileSync(join(root, f), "utf8")),
  );
  assert.deepEqual(offenders, []);
});
