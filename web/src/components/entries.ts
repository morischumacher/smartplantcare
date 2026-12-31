"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { dismissWatering, undismissWatering } from "@/app/actions";
import { isRedirect, takeBack, useSaveWaterings } from "@/components/outbox";
import { useMessages } from "@/lib/i18n/client";
import { fmt } from "@/lib/i18n/locale";
import { DROPPED_EVENT, readOutbox, SENT_EVENT } from "@/lib/outbox";
import { kindOf, type TodayPlant } from "@/lib/today";

const REST_MS = 24 * 3_600_000; // REST_AFTER_WATERING in the backend
const REST_TAP_MS = 800;
const nowMs = () => Date.now(); // only called from taps

/** No network: false. A redirect to the login page must reach Next. */
const orLogin = (e: unknown) => {
  if (isRedirect(e)) throw e;
  return false;
};

/** What was logged or taken back since the page was opened. `plant` as it was then, so its row can stay. */
export type Entry = {
  key: string;
  plant: TodayPlant;
  /** null: a detected watering confirmed without an amount */
  ml: number | null;
  /** identifies it on the server; for a detected watering this is when it happened */
  ts: string;
  /** when it was tapped */
  at: number;
  state: "done" | "queued" | "undone";
  batch: number;
  /** the answer was "that was no watering" */
  no?: boolean;
  /** state of the data when the server had confirmed it; anything newer already contains it */
  seen?: string;
};

export type Item = { plant: TodayPlant; ml: number | null; runoff?: boolean; detected?: string; /** another time than now */ ts?: string };

/** A plant can be in the round and have a detected watering to confirm: two separate entries. */
export const detectedKey = (id: string) => `${id}:detected`;

/** Waterings logged on this page: shown at once, with undo, safe against double taps, lost networks and other tabs. */
export function useEntries(plants: TodayPlant[], asOf: string) {
  const t = useMessages().today;
  const saveAll = useSaveWaterings();
  const router = useRouter();
  const now = Date.parse(asOf);
  const [entries, setEntries] = useState<Record<string, Entry>>({});
  const [error, setError] = useState<string | null>(null);
  // When a tap moves something, whatever lands under the finger ignores taps for a moment.
  const [resting, setResting] = useState<"undo" | "all" | null>(null);
  const latest = useRef(asOf);
  const batch = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    latest.current = asOf;
  }, [asOf]);

  const rest = (what: "undo" | "all") => {
    setResting(what);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setResting(null), REST_TAP_MS);
  };

  // the tapped button is gone: hand the focus on, or keyboard and screen reader start at the top again
  const focusNext = useRef<string | null>(null);
  useEffect(() => {
    const el = focusNext.current && document.getElementById(focusNext.current);
    if (!el) return;
    focusNext.current = null;
    el.focus({ preventScroll: true });
  });

  // Entries that still wait on this device, from before a reload or from another tab. Without them the
  // plant would look dry and get logged twice.
  const adopt = useEffectEvent(() => {
    const waiting = readOutbox(localStorage);
    setEntries((old) => {
      const next = { ...old };
      for (const w of waiting) {
        const plant = plants.find((p) => p.id === w.plantId);
        const key = w.source === "detected" ? detectedKey(w.plantId) : w.plantId;
        const e = next[key];
        if (w.undo) {
          for (const k of [w.plantId, detectedKey(w.plantId)]) if (next[k]?.ts === w.ts && next[k].state !== "undone") next[k] = { ...next[k], state: "undone", seen: undefined };
        } else if (plant && (!e || (e.state === "undone" && e.ts !== w.ts))) {
          next[key] = { key, plant, ml: w.amountMl, ts: w.ts, at: w.source === "detected" ? Date.now() : Date.parse(w.ts), state: "queued", batch: 0 };
        }
      }
      // no longer waiting: another tab has sent it or taken it back; the refreshed data says which
      for (const e of Object.values(next)) {
        if ((e.state === "queued" || (e.state === "undone" && !e.seen)) && !waiting.some((w) => w.plantId === e.plant.id && w.ts === e.ts)) {
          next[e.key] = { ...e, state: e.state === "queued" ? "done" : "undone", seen: latest.current };
        }
      }
      return next;
    });
  });

  useEffect(() => {
    // an entry that waited has arrived, or was refused and discarded: then the plant is due again
    const onSettled = (e: Event) => {
      const state = e.type === SENT_EVENT ? "done" : "undone";
      const { plantId, ts } = (e as CustomEvent<{ plantId: string; ts: string }>).detail;
      setEntries((all) => {
        const hit = [all[plantId], all[detectedKey(plantId)]].find((x) => x?.ts === ts && x.state === "queued");
        return hit ? { ...all, [hit.key]: { ...hit, state, seen: latest.current } } : all;
      });
    };
    // fires only in the other tabs
    const onStorage = () => {
      adopt();
      router.refresh();
    };
    adopt();
    window.addEventListener(SENT_EVENT, onSettled);
    window.addEventListener(DROPPED_EVENT, onSettled);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(SENT_EVENT, onSettled);
      window.removeEventListener(DROPPED_EVENT, onSettled);
      window.removeEventListener("storage", onStorage);
      clearTimeout(timer.current);
    };
  }, [router]);

  // an entry only bridges the time until the server knows: a page left open for a day, or an entry changed
  // on the plant's page, must not hide a thirsty plant or call a watered one dry
  const entryOf = (key: string) => {
    const e = entries[key];
    if (!e || now - e.at >= REST_MS) return undefined;
    if (e.seen === undefined || e.seen === asOf) return e;
    if (e.state === "undone") return undefined;
    const current = plants.find((p) => p.id === e.plant.id);
    if (!current) return e;
    const stillOpen = key === current.id ? ["water", "check"].includes(kindOf(current)) : current.pending_waterings.some((w) => w.ts === e.ts);
    return stillOpen ? undefined : e;
  };
  const logged = (id: string) => {
    const e = entryOf(id);
    return e && e.state !== "undone" ? e : undefined;
  };

  async function log(items: Item[], from: "tick" | "moved" = "tick") {
    setError(null);
    rest(from === "tick" ? "undo" : "all");
    const mine = ++batch.current;
    // shown as logged at once; one timestamp each, so undo and resend find exactly this entry
    const at = nowMs();
    const list: Entry[] = items.map((x, i) => ({
      key: x.detected ? detectedKey(x.plant.id) : x.plant.id,
      plant: x.plant, ml: x.ml, ts: x.detected ?? x.ts ?? new Date(at + i).toISOString(), at, state: "done", batch: mine,
    }));
    setEntries((all) => ({ ...all, ...Object.fromEntries(list.map((e) => [e.key, e])) }));
    const failed: string[] = [];
    await saveAll(
      items.map((x, i) => ({ plantId: x.plant.id, amountMl: x.ml, ts: list[i].ts, runoff: x.runoff, ...(x.detected && { source: "detected" as const }) })),
      (i, r) => {
        if (!r.ok) {
          failed.push(items[i].plant.name);
          setError(fmt(t.failed, { names: failed.join(", ") }));
        }
        setEntries((all) => {
          const e = all[list[i].key];
          if (e?.ts !== list[i].ts || e.state === "undone") return all;
          return { ...all, [e.key]: { ...e, state: !r.ok ? "undone" : r.queued ? "queued" : "done", seen: r.ok && r.queued ? undefined : latest.current } };
        });
      },
    );
  }

  async function undo(list: Entry[], focus: string) {
    if (resting) return;
    rest("all");
    setError(null);
    focusNext.current = focus;
    setEntries((all) => ({ ...all, ...Object.fromEntries(list.map((e) => [e.key, { ...e, state: "undone" as const, seen: undefined }])) }));
    await Promise.all(
      list.map(async (e) => {
        if (!e.no) return takeBack({ plantId: e.plant.id, ts: e.ts });
        const ok = await undismissWatering({ plantId: e.plant.id, ts: e.ts }).then((r) => r.ok, orLogin);
        if (ok) return;
        setError(fmt(t.failed, { names: e.plant.name }));
        setEntries((all) => (all[e.key]?.ts === e.ts ? { ...all, [e.key]: e } : all));
      }),
    );
    setEntries((all) => ({ ...all, ...Object.fromEntries(list.filter((e) => all[e.key]?.ts === e.ts).map((e) => [e.key, { ...all[e.key], seen: latest.current }])) }));
  }

  /** Runs a tap that logs something, unless it is the second half of a double tap. */
  const tap = (run: () => void) => {
    if (resting !== "all") run();
  };

  /** An entry was corrected or deleted elsewhere on the page: from now on only the server's word counts. */
  const forget = (ts: string) =>
    setEntries((all) => Object.fromEntries(Object.entries(all).filter(([, e]) => Date.parse(e.ts) !== Date.parse(ts))));

  /** "That was no watering": the app stops asking about this rise. */
  async function reject(plant: TodayPlant, ts: string) {
    setError(null);
    rest("all");
    const e: Entry = { key: detectedKey(plant.id), plant, ml: null, ts, at: nowMs(), state: "done", batch: 0, no: true };
    setEntries((all) => ({ ...all, [e.key]: e }));
    const ok = await dismissWatering({ plantId: plant.id, ts }).then((r) => r.ok, orLogin);
    if (!ok) setError(fmt(t.failed, { names: plant.name }));
    setEntries((all) => (all[e.key]?.ts === ts && all[e.key].state === "done" ? { ...all, [e.key]: { ...all[e.key], state: ok ? "done" : "undone", seen: latest.current } } : all));
  }

  /** Where the focus goes after the next render, when the tapped button disappears. */
  const focusOn = (id: string) => {
    focusNext.current = id;
  };

  return { entryOf, logged, resting, rest, tap, log, undo, reject, forget, error, focusOn };
}
