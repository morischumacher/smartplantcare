// Gegen den gebauten Server (`next start`), ohne Anmeldung, mit Fake-Env (kein Supabase nötig):
// M14 – jede Seite leitet auf /login, Server-Action-Aufrufe liefern nichts; Header nach Mo’s Standard.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const PORT = 3107;
const BASE = `http://127.0.0.1:${PORT}`;
const FAKE_ID = "00000000-0000-4000-8000-000000000000";
let server;

function pages(dir = "src/app") {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return pages(p);
    if (name !== "page.tsx") return [];
    const route = "/" + relative("src/app", dir).replace(/\[[^\]]+\]/g, FAKE_ID);
    return [route === "/." || route === "/" ? "/" : route];
  });
}

before(async () => {
  try {
    await fetch(`${BASE}/login`);
    throw new Error(`Port ${PORT} ist schon belegt – alter Server läuft noch`);
  } catch (e) {
    if (String(e.message).includes("belegt")) throw e;
  }
  // eigene Prozessgruppe, damit after() auch next-server beendet (npx startet ihn als Kindprozess)
  server = spawn("npx", ["next", "start", "-p", String(PORT), "-H", "127.0.0.1"], { stdio: "ignore", env: process.env, detached: true });
  for (let i = 0; i < 60; i++) {
    try {
      await fetch(`${BASE}/login`);
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  throw new Error("next start antwortet nicht");
});

after(() => {
  if (server?.pid) process.kill(-server.pid, "SIGTERM");
});

const routes = pages().filter((r) => r !== "/login");

test("alle Seiten gefunden", () => assert.ok(routes.length >= 14, routes.join(", ")));

for (const route of routes) {
  test(`ohne Anmeldung: ${route} → /login`, async () => {
    const res = await fetch(BASE + route, { redirect: "manual" });
    assert.ok([302, 303, 307, 308].includes(res.status), `Status ${res.status}`);
    assert.equal(new URL(res.headers.get("location"), BASE).pathname, "/login");
  });
}

test("ohne Anmeldung: Server-Action-POST auf / wird umgeleitet", async () => {
  const res = await fetch(`${BASE}/`, { method: "POST", redirect: "manual", headers: { "Next-Action": "0".repeat(42) } });
  assert.ok([302, 303, 307, 308].includes(res.status), `Status ${res.status}`);
});

test("Schriften laden ohne Anmeldung (sonst Login in Ersatzschrift)", async () => {
  for (const f of readdirSync("public/fonts").filter((n) => n.endsWith(".woff2"))) {
    const res = await fetch(`${BASE}/fonts/${f}`, { redirect: "manual" });
    assert.equal(res.status, 200, f);
    assert.match(res.headers.get("content-type"), /font\/woff2/);
  }
});

test("/login ist ohne Anmeldung erreichbar", async () => {
  const res = await fetch(`${BASE}/login`, { redirect: "manual" });
  assert.equal(res.status, 200);
});

const REQUIRED = {
  "strict-transport-security": /max-age=(\d+)/,
  "x-content-type-options": /^nosniff$/,
  "cross-origin-opener-policy": /^same-origin$/,
  "cross-origin-resource-policy": /^same-origin$/,
  "referrer-policy": /^(no-referrer|strict-origin-when-cross-origin|same-origin)$/,
  "x-frame-options": /^DENY$/,
  "permissions-policy": /camera=\(self\)/,
};

for (const path of ["/login", "/"]) {
  for (const [name, re] of Object.entries(REQUIRED)) {
    test(`Header ${name} auf ${path}`, async () => {
      const res = await fetch(BASE + path, { redirect: "manual" });
      const value = res.headers.get(name) ?? "";
      assert.match(value, re);
      if (name === "strict-transport-security") assert.ok(Number(re.exec(value)[1]) >= 31536000);
    });
  }
}

test("Name nach PLAN §1: „Plant Care“, ohne „Mo’s“ (Titel und Manifest)", async () => {
  const html = await (await fetch(`${BASE}/login`)).text();
  assert.match(html, /<title>[^<]*Plant Care[^<]*<\/title>/);
  assert.doesNotMatch(html, /Mo['’]s ?Smart|Mo['’]sPlant/);
  const manifest = await (await fetch(`${BASE}/manifest.webmanifest`)).json();
  assert.equal(manifest.name, "Plant Care");
  assert.equal(manifest.short_name, "Plant Care");
});
