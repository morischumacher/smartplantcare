import { test } from "node:test";
import assert from "node:assert/strict";
import { linePath, months, seasonStart, visiblePhotos, weeks } from "./strip.ts";
import { soilWord, usualMl } from "./plant.ts";

const DAY = 86_400_000;
const at = (s: string) => Date.parse(s);

test("season: since October in winter, since April in summer, never a strip of a few days", () => {
  assert.deepEqual(seasonStart(at("2026-12-31T12:00Z")), { t: at("2026-10-01T00:00Z"), month: 10 });
  assert.deepEqual(seasonStart(at("2027-02-10T12:00Z")), { t: at("2026-10-01T00:00Z"), month: 10 });
  assert.deepEqual(seasonStart(at("2027-07-01T12:00Z")), { t: at("2027-04-01T00:00Z"), month: 4 });
  assert.equal(seasonStart(at("2026-10-12T12:00Z")).month, 4);
});

test("months: labels inside the strip only", () => {
  assert.deepEqual(months(at("2026-10-01T00:00Z"), at("2026-12-31T12:00Z")).map((t) => new Date(t).getUTCMonth()), [9, 10, 11]);
  assert.equal(months(at("2026-01-05T00:00Z"), at("2027-01-05T00:00Z")).length, 11);
});

test("line: a gap in the readings is not bridged", () => {
  const h = 3_600_000;
  assert.equal(linePath([[0, 1], [6 * h, 2], [48 * h, 3]], () => 0, (v) => v).replace(/[^ML]/g, ""), "MLM");
});

test("photos: the newest wins when two would overlap", () => {
  const p = (d: number) => ({ taken_at: new Date(d * DAY).toISOString() });
  const shown = visiblePhotos([p(50), p(48), p(20), p(-3)], 0, 90 * DAY);
  assert.deepEqual(shown, [p(50), p(20)]);
});

test("weeks: lowest and highest, newest first", () => {
  assert.deepEqual(weeks([[0, 30], [DAY, 20], [8 * DAY, 44]], 0), [{ start: 7 * DAY, min: 44, max: 44 }, { start: 0, min: 20, max: 30 }]);
});

test("moisture as a word in her own range", () => {
  const p = (moisture: number | null, problem: "too_wet" | null = null) => soilWord({ moisture, problem, status: "ok", hints: [], last_reading_at: null, target: { min: 15, max: 45 } });
  assert.deepEqual([p(14), p(20), p(30), p(50), p(50, "too_wet"), p(null)], ["dry", "drying", "moist", "full", "wet", "unknown"]);
});

test("usual amount needs three entries", () => {
  assert.equal(usualMl([{ amount_ml: 200 }, { amount_ml: null }, { amount_ml: 300 }]), null);
  assert.equal(usualMl([{ amount_ml: 204 }, { amount_ml: 900 }, { amount_ml: 150 }]), 200);
});
