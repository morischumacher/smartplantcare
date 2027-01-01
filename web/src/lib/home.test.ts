import assert from "node:assert/strict";
import { test } from "node:test";
import { brighterSpot, layoutPins, PAD, roomAdvice, wordOf } from "./home.ts";
import type { FloorPlan, PlantSummary, RoomSummary } from "./types.ts";

const plan: FloorPlan = {
  width_m: 5, depth_m: 4, outline: [[0, 0], [5, 0], [5, 4], [0, 4]], source: "manual",
  features: [
    { kind: "window", x1: 1.4, y1: 0, x2: 3.4, y2: 0 },
    { kind: "heater", x1: 1.6, y1: 0, x2: 3, y2: 0 },
    { kind: "door", x1: 0.4, y1: 4, x2: 1.3, y2: 4 },
  ],
  furniture: [{ label: "Sofa", x: 1.2, y: 2.6, w: 2.2, h: 0.9 }],
};
const plant = (o: Partial<PlantSummary>): PlantSummary => ({ id: "x", name: "X", map: null, status: "ok", problem: null, hints: [], pending_waterings: [], ...o }) as PlantSummary;
const hint = (code: string, params: Record<string, number>) => ({ code, severity: "warning" as const, message: "", params });
const room = (o: Partial<RoomSummary>): RoomSummary => ({ id: "r", name: "Wohnzimmer", climate: null, floor_plan: plan, plants: [], ...o });
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

// ---------- Plan

/** Boxes of the named pins in px on a map of the given width, as the CSS draws them (84 px wide, 44 px picture). */
function boxes(res: ReturnType<typeof layoutPins>, names: Record<string, { lines: number }>, w: number, h: number) {
  return res.pins.map((p) => ({ x: (p.left / 100) * w - 42, y: (p.top / 100) * h - 22, w: 84, h: 44 + 16 * names[p.id].lines }));
}

test("Namen im Plan überdecken einander nie, auch auf dem kleinsten Handy", () => {
  // deterministic pseudo random rooms
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let named = 0;
  for (let n = 0; n < 300; n++) {
    const [width_m, depth_m] = [2.5 + rnd() * 4, 2.5 + rnd() * 3];
    const plants = Array.from({ length: 1 + Math.floor(rnd() * 7) }, (_, i) => ({ id: String(i), name: rnd() < 0.5 ? "Aloe" : "Große alte Monstera", pos: { x: rnd() * width_m, y: rnd() * depth_m }, state: rnd() < 0.3 }));
    const res = layoutPins({ width_m, depth_m }, plants);
    assert.equal(res.pins.length, plants.length);
    if (!res.named) continue;
    named++;
    const lines = Object.fromEntries(plants.map((p) => [p.id, { lines: (p.name.length > 12 ? 2 : 1) + (p.state ? 1 : 0) }]));
    const h = 280 * ((depth_m + 2 * PAD) / (width_m + 2 * PAD));
    const b = boxes(res, lines, 280, h);
    for (let i = 0; i < b.length; i++) {
      assert.ok(b[i].x >= -1 && b[i].x + 84 <= 281, "im Plan");
      for (let j = i + 1; j < b.length; j++) {
        const x = Math.min(b[i].x + 84, b[j].x + 84) - Math.max(b[i].x, b[j].x);
        const y = Math.min(b[i].y + b[i].h, b[j].y + b[j].h) - Math.max(b[i].y, b[j].y);
        assert.ok(x <= 1 || y <= 1, `Raum ${n}: ${i} und ${j} überdecken sich`);
      }
    }
  }
  assert.ok(named > 100, `Namen sollen meistens passen (${named} von 300)`);
});

test("volles Regal: Nummern statt Namen", () => {
  const plants = Array.from({ length: 8 }, (_, i) => ({ id: String(i), name: "Kaktus", pos: { x: 2, y: 0.3 }, state: false }));
  const res = layoutPins(plan, plants);
  assert.equal(res.named, false);
  assert.equal(new Set(res.pins.map((p) => `${p.left.toFixed(1)}/${p.top.toFixed(1)}`)).size, 8);
});

test("Wort am Namen nur, wenn etwas ist", () => {
  assert.equal(wordOf(plant({})), null);
  assert.equal(wordOf(plant({ status: "water_soon" })), null);
  assert.equal(wordOf(plant({ status: "water_now" })), "water");
  assert.equal(wordOf(plant({ status: "water_now", problem: "too_wet" })), "wet");
});

// ---------- Rat

test("hellerer Platz: am Fenster, nie an Heizung, Tür, Möbel oder Pflanze", () => {
  for (let x = 0.2; x < 5; x += 0.4) {
    for (let y = 1.6; y < 4; y += 0.4) {
      const others = [{ x: 0.8, y: 0.6 }];
      const spot = brighterSpot({ x, y }, others, plan);
      if (!spot || spot === "hidden") continue;
      assert.ok(spot.y >= 0.6 || spot.x < 1.6 || spot.x > 3, "nicht an der Heizung");
      assert.ok(dist(spot, others[0]) >= 0.6);
      assert.ok(spot.y < 2.5, "nicht auf dem Sofa");
    }
  }
  assert.equal(typeof brighterSpot({ x: 4.3, y: 3.4 }, [], plan), "object");
});

test("steht sie schon am Fenster, hilft kein Umzug", () => {
  assert.equal(brighterSpot({ x: 2, y: 0.4 }, [], plan), null);
  const a = roomAdvice(room({ plants: [plant({ map: { x: 2, y: 0.4, h: null }, hints: [hint("too_dark", { peak: 200, min: 700 })] })] }), []);
  assert.equal(a?.kind === "dark" && a.where, "lamp");
});

test("höchstens ein Rat: zu kalt geht vor, mit wärmerem Raum; dann die dunkelste", () => {
  const cold = plant({ id: "k", name: "Korbmarante", hints: [hint("room_cold", { t: 15.6, limit: 18 })] });
  const dark = plant({ id: "g", name: "Geigenfeige", map: { x: 4.3, y: 3.4, h: null }, hints: [hint("too_dark", { peak: 427, min: 700 })] });
  const darker = plant({ id: "e", name: "Efeutute", hints: [hint("too_dark", { peak: 100, min: 700 })] });
  const climate = (temperature: number) => ({ temperature, humidity: 50, target: { min: 40, max: 60 }, status: "ok" as const, ts: null });
  const here = room({ plants: [dark, cold], climate: climate(15) });
  const all = [here, room({ id: "b", name: "Bad", climate: climate(17) }), room({ id: "c", name: "Küche", climate: climate(22) })];
  assert.deepEqual(roomAdvice(here, all), { kind: "cold", plants: ["Korbmarante"], limit: 18, better: { room: "Küche", temperature: 22 } });
  const attic = room({ id: "d", name: "Dach", climate: climate(34) });
  const hall = room({ id: "f", name: "Flur", climate: climate(19) });
  const a1 = roomAdvice(here, [...all, attic, hall]);
  assert.equal(a1?.kind === "cold" && a1.better?.room, "Flur", "der mildeste passende, nicht der wärmste");
  const a2 = roomAdvice(here, [here, attic]);
  assert.equal(a2?.kind === "cold" && a2.better, null, "nie in die Hitze");
  assert.deepEqual(roomAdvice(here, [here]), { kind: "cold", plants: ["Korbmarante"], limit: 18, better: null });
  const a = roomAdvice(room({ plants: [dark, darker] }), []);
  assert.equal(a?.kind === "dark" && a.plant, "Efeutute");
  assert.equal(a?.kind === "dark" && a.where, "window", "ohne Platz im Plan kein Pfeil");
  assert.equal(roomAdvice(room({ plants: [plant({})] }), []), null);
});

test("Nummern laufen von oben links nach unten rechts", () => {
  const plants = Array.from({ length: 12 }, (_, i) => ({ id: String(i), name: "Kaktus", pos: { x: ((i * 7) % 12) / 3, y: i % 2 ? 0.3 : 2 }, state: false }));
  const { named, pins } = layoutPins(plan, plants);
  assert.equal(named, false);
  for (let i = 1; i < pins.length; i++) assert.ok(pins[i].top > pins[i - 1].top - 5 && (pins[i].left > pins[i - 1].left || pins[i].top > pins[i - 1].top + 5), `Nummer ${i + 1}`);
});

test("Fenster um die Ecke: kein Pfeil durch die Wand", () => {
  // L: the top left quarter is missing, window at the top right, plant at the bottom left
  const l: FloorPlan = { width_m: 5, depth_m: 5, outline: [[2.5, 0], [5, 0], [5, 5], [0, 5], [0, 3.8], [2.5, 3.8]], source: "manual", furniture: [], features: [{ kind: "window", x1: 3, y1: 0, x2: 4.5, y2: 0 }] };
  assert.equal(brighterSpot({ x: 0.4, y: 4.2 }, [], l), "hidden");
  const a = roomAdvice(room({ floor_plan: l, plants: [plant({ map: { x: 0.4, y: 4.2, h: null }, hints: [hint("too_dark", { peak: 100, min: 700 })] })] }), []);
  assert.equal(a?.kind === "dark" && a.where, "window");
  assert.equal(typeof brighterSpot({ x: 4, y: 4.6 }, [], l), "object", "freie Sicht: Pfeil");
});
