// Every hint code and photo reason the backend sends needs a text in both languages,
// otherwise the English app would fall back to the German backend text.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { MESSAGES } from "./i18n/messages.ts";
import { hintText, photoRequestText } from "./hints.ts";

const shared = new URL("../../../backend/supabase/functions/_shared/", import.meta.url);
const sources = readdirSync(shared)
  .filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"))
  .map((f) => readFileSync(new URL(f, shared), "utf8"))
  .join("\n");
const found = (re: RegExp) => [...new Set([...sources.matchAll(re)].map((m) => m[1]))].sort();

test("jeder Hinweis-Code aus dem Backend hat einen Text in DE und EN", () => {
  const codes = found(/code: "([a-z_]+)"/g);
  assert.ok(codes.length >= 10, `zu wenige Codes gefunden: ${codes}`);
  for (const lang of ["de", "en"] as const) {
    const missing = codes.filter((c) => !(c in MESSAGES[lang].hint));
    assert.deepEqual(missing, [], `${lang}: Hinweis-Texte fehlen`);
  }
});

test("jeder Foto-Anlass aus dem Backend hat einen Text in DE und EN", () => {
  const reasons = found(/reason: "([a-z_]+)", message/g);
  assert.deepEqual(reasons, ["anomaly", "repot", "scheduled"]);
  for (const lang of ["de", "en"] as const) for (const r of reasons) assert.ok(r in MESSAGES[lang].photoRequest, `${lang}: ${r}`);
});

test("Hinweis mit Werten: Zahlen in der Sprache formatiert", () => {
  const h = { code: "too_cold", severity: "warning" as const, message: "Steht zu kalt …", params: { t: 12.5, limit: 15 } };
  assert.equal(hintText(h, "en"), "Too cold here (12.5 °C, likes 15 °C or more) – move away from window or draught");
  assert.equal(hintText(h, "de"), "Steht zu kalt (12,5 °C, mag ab 15 °C) – weg von Fenster oder Zugluft");
});

test("unbekannter Code oder fehlende Werte: Backend-Text bleibt", () => {
  assert.equal(hintText({ code: "neu", severity: "info", message: "Neuer Hinweis" }, "en"), "Neuer Hinweis");
  assert.equal(hintText({ code: "too_cold", severity: "warning", message: "Steht zu kalt" }, "en"), "Steht zu kalt");
  assert.equal(photoRequestText({ reason: "repot", message: "x" }, "en"), "Freshly repotted – take a photo as a starting point.");
});
