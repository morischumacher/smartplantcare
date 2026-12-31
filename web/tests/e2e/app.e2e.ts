// Seiten hinter dem Login, angemeldet, Fake-Daten: CSP (P10), Cookies (P7), Überlauf (F25), axe (F1, Ausgangsmessung).
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";

const ids = JSON.parse(readFileSync("tests/e2e/.auth/ids.json", "utf8")) as { plant: string; room: string; species: string | null };

const PAGES = [
  "/",
  `/plants/${ids.plant}`,
  `/plants/${ids.plant}/settings`,
  "/plants/new",
  "/rooms",
  `/rooms/${ids.room}`,
  "/settings",
  "/settings/ai",
  "/rooms/archive",
  "/settings/notifications",
  "/rooms/new",
  "/settings/can",
  "/settings/account",
  "/settings/sensors",
  "/settings/vacation",
  "/settings/watering",
  "/species",
  ...(ids.species ? [`/species/${ids.species}`] : []),
];

// Breite Ersatzschrift (Mo’s Standard M7): die CI hat andere Schriften als ein Mac.
const WIDE_FONT = `*{font-family:"DejaVu Sans",Verdana,sans-serif !important}`;

async function open(page: Page, path: string) {
  const violations: string[] = [];
  page.on("console", (m) => {
    if (/Content Security Policy|Refused to/.test(m.text())) violations.push(m.text().slice(0, 200));
  });
  // Server-HTML und Browser müssen dasselbe zeigen (React #418 ff.) – Server rechnet in UTC, der Browser in Wien.
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 200)));
  const res = await page.goto(path, { waitUntil: "networkidle" });
  expect(errors, "Fehler im Browser").toEqual([]);
  // Die Fehlerseite (app/error.tsx) antwortet mit 200 und ist selbst barrierefrei: ohne diese Zeile blieben alle
  // Prüfungen grün, während keine Seite Daten zeigt (Loop 2, It. 2: `summary` lieferte lokal 503).
  await expect(page.locator("[data-error-page]")).toHaveCount(0);
  return { res, violations };
}

for (const path of PAGES) {
  test(`${path}: lädt angemeldet, 0 CSP-Verstöße`, async ({ page }) => {
    const { res, violations } = await open(page, path);
    expect(res?.status(), "Status").toBeLessThan(400);
    expect(new URL(page.url()).pathname).toBe(path);
    expect(violations).toEqual([]);
  });

  test(`${path}: kein seitliches Scrollen (Ersatzschrift)`, async ({ page }) => {
    await open(page, path);
    await page.addStyleTag({ content: WIDE_FONT }).catch(() => {});
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  for (const scheme of ["light", "dark"] as const) {
    // F1: 0 Verstöße (Standard-Regelsatz), Pflicht seit 2026-12-10.
    test(`${path}: axe ${scheme} – 0 Verstöße`, async ({ page }, info) => {
      await page.emulateMedia({ colorScheme: scheme });
      await open(page, path);
      const result = await new AxeBuilder({ page }).analyze();
      const ids = result.violations.map((v) => `${v.id}×${v.nodes.length}`);
      info.annotations.push({ type: "axe", description: `${info.project.name} ${scheme} ${path}: ${ids.join(", ") || "0"}` });
      console.log(`AXE ${info.project.name} ${scheme} ${path} ${result.violations.length} ${ids.join(",")}`);
      // Details für die Behebung: Farbpaar, Verhältnis und Selektor je Kontrast-Fund; Selektor je sonstigem Fund.
      for (const v of result.violations) {
        for (const n of v.nodes) {
          const d = (n.any[0]?.data ?? {}) as { fgColor?: string; bgColor?: string; contrastRatio?: number };
          const where = String(n.target[0]).slice(0, 90);
          if (v.id === "color-contrast") console.log(`AXEC ${scheme} ${d.fgColor} ${d.bgColor} ${d.contrastRatio} ${where}`);
          else console.log(`AXEN ${v.id} ${where}`);
        }
      }
      expect(ids).toEqual([]);
    });
  }
}

test("Sitzungs-Cookies: host-only, Secure, SameSite=Lax", async ({ page, context }) => {
  await page.goto("/");
  const sb = (await context.cookies()).filter((c) => c.name.startsWith("sb-"));
  expect(sb.length).toBeGreaterThan(0);
  for (const c of sb) {
    expect(c.domain, c.name).toBe("127.0.0.1"); // ohne führenden Punkt = host-only
    expect(c.secure, c.name).toBe(true);
    expect(c.sameSite, c.name).toBe("Lax");
    expect(c.path, c.name).toBe("/");
  }
});
