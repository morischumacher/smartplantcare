// M13: Edge Functions haben kein Lockfile – jeder npm:/jsr:-Import muss eine exakte Version nennen.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

test("alle npm:/jsr:-Importe der Edge Functions sind exakt gepinnt", () => {
  const files = execFileSync("git", ["ls-files", "backend/supabase/functions"]).toString().split("\n").filter((f) => f.endsWith(".ts"));
  const loose = [];
  for (const f of files) {
    for (const m of readFileSync(f, "utf8").matchAll(/["'](npm|jsr):(@?[^@"']+)(?:@([^"'/]*))?/g)) {
      if (!/^\d+\.\d+\.\d+$/.test(m[3] ?? "")) loose.push(`${f}: ${m[1]}:${m[2]}@${m[3] ?? "(ohne)"}`);
    }
  }
  assert.deepEqual(loose, []);
});
