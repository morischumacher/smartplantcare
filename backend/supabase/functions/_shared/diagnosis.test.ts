import { test } from "node:test";
import assert from "node:assert/strict";
import { diagnose, type DiagnosisInput } from "./diagnosis.ts";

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
  assert.equal(diagnose({ ...base, status: "water_now", moisture: 12, photo })?.cause, "thirst");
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
