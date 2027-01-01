import assert from "node:assert/strict";
import { test } from "node:test";
import { fillTarget } from "../../../backend/supabase/functions/_shared/watering.ts";
import { pourable as backendPourable } from "../../../backend/supabase/functions/_shared/schedule.ts";
import { fillTo, lasts, planTrip, pourable, reached, slack, type Give, type TripPlant, visitDays } from "./trip.ts";

const NOW = Date.parse("2026-12-29T10:00:00Z");
const DAY = 86_400_000;

function plant(
  name: string, room: string, moisture: number | null, [min, max]: [number, number], rate: number | null, ml: number | null, max_ml: number | null,
  x: Partial<TripPlant> & { wateredDaysAgo?: number } = {},
): TripPlant {
  const { wateredDaysAgo, ...rest } = x;
  return {
    id: name, name, room, moisture, target: { min, max }, winter: null, status: "ok", problem: null, hints: [], last_reading_at: new Date(NOW).toISOString(), recommended_ml: null,
    last_watering: wateredDaysAgo === undefined ? null : { ts: new Date(NOW - wateredDaysAgo * DAY).toISOString(), amount_ml: 100 },
    learning: { dry_rate_per_day: rate, ml_per_point: ml, max_ml, saturation: null },
    ...rest,
  };
}

// The made-up household of the design review.
const home = [
  plant("Einblatt", "Küche", 22.2, [25, 55], 3.6, 9, 750, { winter: "pause", status: "water_now", problem: null, recommended_ml: 250, wateredDaysAgo: 8.4 }),
  plant("Efeutute", "Küche", null, [15, 45], 2, 7.9, 600, { winter: "pause", status: "no_data", problem: "silent", recommended_ml: null, wateredDaysAgo: 5.0 }),
  plant("Basilikum", "Küche", 33.2, [20, 55], null, 3.6, 240, { winter: "pause", status: "ok", problem: null, recommended_ml: null, wateredDaysAgo: 1.1 }),
  plant("Aloe", "Schlafzimmer", 12.2, [5, 25], 0.4, 6.3, 180, { winter: "rest", status: "ok", problem: null, recommended_ml: null, wateredDaysAgo: 26.0 }),
  plant("Bogenhanf", "Schlafzimmer", 33.8, [5, 30], 0.5, 13.3, 470, { winter: "rest", status: "ok", problem: "too_wet", recommended_ml: null, wateredDaysAgo: 12.0 }),
  plant("Korbmarante", "Schlafzimmer", 45.9, [25, 60], 2.7, 10.8, 750, { winter: "pause", status: "ok", problem: null, recommended_ml: null, wateredDaysAgo: 12.2 }),
  plant("Große Monstera", "Wohnzimmer", 13.9, [15, 50], 2.2, 27.1, 2400, { winter: "pause", status: "water_now", problem: null, recommended_ml: 750, wateredDaysAgo: 13.2 }),
  plant("Ufopflanze", "Wohnzimmer", 14.6, [12, 40], 1.5, 5.5, 300, { winter: "pause", status: "water_soon", problem: null, recommended_ml: 100, wateredDaysAgo: 9.0 }),
  plant("Geigenfeige", "Wohnzimmer", 29.1, [15, 50], 1.7, 20.8, 1800, { winter: "pause", status: "ok", problem: null, recommended_ml: null, wateredDaysAgo: 6.1 }),
  plant("Kentiapalme", "Wohnzimmer", 38, [20, 50], 1.6, 23.5, 510, { winter: "pause", status: "ok", problem: null, recommended_ml: null, wateredDaysAgo: 7.3 }),
];
const amounts = (list: Give[]) => Object.fromEntries(list.map((g) => [g.plant.name, g.ml]));
const names = (list: TripPlant[]) => list.map((p) => p.name).sort();

/** same plants, amounts within a quarter or 30 ml */
function like(actual: Give[], expected: Record<string, number>, ignore: string[] = []) {
  const got = amounts(actual.filter((g) => !ignore.includes(g.plant.name)));
  assert.deepEqual(Object.keys(got).sort(), Object.keys(expected).sort());
  for (const [name, ml] of Object.entries(expected)) assert.ok(Math.abs(got[name]! - ml) <= Math.max(30, ml / 4), `${name}: ${got[name]} statt ${ml}`);
}

// Worked out by hand, hour by hour, in the review of the design (table "Abreise ab 2. Jänner").
const BEFORE = { Einblatt: 125, Efeutute: 125, Ufopflanze: 125, Geigenfeige: 400, Korbmarante: 175 };
const WEEK1 = { Einblatt: 250, Efeutute: 100, "Große Monstera": 650, Kentiapalme: 500, Korbmarante: 200 };

test("zwei Wochen: ein Besuch, Mengen wie von Hand gerechnet", () => {
  const t = planTrip(home, 4, 18, NOW);
  assert.deepEqual(amounts(t.today), { Einblatt: 250, "Große Monstera": 750 });
  like(t.before, BEFORE, ["Basilikum"]);
  assert.deepEqual(t.visits.map((v) => v.day), [11]);
  like(t.visits[0].give, WEEK1, ["Basilikum"]);
  assert.ok(amounts(t.visits[0].give).Basilikum! > 50, "hält nicht durch, bekommt aber Wasser, wenn jemand da ist");
  assert.deepEqual(names(t.never), ["Aloe", "Bogenhanf", "Geigenfeige", "Ufopflanze"]);
  assert.deepEqual(t.fragile.map((f) => f.plant.name), ["Basilikum"]);
});

test("eine Woche: niemand muss kommen; drei Wochen: zwei Besuche", () => {
  const one = planTrip(home, 4, 11, NOW);
  assert.equal(one.visits.length, 0);
  like(one.before, BEFORE, ["Basilikum"]);
  const three = planTrip(home, 4, 25, NOW);
  assert.deepEqual(three.visits.map((v) => v.day), [11, 18]);
  assert.ok(three.dryRest.some((p) => p.name === "Aloe"));
});

test("Abreise heute oder morgen: Trockenes steht mit voller Menge davor, nie unter nicht gießen", () => {
  for (const from of [0, 1]) {
    for (const length of [7, 14, 21]) {
      const t = planTrip(home, from, from + length, NOW);
      assert.deepEqual(t.today, []);
      assert.equal(amounts(t.before).Einblatt, 250);
      assert.equal(amounts(t.before)["Große Monstera"], 750);
      if (t.visits.length === 0) assert.ok(!names(t.never).some((n) => ["Einblatt", "Große Monstera"].includes(n)));
    }
  }
});

test("zu nass bekommt vor der Abreise nichts, stumm heißt erst fühlen", () => {
  for (const [from, to] of [[0, 7], [1, 15], [4, 25]]) {
    const t = planTrip(home, from, to, NOW);
    assert.ok(!t.before.some((g) => g.plant.name === "Bogenhanf"));
    const ivy = t.before.find((g) => g.plant.name === "Efeutute");
    assert.ok(ivy?.feel);
    for (const v of t.visits) for (const g of v.give) assert.equal(g.feel, g.plant.name === "Efeutute");
  }
});

test("kaum angekommen: fühlen, keine Menge", () => {
  const p = plant("Farn", "Bad", 14, [20, 50], 2, 10, 400, { status: "water_now", hints: [{ code: "no_recovery", severity: "warning", message: "" }] });
  assert.deepEqual(amounts(planTrip([p], 0, 7, NOW).before), { Farn: null });
  assert.equal(planTrip([p], 0, 7, NOW).before[0].feel, true);
});

test("ohne Sensor und ohne Werte: bei jedem Besuch nur wenn trocken, kein Besuch bei einer Woche", () => {
  const p = plant("Neu", "Bad", null, [20, 50], null, null, null, { status: "no_data", last_reading_at: null });
  assert.equal(planTrip([p], 1, 8, NOW).visits.length, 0);
  const t = planTrip([p], 1, 22, NOW);
  assert.deepEqual(t.visits.map((v) => v.day), [8, 15]);
  assert.ok(t.visits.every((v) => v.give[0].feel && v.give[0].ml === null));
});

test("im Sommer trocknet alles schneller: kürzere Abstände, höchstens eine Woche", () => {
  const p = plant("Einblatt", "Küche", 40, [25, 55], 5.5, 9, 750);
  const t = planTrip([p], 0, 14, NOW);
  assert.ok(t.visits.length >= 2);
  const stops = [0, ...t.visits.map((v) => v.day), 14];
  for (let i = 1; i < stops.length; i++) assert.ok(stops[i] - stops[i - 1] <= lasts(p, NOW)! + 2);
});

test("vorher alle auffüllen, wenn das einen Besuch spart", () => {
  const p = plant("Palme", "Flur", 35, [20, 50], 1.5, 10, 500); // lasts 10 days as she is, 15 when filled
  const t = planTrip([p], 0, 14, NOW);
  assert.equal(t.visits.length, 0);
  assert.equal(t.before.length, 1);
});

test("Besuchstage: höchstens eine Woche auseinander, ab drei Besuchen immer derselbe Wochentag", () => {
  assert.deepEqual(visitDays(0, 8, 7), []);
  assert.deepEqual(visitDays(0, 10, 7), [5]);
  assert.deepEqual(visitDays(4, 18, 7), [11]);
  assert.deepEqual(visitDays(0, 30, 7), [7, 14, 21, 28]);
  for (let length = 1; length <= 120; length++) {
    for (let gap = 3; gap <= 7; gap++) {
      const stops = [0, ...visitDays(0, length, gap), length];
      for (let i = 1; i < stops.length; i++) {
        assert.ok(stops[i] > stops[i - 1], `${length}/${gap}`);
        assert.ok(stops[i] - stops[i - 1] <= gap + 1, `${length}/${gap}`);
      }
    }
  }
});

test("läuft die Reise schon: nur was noch kommt, an denselben Tagen", () => {
  const t = planTrip(home, -3, 11, NOW);
  assert.deepEqual(t.before, []);
  assert.deepEqual(t.today, []);
  assert.deepEqual(t.visits.map((v) => v.day), [0, 4], "was jetzt trocken ist, braucht heute jemanden");
  assert.equal(amounts(t.visits[0].give).Einblatt, 250);
  assert.equal(amounts(t.visits[0].give)["Große Monstera"], 750);
  const end = planTrip(home, -4, 3, NOW);
  assert.deepEqual(end.visits.map((v) => v.day), [0]);
});

test("Abreise in einem Monat: niemand ist bis dahin verdurstet", () => {
  for (const g of planTrip(home, 30, 44, NOW).before) if (g.ml) assert.ok(g.ml <= { "Große Monstera": 750 }[g.plant.name as string]! || g.ml <= 600, g.plant.name);
});

test("der Topf fasst weniger als nötig: öfter kommen oder warnen, nicht verschweigen", () => {
  const p = plant("Palme", "Flur", 21, [20, 50], 3.2, 23.5, 400);
  assert.ok(lasts(p, NOW)! < 5.5);
  const t = planTrip([p], 0, 28, NOW);
  assert.ok(Math.max(...t.visits.map((v, i) => v.day - (t.visits[i - 1]?.day ?? 0))) <= 6);
  const small = plant("Palme", "Flur", 21, [20, 50], 3.2, 23.5, 150);
  assert.equal(planTrip([small], 0, 28, NOW).fragile.length, 1);
});

test("unterwegs und nur eine empfindliche Pflanze ist trocken: trotzdem heute", () => {
  const p = plant("Einblatt", "Küche", 15, [20, 50], 12, 10, 300, { status: "water_now", recommended_ml: 250 });
  const t = planTrip([p], -3, 11, NOW);
  assert.deepEqual([t.visits[0]?.day, t.visits[0]?.give[0].ml], [0, 250]);
});

test("Winterruhe: bis zu zwei trockene Wochen sind gut, danach gibt es Wasser", () => {
  const p = plant("Aloe", "Schlafzimmer", 12, [5, 25], 0.4, 6.3, 180, { winter: "rest" });
  assert.equal(planTrip([p], 0, 28, NOW).visits.length, 0);
  for (const weeks of [6, 12]) assert.ok(planTrip([p], 0, weeks * 7, NOW).visits.length + planTrip([p], 0, weeks * 7, NOW).before.length >= 1, `${weeks} Wochen`);
});

test("nur ein Schluck gestern sagt nichts über das Tempo", () => {
  const p = plant("Neu", "Bad", 30, [20, 55], null, 9, 750, { wateredDaysAgo: 1 }); // 100 ml of 236
  const t = planTrip([p], 0, 14, NOW);
  assert.equal(t.fragile.length, 0);
  assert.ok(t.visits[0].give[0].feel);
});

test("stumm und niemand kommt: das sagt die App, statt „kommt ohne aus“", () => {
  const p = plant("Efeutute", "Küche", null, [15, 45], 2, 8, 600, { status: "no_data", problem: "silent", wateredDaysAgo: 2 });
  const t = planTrip([p], -4, 3, NOW);
  assert.deepEqual([names(t.never), names(t.unsure)], [[], ["Efeutute"]]);
});

test("bald fällig und zuletzt kaum angekommen: keine Menge, erst fühlen", () => {
  const p = plant("Farn", "Bad", 22, [20, 50], 1.5, 10, 400, { status: "water_soon", hints: [{ code: "no_recovery", severity: "warning", message: "" }] });
  const g = planTrip([p], 0, 7, NOW).before[0];
  assert.deepEqual([g.ml, g.feel], [null, true]);
});

test("dieselben Regeln wie das Backend", () => {
  for (const [min, max, saturation] of [[15, 50, null], [5, 30, 24], [20, 22, 10]] as const) {
    const p = plant("x", "y", 20, [min, max], 1, 1, null);
    p.learning.saturation = saturation;
    assert.equal(fillTo(p), fillTarget(min, max, saturation));
  }
  for (let ml = 1; ml < 1200; ml += 7) for (const max of [null, 90, 510]) assert.equal(pourable(ml, max), backendPourable(ml, max));
});

test("Zufall: nie über die Grenze des Topfs, nie eine leere Menge, niemand vergessen, niemand verdurstet", () => {
  let seed = 11;
  const rnd = (a: number, b: number) => a + ((seed = (seed * 16807) % 2147483647) / 2147483647) * (b - a);
  for (let run = 0; run < 3000; run++) {
    const plants = Array.from({ length: 6 }, (_, i) => {
      const min = rnd(5, 30);
      const max = min + rnd(12, 40);
      const moisture = rnd(min - 4, max + 4);
      const dry = moisture <= min;
      const perPoint = rnd(1, 30);
      const rest = rnd(0, 1) < 0.2;
      const p = plant(`p${i}`, "r", moisture, [min, max], rest ? rnd(0.2, 1) : rnd(0.3, 6), perPoint, rnd(0, 1) < 0.5 ? null : Math.max(20, rnd(0.2, 1.2) * (max - min) * perPoint), {
        status: dry ? "water_now" : "ok", problem: moisture > max ? "too_wet" : null, winter: rest ? "rest" : null,
      });
      if (rnd(0, 1) < 0.3) p.learning.saturation = rnd(min + 8, max + 5);
      return p;
    });
    const from = Math.floor(rnd(0, 9));
    const to = from + 1 + Math.floor(rnd(0, 90));
    const t = planTrip(plants, from, to, NOW);
    const all = [...t.today.map((g) => ({ ...g, day: 0 })), ...t.before.map((g) => ({ ...g, day: from })), ...t.visits.flatMap((v) => v.give.map((g) => ({ ...g, day: v.day })))];
    for (const g of all) assert.ok(g.ml !== null && g.ml >= 10 && g.ml <= Math.max(10, g.plant.learning.max_ml ?? Infinity), `${g.ml}`);
    for (const p of plants) {
      const fragile = t.fragile.some((f) => f.plant === p);
      const visited = t.visits.some((v) => v.give.some((g) => g.plant === p));
      assert.equal(t.never.includes(p), !fragile && !visited && (t.visits.length > 0 || !all.some((g) => g.plant === p)));
      // play it through
      const perPoint = p.learning.ml_per_point!;
      let value = p.moisture!;
      let dry = 0; // in a row
      let worst = 0;
      for (let day = 0; day < to; day++) {
        for (const g of all.filter((x) => x.plant === p && x.day === day)) {
          value += g.ml! / perPoint;
          assert.ok(value <= Math.max(fillTo(p), p.moisture!) + 26 / perPoint, `zu viel: Tag ${day}, ${value}, ${JSON.stringify(p)}`);
        }
        value = Math.max(value - p.learning.dry_rate_per_day!, Math.min(value, p.target.min / 2)); // dries ever slower
        // until then everyday life goes on
        if (day < from - (1 + slack(p, p.learning.dry_rate_per_day!, 3)) && value < p.target.min) value = reached(p);
        dry = day >= from && value < p.target.min ? dry + 1 : 0;
        worst = Math.max(worst, dry);
      }
      if (!fragile) assert.ok(worst <= (p.winter ? 22 : 4), `${worst} Tage trocken: ${JSON.stringify(p)} ${from}..${to} ${JSON.stringify(all.filter((x) => x.plant === p).map((x) => [x.day, x.ml]))} Besuche ${t.visits.map((v) => v.day)}`);
    }
  }
});
