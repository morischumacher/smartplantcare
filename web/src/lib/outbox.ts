// Waterings logged without a network: kept on the device and sent later with their original time.
// The server recognises a repeated entry by plant and exact time, so sending twice is harmless.

export interface OutboxEntry {
  plantId: string;
  amountMl: number | null;
  ts: string;
  source?: "manual" | "detected";
  runoff?: boolean;
}

type Store = Pick<Storage, "getItem" | "setItem">;
const KEY = "pc.waterings";
export const OUTBOX_EVENT = "pc:outbox";
/** detail: SentEntry – a waiting entry reached the server */
export const SENT_EVENT = "pc:outbox-sent";
export type SentEntry = { plantId: string; ts: string; id?: string };

const same = (a: OutboxEntry, b: { plantId: string; ts: string }) => a.plantId === b.plantId && a.ts === b.ts;

export function readOutbox(store: Store): OutboxEntry[] {
  try {
    const list = JSON.parse(store.getItem(KEY) ?? "[]");
    return Array.isArray(list) ? list.filter((e) => typeof e?.plantId === "string" && typeof e?.ts === "string") : [];
  } catch {
    return [];
  }
}

export function addToOutbox(store: Store, e: OutboxEntry) {
  store.setItem(KEY, JSON.stringify([...readOutbox(store).filter((x) => !same(x, e)), e]));
}

export function removeFromOutbox(store: Store, e: { plantId: string; ts: string }) {
  store.setItem(KEY, JSON.stringify(readOutbox(store).filter((x) => !same(x, e))));
}

/** Did the request fail on the way (no network)? Everything else is a real error and must be shown. */
export function isNetworkError(e: unknown, online: boolean): boolean {
  return !online || e instanceof TypeError;
}

/**
 * Sends everything that waits; an entry leaves the list only once the server has it. Returns how many
 * are left. An entry the user took back while it was on its way is handed to `undo`.
 */
export async function flushOutbox(
  store: Store,
  send: (e: OutboxEntry) => Promise<{ ok: boolean; id?: string } | undefined>,
  on: { sent?: (e: SentEntry) => void; undo?: (id: string) => Promise<unknown> } = {},
): Promise<number> {
  for (const e of readOutbox(store)) {
    try {
      const r = await send(e);
      if (!r?.ok) continue;
      const takenBack = !readOutbox(store).some((x) => same(x, e));
      removeFromOutbox(store, e);
      if (takenBack && r.id) await on.undo?.(r.id);
      else on.sent?.({ plantId: e.plantId, ts: e.ts, id: r.id });
    } catch {
      break; // still no network
    }
  }
  return readOutbox(store).length;
}
