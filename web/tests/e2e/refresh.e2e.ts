// Mo’s Standard F39 (P21): neue Messwerte erscheinen von selbst, Rückkehr in die App lädt neu, Ziehen nach unten und
// Knopf laden neu, kleine Bewegung bewirkt nichts, Getipptes bleibt erhalten.
import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

const ids = JSON.parse(readFileSync("tests/e2e/.auth/ids.json", "utf8")) as { sensor: string | null };
const reason = (page: Page) => page.evaluate(() => document.documentElement.dataset.refreshReason ?? "");
const count = (page: Page) => page.evaluate(() => Number(document.documentElement.dataset.refreshCount ?? 0));

async function ready(page: Page, path = "/") {
  await page.goto(path, { waitUntil: "networkidle" });
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.realtime ?? "")).toBe("SUBSCRIBED");
}

test("neuer Messwert (Realtime) lädt die Seite ohne Eingabe neu", async ({ page }) => {
  test.skip(!ids.sensor, "kein Demo-Sensor");
  await ready(page);
  const before = await count(page);
  const url = process.env.E2E_SUPABASE_URL!;
  const key = process.env.E2E_SUPABASE_ADMIN_KEY!;
  const headers: Record<string, string> = { apikey: key, "Content-Type": "application/json" };
  if (!key.startsWith("sb_")) headers.Authorization = `Bearer ${key}`;
  const res = await fetch(`${url}/rest/v1/readings`, {
    method: "POST",
    headers,
    body: JSON.stringify({ sensor_id: ids.sensor, ts: new Date().toISOString(), moisture: 33.3, temperature: 21, light: 500, conductivity: 350 }),
  });
  expect(res.status).toBeLessThan(300);
  await expect.poll(() => count(page), { timeout: 15_000 }).toBeGreaterThan(before);
  expect(await reason(page)).toBe("realtime");
});

// Verbergen und Zurückkommen; `away` verschiebt die Uhr der Seite um so viele Millisekunden.
async function leaveAndReturn(page: Page, away: number) {
  await page.evaluate((away) => {
    const set = (v: string) => {
      Object.defineProperty(document, "visibilityState", { value: v, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    };
    set("hidden");
    const now = Date.now;
    Date.now = () => now() + away;
    set("visible");
    Date.now = now;
  }, away);
}

test("zurück in die App nach über 30 s lädt neu", async ({ page }) => {
  await ready(page);
  const before = await count(page);
  await leaveAndReturn(page, 31_000);
  await expect.poll(() => count(page)).toBeGreaterThan(before);
  expect(await reason(page)).toBe("visible");
});

test("kurz weg (2 s) lädt nicht neu", async ({ page }) => {
  await ready(page);
  const before = await count(page);
  await leaveAndReturn(page, 2_000);
  await page.waitForTimeout(1_500);
  expect(await count(page)).toBe(before);
});

test("Knopf „Aktualisieren“ lädt neu und behält Getipptes", async ({ page }) => {
  await ready(page, "/plants/new");
  const field = page.getByLabel("Name", { exact: true });
  await field.fill("Fake-Pflanze in Arbeit");
  const before = await count(page);
  await page.getByRole("button", { name: "Aktualisieren" }).click();
  await expect.poll(() => count(page)).toBeGreaterThan(before);
  expect(await reason(page)).toBe("button");
  await page.waitForLoadState("networkidle");
  await expect(field).toHaveValue("Fake-Pflanze in Arbeit");
});

async function drag(page: Page, dy: number) {
  const cdp = await page.context().newCDPSession(page);
  const x = 195;
  const y0 = 120;
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: y0 }] });
  for (let i = 1; i <= 8; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y0 + (dy * i) / 8 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

test("Ziehen nach unten lädt neu, kleine Bewegung nicht (installierte Web-App)", async ({ page }, info) => {
  test.skip(info.project.name !== "handy", "Geste nur am Handy");
  await ready(page);
  await page.evaluate(() => document.documentElement.setAttribute("data-pull-refresh", "on"));
  const before = await count(page);
  await drag(page, 20);
  await page.waitForTimeout(500);
  expect(await count(page)).toBe(before);
  await drag(page, 160);
  await expect.poll(() => count(page)).toBeGreaterThan(before);
  expect(await reason(page)).toBe("pull");
});

test("Sprachwechsel: gleiche Seite, lang und Texte wechseln (F34)", async ({ page }) => {
  await page.goto("/settings", { waitUntil: "networkidle" });
  await expect(page.locator("html")).toHaveAttribute("lang", "de");
  await page.getByRole("button", { name: "English" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  expect(new URL(page.url()).pathname).toBe("/settings");
  await expect(page.getByRole("button", { name: "Refresh" })).toBeVisible();
  await page.getByRole("button", { name: "Deutsch" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "de");
});
