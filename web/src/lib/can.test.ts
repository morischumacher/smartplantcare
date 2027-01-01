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
});

test("das Wort sagt nie deutlich mehr oder weniger als die ml, bei keiner Kanne", () => {
  const part = { quarter: 1 / 4, third: 1 / 3, half: 1 / 2, twoThirds: 2 / 3, threeQuarters: 3 / 4, full: 1 };
  const glass = { sip: 60, smallGlass: 125, glass: 300 };
  for (let can = 200; can <= 20_000; can += 100) {
    for (let ml = 50; ml <= 8000; ml += 50) {
      const s = share(ml, can);
      if (!s) continue;
      if (s.key in glass) assert.ok(ml <= glass[s.key as keyof typeof glass]);
      else {
        const said = s.key === "cans" ? s.n * can : part[s.key as keyof typeof part] * can;
        assert.ok(Math.abs(said - ml) <= 0.151 * ml, `${ml} ml in ${can}: ${s.key} ${s.n}`);
        if (s.key === "cans") assert.ok(s.n > 1);
      }
    }
  }
  assert.equal(share(750, 10_000), null);
  assert.equal(share(750, 5_000), null);
});
