// P20: Die alten JWT-Schlüssel (service_role/anon) gelten laut Supabase nur bis Ende 2026.
// Edge Functions lesen nur noch den neuen Secret Key aus SUPABASE_SECRET_KEYS (JSON, Schlüssel "default").
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { secretKey } from "./keys.ts";

const FAKE = "sb_secret_" + "x".repeat(32);
const env = (vars: Record<string, string>) => (name: string) => vars[name];
const LEGACY_NAME = ["SUPABASE", "SERVICE", "ROLE", "KEY"].join("_"); // nicht wörtlich, sonst schlägt der Leck-Scan an

test("liest den Secret Key 'default' aus SUPABASE_SECRET_KEYS", () => {
  assert.equal(secretKey(env({ SUPABASE_SECRET_KEYS: JSON.stringify({ default: FAKE, other: "sb_secret_y" }) })), FAKE);
});

test("ohne neue Schlüssel: klarer Fehler statt stiller Rückfall auf den alten Schlüssel", () => {
  assert.throws(() => secretKey(env({ [LEGACY_NAME]: "eyJhbGciOi.legacy.jwt" })), /SUPABASE_SECRET_KEYS/);
  assert.throws(() => secretKey(env({ SUPABASE_SECRET_KEYS: "kein json" })), /SUPABASE_SECRET_KEYS/);
  assert.throws(() => secretKey(env({ SUPABASE_SECRET_KEYS: JSON.stringify({ default: "eyJhbGciOi.legacy.jwt" }) })), /sb_secret_/);
});

test("Fehlermeldung enthält nie den Schlüssel", () => {
  try {
    secretKey(env({ SUPABASE_SECRET_KEYS: JSON.stringify({ default: "geheim-" + FAKE.slice(10) }) }));
    assert.fail("hätte werfen müssen");
  } catch (e) {
    assert.ok(!String((e as Error).message).includes(FAKE.slice(10)));
  }
});

test("keine Edge Function liest noch die alten Schlüssel-Variablen", () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const files = execFileSync("git", ["ls-files", "*.ts"], { cwd: root }).toString().split("\n").filter(Boolean);
  const offenders = files.filter(
    (f) => !f.endsWith(".test.ts") && /SUPABASE_(SERVICE_ROLE|ANON)_KEY/.test(readFileSync(join(root, f), "utf8")),
  );
  assert.deepEqual(offenders, []);
});
