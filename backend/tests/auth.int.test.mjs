// Integrationstest gegen ein lokales Supabase (`npx supabase start`): Konten nur auf Einladung (PLAN L-6, M10)
// und keine Daten ohne Anmeldung (M14). Braucht SUPABASE_URL und SUPABASE_ANON_KEY (aus `supabase status -o env`).
// Nur Fake-Werte, nie ein gehostetes Projekt.
import { test } from "node:test";
import assert from "node:assert/strict";

const url = process.env.SUPABASE_URL;
const anon = process.env.SUPABASE_ANON_KEY;
if (!url || !anon) throw new Error("SUPABASE_URL und SUPABASE_ANON_KEY fehlen – lokales Supabase starten");
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(url)) throw new Error("nur gegen lokales Supabase");

const headers = { apikey: anon, Authorization: `Bearer ${anon}`, "Content-Type": "application/json" };

test("Einstellungen melden: Registrierung abgeschaltet", async () => {
  const res = await fetch(`${url}/auth/v1/settings`, { headers });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.disable_signup, true, "Signups sind an");
  assert.equal(body.external?.email, true, "E-Mail-Anmeldung ist abgeschaltet – niemand käme mehr hinein");
});

test("signUp mit dem anon-Key scheitert", async () => {
  const res = await fetch(`${url}/auth/v1/signup`, {
    method: "POST",
    headers,
    body: JSON.stringify({ email: "fremd@example.invalid", password: "Fake-Passwort-123456" }),
  });
  assert.notEqual(res.status, 200, "Registrierung ohne Einladung hat geklappt");
  assert.ok(res.status >= 400 && res.status < 500, `unerwarteter Status ${res.status}`);
});

for (const table of ["plants", "rooms", "readings", "waterings", "species", "notify_settings", "internal_secrets", "sensor_assignments", "dismissed_waterings"]) {
  test(`ohne Anmeldung keine Zeilen aus ${table}`, async () => {
    const res = await fetch(`${url}/rest/v1/${table}?select=*&limit=1`, { headers });
    if (res.ok) assert.deepEqual(await res.json(), [], `${table} liefert Zeilen ohne Anmeldung`);
    else assert.ok(res.status === 401 || res.status === 403 || res.status === 404, `Status ${res.status}`);
  });
}
