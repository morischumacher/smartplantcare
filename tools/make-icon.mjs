// Erzeugt das App-Icon aus dem Zeichen „Blatt“ (web/vendor/mos-design/momacher-marks.js, Skill momacher-design §2):
// weiße Kachel, Linie in Tinte, oranges Quadrat. Aufruf: node tools/make-icon.mjs [--write]
// Ohne --write: prüft, dass web/src/app/icon.svg dem erzeugten Stand entspricht (Teil von make check).
import { readFileSync, writeFileSync } from "node:fs";
import { DOT, MARKS, STROKE, TILE, TILE_RX } from "../web/vendor/mos-design/momacher-marks.js";

/** Kachel mit Rand (Favicon, Manifest). `bleed`: volle Fläche ohne Rand (Apple-Icon – iOS rundet selbst). */
export function markSvg(size = 64, { bleed = false } = {}) {
  const [x, y, a] = DOT;
  const bg = bleed
    ? `<rect width="24" height="24" fill="${TILE.light.bg}"/>`
    : `<rect x="0.25" y="0.25" width="23.5" height="23.5" rx="${TILE_RX}" fill="${TILE.light.bg}" stroke="${TILE.light.border}" stroke-width="0.5"/>`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24">${bg}` +
    `<path d="${MARKS.plantcare.d}" fill="none" stroke="${TILE.light.line}" stroke-width="${STROKE}" stroke-linecap="square"/>` +
    `<rect x="${x}" y="${y}" width="${a}" height="${a}" fill="${TILE.dot}"/></svg>\n`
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
