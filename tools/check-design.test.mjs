// Gegenproben für check-design: veränderte Datei ⇒ Lock passt nicht; externes Ladeziel ⇒ Fund.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, appendFileSync, writeFileSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkDesign } from "./check-design.mjs";

const SRC = "web/vendor/mos-design";
const copy = () => {
  const dir = mkdtempSync(join(tmpdir(), "mos-design-"));
  cpSync(SRC, dir, { recursive: true });
  return dir;
};

test("die Kopie im Repo ist unverändert", () => {
  assert.deepEqual(checkDesign(SRC).problems, []);
});

test("geänderte Token-Datei ⇒ Lock passt nicht", () => {
  const dir = copy();
  appendFileSync(join(dir, "momacher.css"), "\n:root { --m-paper: #fff; }\n");
  assert.match(checkDesign(dir).problems.join("\n"), /Lock passt nicht/);
});

test("externes Ladeziel ⇒ Fund, auch mit passendem Lock", () => {
  const dir = copy();
  appendFileSync(join(dir, "momacher.css"), "\n.x { background: url(https://example.com/a.png); }\n");
  const lines = readFileSync(join(dir, "mos-design.lock"), "utf8").trim().split("\n").map((l) => {
    const [, f] = l.split("  ");
    return `${createHash("sha256").update(readFileSync(join(dir, f))).digest("hex")}  ${f}`;
  });
  writeFileSync(join(dir, "mos-design.lock"), lines.join("\n") + "\n");
  assert.match(checkDesign(dir).problems.join("\n"), /externe url/);
});
