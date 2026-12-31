// Bildschirmfotos aller Seiten in DE und EN mit Fake-Daten (P15): Grundlage für die UI-Prüfer-Runden.
// Die CI lädt den Ordner `screens/` als Artefakt hoch. Loop 2 (momacher): zusätzlich DE dunkel und DE bei 1440 px.
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

const ids = JSON.parse(readFileSync("tests/e2e/.auth/ids.json", "utf8")) as { plant: string; room: string; species: string | null };

const PAGES: [string, string][] = [
  ["heute", "/"],
  ["zuhause", "/rooms"],
  ["pflanze", `/plants/${ids.plant}`],
  ["pflanze-bearbeiten", `/plants/${ids.plant}/settings`],
  ["neue-pflanze", "/plants/new"],
  ["raum", `/rooms/${ids.room}`],
  ["mehr", "/settings"],
  ["ki-kosten", "/settings/ai"],
  ["archiv", "/rooms/archive"],
  ["benachrichtigungen", "/settings/notifications"],
  ["raeume", "/rooms/new"],
  ["sensoren", "/settings/sensors"],
  ["kanne", "/settings/can"],
  ["konto", "/settings/account"],
  ["urlaub", "/settings/vacation"],
  ["giesstage", "/settings/watering"],
  ["arten", "/species"],
  ...(ids.species ? [["art", `/species/${ids.species}`] as [string, string]] : []),
];

for (const lang of ["de", "en"] as const) {
  for (const [name, path] of PAGES) {
    test(`Bild ${lang} ${name}`, async ({ page, context, baseURL }, info) => {
      await context.addCookies([{ name: "lang", value: lang, url: baseURL! }]);
      await page.goto(path, { waitUntil: "networkidle" });
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
      await expect(page.locator("[data-error-page]")).toHaveCount(0);
      await page.screenshot({ path: `screens/${info.project.name}-${lang}-${name}.png`, fullPage: true });
    });
  }
}

for (const [name, path] of PAGES) {
  test(`Bild de dunkel ${name}`, async ({ page, context, baseURL }, info) => {
    await context.addCookies([{ name: "lang", value: "de", url: baseURL! }]);
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto(path, { waitUntil: "networkidle" });
    await expect(page.locator("[data-error-page]")).toHaveCount(0);
    await page.screenshot({ path: `screens/${info.project.name}-de-dunkel-${name}.png`, fullPage: true });
  });
  test(`Bild de 1440 ${name}`, async ({ page, context, baseURL }, info) => {
    test.skip(info.project.name !== "laptop", "1440 nur im Laptop-Projekt");
    await context.addCookies([{ name: "lang", value: "de", url: baseURL! }]);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(path, { waitUntil: "networkidle" });
    await expect(page.locator("[data-error-page]")).toHaveCount(0);
    await page.screenshot({ path: `screens/1440-de-${name}.png`, fullPage: true });
  });
}
