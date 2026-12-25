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

/** Startet den gebauten Server in eigener Prozessgruppe (npx startet next-server als Kindprozess). */
async function start(port, env) {
  const url = `http://127.0.0.1:${port}/login`;
  if (await fetch(url).then(() => true, () => false)) throw new Error(`Port ${port} ist schon belegt – alter Server läuft noch`);
  const child = spawn("npx", ["next", "start", "-p", String(port), "-H", "127.0.0.1"], { stdio: "ignore", env: { ...process.env, ...env }, detached: true });
  for (let i = 0; i < 60; i++) {
    if (await fetch(url).then(() => true, () => false)) return child;
    await new Promise((r) => setTimeout(r, 500));
  }
  process.kill(-child.pid, "SIGTERM");
  throw new Error("next start antwortet nicht");
}

before(async () => {
  server = await start(PORT, { MOS_LOGIN: "1" });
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

// --- Zentrale Anmeldung (Homebase Loop 6) -------------------------------------------------------------------------

const go = (path) => fetch(BASE + path, { redirect: "manual" });
const target = (res) => new URL(res.headers.get("location"), BASE);

test("Zentrale Anmeldung: Start führt über Supabase, mit PKCE und nur zurück zur eigenen Adresse", async () => {
  assert.match(await (await go("/login")).text(), /href="\/login\/mos"/);
  const res = await go("/login/mos?redirect_to=https://evil.example&next=https://evil.example");
  assert.equal(res.status, 303);
  const url = target(res);
  assert.equal(url.pathname, "/auth/v1/authorize");
  assert.equal(url.searchParams.get("provider"), "custom:mos");
  assert.equal(url.searchParams.get("code_challenge_method"), "s256");
  assert.ok(url.searchParams.get("code_challenge").length >= 43);
  assert.equal(url.searchParams.get("redirect_to"), `${BASE}/login/callback`);
  assert.doesNotMatch(url.href, /evil/);
  const cookie = res.headers.getSetCookie().find((c) => c.includes("code-verifier"));
  assert.match(cookie, /Secure/i);
  assert.doesNotMatch(cookie, /Domain=/i);
});

for (const q of ["", "?error=access_denied&error_description=Signups", "?code=fake-code", "?code=fake&next=https://evil.example"]) {
  test(`Zentrale Anmeldung: Rückkehr „${q}“ ohne gültigen Code → Hinweis, keine Sitzung`, async () => {
    const res = await go(`/login/callback${q}`);
    assert.equal(target(res).href, `${BASE}/login?mos=failed`);
    assert.ok(!res.headers.getSetCookie().some((c) => /auth-token=(?!;)[^;]/.test(c)));
  });
}

test("Zentrale Anmeldung: der Hinweis nennt den Ersatzweg", async () => {
  assert.match(await (await go("/login?mos=failed")).text(), /role="alert"[^>]*>[^<]*(Passkey|passkey)/);
});

test("Zentrale Anmeldung: ohne MOS_LOGIN=1 kein Knopf und kein Weg", async () => {
  const off = await start(PORT + 1, { MOS_LOGIN: "" });
  try {
    const base = `http://127.0.0.1:${PORT + 1}`;
    assert.doesNotMatch(await (await fetch(`${base}/login`)).text(), /login\/mos/);
    const res = await fetch(`${base}/login/mos`, { redirect: "manual" });
    assert.equal(new URL(res.headers.get("location"), base).pathname, "/login");
    assert.equal(res.headers.getSetCookie().length, 0);
  } finally {
    process.kill(-off.pid, "SIGTERM");
  }
});
