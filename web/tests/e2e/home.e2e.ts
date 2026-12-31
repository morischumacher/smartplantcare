// Zuhause und Mehr (Loop 4, Etappe 3): Leiste unten bleibt antippbar, Archiv ist zurücknehmbar, Kanne ist freiwillig.
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

const ids = JSON.parse(readFileSync("tests/e2e/.auth/ids.json", "utf8")) as { plant: string; sensor: string | null };

function admin(path: string, init: RequestInit = {}) {
  const key = process.env.E2E_SUPABASE_ADMIN_KEY!;
  const headers: Record<string, string> = { apikey: key, "Content-Type": "application/json" };
  if (!key.startsWith("sb_")) headers.Authorization = `Bearer ${key}`;
  return fetch(`${process.env.E2E_SUPABASE_URL}/rest/v1/${path}`, { ...init, headers });
}

test("die drei Bereiche liegen über allem, auch über dem Grundriss", async ({ page }) => {
  await page.goto("/rooms", { waitUntil: "networkidle" });
  const steps = await page.evaluate(() => Math.ceil((document.documentElement.scrollHeight - innerHeight) / 100));
  for (let i = 0; i <= steps; i++) {
    const hit = await page.evaluate((y) => {
      scrollTo(0, y);
      return [...document.querySelectorAll(".pc-tabs a")].every((a) => {
        const r = a.getBoundingClientRect();
        return a.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      });
    }, i * 100);
    expect(hit, `bei ${i * 100} px`).toBe(true);
  }
});

test("archivieren und sofort zurückholen, der Sensor kommt mit", async ({ page }) => {
  const links = async () => (await (await admin(`plant_sensors?select=sensor_id&plant_id=eq.${ids.plant}&order=sensor_id`)).json()) as unknown[];
  const before = await links();
  try {
    await page.goto(`/plants/${ids.plant}/settings`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Pflanze archivieren" }).click();
    await page.waitForURL(/archived=/);
    expect(await links()).toEqual([]);
    await page.locator(".pc-undo button").click();
    await expect(page.locator(".pc-undo")).toHaveCount(0);
    expect(await links()).toEqual(before);
  } finally {
    await admin(`plants?id=eq.${ids.plant}`, { method: "PATCH", body: JSON.stringify({ archived_at: null }) });
    if ((await links()).length === 0 && before.length > 0)
      await admin("plant_sensors", { method: "POST", body: JSON.stringify(before.map((l) => ({ plant_id: ids.plant, ...(l as object) }))) });
  }
});

test("Kanne: Größe eintragen, falsche Größe ablehnen, wieder ohne", async ({ page }) => {
  const size = async () => ((await (await admin("care_settings?select=can_ml")).json()) as { can_ml: number | null }[])[0].can_ml;
  try {
    await page.goto("/settings/can", { waitUntil: "networkidle" });
    const field = page.locator("input[name=litres]");
    const save = page.getByRole("button", { name: "Speichern" });
    await field.fill("1,5");
    await save.click();
    await expect.poll(size).toBe(1500);
    await field.fill("90");
    await save.click();
    await expect(page.locator("main .m-field__error")).toBeVisible();
    expect(await size()).toBe(1500);
    await page.getByRole("button", { name: "Keine Kanne" }).click();
    await save.click();
    await expect.poll(size).toBe(null);
  } finally {
    await admin("care_settings?id=eq.true", { method: "PATCH", body: JSON.stringify({ can_ml: null }) });
  }
});
