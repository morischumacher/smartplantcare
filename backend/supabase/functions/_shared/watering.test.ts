import { test } from "node:test";
import assert from "node:assert/strict";
import {
  detectRises,
  fillTarget,
  type HourPoint,
  learn,
  learnDryRate,
  learnMlPerPoint,
  measureWatering,
  type PlantInput,
  photoRequest,
  potVolumeL,
  type PotPeriod,
  seasonOf,
  summarize,
  type Watering,
} from "./watering.ts";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const NOW = Date.parse("2026-11-20T12:00:00Z");

/**
 * Simulated hourly moisture: starts at `start`, dries `rate` points/day, and at each
 * watering (hours before `end`) jumps up to `to` within one hour.
 */
function simulate(opts: { hours: number; start: number; rate: number; end?: number; waterings?: { hoursAgo: number; to: number }[] }): HourPoint[] {
  const end = opts.end ?? NOW;
  const series: HourPoint[] = [];
  let m = opts.start;
  for (let h = opts.hours; h >= 0; h--) {
    const hour = end - h * HOUR;
    const w = opts.waterings?.find((x) => x.hoursAgo === h);
    if (w) m = w.to;
    else m = Math.max(0, m - opts.rate / 24);
    series.push({ hour, moisture: Math.round(m * 10) / 10 });
  }
  return series;
}

function period(series: HourPoint[], waterings: Watering[], volume_l: number | null = 3, started_at = NOW - 60 * DAY): PotPeriod {
  return { pot: { started_at, volume_l, soil_type: "universal" }, series, waterings };
}

function plant(current: PotPeriod, extra: Partial<PlantInput> = {}): PlantInput {
  const last = current.series[current.series.length - 1];
  return {
    moisture_min: 20,
    moisture_max: 45,
    photo_interval_days: 14,
    current,
    previous: null,
    latest_moisture: last ? { value: last.moisture as number, ts: last.hour } : null,
    last_photo_at: NOW - DAY,
    now: NOW,
    ...extra,
  };
}

// Two waterings 10 and 4 days ago, each from ≈ 21 % back to 45 % (rise ≈ 23.8), drying 4 points/day.
const TWO_WATERINGS = simulate({
  hours: 14 * 24,
  start: 37,
  rate: 4,
  waterings: [{ hoursAgo: 10 * 24, to: 45 }, { hoursAgo: 4 * 24, to: 45 }],
});
const watering = (hoursAgo: number, amount_ml: number | null, during_vacation = false): Watering => ({
  ts: NOW - hoursAgo * HOUR,
  amount_ml,
  during_vacation,
});

test("seasonOf uses meteorological seasons", () => {
  assert.equal(seasonOf(Date.parse("2026-01-15T00:00:00Z")), "winter");
  assert.equal(seasonOf(Date.parse("2026-03-01T00:00:00Z")), "spring");
  assert.equal(seasonOf(Date.parse("2026-08-31T00:00:00Z")), "summer");
  assert.equal(seasonOf(Date.parse("2026-11-20T00:00:00Z")), "autumn");
  assert.equal(seasonOf(Date.parse("2026-12-01T00:00:00Z")), "winter");
});

test("detectRises finds waterings and ignores normal drying and noise", () => {
  const rises = detectRises(TWO_WATERINGS);
  assert.equal(rises.length, 2);
  assert.equal(rises[0].ts, NOW - 10 * 24 * HOUR);
  assert.equal(rises[0].peak, 45);
  assert.ok(Math.abs(rises[0].before - 21.2) < 0.5, `got ${rises[0].before}`);
  assert.equal(rises[1].ts, NOW - 4 * 24 * HOUR);

  const noisy = simulate({ hours: 72, start: 40, rate: 3 }).map((p, i) => ({
    ...p,
    moisture: (p.moisture as number) + (i % 2 ? 2 : -2),
  }));
  assert.equal(detectRises(noisy).length, 0);
});

test("learnMlPerPoint: amount / rise, vacation waterings excluded", () => {
  // Rise ≈ 23.8 points; 240 ml → ≈ 10 ml/point.
  const p = period(TWO_WATERINGS, [watering(240, 240), watering(96, 240)]);
  const l = learnMlPerPoint(p, NOW);
  assert.equal(l.samples, 2);
  assert.ok(Math.abs((l.value as number) - 10) < 0.5, `got ${l.value}`);

  const vacation = period(TWO_WATERINGS, [watering(240, 250, true), watering(96, 250, true)]);
  assert.deepEqual(learnMlPerPoint(vacation, NOW), { value: null, samples: 0 });
});

test("a watering with unknown amount: not learned from, but no longer asked about", () => {
  const p = period(TWO_WATERINGS, [watering(240, null), watering(96, 240)]);
  const l = learnMlPerPoint(p, NOW);
  assert.equal(l.samples, 1);
  assert.equal(summarize(plant(p)).pending_waterings.length, 0);
});

test("learnDryRate recovers the simulated rate", () => {
  const rate = learnDryRate(period(TWO_WATERINGS, []), NOW) as number;
  assert.ok(Math.abs(rate - 4) < 0.3, `got ${rate}`);
});

test("learn: pot-size formula without any data", () => {
  const l = learn(plant(period([], [], 3)));
  // 3 l × 1000 × 0.4 (universal) / 100 = 12 ml per point
  assert.equal(l.ml_per_point, 12);
  assert.equal(l.source, "pot_size");
  assert.equal(l.confidence, "estimate");
  assert.equal(l.dry_rate_per_day, null);
});

test("learn: after repotting, the previous pot's values are scaled to the new pot", () => {
  const previousPot = period(TWO_WATERINGS, [watering(240, 240), watering(96, 240)], 3, NOW - 90 * DAY);
  const fresh = period([], [], 6, NOW - DAY);
  const l = learn(plant(fresh, { previous: previousPot }));
  assert.equal(l.source, "previous_pot");
  // ≈ 10 ml/point in 3 l → ≈ 20 in 6 l
  assert.ok(Math.abs((l.ml_per_point as number) - 20) < 1, `got ${l.ml_per_point}`);
  // Larger pot dries slower: 4 / √2 ≈ 2.8
  assert.ok(Math.abs((l.dry_rate_per_day as number) - 2.83) < 0.3, `got ${l.dry_rate_per_day}`);
});

test("learn: own data is blended with the prior and takes over", () => {
  // Real behaviour: 480 ml per ≈ 23.8 points ≈ 20 ml/point, while the formula says 12.
  const one = learn(plant(period(TWO_WATERINGS, [watering(96, 480)])));
  assert.equal(one.source, "learned");
  assert.equal(one.confidence, "low");
  assert.ok(Math.abs((one.ml_per_point as number) - 16) < 0.5, `got ${one.ml_per_point}`); // 50/50

  const two = learn(plant(period(TWO_WATERINGS, [watering(240, 480), watering(96, 480)])));
  assert.ok(Math.abs((two.ml_per_point as number) - 17.4) < 0.5, `got ${two.ml_per_point}`); // 2/3 learned
});

test("summarize: status, amount and forecast", () => {
  // 4 days after watering to 45 at 4/day → ≈ 29; 20 is reached in ≈ 2.3 days.
  const ok = summarize(plant(period(TWO_WATERINGS, [watering(240, 250), watering(96, 250)])));
  assert.equal(ok.status, "ok");
  assert.equal(ok.recommended_ml, null);
  const daysLeft = ((ok.next_watering_at as number) - NOW) / DAY;
  assert.ok(Math.abs(daysLeft - 2.3) < 0.3, `got ${daysLeft}`);

  const dry = simulate({ hours: 8 * 24, start: 50, rate: 4, waterings: [{ hoursAgo: 7 * 24, to: 45 }] });
  const soon = summarize(plant(period(dry, [watering(168, 300)])));
  assert.equal(soon.status, "water_now"); // 45 - 7 × 4 = 17 ≤ 20
  assert.ok(soon.recommended_ml !== null && soon.recommended_ml % 10 === 0);
  // (45 - 17) points × learned ml/point
  assert.ok(soon.recommended_ml! >= 250 && soon.recommended_ml! <= 450, `got ${soon.recommended_ml}`);
});

test("summarize: a watering logged just now silences 'water now' until the sensor catches up", () => {
  const dry = simulate({ hours: 8 * 24, start: 50, rate: 4, waterings: [{ hoursAgo: 7 * 24, to: 45 }] });
  const s = summarize(plant(period(dry, [watering(168, 300), { ts: NOW - 10 * 60_000, amount_ml: 300, during_vacation: false }])));
  assert.equal(s.status, "ok");
  assert.equal(s.recommended_ml, null);
  assert.ok(s.hints.some((h) => h.code === "just_watered"));
  // for 24 hours nobody is asked to water again, even if the sensor shows no rise (changed 2026-12-29,
  // before: 2 hours – a sensor that lags or sits badly made the user water twice)
  for (const hours of [3, 8, 23]) {
    const later = summarize(plant(period(dry, [watering(168, 300), watering(hours, 300)])));
    assert.equal(later.status, "ok", `${hours} h`);
    assert.equal(later.recommended_ml, null);
    assert.ok(later.hints.some((h) => h.code === "just_watered"));
  }
  // after that it asks again, but without an amount: feel the soil first
  const nextDay = summarize(plant(period(dry, [watering(168, 300), watering(26, 300)])));
  assert.equal(nextDay.status, "water_now");
  assert.equal(nextDay.recommended_ml, null);
  assert.ok(nextDay.hints.some((h) => h.code === "no_recovery"));
});

test("summarize: stale data gives no_data", () => {
  const s = summarize(plant(period(TWO_WATERINGS, []), { latest_moisture: { value: 30, ts: NOW - 5 * HOUR } }));
  assert.equal(s.status, "no_data");
  assert.equal(s.moisture, null);
});

test("summarize: unlogged waterings are offered for confirmation", () => {
  const s = summarize(plant(period(TWO_WATERINGS, [watering(240, 250)])));
  assert.equal(s.pending_waterings.length, 1); // the one 4 days ago; 10 days ago is logged
  assert.equal(s.pending_waterings[0].ts, NOW - 96 * HOUR);
  assert.ok(s.hints.some((h) => h.code === "confirm_watering"));
});

test("summarize: hints for wet soil, no recovery and new pot", () => {
  const wet = simulate({ hours: 4 * 24, start: 60, rate: 0.5 });
  assert.ok(summarize(plant(period(wet, []))).hints.some((h) => h.code === "stays_wet"));

  // Watered 1 day ago but moisture kept falling.
  const flat = simulate({ hours: 3 * 24, start: 30, rate: 3 });
  const noRecovery = summarize(plant(period(flat, [watering(24, 200)])));
  assert.ok(noRecovery.hints.some((h) => h.code === "no_recovery"));

  const repotted = summarize(plant(period([], [], 4, NOW - 2 * DAY)));
  assert.ok(repotted.hints.some((h) => h.code === "relearning"));
});

test("photoRequest priorities", () => {
  const base = plant(period(TWO_WATERINGS, [watering(240, 250), watering(96, 250)]));
  // Recent photo, nothing special.
  assert.equal(photoRequest({ ...base, last_photo_at: NOW - DAY }, []), null);
  // Interval elapsed.
  assert.equal(photoRequest({ ...base, last_photo_at: NOW - 15 * DAY }, [])?.reason, "scheduled");
  assert.equal(photoRequest({ ...base, last_photo_at: null }, [])?.reason, "scheduled");
  // Anomaly beats schedule.
  const anomaly = [{ code: "stays_wet", severity: "warning" as const, message: "" }];
  assert.equal(photoRequest({ ...base, last_photo_at: NOW - 15 * DAY }, anomaly)?.reason, "anomaly");
  // Repot beats everything.
  const repot = { ...base, current: { ...base.current, pot: { ...base.current.pot, started_at: NOW - 2 * DAY } } };
  assert.equal(photoRequest({ ...repot, last_photo_at: NOW - 3 * DAY }, anomaly)?.reason, "repot");
  // An anomaly asks again only after two weeks without a photo.
  assert.equal(photoRequest({ ...base, last_photo_at: NOW - 5 * DAY }, anomaly), null);
  // No extra request at the start of a season (1 December).
  const dec3 = Date.parse("2026-12-03T12:00:00Z");
  assert.equal(photoRequest({ ...base, now: dec3, last_photo_at: dec3 - 5 * DAY }, []), null);
});

test("pot volume: measured value wins, else estimated from the diameter", () => {
  assert.equal(potVolumeL(3, 20), 3);
  assert.equal(potVolumeL(null, 12), 0.8);
  assert.equal(potVolumeL(null, 17), 2.4);
  assert.equal(potVolumeL(null, null), null);
});

test("one measured watering is not extrapolated to many litres (Tür: 1 l for 7 points)", () => {
  // big pot, size unknown: 1 l raised the moisture from 19 to 26 %, now it is down to 15 %
  const series = simulate({ hours: 17 * 24, start: 19, rate: 0.69, waterings: [{ hoursAgo: 16 * 24, to: 26 }] });
  const s = summarize(plant(period(series, [watering(16 * 24, 1000)], null), { moisture_min: 15, moisture_max: 50 }));
  assert.equal(s.status, "water_now");
  assert.ok(s.learning.ml_per_point! > 100, "learned ≈ 140 ml per point");
  assert.equal(s.learning.max_ml, 1500);
  assert.equal(s.recommended_ml, 1500); // not (50 − 15) × 140 ≈ 5 l
});

test("the pot size caps one watering at what the soil can hold", () => {
  const series = simulate({ hours: 17 * 24, start: 19, rate: 1.9, waterings: [{ hoursAgo: 16 * 24, to: 45 }] });
  const s = summarize(plant(period(series, [watering(16 * 24, 1000)], 4), { moisture_min: 15, moisture_max: 50 }));
  assert.equal(s.learning.max_ml, 1200); // 30 % of 4 l
  assert.ok(s.recommended_ml! <= 1200);
});

test("water ran out of the bottom: not learned from, marks how full the pot gets, caps the next amount", () => {
  // 1 l: 20 → 30 (honest), later 3 l with runoff: 18 → 38
  const series = simulate({ hours: 20 * 24, start: 22, rate: 1, waterings: [{ hoursAgo: 18 * 24, to: 30 }, { hoursAgo: 6 * 24, to: 38 }] });
  const ws = [watering(18 * 24, 1000), { ...watering(6 * 24, 3000), runoff: true }];
  const s = summarize(plant(period(series, ws, null), { moisture_min: 15, moisture_max: 50 }));
  assert.equal(s.learning.samples, 1, "the runoff watering is not a sample");
  assert.ok(Math.abs(s.learning.ml_per_point! - 100) < 15, `≈ 1 l / 10 points, got ${s.learning.ml_per_point}`);
  assert.equal(s.learning.saturation, 38);
  assert.equal(s.learning.max_ml, 1500); // min(1.5 × 1 l, 0.8 × 3 l)
});

test("fill target: three quarters of the way, below the saturation point", () => {
  assert.equal(fillTarget(20, 40, null), 35);
  assert.equal(fillTarget(15, 50, 39), 15 + 0.75 * (37 - 15));
  assert.equal(fillTarget(15, 50, 15), 16); // never at or below the minimum
});

test("several samples: the smaller ml per point wins (too much water is not honest)", () => {
  // two waterings of 1 l: rises of 10 and 5 points → 100 and 200 ml per point
  const series = simulate({ hours: 20 * 24, start: 25, rate: 0.5, waterings: [{ hoursAgo: 16 * 24, to: 32 }, { hoursAgo: 8 * 24, to: 33 }] });
  const ws = [watering(16 * 24, 1000), watering(8 * 24, 1000)];
  const s = summarize(plant(period(series, ws, null)));
  assert.equal(s.learning.samples, 2);
  const m1 = 1000 / (32 - (25 - 0.5 * 4));
  const m2 = 1000 / (33 - (32 - 0.5 * 8));
  assert.ok(Math.abs(s.learning.ml_per_point! - Math.min(m1, m2)) < 2, `expected ≈ ${Math.min(m1, m2)}, got ${s.learning.ml_per_point}`);
});

test("runoff from bone-dry soil: not taken as 'pot full', hint to soak from below", () => {
  // 1 l pot at 10 % (min 15): 150 ml ran straight through, peak 31 %
  const series = simulate({ hours: 6 * 24, start: 11, rate: 1, waterings: [{ hoursAgo: 5 * 24, to: 31 }] });
  const s = summarize(plant(period(series, [{ ...watering(5 * 24, 150), runoff: true }], 1), { moisture_min: 15, moisture_max: 40 }));
  assert.equal(s.learning.saturation, null);
  assert.ok(s.hints.some((h) => h.code === "dry_soil_runoff"));
  assert.equal(s.learning.max_ml, 230, "no 80 % runoff cap, only 1.5 × 150 ml (rounded)");
});

test("measureWatering: the hour the watering falls in is not 'before' (it averages readings after it)", () => {
  // watering at 09:10: the 09:00 hour already shows 27.5 %, 08:00 shows the real 10.7 %
  const h9 = Date.parse("2026-12-07T09:00:00Z");
  const series: HourPoint[] = [
    { hour: h9 - 2 * HOUR, moisture: 10.0 },
    { hour: h9 - HOUR, moisture: 10.7 },
    { hour: h9, moisture: 27.5 },
    { hour: h9 + HOUR, moisture: 30.3 },
    { hour: h9 + 2 * HOUR, moisture: 29.3 },
  ];
  assert.deepEqual(measureWatering(series, h9 + 10 * 60_000), { before: 10.7, peak: 30.3 });
});

test("a watering that barely reached the sensor never raises the next amount", () => {
  // 8 l pot: 740 ml should give about 23 points, the sensor shows 13 → 17
  const series = simulate({ hours: 8 * 24, start: 14, rate: 1, waterings: [{ hoursAgo: 6 * 24, to: 17 }] });
  const s = summarize(plant(period(series, [watering(6 * 24, 740)], 8), { moisture_min: 15, moisture_max: 50 }));
  assert.equal(s.status, "water_now");
  assert.equal(s.learning.samples, 0, "not a sample");
  assert.ok(s.recommended_ml! <= 740, `got ${s.recommended_ml}`);
});

test("no 'barely risen' once a later watering did arrive", () => {
  const series = simulate({ hours: 4 * 24, start: 18, rate: 1, waterings: [{ hoursAgo: 10, to: 40 }] });
  const s = summarize(plant(period(series, [watering(40, 300), watering(10, 300)])));
  assert.ok(!s.hints.some((h) => h.code === "no_recovery"));
});

test("a sip does not cap the next amount", () => {
  // 8 l pot; 20 ml cannot raise the moisture, so it is no sign of a bad sensor
  const series = simulate({ hours: 10 * 24, start: 40, rate: 3 });
  const s = summarize(plant(period(series, [watering(4 * 24, 20)], 8), { moisture_min: 15, moisture_max: 50 }));
  assert.equal(s.status, "water_now");
  const without = summarize(plant(period(series, [watering(4 * 24, 20), watering(9 * 24, 700)], 8), { moisture_min: 15, moisture_max: 50 }));
  assert.ok(!s.hints.some((h) => h.code === "no_recovery"));
  assert.ok(without.recommended_ml! >= 700, `got ${without.recommended_ml}`);
});

test("pot size guessed far too small: three rises that agree are believed, the amount grows step by step", () => {
  // formula says 32 ml per point (8 l), the soil really needs 96: 740 ml → 7.7 points
  const at = [15, 12, 9].map((d) => d * 24);
  const series: HourPoint[] = [];
  for (let h = 16 * 24; h >= 0; h--) {
    const since = at.filter((x) => h <= x).at(-1);
    series.push({ hour: NOW - h * HOUR, moisture: since === undefined ? 14 : Math.max(5, 14 + 7.7 - (2.6 * (since - h)) / 24) });
  }
  const two = summarize(plant(period(series, at.slice(1).map((h) => watering(h, 740)), 8), { moisture_min: 15, moisture_max: 50 }));
  assert.equal(two.learning.samples, 0);
  const s = summarize(plant(period(series, at.map((h) => watering(h, 740)), 8), { moisture_min: 15, moisture_max: 50 }));
  assert.equal(s.learning.samples, 3);
  assert.equal(s.learning.max_ml, 1110);
  assert.equal(s.recommended_ml, 1110);
  assert.ok(!s.hints.some((h) => h.code === "no_recovery"));
});

test("no rise at all: still no amount after three days", () => {
  const dry = simulate({ hours: 8 * 24, start: 18, rate: 1 });
  const s = summarize(plant(period(dry, [watering(5 * 24, 300)])));
  assert.equal(s.status, "water_now");
  assert.equal(s.recommended_ml, null);
  assert.ok(s.hints.some((h) => h.code === "no_recovery"));
});

test("a rejected rise is not asked about again, a later one is", () => {
  const series = simulate({ hours: 6 * 24, start: 30, rate: 3, waterings: [{ hoursAgo: 80, to: 40 }, { hoursAgo: 20, to: 42 }] });
  const all = summarize(plant(period(series, []))).pending_waterings;
  assert.equal(all.length, 2);
  const s = summarize(plant(period(series, []), { dismissed: [all[0].ts + HOUR] }));
  assert.deepEqual(s.pending_waterings.map((r) => r.ts), [all[1].ts]);
  const none = summarize(plant(period(series, []), { dismissed: all.map((r) => r.ts) }));
  assert.ok(!none.hints.some((h) => h.code === "confirm_watering"));
});
