// Waterings are written down on this device first and then sent, so none gets lost when the network
// drops, the server stumbles or the app is closed halfway. An entry leaves the list only once the server
// has it. The server recognises an entry by plant and exact time, so sending twice is harmless.

export interface OutboxEntry {
  plantId: string;
  amountMl: number | null;
  ts: string;
  source?: "manual" | "detected";
  runoff?: boolean;
  /** taken back: delete it on the server (it may have arrived although the answer got lost) */
  undo?: boolean;
  /** the server refused it, with this reason */
  error?: string;
}

type Key = { plantId: string; ts: string };
type Store = Pick<Storage, "getItem" | "setItem">;
type Reply = { ok: true } | { ok: false; error: string } | undefined;

const KEY = "pc.waterings";
export const OUTBOX_EVENT = "pc:outbox";
/** detail: { plantId, ts } – a waiting entry reached the server */
export const SENT_EVENT = "pc:outbox-sent";
/** detail: { plantId, ts } – a refused entry was discarded, it never reached the server */
export const DROPPED_EVENT = "pc:outbox-dropped";

const same = (a: Key, b: Key) => a.plantId === b.plantId && a.ts === b.ts;

export function readOutbox(store: Store): OutboxEntry[] {
  try {
    const list = JSON.parse(store.getItem(KEY) ?? "[]");
    return Array.isArray(list) ? list.filter((e) => typeof e?.plantId === "string" && typeof e?.ts === "string") : [];
  } catch {
    return [];
  }
}

/** Adds an entry or replaces the one with the same plant and time. */
export function putInOutbox(store: Store, e: OutboxEntry) {
  store.setItem(KEY, JSON.stringify([...readOutbox(store).filter((x) => !same(x, e)), e]));
}

export function removeFromOutbox(store: Store, e: Key) {
  store.setItem(KEY, JSON.stringify(readOutbox(store).filter((x) => !same(x, e))));
}

/** One entry to the server. Throws when the server could not be reached; the entry then stays. */
export async function sendEntry(store: Store, e: OutboxEntry, server: { log: (e: OutboxEntry) => Promise<Reply>; undo: (e: Key) => Promise<Reply> }): Promise<Reply> {
  const reply = await (e.undo ? server.undo({ plantId: e.plantId, ts: e.ts }) : server.log(e));
  const current = readOutbox(store).find((x) => same(x, e));
  // taken back while it was on its way: delete it again
  if (!e.undo && current?.undo) return sendEntry(store, current, server);
  if (reply?.ok) removeFromOutbox(store, e);
  else if (reply && current) putInOutbox(store, { ...current, error: reply.error });
  return reply;
}

/**
 * Sends an entry as it stands now, not as it was when it was put on the list: meanwhile it may have been
 * taken back, or another tab may have sent it already (then there is nothing left to do).
 */
export async function sendStored(store: Store, key: Key, server: Parameters<typeof sendEntry>[2]): Promise<Reply> {
  const current = readOutbox(store).find((x) => same(x, key));
  return current ? sendEntry(store, current, server) : { ok: true };
}

/** Sends everything that waits. A refused entry does not hold up the others. */
export async function flushOutbox(store: Store, server: Parameters<typeof sendEntry>[2], onSent?: (e: OutboxEntry) => void) {
  for (const e of readOutbox(store)) {
    try {
      if ((await sendStored(store, e, server))?.ok && !e.undo) onSent?.(e);
    } catch {
      return; // still no network
    }
  }
}
