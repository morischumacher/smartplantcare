import assert from "node:assert/strict";
import { test } from "node:test";
import { addToOutbox, flushOutbox, isNetworkError, readOutbox, removeFromOutbox } from "./outbox.ts";

const store = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};
const a = { plantId: "a", amountMl: 200, ts: "2026-12-29T08:00:00.000Z" };
const b = { plantId: "b", amountMl: 100, ts: "2026-12-29T08:01:00.000Z" };

test("ohne Netz bleibt der Eintrag, mit Netz geht er genau einmal raus", async () => {
  const s = store();
  addToOutbox(s, a);
  addToOutbox(s, a); // zweimal getippt: ein Eintrag
  addToOutbox(s, b);
  assert.equal(await flushOutbox(s, async () => { throw new TypeError("Load failed"); }), 2);
  const sent: string[] = [];
  assert.equal(await flushOutbox(s, async (e) => (sent.push(e.plantId), { ok: true })), 0);
  assert.deepEqual(sent, ["a", "b"]);
});

test("lehnt der Server ab, bleibt der Eintrag sichtbar und blockiert die anderen nicht", async () => {
  const s = store();
  addToOutbox(s, a);
  addToOutbox(s, b);
  assert.equal(await flushOutbox(s, async (e) => ({ ok: e.plantId !== "a" })), 1);
  assert.deepEqual(readOutbox(s), [a]);
  removeFromOutbox(s, a);
  assert.deepEqual(readOutbox(s), []);
});

test("kaputter Speicher wirft nicht; nur Netzfehler gelten als Netzfehler", () => {
  assert.deepEqual(readOutbox({ getItem: () => "{kaputt", setItem() {} }), []);
  assert.equal(isNetworkError(new TypeError("Load failed"), true), true);
  assert.equal(isNetworkError(new Error("NEXT_REDIRECT"), true), false);
  assert.equal(isNetworkError(new Error("x"), false), true);
});

test("zurückgenommen, während er unterwegs war: wird auf dem Server wieder gelöscht", async () => {
  const s = store();
  addToOutbox(s, a);
  addToOutbox(s, b);
  const undone: string[] = [];
  const sent: string[] = [];
  await flushOutbox(
    s,
    async (e) => {
      if (e.plantId === "a") removeFromOutbox(s, a);
      return { ok: true, id: `id-${e.plantId}` };
    },
    { undo: async (id) => undone.push(id), sent: (e) => sent.push(e.id!) },
  );
  assert.deepEqual([undone, sent], [["id-a"], ["id-b"]]);
});
