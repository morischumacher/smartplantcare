// Mo’s Standard M16/E1, PLAN §5: genau EIN Lader (L2 „Wachsen“) – überall, wo geladen wird.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "src"], { cwd: new URL("../..", import.meta.url) })
  .toString()
  .split("\n")
  .filter((f) => /\.(tsx|ts|css)$/.test(f) && !f.endsWith(".test.ts"));
const read = (f: string) => readFileSync(new URL(`../../${f}`, import.meta.url), "utf8");

test("kein anderer Lader: kein animate-pulse/animate-spin, kein Skeleton außerhalb von loader.tsx", () => {
  const offenders = files.filter((f) => f !== "src/components/loader.tsx" && /animate-(pulse|spin)|\bSkeleton\b/.test(read(f)));
  assert.deepEqual(offenders, []);
});

test("der Lader: L2 aus dem gemeinsamen Zeichen, Text mit role=status, SVG aria-hidden", () => {
  const src = read("src/components/loader.tsx");
  assert.match(src, /role="status"/);
  assert.match(src, /aria-hidden="true"/);
  assert.match(src, /MARKS\.plantcare/);
  assert.match(src, /<animateTransform/); // Ringe wachsen (SMIL, kein JS)
  assert.match(src, /stroke-dashoffset|strokeDashoffset|"stroke-dashoffset"/);
});

test("Lader-Regeln im CSS: erst nach --mos-loader-delay, bei reduzierter Bewegung still", () => {
  const css = read("src/app/globals.css");
  assert.match(css, /\.mos-loader\s*\{[^}]*animation:[^;}]*var\(--mos-loader-delay\)/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)\s*\{[^@]*\.mos-loader \.anim\s*\{\s*display:\s*none/);
});
