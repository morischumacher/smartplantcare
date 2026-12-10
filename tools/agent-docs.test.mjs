// M1/M11: CLAUDE.md beginnt mit den Daten-Leitplanken, AGENTS.md verweist darauf.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

export function checkClaudeMd(text) {
  const problems = [];
  const lp = text.indexOf("## Leitplanken");
  if (lp < 0) problems.push("Abschnitt „Leitplanken“ fehlt");
  const firstH2 = text.search(/^## /m);
  if (lp >= 0 && firstH2 !== lp) problems.push("„Leitplanken“ ist nicht der erste Abschnitt");
  for (const key of ["Einstufung", "L1 Datenort", "L2 Wer sieht", "L3 Cloud-KI", "L4 Fake-Daten", "L5 Unveränderlich", "L6 Formate", "Logs", "Login", "Gilt nicht"]) {
    if (!text.includes(`**${key}`)) problems.push(`Leitplanke „${key}“ fehlt`);
  }
  return problems;
}

test("CLAUDE.md beginnt mit vollständigen Leitplanken", () => {
  assert.deepEqual(checkClaudeMd(readFileSync("CLAUDE.md", "utf8")), []);
});

test("AGENTS.md verweist auf CLAUDE.md", () => {
  assert.match(readFileSync("AGENTS.md", "utf8"), /CLAUDE\.md/);
});
