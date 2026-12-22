"use client";

import { ConfirmButton } from "@/components/confirm-button";
import { useRef, useState, useTransition } from "react";
import { deletePhoto, reanalyzePhoto, registerPhoto, type ActionResult } from "@/app/actions";
import { FormStatus } from "@/components/form-status";
import { CameraIcon } from "@/components/icons";
import type { Photo } from "@/lib/data";
import { date } from "@/lib/format";
import { uploadPhoto } from "@/lib/image";
import { PhotoReasonLabel } from "@/components/labels";
import { useLocale, useMessages } from "@/lib/i18n/client";

const HEALTH = {
  good: { key: "good", cls: "bg-band text-ink" },
  fair: { key: "fair", cls: "bg-band text-ink-2" },
  poor: { key: "poor", cls: "bg-tint text-signal-text" },
} as const;

export function PhotoUpload({ plantId, reason }: { plantId: string; reason: string | null }) {
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<ActionResult | null>(null);
  const [step, setStep] = useState<string | null>(null);
  const [, start] = useTransition();
  const t = useMessages().photos;

  function onFile(file: File | undefined) {
    if (!file) return;
    setState(null);
    start(async () => {
      try {
        setStep(t.uploading);
        const path = await uploadPhoto(file, plantId);
        setStep(t.analysing);
        setState(await registerPhoto({ plantId, path, reason }));
      } catch (e) {
        setState({ ok: false, error: e instanceof Error ? e.message : t.uploadFailed });
      } finally {
        setStep(null);
        if (input.current) input.current.value = "";
      }
    });
  }

  return (
    <div className="space-y-2">
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
      <button className="btn" onClick={() => input.current?.click()} disabled={step !== null}>
        <CameraIcon className="size-4" />
        {step ?? t.add}
      </button>
      <FormStatus state={state} />
    </div>
  );
}

export function PhotoTimeline({ photos }: { photos: Photo[] }) {
  // null = the newest photo, so a fresh upload shows up right away
  const [open, setOpen] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const t = useMessages().photos;
  const locale = useLocale();
  if (photos.length === 0) return <p className="text-sm text-ink-2">{t.empty}</p>;
  const current = photos.find((p) => p.id === open) ?? photos[0];
  const a = current.analysis;

  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div>
        {current.url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={current.url} alt="" className="aspect-[4/5] w-full rounded-xl object-cover" />
        )}
        <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
          {photos.map((p) => (
            <button
              key={p.id}
              onClick={() => setOpen(p.id)}
              className={`relative shrink-0 overflow-hidden rounded-lg ring-2 ${p.id === current.id ? "ring-ink" : "ring-transparent"}`}
            >
              {p.url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.url} alt="" className="size-14 object-cover" />
              )}
              {p.analysis && <span className={`absolute right-1 bottom-1 size-2 rounded-full ring-1 ring-surface ${p.analysis.health === "good" ? "bg-ink" : p.analysis.health === "fair" ? "bg-ink-2" : "bg-signal"}`} />}
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-3 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{date(current.taken_at, locale)}</span>
          {current.reason && <span className="text-xs text-ink-2"><PhotoReasonLabel reason={current.reason} /></span>}
          {a && <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${HEALTH[a.health].cls}`}>{t[HEALTH[a.health].key]}</span>}
        </div>
        {a ? (
          <>
            <p>{a.summary}</p>
            {a.issues.length > 0 && (
              <ul className="space-y-1">
                {a.issues.map((i) => (
                  <li key={i.description} className="flex gap-2">
                    <span className={`mt-1.5 size-1.5 shrink-0 rounded-full ${i.severity === "high" ? "bg-signal" : i.severity === "medium" ? "bg-ink-2" : "bg-ink-3"}`} />
                    {i.description}
                  </li>
                ))}
              </ul>
            )}
            <dl className="space-y-2 rounded-xl bg-paper p-3 text-xs">
              <div><dt className="font-medium">{t.watering}</dt><dd className="text-ink-2">{a.watering_assessment}</dd></div>
              <div><dt className="font-medium">{t.light}</dt><dd className="text-ink-2">{a.light_assessment}</dd></div>
              <div><dt className="font-medium">{t.sinceLast}</dt><dd className="text-ink-2">{a.growth_vs_previous}</dd></div>
            </dl>
            {a.recommendations.length > 0 && (
              <div>
                <p className="mb-1 text-xs font-medium">{t.recommendations}</p>
                <ul className="list-disc space-y-0.5 pl-4">{a.recommendations.map((r) => <li key={r}>{r}</li>)}</ul>
              </div>
            )}
          </>
        ) : (
          <p className="text-ink-2">{t.notAnalysed}</p>
        )}
        <div className="flex gap-2 pt-1">
          <button className="btn-ghost" disabled={pending} onClick={() => start(async () => void (await reanalyzePhoto(current.id)))}>
            {pending ? "…" : a ? t.reanalyse : t.analyse}
          </button>
          <ConfirmButton disabled={pending} question={t.deleteQuestion} onConfirm={() => start(async () => void (await deletePhoto(current.id)))}>
            {t.delete}
          </ConfirmButton>
        </div>
      </div>
    </div>
  );
}
