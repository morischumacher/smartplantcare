"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { deleteWatering, logWatering, type ActionResult } from "@/app/actions";
import { useMessages } from "@/lib/i18n/client";
import { fmt } from "@/lib/i18n/locale";
import { addToOutbox, flushOutbox, isNetworkError, OUTBOX_EVENT, type OutboxEntry, readOutbox, removeFromOutbox, SENT_EVENT } from "@/lib/outbox";

type SaveResult = ActionResult & { queued?: boolean; ts: string };

/** Logs a watering; without a network it waits on this device and is sent later with its original time. */
export function useSaveWatering() {
  const m = useMessages();
  return async (input: Omit<OutboxEntry, "ts"> & { ts?: string }): Promise<SaveResult> => {
    const entry = { ...input, ts: input.ts ?? new Date().toISOString() };
    try {
      return { ...(await logWatering(entry)), ts: entry.ts };
    } catch (e) {
      if (!isNetworkError(e, navigator.onLine)) throw e;
      try {
        addToOutbox(localStorage, entry);
      } catch {
        return { ok: false, error: m.water.offlineFailed, ts: entry.ts };
      }
      window.dispatchEvent(new Event(OUTBOX_EVENT));
      return { ok: true, message: m.water.queued, queued: true, ts: entry.ts };
    }
  };
}

export function discardQueued(e: { plantId: string; ts: string }) {
  removeFromOutbox(localStorage, e);
  window.dispatchEvent(new Event(OUTBOX_EVENT));
}

/** Sends waiting entries when the network is back, and says how many still wait. */
export function Outbox() {
  return usePathname() === "/login" ? null : <Waiting />;
}

function Waiting() {
  const m = useMessages();
  const [count, setCount] = useState(0);
  const busy = useRef(false);

  const flush = useCallback(async () => {
    if (busy.current || !navigator.onLine || readOutbox(localStorage).length === 0) return;
    busy.current = true;
    try {
      setCount(await flushOutbox(localStorage, logWatering, {
        undo: deleteWatering,
        sent: (detail) => window.dispatchEvent(new CustomEvent(SENT_EVENT, { detail })),
      }));
    } finally {
      busy.current = false;
    }
  }, []);

  useEffect(() => {
    const show = () => setCount(readOutbox(localStorage).length);
    const wake = () => {
      show();
      if (document.visibilityState === "visible") void flush();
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
  }, [flush]);

  if (count === 0) return null;
  return (
    <div role="status" className="m-section flex flex-wrap items-center gap-3">
      <span>{count === 1 ? m.water.waitingOne : fmt(m.water.waitingMany, { n: count })}</span>
      <button type="button" className="btn-ghost" onClick={() => void flush()}>{m.water.sendNow}</button>
    </div>
  );
}
