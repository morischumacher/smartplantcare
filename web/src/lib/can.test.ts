import assert from "node:assert/strict";
import { test } from "node:test";
import { share } from "./can.ts";

test("ohne Kanne oder ohne Menge gibt es kein Kannenmaß", () => {
  assert.equal(share(500, null), null);
  assert.equal(share(null, 1500), null);
  assert.equal(share(0, 1500), null);
});

test("Anteil der Kanne, der nächste zählt", () => {
  assert.equal(share(750, 1500)?.key, "half");
  assert.equal(share(500, 1500)?.key, "third");
  assert.equal(share(1100, 1500)?.key, "threeQuarters");
  assert.equal(share(1600, 1500)?.key, "full");
  assert.equal(share(50, 200)?.key, "quarter", "kleine Kanne: der Anteil ist greifbar, kein Schluck");
});

test("wenig Wasser in großer Kanne: Glas statt winziger Anteil", () => {
  assert.equal(share(50, 5000)?.key, "sip");
  assert.equal(share(100, 5000)?.key, "smallGlass");
  assert.equal(share(250, 5000)?.key, "glass");
});

test("mehr als eine Kanne in halben Schritten, nie 1", () => {
  assert.deepEqual(share(2150, 1500), { key: "cans", n: 1.5 });
  assert.deepEqual(share(6000, 1500), { key: "cans", n: 4 });
  for (let ml = 1700; ml < 9000; ml += 50) assert.ok(share(ml, 1500)!.n >= 1.5 || share(ml, 1500)!.key === "full", String(ml));
});
