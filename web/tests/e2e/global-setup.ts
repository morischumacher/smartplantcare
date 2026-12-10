// Legt das Test-Konto im lokalen Supabase an (Admin-API, nur Fake-Daten), meldet es über die echte Login-Seite an
// und merkt sich Kennungen der Demo-Daten für die Seiten-Tests.
import { chromium, type FullConfig } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";

export const E2E_USER = { email: "e2e-plantcare@example.com", password: "Fake-Passwort-E2E-2026" };

function env(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} fehlt – E2E nur über make check-integration`);
  return v;
}

export default async function globalSetup(config: FullConfig) {
  const url = env("E2E_SUPABASE_URL");
  if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(url)) throw new Error("E2E nur gegen lokales Supabase");
  const admin = env("E2E_SUPABASE_ADMIN_KEY");
  // Neue sb_secret_-Schlüssel nur im apikey-Header, alte JWT-Schlüssel zusätzlich als Bearer.
  const h: Record<string, string> = { apikey: admin, "Content-Type": "application/json" };
  if (!admin.startsWith("sb_")) h.Authorization = `Bearer ${admin}`;

  const created = await fetch(`${url}/auth/v1/admin/users`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({ ...E2E_USER, email_confirm: true }),
  });
  if (!created.ok) {
    // 422 nur dann in Ordnung, wenn das Konto schon existiert – sonst laut scheitern.
    const body = (await created.json().catch(() => ({}))) as { error_code?: string; code?: string };
    const code = body.error_code ?? body.code ?? "";
    if (!(created.status === 422 && /exists/.test(code))) throw new Error(`Test-Konto: Status ${created.status} ${code}`);
  }

  // Vorbedingung: Anmeldung direkt gegen Supabase (mit dem Schlüssel, den auch die App nutzt).
  const pub = env("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  const direct = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: pub, "Content-Type": "application/json" },
    body: JSON.stringify(E2E_USER),
  });
  if (!direct.ok) {
    const body = (await direct.json().catch(() => ({}))) as { error_code?: string; code?: string; msg?: string };
    throw new Error(`Direkte Anmeldung: Status ${direct.status} ${body.error_code ?? body.code ?? ""} ${(body.msg ?? "").slice(0, 120)}`);
  }

  const get = async (path: string) => {
    const res = await fetch(`${url}/rest/v1/${path}`, { headers: h });
    if (!res.ok) throw new Error(`${path}: Status ${res.status}`);
    return (await res.json()) as { id: string }[];
  };
  const [plant] = await get("plants?select=id&limit=1");
  const [room] = await get("rooms?select=id&limit=1");
  const [species] = await get("species?select=id&limit=1");
  const [sensor] = await get("sensors?select=id&type=eq.flower_care&limit=1");
  if (!plant || !room) throw new Error("Demo-Daten fehlen (demo.sql nicht eingespielt?)");
  mkdirSync("tests/e2e/.auth", { recursive: true });
  writeFileSync("tests/e2e/.auth/ids.json", JSON.stringify({ plant: plant.id, room: room.id, species: species?.id ?? null, sensor: sensor?.id ?? null }));

  const baseURL = config.projects[0].use.baseURL!;
  const browser = await chromium.launch();
  const page = await browser.newPage({ locale: "de-DE" });
  await page.goto(`${baseURL}/login`);
  await page.getByLabel(/^(E-Mail|Email)$/i).fill(E2E_USER.email);
  await page.getByLabel(/^(Passwort|Password)$/i).fill(E2E_USER.password);
  const logs: string[] = [];
  page.on("console", (m) => logs.push(`${m.type()}: ${m.text().slice(0, 200)}`));
  page.on("response", (r) => {
    if (r.status() >= 400) logs.push(`HTTP ${r.status()} ${new URL(r.url()).pathname}`);
  });
  await page.getByRole("button", { name: /^(Anmelden|Sign in)$/i }).click();
  try {
    await page.waitForURL(`${baseURL}/`, { timeout: 30_000 });
  } catch (e) {
    // Diagnose ohne Geheimnisse: Adresse, sichtbarer Text, Namen der Cookies, Konsole.
    const text = (await page.locator("main").innerText().catch(() => "")).slice(0, 300);
    const cookies = (await page.context().cookies()).map((c) => `${c.name}(secure=${c.secure})`);
    console.error(`E2E-Login gescheitert: url=${page.url()}\ntext=${text}\ncookies=${cookies.join(",")}\n${logs.join("\n")}`);
    throw e;
  }
  await page.context().storageState({ path: "tests/e2e/.auth/state.json" });
  await browser.close();
}
