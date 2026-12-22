// Mo’s Standard M16/E1, Skill momacher-design §6: genau EIN Lader (`.m-loading`) – überall, wo geladen wird.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "src"], { cwd: new URL("../..", import.meta.url) })
  .toString()
  .split("\n")
  .filter((f) => /\.(tsx|ts|css)$/.test(f) && !f.endsWith(".test.ts"));
const read = (f: string) => readFileSync(new URL(`../../${f}`, import.meta.url), "utf8");

test("kein anderer Lader: kein animate-pulse/animate-spin, kein Skeleton, kein m-loading außerhalb von loader.tsx", () => {
  const offenders = files.filter(
    (f) => f !== "src/components/loader.tsx" && /animate-(pulse|spin)|\bSkeleton\b|\bm-loading\b/.test(read(f)),
  );
  assert.deepEqual(offenders, []);
});

test("der Lader: .m-loading mit Quadrat (aria-hidden) und Text, role=status", () => {
  const src = read("src/components/loader.tsx");
  assert.match(src, /role="status"/);
  assert.match(src, /className="m-loading"/);
  assert.match(src, /className="m-dot" aria-hidden="true"/);
});

test("Lader erscheint erst nach --pc-loader-delay", () => {
  const css = read("src/app/globals.css");
  assert.match(css, /\.pc-loader\s*\{[^}]*animation:[^;}]*var\(--pc-loader-delay\)/);
});

test("bei reduzierter Bewegung steht der Lader still (System)", () => {
  const css = read("vendor/mos-design/momacher.css");
  assert.match(css, /prefers-reduced-motion: reduce\)\s*\{[^@]*\.m-loading \.m-dot\s*\{\s*animation: none/);
});
