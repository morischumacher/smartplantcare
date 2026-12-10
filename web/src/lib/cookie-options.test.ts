// L-3a: Supabase-Cookies host-only + Secure; jeder Supabase-Client nutzt dieselben Optionen.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { COOKIE_OPTIONS } from "./supabase/cookie-options.ts";

test("Cookie-Optionen: Secure, Lax, Pfad /, kein domain", () => {
  assert.equal(COOKIE_OPTIONS.secure, true);
  assert.equal(COOKIE_OPTIONS.sameSite, "lax");
  assert.equal(COOKIE_OPTIONS.path, "/");
  assert.ok(!("domain" in COOKIE_OPTIONS));
});

for (const file of ["../proxy.ts", "./supabase/server.ts", "./supabase/client.ts"]) {
  test(`${file} übergibt cookieOptions: COOKIE_OPTIONS`, () => {
    const src = readFileSync(new URL(file, import.meta.url), "utf8");
    const clients = src.match(/create(Server|Browser)Client\(/g) ?? [];
    const opts = src.match(/cookieOptions: COOKIE_OPTIONS/g) ?? [];
    assert.ok(clients.length > 0, "kein Supabase-Client gefunden");
    assert.equal(opts.length, clients.length);
    assert.ok(!/domain\s*:/.test(src), "domain gesetzt");
  });
}
