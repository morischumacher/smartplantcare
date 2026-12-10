// Mo’s Standard M8 (check:design): das gemeinsame Design-Paket web/vendor/mos-design/ ist eine unveränderte Kopie
// aus der Homebase – jede Datei passt zu ihrer SHA-256 in mos-design.lock, und keine enthält Skript-Einstiege oder
// externe Ladeziele (die Prüfsumme belegt nur Gleichheit mit der Quelle, nicht deren Unschuld).
// Aufruf: node tools/check-design.mjs [verzeichnis]
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

export const UNSAFE = [
  [/<script/i, "<script"],
  [/\son[a-z]+\s*=/i, "on*= Ereignis-Attribut"],
  [/javascript:/i, "javascript:"],
  [/@import/i, "@import"],
  [/url\(\s*['"]?(?:https?:)?\/\//i, "externe url()"],
  [/(?:href|src)\s*=\s*['"]?(?:https?:)?\/\//i, "externer href/src"],
  [/\bimport\s*\(/, "dynamisches import()"],
  [/\b(?:fetch|XMLHttpRequest|WebSocket|eval|Function)\s*\(/, "Netz/eval"],
];

export function checkDesign(dir) {
  const problems = [];
  const files = readdirSync(dir).filter((f) => f !== "mos-design.lock").sort();
  const expected = files.map((f) => `${createHash("sha256").update(readFileSync(join(dir, f))).digest("hex")}  ${f}`);
  const lock = readFileSync(join(dir, "mos-design.lock"), "utf8").trim().split("\n");
  if (lock.join("\n") !== expected.join("\n")) problems.push(`Lock passt nicht:\nerwartet\n${expected.join("\n")}\nLock\n${lock.join("\n")}`);
  for (const f of files) {
    const hits = UNSAFE.filter(([re]) => re.test(readFileSync(join(dir, f), "utf8"))).map(([, n]) => n);
    if (hits.length) problems.push(`${f} enthält ${hits.join(", ")}`);
  }
  return { files: files.length, problems };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { files, problems } = checkDesign(process.argv[2] ?? "web/vendor/mos-design");
  for (const p of problems) console.error(`check-design: ${p}`);
  console.log(`check-design: ${files} Dateien, ${problems.length} Fehler`);
  process.exit(problems.length ? 1 : 0);
}
