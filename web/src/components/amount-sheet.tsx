"use client";

import { useEffect, useRef, useState } from "react";
import { num } from "@/lib/format";
import { useLocale, useMessages } from "@/lib/i18n/client";
import { fmt } from "@/lib/i18n/locale";

const QUICK = [100, 250, 500, 1000];
const MAX_ML = 10_000;

/** ISO → value of a datetime-local field, in the time of this device. */
const localInput = (iso: string) => {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

/** Bottom sheet to pick an amount. A native modal dialog: focus stays inside, Escape closes it. */
export function AmountSheet({ name, planned, time, ran = false, title, saveLabel, onSave, onClose, children }: {
  name: string;
  planned: number | null;
  /** offers another time: "" = now, else the time of the entry (ISO). Left out: the time is fixed. */
  time?: string;
  ran?: boolean;
  title?: string;
  saveLabel?: string;
  /** ts only when another time was picked; ml 0 = amount left empty (only with saveLabel) */
  onSave: (ml: number, runoff: boolean, ts?: string) => void;
  onClose: () => void;
  children?: React.ReactNode;
}) {
  const m = useMessages();
  const t = m.today;
  const locale = useLocale();
  const ref = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState(planned ? String(planned) : "");
  const [runoff, setRunoff] = useState(ran);
  const initial = time ? localInput(time) : "";
  const [when, setWhen] = useState(initial);
  const ml = Math.min(MAX_ML, Number(text) || 0);
  const step = (by: number) => setText(String(Math.max(10, Math.min(MAX_ML, ml + by * (ml + (by < 0 ? -1 : 0) >= 150 ? 50 : 10)))));
  const [openMax] = useState(() => localInput(new Date().toISOString()));
  const openedAt = useRef(0);
  useEffect(() => {
    openedAt.current = performance.now();
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      className="pc-sheet"
      aria-labelledby="sheet-title"
      onClose={onClose}
      onClickCapture={(e) => {
        // second half of the double tap that opened it (detail 0 = keyboard)
        if (e.detail > 0 && performance.now() - openedAt.current < 500) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) ref.current?.close(); // the backdrop
      }}
    >
      <form
        className="pc-sheet__body"
        onSubmit={(e) => {
          e.preventDefault();
          if (ml > 0 || saveLabel) onSave(ml, runoff, when && when !== initial ? new Date(when).toISOString() : undefined);
        }}
      >
        <div>
          <p className="m-label">{name}</p>
          <h2 id="sheet-title" className="h2">{title ?? t.sheetTitle}</h2>
        </div>
        <div className="pc-stepper">
          <button type="button" className="btn-ghost" aria-label={t.less} onClick={() => step(-1)}>−</button>
          <label className="pc-stepper__value">
            <input
              className="input"
              inputMode="numeric"
              autoComplete="off"
              aria-label={m.water.amountLabel}
              value={text}
              onChange={(e) => setText(e.target.value.replace(/[^0-9]/g, "").slice(0, 5))}
            />
            <span aria-hidden="true">ml</span>
          </label>
          <button type="button" className="btn-ghost" aria-label={t.more} onClick={() => step(1)}>+</button>
        </div>
        <div className="flex flex-wrap gap-2">
          {[...new Set([...(planned ? [planned] : []), ...QUICK])].map((v) => (
            <button key={v} type="button" className="pc-chip" aria-pressed={ml === v} onClick={() => setText(String(v))}>
              {num(v, 0, locale)} ml{v === planned && !saveLabel && ` · ${t.planned}`}
            </button>
          ))}
        </div>
        <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" className="size-6 shrink-0 accent-ink" checked={runoff} onChange={(e) => setRunoff(e.target.checked)} />
          <span>{m.water.runoff}</span>
        </label>
        {time !== undefined && (
          <details open={time !== ""}>
            <summary className="pc-quiet">{m.water.otherTime}</summary>
            <input type="datetime-local" className="input" aria-label={m.water.otherTime} max={openMax} value={when} onChange={(e) => setWhen(e.target.value)} />
          </details>
        )}
        <button className="btn pc-main-btn" disabled={ml === 0 && !saveLabel}>{saveLabel ?? fmt(t.save, { ml: num(ml, 0, locale) })}</button>
        {children}
        <button type="button" className="btn-ghost" onClick={() => ref.current?.close()}>{t.close}</button>
      </form>
    </dialog>
  );
}
