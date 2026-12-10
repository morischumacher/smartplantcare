// Tests für den Leck-Scan (M5). Alle Schlüssel hier sind erfunden.
import { test } from "node:test";
import assert from "node:assert/strict";
import { findLeaks } from "./check-leaks.mjs";

const fake = (n) => "a1b2c3d4".repeat(n / 8);

test("Beispielwerte und Platzhalter sind erlaubt", () => {
  const text = "INGEST_SECRET=change-me\nSUMMARY_TOKEN=change-me\nANTHROPIC_API_KEY=\nconst SUMMARY_TOKEN = \"\";";
  assert.deepEqual(findLeaks("backend/.env.example", text), []);
});

test("Supabase-Secret-Key wird gefunden", () => {
  const hits = findLeaks("web/src/lib/x.ts", `const k = "sb_secret_${fake(32)}";`);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].rule, "supabase-secret-key");
});

test("JWT mit service_role wird gefunden", () => {
  const payload = Buffer.from(JSON.stringify({ role: "service_role", iss: "supabase" })).toString("base64url");
  const jwt = `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.${payload}.${fake(40)}`;
  const hits = findLeaks("garmin/source/x.mc", `var k = "${jwt}";`);
  assert.equal(hits[0]?.rule, "supabase-service-role-jwt");
});

test("anon-JWT ist kein Leck", () => {
  const payload = Buffer.from(JSON.stringify({ role: "anon" })).toString("base64url");
  assert.deepEqual(findLeaks("x.ts", `eyJhbGciOiJIUzI1NiJ9.${payload}.${fake(40)}`), []);
});

test("Read-Token / Ingest-Secret mit echtem Wert wird gefunden, auch klein geschrieben", () => {
  for (const line of [`SUMMARY_TOKEN=${fake(64)}`, `ingest_secret: "${fake(32)}"`, `x-read-token": "${fake(48)}"`]) {
    const hits = findLeaks("firmware/plant-gateway.yaml", line);
    assert.equal(hits.length, 1, line);
    assert.equal(hits[0].rule, "app-token");
  }
});

test("Anthropic-Schlüssel wird gefunden", () => {
  assert.equal(findLeaks("x.ts", `sk-ant-api03-${fake(64)}`)[0]?.rule, "anthropic-key");
});

test("Garmin-Secrets.mc darf nie versioniert sein", () => {
  assert.equal(findLeaks("garmin/source/Secrets.mc", "")[0]?.rule, "secret-file");
  assert.deepEqual(findLeaks("garmin/source/Secrets.mc.example", ""), []);
});

test("Fundstelle nennt Datei und Zeile, nie den Wert", () => {
  const hits = findLeaks("a.ts", `\n\nconst k = "sb_secret_${fake(32)}";`);
  assert.equal(hits[0].line, 3);
  assert.ok(!JSON.stringify(hits).includes(fake(32)));
});
