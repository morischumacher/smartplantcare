// Bildschirmfotos aller Seiten in DE und EN mit Fake-Daten (P15): Grundlage für die UI-Prüfer-Runden.
// Die CI lädt den Ordner `screens/` als Artefakt hoch.
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

const ids = JSON.parse(readFileSync("tests/e2e/.auth/ids.json", "utf8")) as { plant: string; room: string; species: string | null };

const PAGES: [string, string][] = [
  ["uebersicht", "/"],
  ["pflanze", `/plants/${ids.plant}`],
  ["pflanze-bearbeiten", `/plants/${ids.plant}/settings`],
  ["neue-pflanze", "/plants/new"],
  ["raum", `/rooms/${ids.room}`],
  ["einstellungen", "/settings"],
  ["ki-kosten", "/settings/ai"],
  ["archiv", "/settings/archive"],
  ["benachrichtigungen", "/settings/notifications"],
  ["raeume", "/settings/rooms"],
  ["sensoren", "/settings/sensors"],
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
      await page.screenshot({ path: `screens/${info.project.name}-${lang}-${name}.png`, fullPage: true });
    });
  }
}
