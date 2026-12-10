// Erzeugt das App-Icon aus dem gemeinsamen Zeichen (web/vendor/mos-design/marks.js, PLAN §5): Creme-Blatt auf grüner
// Kachel, −14° gekippt, Ringe zum Ankerpunkt. Aufruf: node tools/make-icon.mjs [--write]
// Ohne --write: prüft, dass web/src/app/icon.svg dem erzeugten Stand entspricht (Teil von make check).
import { readFileSync, writeFileSync } from "node:fs";
import { MARKS, TILT, detail, ring } from "../web/vendor/mos-design/marks.js";

export const PLANTCARE_FILL = "#276b41"; // --mos-app-fill für plantcare (hell), aus tokens.css
export const CREAM = "#fff8f0"; // --mos-cream

export function markSvg(size = 64) {
  const m = MARKS.plantcare;
  const det = detail(size, m.rings);
  const rings = det.rings
    .map((f) => `<path d="${m.d}" transform="${ring(m.anchor, f)}" fill="none" stroke="${PLANTCARE_FILL}" stroke-width="${+(det.sw / f).toFixed(3)}"/>`)
    .join("");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24">` +
    `<rect width="24" height="24" rx="5.3" fill="${PLANTCARE_FILL}"/>` +
    `<g transform="rotate(${TILT} 12 12) translate(12 12) scale(.82) translate(-12 -12)">` +
    `<path d="${m.d}" fill="${CREAM}"/>${rings}</g></svg>\n`
  );
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const path = "web/src/app/icon.svg";
  const want = markSvg(64);
  if (process.argv.includes("--write")) {
    writeFileSync(path, want);
    console.log(`${path} geschrieben`);
  } else if (readFileSync(path, "utf8") !== want) {
    console.error(`make-icon: ${path} weicht vom Zeichen ab – node tools/make-icon.mjs --write`);
    process.exit(1);
  } else console.log("make-icon: icon.svg aktuell");
}
