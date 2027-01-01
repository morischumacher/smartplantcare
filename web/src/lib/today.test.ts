import assert from "node:assert/strict";
import { test } from "node:test";
import { byDaysLeft, daysLeft, detectedMl, gatewayDown, heatingAir, kindOf, needsLook, roomAlerts, type TodayPlant } from "./today.ts";

const hint = (code: string) => ({ code, severity: "warning" as const, message: "" });
const NOW = Date.parse("2026-12-29T22:30:00Z"); // 23:30 in Wien
const JULY = Date.parse("2026-07-10T10:00:00Z");
const p = (o: Partial<TodayPlant> = {}): TodayPlant => ({
  id: "x", name: "X", moisture: 30, status: "ok", problem: null, last_reading_at: null, recommended_ml: null, next_watering_at: null, hints: [], pending_waterings: [], ml_per_point: 10, ...o,
});

test("jede Pflanze hat genau einen Zustand; zu nass und stumm gehen vor", () => {
  assert.equal(kindOf(p()), "rest");
  assert.equal(kindOf(p({ status: "water_now" })), "water");
  assert.equal(kindOf(p({ status: "water_soon" })), "soon");
  assert.equal(kindOf(p({ status: "water_now", hints: [hint("no_recovery")] })), "check");
  assert.equal(kindOf(p({ status: "water_now", problem: "too_wet" })), "wet");
  assert.equal(kindOf(p({ status: "no_data", problem: "silent" })), "silent");
  assert.equal(kindOf(p({ status: "no_data" })), "unknown");
  assert.equal(kindOf(p({ status: "no_data", last_reading_at: "2026-12-29T18:00:00Z" })), "silent", "seit 4 Stunden still ist nicht „kein Sensor“");
});

test("ansehen: Kälte, erkanntes Gießen, stumm; zu nass steht schon oben", () => {
  assert.equal(needsLook(p()), false);
  assert.equal(needsLook(p({ status: "water_now" })), false);
  for (const c of ["room_cold", "too_hot"]) assert.equal(needsLook(p({ hints: [hint(c)] })), true, c);
  assert.equal(needsLook(p({ hints: [hint("too_dark")] })), false, "dunkel ist keine Aufgabe für heute");
  assert.equal(needsLook(p({ pending_waterings: [{ ts: "", before: 10, peak: 20 }] })), true);
  assert.equal(needsLook(p({ status: "no_data", problem: "silent" })), true);
  assert.equal(needsLook(p({ problem: "too_wet", hints: [hint("stays_wet")] })), false);
});

test("Reichweite in Kalendertagen (Wien), nie eine Zahl ohne Grundlage", () => {
  assert.equal(daysLeft(p({ next_watering_at: "2026-12-29T23:10:00Z" }), NOW), 1, "0:10 Uhr ist morgen");
  assert.equal(daysLeft(p({ next_watering_at: "2027-01-06T11:00:00Z" }), NOW), 8);
  assert.equal(daysLeft(p({ status: "water_now", next_watering_at: "2027-01-06T11:00:00Z" }), NOW), 0);
  assert.equal(daysLeft(p({ status: "no_data", problem: "silent", next_watering_at: "2027-01-06T11:00:00Z" }), NOW), null);
  assert.equal(daysLeft(p(), NOW), null);
  const order = byDaysLeft([p({ id: "a" }), p({ id: "b", next_watering_at: "2027-01-06T11:00:00Z" }), p({ id: "c", status: "water_now" })], NOW);
  assert.deepEqual(order.map((x) => x.plant.id), ["c", "b", "a"]);
});

test("Gateway aus: einmal sagen; Pflanzen ohne Sensor sind kein Ausfall", () => {
  const silent = p({ status: "no_data", last_reading_at: "2026-12-29T18:00:00Z" });
  assert.equal(gatewayDown([silent, p({ status: "no_data" })]), true);
  assert.equal(gatewayDown([silent, p()]), false);
  assert.equal(gatewayDown([p({ status: "no_data" })]), false);
});

test("Raum-Alarm nur, wenn ihn keine Pflanze schon sagt", () => {
  const cold = { kind: "temperature" as const, direction: "low" as const, severity: "warning" as const, room: "Bad", value: 14, message: "" };
  const dry = { ...cold, kind: "humidity" as const };
  assert.deepEqual(roomAlerts([cold, dry], [{ name: "Bad", plants: [p({ hints: [hint("room_cold")] })] }], JULY), [dry]);
  assert.deepEqual(roomAlerts([cold], [{ name: "Bad", plants: [p()] }], JULY), [cold]);
  assert.deepEqual(roomAlerts(undefined, [], JULY), []);
});

test("trockene Luft beim Heizen ist kein Alarm, sehr trockene und feuchte schon", () => {
  assert.equal(heatingAir(31, NOW), true);
  assert.equal(heatingAir(24, NOW), false);
  assert.equal(heatingAir(31, JULY), false);
  assert.equal(heatingAir(null, NOW), false);
  const air = (value: number, direction: "low" | "high") => ({ kind: "humidity" as const, direction, severity: "warning" as const, room: "Bad", value, message: "" });
  assert.deepEqual(roomAlerts([air(31, "low")], [], NOW), []);
  assert.equal(roomAlerts([air(20, "low"), air(75, "high")], [], NOW).length, 2);
});

test("erkannte Menge wird geschätzt, ohne Lernwert nicht erfunden", () => {
  const w = [{ ts: "", before: 20, peak: 47 }];
  assert.equal(detectedMl(p({ pending_waterings: w })), 270);
  assert.equal(detectedMl(p({ pending_waterings: w, ml_per_point: null })), null);
  assert.equal(detectedMl(p()), null);
});
