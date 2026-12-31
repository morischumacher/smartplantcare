// Integrationstest gegen ein lokales Supabase: Der Verlauf gehört zur Pflanze, nicht zum Sensor. Zieht ein Sensor um,
// bleibt der alte Verlauf bei der alten Pflanze. Nur Fake-Werte, nie ein gehostetes Projekt.
import { test, after } from "node:test";
import assert from "node:assert/strict";

const url = process.env.SUPABASE_URL;
const anon = process.env.SUPABASE_ANON_KEY;
const admin = process.env.SUPABASE_ADMIN_KEY;
if (!url || !anon || !admin) throw new Error("SUPABASE_URL, SUPABASE_ANON_KEY und SUPABASE_ADMIN_KEY fehlen");
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(url)) throw new Error("nur gegen lokales Supabase");

const key = (k) => ({ apikey: k, "Content-Type": "application/json", Prefer: "return=representation", ...(k.startsWith("sb_") ? {} : { Authorization: `Bearer ${k}` }) });
const call = async (path, method = "GET", body, k = admin) => {
  const res = await fetch(`${url}/rest/v1/${path}`, { method, headers: key(k), body: body && JSON.stringify(body) });
  return { status: res.status, data: await res.json().catch(() => null) };
};
const ok = async (...args) => {
  const r = await call(...args);
  assert.ok(r.status < 300, `${args[1] ?? "GET"} ${args[0]}: ${r.status} ${JSON.stringify(r.data)}`);
  return r.data;
};
const MAC = "DE:AD:BE:EF:00:77";
const HOUR = 3_600_000;
const ago = (h) => new Date(Date.now() - h * HOUR).toISOString();

after(async () => {
  await call("plants?name=in.(Umzug-A,Umzug-B)", "DELETE");
  await call(`sensors?mac=eq.${MAC}`, "DELETE");
});

test("Sensor zieht um: jede Pflanze behält ihren Verlauf", async () => {
  const [a] = await ok("plants", "POST", { name: "Umzug-A" });
  const [b] = await ok("plants", "POST", { name: "Umzug-B" });
  const [s] = await ok("sensors", "POST", { mac: MAC, type: "flower_care" });
  await ok("readings", "POST", [100, 80, 60, 40, 20].map((h) => ({ sensor_id: s.id, ts: ago(h), moisture: 30, temperature: 20, light: 100, conductivity: 300 })));
  const history = async (p, k) => call("rpc/plant_history", "POST", { p_plant_id: p.id, p_since: ago(24 * 30) }, k);

  await ok("plant_sensors", "POST", { plant_id: a.id, sensor_id: s.id });
  assert.deepEqual((await history(a)).data, [], "Werte von vor dem Einstecken zählen nicht");
  await ok(`sensor_assignments?plant_id=eq.${a.id}`, "PATCH", { started_at: ago(90) });
  assert.equal((await history(a)).data.length, 4);

  // Umzug vor 50 Stunden
  await ok(`plant_sensors?plant_id=eq.${a.id}&sensor_id=eq.${s.id}`, "DELETE");
  await ok(`sensor_assignments?plant_id=eq.${a.id}`, "PATCH", { ended_at: ago(50) });
  await ok("plant_sensors", "POST", { plant_id: b.id, sensor_id: s.id });
  await ok(`sensor_assignments?plant_id=eq.${b.id}`, "PATCH", { started_at: ago(50) });
  assert.equal((await history(a)).data.length, 2, "A behält nur ihre Zeit");
  assert.equal((await history(b)).data.length, 2, "B beginnt mit dem Umzug");
  const hourly = await ok("rpc/plant_hourly", "POST", { p_plant_id: a.id, p_since: ago(24 * 30) });
  assert.equal(hourly.length, 2, "Lernen rechnet mit denselben Zeiten");

  const outside = await history(a, anon);
  assert.ok(outside.status >= 400, `ohne Anmeldung: ${outside.status}`);
  const rows = await call("sensor_assignments?select=id", "GET", undefined, anon);
  assert.ok(rows.status >= 400 || rows.data.length === 0);

  // Pflanze weg: nichts bleibt übrig
  await ok(`plants?id=eq.${b.id}`, "DELETE");
  assert.deepEqual(await ok(`sensor_assignments?plant_id=eq.${b.id}`), []);
});
