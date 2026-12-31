"use client";

import { useState } from "react";
import { saveCan } from "@/app/actions";
import { FormStatus, useFormAction } from "@/components/form-status";
import { litres } from "@/lib/format";
import { useLocale, useMessages } from "@/lib/i18n/client";

const COMMON = [1, 1.5, 2, 5, 10];

/** Size of the watering can in litres; empty = no can. */
export function CanForm({ canMl }: { canMl: number | null }) {
  const [state, onSubmit, pending] = useFormAction(saveCan);
  const t = useMessages().canPage;
  const locale = useLocale();
  const text = (l: number) => litres(l * 1000, locale);
  const [value, setValue] = useState(canMl ? text(canMl / 1000) : "");
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {COMMON.map((l) => (
          <button key={l} type="button" className="pc-chip" aria-pressed={value === text(l)} onClick={() => setValue(text(l))}>{text(l)} l</button>
        ))}
        <button type="button" className="pc-chip" aria-pressed={value === ""} onClick={() => setValue("")}>{t.none}</button>
      </div>
      <label className="block max-w-48">
        <span className="label">{t.size}</span>
        <input className="input" name="litres" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} placeholder={t.empty} />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn" disabled={pending}>{t.save}</button>
        <FormStatus state={state} />
      </div>
    </form>
  );
}
