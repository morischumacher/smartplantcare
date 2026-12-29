import assert from "node:assert/strict";
import { test } from "node:test";
import { compactSummary } from "./compact.ts";

const plant = (name: string, status: string, over = {}) => ({
  id: name.toLowerCase(),
  name,
  status,
  moisture: 23.6,
  recommended_ml: 250,
  next_watering_at: null,
  hints: [],
  ...over,
});

test("plants of all rooms, most urgent first, with room name and rounded moisture", () => {
  const out = compactSummary({
    generated_at: "2026-11-02T12:00:00Z",
    alerts: [{ kind: "humidity", severity: "warning", direction: "low", room: "Wohnzimmer", value: 31, message: "Luft zu trocken (31 %) – befeuchten" }],
    rooms: [
      { id: "r1", name: "Wohnzimmer", climate: { temperature: 21.3, humidity: 44.6, status: "ok" }, plants: [plant("Monstera", "ok")] },
      { id: null, name: "Ohne Raum", climate: null, plants: [plant("Efeutute", "water_now", { hints: [{ severity: "warning", message: "Gießen" }] })] },
    ],
  });
  assert.deepEqual(out.plants.map((p) => [p.name, p.room, p.moisture]), [["Efeutute", "Ohne Raum", 24], ["Monstera", "Wohnzimmer", 24]]);
  assert.equal(out.plants[0].hint, "Gießen");
  assert.deepEqual(out.alerts, [{ room: "Wohnzimmer", kind: "humidity", severity: "warning", message: "Luft zu trocken (31 %) – befeuchten" }]);
  assert.equal(out.plants[0].id, "efeutute");
  assert.equal(out.attention, 1);
  assert.deepEqual(out.rooms, [{ id: "r1", name: "Wohnzimmer", humidity: 45, temperature: 21.3, status: "ok" }]);
});

test("soaked plants and dead sensors are alerts of their room; 'soon' is not counted", () => {
  const climate = { temperature: 21, humidity: 45, status: "ok" };
  const rooms = [{ id: "r1", name: "Schlafzimmer", climate, plants: [
    plant("Bogenhanf", "ok", { moisture: 34, problem: "too_wet" }),
    plant("Efeutute", "no_data", { moisture: null, problem: "silent" }),
    plant("Palme", "no_data", { moisture: null, problem: null }), // has no sensor
    plant("Monstera", "water_soon"),
  ] }];
  const out = compactSummary({ generated_at: null, alerts: [{ kind: "temperature", severity: "critical", direction: "low", room: "Schlafzimmer", value: 9, message: "Zu kalt (9 °C) – wärmer stellen" }], rooms });
  assert.equal(out.attention, 0);
  assert.deepEqual(out.alerts.map((a) => a.message), ["Zu kalt (9 °C) – wärmer stellen", "Bogenhanf zu nass (34 %) – nicht gießen", "Efeutute: Sensor stumm (keine Werte) – Batterie prüfen"]);
  assert.ok(out.alerts.every((a) => a.room === "Schlafzimmer"));
});

test("gateway down: no alert per plant", () => {
  const rooms = [{ id: "r1", name: "Küche", climate: null, plants: [plant("A", "no_data", { problem: "silent" }), plant("B", "no_data", { problem: "silent" })] }];
  assert.deepEqual(compactSummary({ generated_at: null, alerts: [], rooms }).alerts, []);
});
