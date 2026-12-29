import assert from "node:assert/strict";
import { test } from "node:test";
import { plantProblem } from "./problem.ts";

const NOW = Date.parse("2026-12-29T12:00:00Z");
const HOUR = 3_600_000;

test("too wet is a problem, a silent sensor is a problem, no sensor is not", () => {
  assert.equal(plantProblem({ moisture: 34, last_reading_at: NOW, hints: [{ code: "stays_wet" }] }, NOW), "too_wet");
  assert.equal(plantProblem({ moisture: null, last_reading_at: NOW - 48 * HOUR, hints: [] }, NOW), "silent");
  assert.equal(plantProblem({ moisture: null, last_reading_at: NOW - 10 * HOUR, hints: [{ code: "stays_wet" }] }, NOW), "silent", "old values say nothing about now");
  assert.equal(plantProblem({ moisture: null, last_reading_at: NOW - 4 * HOUR, hints: [] }, NOW), null);
  assert.equal(plantProblem({ moisture: null, last_reading_at: null, hints: [] }, NOW), null);
  assert.equal(plantProblem({ moisture: 30, last_reading_at: NOW, hints: [] }, NOW), null);
});
