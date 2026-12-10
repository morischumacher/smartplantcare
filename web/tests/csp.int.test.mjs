// P10: strenge CSP mit Nonce je Aufruf – gegen den gebauten Server (`next start`), Fake-Env, echtes Chromium.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { chromium } from "@playwright/test";

const PORT = 3109;
const BASE = `http://127.0.0.1:${PORT}`;
let server;

before(async () => {
  try {
    await fetch(`${BASE}/login`);
    throw new Error(`Port ${PORT} ist schon belegt – alter Server läuft noch`);
  } catch (e) {
    if (String(e.message).includes("belegt")) throw e;
  }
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

const scriptSrc = (csp) => csp.split(";").map((d) => d.trim()).find((d) => d.startsWith("script-src ")) ?? "";

test("CSP mit Nonce, je Aufruf neu, ohne unsafe-inline/unsafe-eval für Skripte", async () => {
  const a = (await fetch(`${BASE}/login`)).headers.get("content-security-policy") ?? "";
  const b = (await fetch(`${BASE}/login`)).headers.get("content-security-policy") ?? "";
  const na = /'nonce-([^']+)'/.exec(scriptSrc(a))?.[1];
  const nb = /'nonce-([^']+)'/.exec(scriptSrc(b))?.[1];
  assert.ok(na && nb, a);
  assert.notEqual(na, nb, "Nonce wiederholt sich");
  const s = scriptSrc(a);
  assert.ok(!/'unsafe-inline'|'unsafe-eval'/.test(s), s);
  for (const d of ["object-src 'none'", "base-uri 'none'", "frame-ancestors 'none'", "default-src 'self'"]) assert.ok(a.includes(d), d);
});

test("auch Umleitungen tragen die CSP", async () => {
  const res = await fetch(`${BASE}/`, { redirect: "manual" });
  assert.match(res.headers.get("content-security-policy") ?? "", /'nonce-/);
});

test("/login läuft im Browser mit der CSP: interaktiv, 0 Verstöße", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const violations = [];
    page.on("console", (m) => {
      if (/Content Security Policy|Refused to/.test(m.text())) violations.push(m.text().slice(0, 160));
    });
    await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
    // React hat das Formular übernommen, wenn das Absenden ohne Neuladen über die Server Action läuft:
    const hydrated = await page.evaluate(() => {
      const el = document.querySelector("form");
      return !!el && Object.keys(el).some((k) => k.startsWith("__react"));
    });
    assert.deepEqual(violations, []);
    assert.ok(hydrated, "Seite wurde nicht interaktiv (Skripte blockiert?)");
  } finally {
    await browser.close();
  }
});
