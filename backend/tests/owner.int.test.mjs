// Integrationstest gegen ein lokales Supabase: nur das Besitzer-Konto sieht und ändert Daten (RLS mit Besitzerprüfung).
// Ein zweites Konto (z. B. später versehentlich angelegt) bekommt nichts. Nur Fake-Werte, nie ein gehostetes Projekt.
// Die Konten werden am Ende gelöscht, damit das E2E-Konto danach wieder das erste (= Besitzer) ist.
import { test, after } from "node:test";
import assert from "node:assert/strict";

const url = process.env.SUPABASE_URL;
const anon = process.env.SUPABASE_ANON_KEY;
const admin = process.env.SUPABASE_ADMIN_KEY;
if (!url || !anon || !admin) throw new Error("SUPABASE_URL, SUPABASE_ANON_KEY und SUPABASE_ADMIN_KEY fehlen");
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(url)) throw new Error("nur gegen lokales Supabase");

const adminHeaders = { apikey: admin, "Content-Type": "application/json", ...(admin.startsWith("sb_") ? {} : { Authorization: `Bearer ${admin}` }) };
const PASSWORD = "Fake-Passwort-123456";
const created = [];

async function account(email) {
  const res = await fetch(`${url}/auth/v1/admin/users`, { method: "POST", headers: adminHeaders, body: JSON.stringify({ email, password: PASSWORD, email_confirm: true }) });
  assert.equal(res.status, 200, `Konto ${email}: ${res.status} ${await res.clone().text()}`);
  created.push((await res.json()).id);
  const login = await fetch(`${url}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: anon, "Content-Type": "application/json" }, body: JSON.stringify({ email, password: PASSWORD }) });
  assert.equal(login.status, 200);
  const token = (await login.json()).access_token;
  return { apikey: anon, Authorization: `Bearer ${token}`, "Content-Type": "application/json", Prefer: "return=representation" };
}

after(async () => {
  for (const id of created) await fetch(`${url}/auth/v1/admin/users/${id}`, { method: "DELETE", headers: adminHeaders });
});

test("Besitzer legt an und liest; zweites Konto sieht nichts und kann nichts ändern", async () => {
  const owner = await account("besitzer-test@example.com");
  const stranger = await account("zweites-konto@example.com");

  const ins = await fetch(`${url}/rest/v1/rooms`, { method: "POST", headers: owner, body: JSON.stringify({ name: "Testraum" }) });
  assert.equal(ins.status, 201, `Besitzer kann nicht anlegen: ${await ins.clone().text()}`);
  const [room] = await ins.json();

  const own = await fetch(`${url}/rest/v1/rooms?id=eq.${room.id}&select=id`, { headers: owner });
  assert.deepEqual(await own.json(), [{ id: room.id }]);

  const seen = await fetch(`${url}/rest/v1/rooms?select=id`, { headers: stranger });
  assert.deepEqual(await seen.json(), [], "zweites Konto sieht Räume");

  const upd = await fetch(`${url}/rest/v1/rooms?id=eq.${room.id}`, { method: "PATCH", headers: stranger, body: JSON.stringify({ name: "übernommen" }) });
  assert.deepEqual(upd.ok ? await upd.json() : [], [], "zweites Konto ändert Räume");

  const add = await fetch(`${url}/rest/v1/rooms`, { method: "POST", headers: stranger, body: JSON.stringify({ name: "fremd" }) });
  assert.ok(add.status >= 400, `zweites Konto legt an: ${add.status}`);

  const files = await fetch(`${url}/storage/v1/object/list/plant-photos`, { method: "POST", headers: stranger, body: JSON.stringify({ prefix: "" }) });
  assert.deepEqual(files.ok ? await files.json() : [], [], "zweites Konto listet Fotos");

  await fetch(`${url}/rest/v1/rooms?id=eq.${room.id}`, { method: "DELETE", headers: owner });
});
