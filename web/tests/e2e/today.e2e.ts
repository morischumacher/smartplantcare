// Heute (Loop 4, E4/E5): eintragen, doppelt tippen, rückgängig – die Zeilen bleiben stehen und nichts zählt doppelt.
import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

const ids = JSON.parse(readFileSync("tests/e2e/.auth/ids.json", "utf8")) as { plant: string; sensor: string | null };

function admin(path: string, init: RequestInit = {}) {
  const key = process.env.E2E_SUPABASE_ADMIN_KEY!;
  const headers: Record<string, string> = { apikey: key, "Content-Type": "application/json" };
  if (!key.startsWith("sb_")) headers.Authorization = `Bearer ${key}`;
  return fetch(`${process.env.E2E_SUPABASE_URL}/rest/v1/${path}`, { ...init, headers });
}

const waterings = async (since: string) =>
  (await (await admin(`waterings?select=amount_ml&plant_id=eq.${ids.plant}&ts=gte.${since}`)).json()) as { amount_ml: number }[];

const tops = (page: Page) => page.locator(".pc-row").evaluateAll((rows) => rows.map((r) => Math.round(r.getBoundingClientRect().top + window.scrollY)));

/** Drei schnelle Tipps auf dieselbe Stelle. */
async function tripleTap(page: Page, selector: string) {
  await page.locator(selector).scrollIntoViewIfNeeded();
  const box = (await page.locator(selector).boundingBox())!;
  for (let i = 0; i < 3; i++) await page.mouse.click(box.x + box.width - 40, box.y + box.height / 2, { delay: 20 });
}

test("trockene Pflanze: eintragen und rückgängig, auch mit Mehrfach-Tipp", async ({ page }) => {
  test.skip(!ids.sensor, "kein Demo-Sensor");
  const ts = new Date().toISOString();
  const res = await admin("readings", { method: "POST", body: JSON.stringify({ sensor_id: ids.sensor, ts, moisture: 8, temperature: 21, light: 500, conductivity: 350 }) });
  expect(res.status).toBeLessThan(300);
  try {
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page.locator(".pc-tick")).toHaveCount(1);
    const main = page.locator(".pc-dock .pc-main-btn");
    await expect(main).toBeVisible();
    const before = await tops(page);

    await tripleTap(page, ".pc-dock .pc-main-btn");
    await expect(page.locator(".pc-dock [role=status]")).toBeVisible();
    await expect.poll(async () => (await waterings(ts)).length).toBe(1);
    expect(await tops(page), "Zeilen rücken nicht").toEqual(before);

    await expect(page.locator(".pc-dock button")).toBeEnabled();
    await tripleTap(page, ".pc-dock button");
    await expect(main).toBeVisible();
    await expect.poll(async () => (await waterings(ts)).length).toBe(0);
    await page.waitForTimeout(1_000);
    expect(await waterings(ts), "kein Tipp trägt wieder ein").toEqual([]);
    expect(await tops(page)).toEqual(before);
  } finally {
    await admin(`readings?sensor_id=eq.${ids.sensor}&ts=eq.${ts}`, { method: "DELETE" });
    await admin(`waterings?plant_id=eq.${ids.plant}&ts=gte.${ts}`, { method: "DELETE" });
  }
});

test("Pflanze: eintragen, ändern, löschen und rückgängig, ohne dass etwas rutscht", async ({ page }) => {
  test.skip(!ids.sensor, "kein Demo-Sensor");
  const ts = new Date().toISOString();
  const res = await admin("readings", { method: "POST", body: JSON.stringify({ sensor_id: ids.sensor, ts, moisture: 8, temperature: 21, light: 500, conductivity: 350 }) });
  expect(res.status).toBeLessThan(300);
  try {
    await page.goto(`/plants/${ids.plant}`, { waitUntil: "networkidle" });
    const main = page.locator(".pc-dock .pc-main-btn");
    await expect(main).toBeVisible();
    await expect(page.locator(".pc-strip__plot .m-chart__line")).toHaveAttribute("d", /^M/);
    const soil = () => page.locator(".pc-soil").evaluate((e) => Math.round(e.getBoundingClientRect().top + window.scrollY));
    const before = await soil();

    await tripleTap(page, ".pc-dock .pc-main-btn");
    await expect.poll(async () => (await waterings(ts)).length).toBe(1);
    expect(await soil(), "nichts rutscht").toBe(before);

    // the entry is in the list; change it
    await expect(page.locator(".pc-log li")).not.toHaveCount(0);
    await page.waitForTimeout(1_000);
    await page.locator(".pc-log button").first().click();
    const sheet = page.locator("dialog");
    await page.waitForTimeout(600); // the sheet ignores the second half of a double tap
    await sheet.locator(".input").first().fill("430");
    await sheet.locator(".pc-main-btn").click();
    await expect.poll(async () => (await waterings(ts))[0]?.amount_ml).toBe(430);
    await expect(sheet).toHaveCount(0);

    await page.waitForTimeout(1_000);
    await page.locator(".pc-log button").first().click();
    await page.waitForTimeout(600);
    await sheet.getByRole("button", { name: "Löschen", exact: true }).click();
    await sheet.getByRole("button", { name: "Ja, löschen" }).click();
    await expect.poll(async () => (await waterings(ts)).length).toBe(0);
    await expect(main, "nach dem Löschen wieder fällig").toBeVisible();

    await page.waitForTimeout(1_000);
    await main.click();
    await expect.poll(async () => (await waterings(ts)).length).toBe(1);
    await expect(page.locator("#act-undo")).toBeEnabled();
    await tripleTap(page, "#act-undo");
    await expect.poll(async () => (await waterings(ts)).length).toBe(0);
    await page.waitForTimeout(1_000);
    expect(await waterings(ts), "kein Tipp trägt wieder ein").toEqual([]);
  } finally {
    await admin(`readings?sensor_id=eq.${ids.sensor}&ts=eq.${ts}`, { method: "DELETE" });
    await admin(`waterings?plant_id=eq.${ids.plant}&ts=gte.${ts}`, { method: "DELETE" });
  }
});

test("Bereiche: jede Seite gehört zu genau einem", async ({ page }) => {
  for (const [path, name] of [["/", "Heute"], ["/rooms", "Zuhause"], [`/plants/${ids.plant}`, "Zuhause"], ["/settings/sensors", "Mehr"], ["/species", "Mehr"]]) {
    await page.goto(path);
    await expect(page.locator(".pc-tabs a[aria-current=page]")).toHaveText([name]);
  }
});
