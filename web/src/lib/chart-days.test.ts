// Tagesgrenzen der Graphen: immer Mitternacht in Wien, egal in welcher Zeitzone der Server oder Browser läuft.
import { test } from "node:test";
import assert from "node:assert/strict";
import { dayNoons, dayStarts, dayRanges } from "./chart-days.ts";

const iso = (ts: number[]) => ts.map((t) => new Date(t).toISOString());

test("Winter: Mitternacht Wien = 23:00 UTC", () => {
  assert.deepEqual(iso(dayStarts(Date.parse("2026-12-19T14:00:00Z"), Date.parse("2026-12-22T14:00:00Z"))), [
    "2026-12-19T23:00:00.000Z", "2026-12-20T23:00:00.000Z", "2026-12-21T23:00:00.000Z",
  ]);
});

test("Zeitumstellung: Tag mit 23 und mit 25 Stunden", () => {
  assert.deepEqual(iso(dayStarts(Date.parse("2026-03-28T12:00:00Z"), Date.parse("2026-03-30T12:00:00Z"))), ["2026-03-28T23:00:00.000Z", "2026-03-29T22:00:00.000Z"]);
  assert.deepEqual(iso(dayStarts(Date.parse("2026-10-24T12:00:00Z"), Date.parse("2026-10-26T12:00:00Z"))), ["2026-10-24T22:00:00.000Z", "2026-10-25T23:00:00.000Z"]);
});

test("Min/Max: der angebrochene erste Tag endet um Mitternacht und nimmt keine Werte vom Folgetag", () => {
  const from = Date.parse("2026-12-20T14:00:00Z");
  const to = Date.parse("2026-12-21T14:00:00Z");
  const points = [
    { t: Date.parse("2026-12-20T22:00:00Z"), v: 50 },
    { t: Date.parse("2026-12-20T23:00:00Z"), v: 10 },
    { t: to, v: 12 },
  ];
  assert.deepEqual(dayRanges(points, from, to).map(({ min, max }) => [min, max]), [[50, 50], [10, 12]]);
});

test("Etiketten: Mittag in Wien, auch am Tag der Zeitumstellung", () => {
  assert.deepEqual(iso(dayNoons(Date.parse("2026-03-28T00:00:00Z"), Date.parse("2026-03-30T09:00:00Z"))), ["2026-03-28T11:00:00.000Z", "2026-03-29T10:00:00.000Z"]);
  assert.deepEqual(iso(dayNoons(Date.parse("2026-10-24T12:00:00Z"), Date.parse("2026-10-26T12:00:00Z"))), ["2026-10-25T11:00:00.000Z", "2026-10-26T11:00:00.000Z"]);
});
