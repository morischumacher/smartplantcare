"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { takeBack, useSaveWatering } from "@/components/outbox";
import { NAV_FORWARD } from "@/components/page-transition";
import { num, relTime } from "@/lib/format";
import { useLocale, useMessages } from "@/lib/i18n/client";
import { fmt } from "@/lib/i18n/locale";
import { SENT_EVENT } from "@/lib/outbox";
import type { PlantSummary } from "@/lib/types";

type Due = Pick<PlantSummary, "id" | "name" | "moisture" | "next_watering_at" | "recommended_ml"> & {
  /** the last watering barely reached the sensor: feel the soil before watering again */
  checkFirst: boolean;
};
const REST_MS = 24 * 3_600_000; // REST_AFTER_WATERING in the backend

type Kind = "water_now" | "water_soon";
type Done = { plant: Due; kind: Kind; index: number; ml: number; ts: string; queued: boolean };

/**
 * Who needs water, with one tap to log it. A logged plant keeps its row until the page is left: the
 * list must not move up, or the next tap at the same spot logs the wrong plant. The row offers "undo".
 */
export function DueList({ now, soon, asOf }: { now: Due[]; soon: Due[]; asOf: string }) {
  const m = useMessages();
  const h = m.home;
  const [logged, setDone] = useState<Record<string, Done>>({});
  // as long as the app gives a watered plant its rest; after that a page left open must show it as due again
  const done = Object.fromEntries(Object.entries(logged).filter(([, d]) => Date.parse(asOf) - Date.parse(d.ts) < REST_MS));
  // an entry that waited for the network has arrived
  useEffect(() => {
    const onSent = (e: Event) => {
      const { plantId, ts } = (e as CustomEvent<{ plantId: string; ts: string }>).detail;
      setDone((all) => (all[plantId]?.ts === ts ? { ...all, [plantId]: { ...all[plantId], queued: false } } : all));
    };
    window.addEventListener(SENT_EVENT, onSent);
    return () => window.removeEventListener(SENT_EVENT, onSent);
  }, []);

  const groups = ([["water_now", now], ["water_soon", soon]] as const).map(([kind, due]) => {
    const rows: { plant: Due; done?: Done }[] = due.filter((p) => !done[p.id]).map((plant) => ({ plant }));
    for (const d of Object.values(done).filter((x) => x.kind === kind).sort((a, b) => a.index - b.index)) rows.splice(d.index, 0, { plant: d.plant, done: d });
    return { kind, rows, open: rows.filter((r) => !r.done).length };
  });

  return groups.filter((g) => g.rows.length > 0).map(({ kind, rows, open }) => (
    <section key={kind} className="m-section" aria-labelledby={kind}>
      <h2 id={kind} className="m-heading">
        {kind === "water_soon" ? h.soonTitle : open === 0 ? h.allWatered : open === 1 ? h.thirstyOne : fmt(h.thirstyMany, { n: open })}
      </h2>
      <ul className="m-list">
        {rows.map((r, index) => (
          <DueRow
            key={r.plant.id}
            plant={r.plant}
            urgent={kind === "water_now"}
            done={r.done}
            onDone={(d) => setDone((all) => ({ ...all, [r.plant.id]: { ...d, plant: r.plant, kind, index } }))}
            onUndone={() => setDone((all) => Object.fromEntries(Object.entries(all).filter(([id]) => id !== r.plant.id)))}
          />
        ))}
      </ul>
    </section>
  ));
}

function DueRow({ plant: p, urgent, done, onDone, onUndone }: {
  plant: Due;
  urgent: boolean;
  done?: Done;
  onDone: (d: Pick<Done, "ml" | "ts" | "queued">) => void;
  onUndone: () => void;
}) {
  const m = useMessages();
  const h = m.home;
  const locale = useLocale();
  const save = useSaveWatering();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const ml = p.recommended_ml;

  if (done)
    return (
      <li className="flex items-center gap-3">
        <div className="m-item m-item--text min-w-0 flex-1">
          <span className="min-w-0">
            <span className="m-item__title break-words">{p.name}</span>
            <span className="m-item__text flex flex-wrap items-baseline gap-x-3">
              <span role="status">{fmt(done.queued ? m.water.queuedMl : m.act.mlLogged, { ml: num(done.ml, 0, locale) })}</span>
              {/* on the left, away from the button that was just tapped */}
              <button
                type="button"
                className="tap underline underline-offset-4"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    onUndone();
                    await takeBack({ plantId: p.id, ts: done.ts });
                  })
                }
              >
                {pending ? "…" : m.water.undo}
              </button>
            </span>
          </span>
        </div>
        {!done.queued && <span className="pc-ok shrink-0" aria-hidden="true">{m.water.logged}</span>}
      </li>
    );

  return (
    <li className="flex items-center gap-3">
      <Link href={`/plants/${p.id}`} transitionTypes={NAV_FORWARD} className="m-item m-item--text min-w-0 flex-1">
        <span className="min-w-0">
          <span className="m-item__title break-words">{p.name}</span>
          <span className="m-item__text flex flex-wrap items-baseline gap-x-2">
            {urgent && <span className="m-now">{h.thirstyLabel}</span>}
            <span>
              {num(p.moisture, 0, locale)}{"\u00a0"}%
              {!urgent && ` · ${p.next_watering_at ? relTime(p.next_watering_at, undefined, locale) : h.soon}`}
              {urgent && !ml && ` · ${p.checkFirst ? h.checkFirst : h.now}`}
            </span>
          </span>
          {error && <span role="alert" className="m-field__error">{error}</span>}
        </span>
        {!ml && <span className="m-item__go" aria-hidden="true">›</span>}
      </Link>
      {ml ? (
        <button
          type="button"
          className={`${urgent ? "btn" : "btn-ghost"} shrink-0`}
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await save({ plantId: p.id, amountMl: ml });
              if (!r.ok) return setError(r.error);
              setError(null);
              onDone({ ml, ts: r.ts, queued: r.queued ?? false });
            })
          }
        >
          {pending ? "…" : error ? m.water.retry : fmt(m.water.watered, { ml: num(ml, 0, locale) })}
        </button>
      ) : null}
    </li>
  );
}
