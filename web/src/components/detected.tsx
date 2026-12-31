"use client";

import type { Entry } from "@/components/entries";
import { num, weekday } from "@/lib/format";
import { useLocale, useMessages } from "@/lib/i18n/client";
import { fmt } from "@/lib/i18n/locale";
import { detectedMl, type TodayPlant } from "@/lib/today";

type Common = { plant: TodayPlant; entry?: Entry; armed: boolean; onUndo: () => void };

/** Answer buttons that keep their space once answered, so the next question does not slide under the finger. */
export function Answers({ plant: p, entry, armed, onUndo, children }: Common & { children: React.ReactNode }) {
  const m = useMessages();
  const t = m.today;
  const locale = useLocale();
  return (
    <div className="pc-answers">
      <div className={entry ? "invisible" : undefined}>{children}</div>
      {entry && (
        <div>
          <span role="status">
            {entry.no ? t.noWatering : entry.state === "queued" ? t.waiting : t.logged}
            {entry.ml !== null && ` · ${num(entry.ml, 0, locale)} ml`}
          </span>
          <button type="button" id={`undo-${p.id}`} className="pc-quiet" disabled={!armed} aria-label={fmt(t.undoAria, { name: p.name })} onClick={onUndo}>{m.water.undo}</button>
        </div>
      )}
    </div>
  );
}

/** The sensor saw a watering nobody logged: was that you, and how much? */
export function Detected({ plant: p, entry, armed, onOther, onConfirm, onReject, onUndo }: Common & {
  onOther: (ts: string) => void;
  onConfirm: (ts: string, ml: number | null) => void;
  onReject: (ts: string) => void;
}) {
  const t = useMessages().today;
  const locale = useLocale();
  const rise = p.pending_waterings[0];
  const ml = detectedMl(p);
  if (!rise) return null;
  return (
    <>
      <p>
        {fmt(t.detectedText, { day: weekday(Date.parse(rise.ts), locale, true), before: num(rise.before, 0, locale), peak: num(rise.peak, 0, locale) })}
        {ml && ` ${fmt(t.detectedMl, { ml: num(ml, 0, locale) })}`}
      </p>
      <Answers plant={p} entry={entry} armed={armed} onUndo={onUndo}>
        {ml && <button type="button" className="btn-ghost" onClick={() => onConfirm(rise.ts, ml)}>{t.yes}</button>}
        <button type="button" className="btn-ghost" onClick={() => onOther(rise.ts)}>{ml ? t.other : t.amountAsk}</button>
        <button type="button" className="btn-ghost" onClick={() => onReject(rise.ts)}>{t.noWatering}</button>
        <button type="button" className="pc-quiet" onClick={() => onConfirm(rise.ts, null)}>{t.unknown}</button>
      </Answers>
    </>
  );
}
