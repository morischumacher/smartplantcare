// P16: *.vercel.app (nur Produktion) → 308 auf plantcare.momacher.com mit Pfad + Query.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// proxy.ts importiert Next – die reine Funktion wird hier aus dem Quelltext geprüft, nicht importiert.
const src = readFileSync(new URL("../proxy.ts", import.meta.url), "utf8");
const body = src.slice(src.indexOf("export function canonicalRedirect"), src.indexOf("export async function proxy"));
const CANONICAL_HOST = "plantcare.momacher.com";
const canonicalRedirect = new Function("CANONICAL_HOST", `${body.replace(/^export /, "").replace(/: [A-Za-z| ]+(?=[,)])/g, "").replace(/\): URL \| null/, ")")}; return canonicalRedirect;`)(CANONICAL_HOST);

test("Produktion unter vercel.app ⇒ kanonische Adresse mit Pfad und Query", () => {
  const u = new URL("https://smartplantcare-umber.vercel.app/plants/abc?x=1&y=2");
  assert.equal(String(canonicalRedirect("smartplantcare-umber.vercel.app", "production", u)), "https://plantcare.momacher.com/plants/abc?x=1&y=2");
});

test("kanonische Adresse, Vorschau und lokal ⇒ keine Weiterleitung", () => {
  const u = new URL("https://x/");
  assert.equal(canonicalRedirect("plantcare.momacher.com", "production", u), null);
  assert.equal(canonicalRedirect("smartplantcare-git-x.vercel.app", "preview", u), null);
  assert.equal(canonicalRedirect("127.0.0.1:3000", undefined, u), null);
});
