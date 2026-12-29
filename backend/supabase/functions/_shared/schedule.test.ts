import assert from "node:assert/strict";
import { test } from "node:test";
import { applyRoutine, planPlant, sameDay, wateringDays, pourable } from "./schedule.ts";

const DAY = 86_400_000;
// Monday 2026-11-23, 09:00 Berlin
const MON = Date.parse("2026-11-23T08:00:00Z");
const SUN = 7;
const WED = 3;

test("watering days: the coming chosen weekdays at noon, today included", () => {
  const days = wateringDays([SUN, WED], MON, 14);
  assert.equal(new Date(days[0]).toISOString(), "2026-11-25T11:00:00.000Z"); // Wed
  assert.equal(new Date(days[1]).toISOString(), "2026-11-29T11:00:00.000Z"); // Sun
  assert.ok(sameDay(wateringDays([1], MON, 7)[0], MON)); // Monday itself
  assert.deepEqual(wateringDays([], MON), []);
});

const plant = { moisture: 40, min: 15, max: 45, dry_rate_per_day: 3, ml_per_point: 10, next_at: MON + (25 / 3) * DAY };

test("a plant that lasts until a later watering day waits for it", () => {
  // 40 % falling 3/day reaches 15 % after ~8.3 days (Tue next week); watering days: Sundays only
  const p = planPlant(plant, wateringDays([SUN], MON), MON)!;
  assert.equal(p.kind, "day");
  assert.equal(new Date(p.at).toISOString(), "2026-11-29T11:00:00.000Z"); // this Sunday, next Sunday is too late
  // on Sunday it is at 40 - 3*6.1 ≈ 21.6 → (45 - 21.6) * 10 ≈ 230 ml
  assert.equal(p.ml, 230);
  assert.equal(p.too_fast, false);
});

test("a plant that gets too dry before the next watering day gets an extra day", () => {
  const dry = { ...plant, moisture: 20, next_at: MON + (5 / 3) * DAY };
  const p = planPlant(dry, wateringDays([SUN], MON), MON)!;
  assert.equal(p.kind, "extra");
  assert.equal(p.at, dry.next_at);
});

test("too fast for the routine: even full it doesn't last a week", () => {
  const thirsty = { ...plant, dry_rate_per_day: 6, next_at: MON + (25 / 6) * DAY };
  const p = planPlant(thirsty, wateringDays([SUN], MON), MON)!;
  assert.equal(p.too_fast, true); // (45 - 15) / 6 = 5 days < 7
});

test("no plan without data", () => {
  assert.equal(planPlant({ ...plant, moisture: null }, wateringDays([SUN], MON), MON), null);
  assert.equal(planPlant({ ...plant, dry_rate_per_day: null }, wateringDays([SUN], MON), MON), null);
});

test("applyRoutine: due on the watering day, soon two days before, ok otherwise", () => {
  const base = { status: "ok", moisture: 40, min: 15, max: 45, next_watering_at: MON + (25 / 3) * DAY, recommended_ml: null, dry_rate_per_day: 3, ml_per_point: 10, hints: [] };
  const sunday = Date.parse("2026-11-29T08:00:00Z");
  const onDay = applyRoutine({ ...base, moisture: 22, next_watering_at: sunday + (7 / 3) * DAY }, wateringDays([SUN], sunday), sunday);
  assert.equal(onDay.status, "water_now");
  assert.equal(onDay.recommended_ml, 230);
  const friday = Date.parse("2026-11-27T08:00:00Z");
  assert.equal(applyRoutine({ ...base, moisture: 28 }, wateringDays([SUN], friday), friday).status, "water_soon");
  assert.equal(applyRoutine(base, wateringDays([SUN], MON), MON).status, "ok");
  assert.equal(applyRoutine(base, [], MON).routine, null);
  const justWatered = applyRoutine({ ...base, hints: [{ code: "just_watered", severity: "info", message: "" }] }, wateringDays([SUN], MON), MON);
  assert.equal(justWatered.routine, null);
});

const sunday = Date.parse("2026-11-29T08:00:00Z");
const onSunday = { status: "ok", moisture: 22, min: 15, max: 45, next_watering_at: sunday + DAY, recommended_ml: null, dry_rate_per_day: 5, ml_per_point: 10, hints: [] };

test("already too dry on a watering day: watered today, not 'in between'", () => {
  const r = applyRoutine({ ...onSunday, status: "water_now", moisture: 12, next_watering_at: null, recommended_ml: 330 }, wateringDays([SUN], sunday), sunday);
  assert.equal(r.status, "water_now");
  assert.equal(r.routine?.kind, "day");
  assert.ok(!r.hints.some((h) => h.code === "extra_watering"));
  assert.ok(Math.abs(r.recommended_ml! - 330) <= 20); // dries a little until noon
});

test("the watering day ends: still full or watered within 24 hours is not 'water now' again", () => {
  // even full it lasts only 6 days, so without this rule every Sunday would ask forever
  const full = applyRoutine({ ...onSunday, moisture: 44, next_watering_at: sunday + 5.8 * DAY }, wateringDays([SUN], sunday), sunday);
  assert.equal(full.status, "ok");
  const watered = applyRoutine({ ...onSunday, moisture: 30, resting: true }, wateringDays([SUN], sunday), sunday);
  assert.notEqual(watered.status, "water_now");
  assert.equal(applyRoutine({ ...onSunday, moisture: 30 }, wateringDays([SUN], sunday), sunday).status, "water_now");
});

test("too wet: a watering day never asks for water; barely risen: no amount", () => {
  const hint = (code: string) => [{ code, severity: "warning" as const, message: "" }];
  assert.equal(applyRoutine({ ...onSunday, hints: hint("stays_wet") }, wateringDays([SUN], sunday), sunday).status, "ok");
  assert.equal(applyRoutine({ ...onSunday, hints: hint("no_recovery") }, wateringDays([SUN], sunday), sunday).recommended_ml, null);
});

test("watered on the watering day, does not last a week: no 'water in between' before it is due", () => {
  const r = (now: number, moisture: number, resting: boolean) =>
    applyRoutine({ ...onSunday, moisture, resting, next_watering_at: now + ((moisture - 15) / 5) * DAY }, wateringDays([SUN], now), now);
  assert.ok(!r(sunday, 44, true).hints.some((h) => h.code === "extra_watering"));
  assert.ok(r(sunday + 4 * DAY, 22, false).hints.some((h) => h.code === "extra_watering"));
});

test("amounts are measurable: 50 ml steps, small pots 10 ml", () => {
  assert.deepEqual([230, 740, 1110, 150, 149, 63, 4, null].map((x) => pourable(x)), [250, 750, 1100, 150, 150, 60, 10, null]);
  assert.deepEqual([pourable(180, 180), pourable(180, 400), pourable(18, 18)], [150, 200, 10], "the limit stays a limit");
});
