import assert from "node:assert/strict";
import { test } from "node:test";
import { flushOutbox, putInOutbox, readOutbox, removeFromOutbox, sendEntry, sendStored } from "./outbox.ts";

const store = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};
const a = { plantId: "a", amountMl: 200, ts: "2026-12-29T08:00:00.000Z" };
const b = { plantId: "b", amountMl: 100, ts: "2026-12-29T08:01:00.000Z" };
/** Ein Server, der sich merkt, was er hat. */
const server = (db = new Set<string>()) => ({
  db,
  log: async (e: { plantId: string }) => (db.add(e.plantId), { ok: true as const }),
  undo: async (e: { plantId: string }) => (db.delete(e.plantId), { ok: true as const }),
});
const offline = async () => { throw new TypeError("Load failed"); };

test("ohne Netz oder bei Serverfehler bleibt der Eintrag, danach geht er genau einmal raus", async () => {
  const s = store();
  putInOutbox(s, a);
  putInOutbox(s, a); // zweimal getippt: ein Eintrag
  putInOutbox(s, b);
  await flushOutbox(s, { log: offline, undo: offline });
  await flushOutbox(s, { log: async () => { throw new Error("504"); }, undo: offline });
  assert.equal(readOutbox(s).length, 2);
  const sent: string[] = [];
  await flushOutbox(s, server(), (e) => sent.push(e.plantId));
  assert.deepEqual([sent, readOutbox(s)], [["a", "b"], []]);
});

test("Antwort verloren, dann „Rückgängig“: der Eintrag verschwindet auch auf dem Server", async () => {
  const s = store();
  const srv = server();
  putInOutbox(s, a);
  await assert.rejects(sendEntry(s, a, { ...srv, log: async (e) => { await srv.log(e); throw new TypeError("Load failed"); } }));
  assert.deepEqual([...srv.db], ["a"]);
  putInOutbox(s, { ...a, undo: true });
  await flushOutbox(s, srv);
  assert.deepEqual([[...srv.db], readOutbox(s)], [[], []]);
});

test("zurückgenommen, während er unterwegs war: wird wieder gelöscht", async () => {
  const s = store();
  const srv = server();
  putInOutbox(s, a);
  await flushOutbox(s, { ...srv, log: async (e) => { putInOutbox(s, { ...a, undo: true }); return srv.log(e); } });
  assert.deepEqual([[...srv.db], readOutbox(s)], [[], []]);
});

test("lehnt der Server ab, bleibt der Eintrag mit Grund und blockiert die anderen nicht", async () => {
  const s = store();
  putInOutbox(s, a);
  putInOutbox(s, b);
  const srv = server();
  await flushOutbox(s, { ...srv, log: async (e) => (e.plantId === "a" ? { ok: false, error: "weg" } : srv.log(e)) });
  assert.deepEqual(readOutbox(s), [{ ...a, error: "weg" }]);
  removeFromOutbox(s, a);
  assert.deepEqual(readOutbox(s), []);
});

test("kaputter Speicher wirft nicht", () => {
  assert.deepEqual(readOutbox({ getItem: () => "{kaputt", setItem() {} }), []);
});

test("zurückgenommen, bevor er dran war: wird nicht mehr gesendet", async () => {
  const s = store();
  const srv = server();
  let logs = 0;
  const count = { ...srv, log: async (e: { plantId: string }) => (logs++, srv.log(e)) };
  putInOutbox(s, a);
  putInOutbox(s, b);
  await sendStored(s, a, count);
  putInOutbox(s, { ...b, undo: true });
  await sendStored(s, b, count);
  await sendStored(s, b, count); // schon erledigt: nichts zu tun
  assert.deepEqual([[...srv.db], logs, readOutbox(s)], [["a"], 1, []]);
});
