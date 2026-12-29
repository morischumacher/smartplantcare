import assert from "node:assert/strict";
import { test } from "node:test";
import { displayStatus, plantsToCheck } from "./plant-state.ts";
import type { PlantSummary } from "./types.ts";

type P = Pick<PlantSummary, "status" | "problem" | "hints">;
const hint = (code: string) => ({ code, severity: "warning" as const, message: "" });
const fine: P = { status: "ok", problem: null, hints: [] };
const wet: P = { status: "ok", problem: "too_wet", hints: [hint("stays_wet")] };
const silent: P = { status: "no_data", problem: "silent", hints: [] };

test("zu nass und stummer Sensor heißen nie „alles gut“", () => {
  assert.equal(displayStatus(wet), "too_wet");
  assert.equal(displayStatus(silent), "silent");
  assert.equal(displayStatus(fine), "ok");
  assert.equal(displayStatus({ status: "ok" }), "ok"); // älteres Backend ohne `problem`
});

test("anschauen: zu nass, stumm, zu kalt – nicht die gesunden", () => {
  const cold: P = { status: "ok", problem: null, hints: [hint("room_cold")] };
  assert.deepEqual(plantsToCheck([fine, wet, silent, cold]), [wet, silent, cold]);
  assert.deepEqual(plantsToCheck([silent, silent]), [], "Gateway aus: nicht jede Pflanze einzeln");
});
