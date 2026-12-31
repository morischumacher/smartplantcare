"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { logWatering, undoWatering, type ActionResult } from "@/app/actions";
import { useMessages } from "@/lib/i18n/client";
import { fmt } from "@/lib/i18n/locale";
import type { Messages } from "@/lib/i18n/messages";
import { DROPPED_EVENT, flushOutbox, OUTBOX_EVENT, type OutboxEntry, putInOutbox, readOutbox, removeFromOutbox, sendEntry, sendStored, SENT_EVENT } from "@/lib/outbox";

type SaveResult = ActionResult & { queued?: boolean; ts: string };

const SERVER = {
  log: ({ plantId, amountMl, ts, source, runoff }: OutboxEntry) => logWatering({ plantId, amountMl, ts, source, runoff }),
  undo: undoWatering,
};

/** One sender at a time, also across tabs: otherwise two of them could log the same entry twice. */
async function exclusive<T>(run: () => Promise<T>): Promise<T> {
  return navigator.locks ? await navigator.locks.request("pc.waterings", run) : run();
}

const changed = () => window.dispatchEvent(new Event(OUTBOX_EVENT));

function flush() {
  if (!navigator.onLine) return Promise.resolve();
  return exclusive(() =>
    flushOutbox(localStorage, SERVER, ({ plantId, ts }) => window.dispatchEvent(new CustomEvent(SENT_EVENT, { detail: { plantId, ts } }))),
  ).finally(changed);
}

/** Next signals "go to the login page" by throwing; that one must reach Next. */
export const isRedirect = (e: unknown) => String((e as { digest?: unknown } | null)?.digest ?? "").startsWith("NEXT_REDIRECT");

type Input = Omit<OutboxEntry, "ts"> & { ts?: string };

/** Logs a watering: written down on this device first, then sent. If that fails it waits and is sent later. */
export function useSaveWatering() {
  const saveAll = useSaveWaterings();
  return async (input: Input): Promise<SaveResult> => {
    let result: SaveResult | undefined;
    await saveAll([input], (_, r) => (result = r));
    return result!;
  };
}

/** Several at once: all are written down before the first is sent, so closing the app loses none. */
export function useSaveWaterings() {
  const m = useMessages();
  return async (inputs: Input[], onResult: (i: number, r: SaveResult) => void) => {
    const entries = inputs.map((x) => ({ ...x, ts: x.ts ?? new Date().toISOString() }));
    const kept = entries.map((entry) => {
      try {
        putInOutbox(localStorage, entry);
        return true;
      } catch {
        return false; // storage full or blocked: then only the direct way is left
      }
    });
    for (const [i, entry] of entries.entries()) onResult(i, await deliver(entry, kept[i], m));
  };
}

async function deliver(entry: OutboxEntry, kept: boolean, m: Messages): Promise<SaveResult> {
  try {
    const r = await exclusive(() => (kept ? sendStored(localStorage, entry, SERVER) : sendEntry(localStorage, entry, SERVER)));
    if (r?.ok) return { ...(r as ActionResult), ts: entry.ts };
    // refused: the form shows why, so nothing has to wait
    if (r) {
      if (kept) removeFromOutbox(localStorage, entry);
      return { ...r, ts: entry.ts };
    }
  } catch (e) {
    if (isRedirect(e)) throw e;
    if (!kept) return { ok: false, error: m.water.offlineFailed, ts: entry.ts };
  }
  changed();
  return { ok: true, message: m.water.queued, queued: true, ts: entry.ts };
}

/** Takes a watering back, whether it still waits, is on its way or has arrived. Works offline too. */
export function takeBack(e: { plantId: string; ts: string }) {
  putInOutbox(localStorage, { ...e, amountMl: null, undo: true });
  changed();
  return flush();
}

/** Sends waiting entries when the network is back, and says how many still wait. */
export function Outbox() {
  return usePathname() === "/login" ? null : <Waiting />;
}

function Waiting() {
  const m = useMessages();
  const [entries, setEntries] = useState<OutboxEntry[]>([]);
  const show = useCallback(() => setEntries(readOutbox(localStorage).filter((e) => !e.undo)), []);

  useEffect(() => {
    const wake = () => {
      show();
      if (document.visibilityState === "visible" && readOutbox(localStorage).length > 0) void flush();
    };
    wake();
    window.addEventListener(OUTBOX_EVENT, show);
    window.addEventListener("online", wake);
    document.addEventListener("visibilitychange", wake);
    return () => {
      window.removeEventListener(OUTBOX_EVENT, show);
      window.removeEventListener("online", wake);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [show]);

  if (entries.length === 0) return null;
  const refused = entries.filter((e) => e.error);
  return (
    <div role="status" className="m-section flex flex-wrap items-center gap-3">
      <span>
        {entries.length === 1 ? m.water.waitingOne : fmt(m.water.waitingMany, { n: entries.length })}
        {refused.length > 0 && ` ${fmt(m.water.refused, { error: refused[0].error! })}`}
      </span>
      <button type="button" className="btn-ghost" onClick={() => void flush()}>{m.water.sendNow}</button>
      {refused.length > 0 && (
        <button
          type="button"
          className="btn-ghost"
          onClick={() => {
            for (const e of refused) {
              removeFromOutbox(localStorage, e);
              window.dispatchEvent(new CustomEvent(DROPPED_EVENT, { detail: { plantId: e.plantId, ts: e.ts } }));
            }
            changed();
          }}
        >
          {m.water.discard}
        </button>
      )}
    </div>
  );
}
