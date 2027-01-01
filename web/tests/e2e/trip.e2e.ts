// Abreise (Loop 4, Etappe 4): Plan ohne Speichern, eintragen, ändern, löschen und zurückholen.
import { test, expect } from "@playwright/test";

function admin(path: string, init: RequestInit = {}) {
  const key = process.env.E2E_SUPABASE_ADMIN_KEY!;
  const headers: Record<string, string> = { apikey: key, "Content-Type": "application/json" };
  if (!key.startsWith("sb_")) headers.Authorization = `Bearer ${key}`;
  return fetch(`${process.env.E2E_SUPABASE_URL}/rest/v1/${path}`, { ...init, headers });
}
type Trip = { id: string; starts_on: string; ends_on: string };
const trips = async () => (await (await admin("vacations?select=id,starts_on,ends_on&order=starts_on")).json()) as Trip[];

test("Abreise planen, eintragen, ändern, löschen, rückgängig", async ({ page }) => {
  const before = (await trips()).map((t) => t.id);
  const mine = async () => (await trips()).filter((t) => !before.includes(t.id));
  test.skip(before.length > 0, "es gibt schon eine Abreise");
  try {
    await page.goto("/settings/vacation", { waitUntil: "networkidle" });
    await expect(page.locator(".pc-say [role=status]")).not.toBeEmpty();
    expect(await mine()).toHaveLength(0);

    // zu kurz: sagt es und speichert nicht
    const [from, to] = [page.getByLabel("Weg ab"), page.getByLabel("Zurück am")];
    const start = await from.inputValue();
    await to.fill(start);
    await expect(page.getByRole("button", { name: "Abreise eintragen" })).toBeDisabled();

    await page.getByRole("button", { name: "2 Wochen" }).click();
    await page.getByRole("button", { name: "Abreise eintragen" }).dblclick();
    await expect(page.locator(".pc-trip-saved")).toContainText("Eingetragen");
    expect(await mine()).toHaveLength(1);

    await page.getByRole("button", { name: "3 Wochen" }).click();
    await page.getByRole("button", { name: "Änderung speichern" }).click();
    await expect(page.locator(".pc-trip-saved")).toContainText("Eingetragen");
    const [trip] = await mine();
    expect((Date.parse(trip.ends_on) - Date.parse(trip.starts_on)) / 86_400_000).toBe(21);

    await page.getByRole("button", { name: "Löschen" }).click();
    await expect(page.locator(".pc-trip-saved")).toContainText("gelöscht");
    expect(await mine()).toHaveLength(0);
    // etwas anderes planen geht gleich wieder, zurück zu den alten Daten bringt „Rückgängig“ zurück
    await page.getByRole("button", { name: "2 Wochen" }).click();
    await expect(page.getByRole("button", { name: "Abreise eintragen" })).toBeEnabled();
    await page.getByRole("button", { name: "3 Wochen" }).click();
    await page.getByRole("button", { name: "Rückgängig" }).click();
    await expect(page.locator(".pc-trip-saved")).toContainText("Eingetragen");
    expect(await mine()).toMatchObject([{ starts_on: trip.starts_on, ends_on: trip.ends_on }]);
  } finally {
    for (const t of await mine()) await admin(`vacations?id=eq.${t.id}`, { method: "DELETE" });
  }
});
