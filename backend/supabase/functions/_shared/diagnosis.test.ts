import { test } from "node:test";
import assert from "node:assert/strict";
import { diagnose, isUrgent, looksDry, type DiagnosisInput } from "./diagnosis.ts";

const NOW = Date.parse("2026-12-29T12:00:00Z");
const DAY = 86_400_000;
const base: DiagnosisInput = { status: "ok", moisture: 30, max: 45, dry_rate_per_day: 2, resting: false, hints: [], photo: null, now: NOW };
const hints = (...codes: string[]) => codes.map((code) => ({ code }));
const photo = { taken_at: NOW - 5 * DAY, summary: "Blätter hängen leicht.", step: "Gleichmäßiger gießen." };

test("nothing wrong: no diagnosis, also when she is merely thirsty", () => {
  assert.equal(diagnose(base), null);
  assert.equal(diagnose({ ...base, status: "water_now", moisture: 12 }), null);
  assert.equal(diagnose({ ...base, hints: hints("just_watered", "relearning", "confirm_watering") }), null);
});

test("wet beats everything, wet and cold is its own cause", () => {
  assert.equal(diagnose({ ...base, moisture: 55, hints: hints("too_dark", "stays_wet"), photo })?.cause, "wet");
  assert.equal(diagnose({ ...base, moisture: 55, hints: hints("stays_wet", "room_cold") })?.cause, "wet_cold");
});

test("drooping and dry is thirst, drooping and wet is not", () => {
  assert.equal(diagnose({ ...base, status: "water_now", moisture: 12, photo, looks_dry: true })?.cause, "thirst");
  assert.equal(diagnose({ ...base, moisture: 55, hints: hints("stays_wet"), photo })?.cause, "wet");
  assert.equal(diagnose({ ...base, photo })?.cause, "photo");
});

test("just watered: no second alarm about the same dryness", () => {
  assert.equal(diagnose({ ...base, resting: true, hints: hints("no_recovery") }), null);
  assert.equal(diagnose({ ...base, hints: hints("no_recovery") })?.cause, "not_arrived");
});

test("day to look again: when the soil should be dry enough, between 2 and 7 days", () => {
  const days = (moisture: number, rate: number | null) =>
    (diagnose({ ...base, moisture, dry_rate_per_day: rate, hints: hints("stays_wet") })!.look_again_at - NOW) / DAY;
  assert.equal(days(53, 2), 4);
  assert.equal(days(46, 2), 2);
  assert.equal(days(80, 0.5), 7);
  assert.equal(days(53, null), 3);
});

test("photo finding: a week after the photo, not a week after every look", () => {
  assert.equal(diagnose({ ...base, photo })!.look_again_at, photo.taken_at + 7 * DAY);
  assert.equal(diagnose({ ...base, photo: { ...photo, taken_at: NOW - 10 * DAY } })!.look_again_at, NOW);
});

test("dry soil does not turn pests into thirst", () => {
  const issue = (...types: string[]) => types.map((type) => ({ type }));
  assert.equal(looksDry({ watering_assessment: "unclear", issues: issue("drooping") }), true);
  assert.equal(looksDry({ watering_assessment: "too_dry", issues: issue("brown_tips", "pests") }), false);
  assert.equal(looksDry({ watering_assessment: "too_wet", issues: issue("drooping") }), false);
  assert.equal(looksDry({ watering_assessment: "ok", issues: issue("leggy_growth") }), false);
  assert.equal(looksDry({}), false);
  assert.equal(diagnose({ ...base, status: "water_now", moisture: 12, photo, looks_dry: false })?.cause, "photo");
});

test("soaking only while the soil is dry again, never when moist or just watered", () => {
  const repels = { ...base, hints: hints("dry_soil_runoff") };
  assert.equal(diagnose({ ...repels, status: "water_now", moisture: 12 })?.cause, "repels");
  assert.equal(diagnose({ ...repels, moisture: 38 }), null);
  assert.equal(diagnose({ ...repels, status: "water_now", moisture: 12, resting: true }), null);
});

test("pests, mould and rot in the photo come before cold, heat, dark and a small pot", () => {
  assert.equal(isUrgent({ issues: [{ type: "pests" }] }), true);
  assert.equal(isUrgent({ issues: [{ type: "brown_tips" }] }), false);
  for (const h of ["too_cold", "too_hot", "dries_fast", "too_dark"]) assert.equal(diagnose({ ...base, photo, urgent: true, hints: hints(h) })?.cause, "photo", h);
  assert.equal(diagnose({ ...base, moisture: 55, photo, urgent: true, hints: hints("stays_wet") })?.cause, "wet");
});

test("the day to look again stays put when one looks every day", () => {
  for (const h of ["too_cold", "too_dark"]) {
    const at = (day: number) => diagnose({ ...base, now: NOW + day * DAY, hints: hints(h) })!.look_again_at;
    const seen = new Set(Array.from({ length: 28 }, (_, d) => at(d)));
    assert.ok(seen.size <= (h === "too_dark" ? 3 : 15), `${h}: ${seen.size}`);
    for (let d = 0; d < 28; d++) assert.ok(at(d) >= NOW + (d + 1) * DAY);
  }
});
