"use client";

import { ConfirmButton } from "@/components/confirm-button";
import { useEffect, useRef, useState, useTransition } from "react";
import { deletePhoto, reanalyzePhoto, registerPhoto, type ActionResult } from "@/app/actions";
import { FormStatus } from "@/components/form-status";
import { CameraIcon } from "@/components/icons";
import type { Photo } from "@/lib/data";
import { date } from "@/lib/format";
import { uploadPhoto } from "@/lib/image";
import { PhotoReasonLabel } from "@/components/labels";
import { useLocale, useMessages } from "@/lib/i18n/client";
import { fmt } from "@/lib/i18n/locale";

const HEALTH = {
  good: { key: "good", cls: "pc-tag--ok" },
  fair: { key: "fair", cls: "" },
  poor: { key: "poor", cls: "pc-tag--warn" },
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
      <button className="btn-ghost" onClick={() => input.current?.click()} disabled={step !== null}>
        <CameraIcon className="size-4" />
        {step ?? t.add}
      </button>
      <FormStatus state={state} />
    </div>
  );
}

/** All photos as small pictures; a tap opens one. */
export function PhotoGrid({ photos, onOpen }: { photos: Photo[]; onOpen: (id: string) => void }) {
  const m = useMessages();
  const locale = useLocale();
  if (photos.length === 0) return <p>{m.photos.empty}</p>;
  return (
    <ul className="flex flex-wrap gap-2">
      {photos.map((p) => (
        <li key={p.id}>
          <button type="button" className="pc-thumb" onClick={() => onOpen(p.id)} aria-label={fmt(m.plantPage.photoOf, { date: date(p.taken_at, locale) })}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {p.url && <img src={p.url} alt="" loading="lazy" decoding="async" />}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** One photo large, with what the AI saw. Older and newer ones a tap away, to compare. */
export function PhotoSheet({ photos, id, onOpen, onClose }: { photos: Photo[]; id: string; onOpen: (id: string) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [pending, start] = useTransition();
  const [state, setState] = useState<ActionResult | null>(null);
  const m = useMessages();
  const t = m.photos;
  const locale = useLocale();
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  const i = photos.findIndex((p) => p.id === id);
  const p = photos[i];
  useEffect(() => {
    if (!p) onClose(); // deleted
  }, [p, onClose]);
  if (!p) return null;
  const a = p.analysis;
  const show = (to: Photo) => {
    setState(null);
    onOpen(to.id);
  };

  return (
    <dialog ref={ref} className="pc-sheet pc-sheet--photo" aria-labelledby="photo-title" onClose={onClose} onClick={(e) => e.target === e.currentTarget && ref.current?.close()}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {p.url && <img src={p.url} alt="" className="pc-photo" />}
      <div className="pc-sheet__body">
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="photo-title" className="h2">{date(p.taken_at, locale)}</h2>
          {p.reason && <span className="text-sm text-ink-2"><PhotoReasonLabel reason={p.reason} /></span>}
          {a && <span className={`pc-tag ${HEALTH[a.health].cls}`}>{t[HEALTH[a.health].key]}</span>}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <button type="button" className="btn-ghost" disabled={i === photos.length - 1} onClick={() => show(photos[i + 1])}>{m.plantPage.older}</button>
          <button type="button" className="btn-ghost" disabled={i === 0} onClick={() => show(photos[i - 1])}>{m.plantPage.newer}</button>
        </div>
        {a ? (
          <>
            <p>{a.summary}</p>
            {a.issues.length > 0 && <ul className="list-disc pl-5">{a.issues.map((x) => <li key={x.description}>{x.description}</li>)}</ul>}
            <dl className="space-y-2">
              <div><dt className="font-semibold">{t.watering}</dt><dd className="text-ink-2">{t.assessment[a.watering_assessment] ?? a.watering_assessment}</dd></div>
              <div><dt className="font-semibold">{t.light}</dt><dd className="text-ink-2">{t.assessment[a.light_assessment] ?? a.light_assessment}</dd></div>
              <div><dt className="font-semibold">{t.sinceLast}</dt><dd className="text-ink-2">{t.growth[a.growth_vs_previous] ?? a.growth_vs_previous}</dd></div>
            </dl>
            {a.recommendations.length > 0 && (
              <div>
                <p className="font-semibold">{t.recommendations}</p>
                <ul className="list-disc pl-5">{a.recommendations.map((r) => <li key={r}>{r}</li>)}</ul>
              </div>
            )}
          </>
        ) : (
          <p className="text-ink-2">{t.notAnalysed}</p>
        )}
        <FormStatus state={state} />
        <div className="flex flex-wrap gap-3">
          <button type="button" className="btn-ghost" disabled={pending} onClick={() => start(async () => setState(await reanalyzePhoto(p.id)))}>{pending ? "…" : a ? t.reanalyse : t.analyse}</button>
          <ConfirmButton disabled={pending} question={t.deleteQuestion} onConfirm={() => start(async () => setState(await deletePhoto(p.id)))}>{t.delete}</ConfirmButton>
        </div>
        <button type="button" className="btn-ghost" onClick={() => ref.current?.close()}>{m.today.close}</button>
      </div>
    </dialog>
  );
}
