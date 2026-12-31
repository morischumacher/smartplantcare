"use client";

import Link from "next/link";
import { useCallback, useState, useTransition } from "react";
import { deleteWatering, updateWatering } from "@/app/actions";
import { AmountSheet } from "@/components/amount-sheet";
import { ConfirmButton } from "@/components/confirm-button";
import { Detected } from "@/components/detected";
import { detectedKey, type Entry, useEntries } from "@/components/entries";
import { CheckIcon, DropIcon, LeafIcon, NoDropIcon } from "@/components/icons";
import { NAV_FORWARD } from "@/components/page-transition";
import { isRedirect } from "@/components/outbox";
import { PhotoGrid, PhotoSheet, PhotoUpload } from "@/components/photos";
import { HistoryStrip } from "@/components/strip";
import type { Photo } from "@/lib/data";
import { dateTime, day, num, relTime, weekday } from "@/lib/format";
import { photoRequestText } from "@/lib/hints";
import { useLocale, useMessages } from "@/lib/i18n/client";
import { fmt, type Locale } from "@/lib/i18n/locale";
import type { Messages } from "@/lib/i18n/messages";
import { share, soilWord } from "@/lib/plant";
import type { StripPoint } from "@/lib/strip";
import { daysLeft, detectedMl, kindOf, type TodayPlant } from "@/lib/today";
import type { Diagnosis } from "@/lib/types";

const DAY = 86_400_000;
const FIRST = 4;

export type WateringRow = { id: string; ts: string; amount_ml: number | null; source: string; during_vacation: boolean; runoff: boolean };

export type ViewPlant = TodayPlant & {
  target: { min: number; max: number };
  diagnosis: Diagnosis | null;
  photo_request: { reason: string; message: string } | null;
};

type Props = {
  plant: ViewPlant;
  asOf: string;
  subtitle: string;
  /** her newest photo, else her species */
  picture: { id: string; url: string } | null;
  credit: React.ReactNode;
  hasSensor: boolean;
  waterings: WateringRow[];
  photos: Photo[];
  points: StripPoint[];
  pots: string[];
  /** "what she is like" */
  like: React.ReactNode;
  /** the folded details */
  more: React.ReactNode;
};

/** logged for an earlier day: says nothing about today */
const late = (e: Entry) => e.at - Date.parse(e.ts) > DAY;

/** One plant: what to do, how she is, how she got here. */
export function PlantView({ plant: p, asOf, subtitle, picture, credit, hasSensor, waterings, photos: newest, points, pots, like, more }: Props) {
  const m = useMessages();
  const t = m.plantPage;
  const locale = useLocale();
  const now = Date.parse(asOf);
  const { entryOf, logged, resting, rest, tap, log, undo, reject, forget, error, focusOn } = useEntries([p], asOf);
  const [sheet, setSheet] = useState<{ planned: number | null; detected?: string } | null>(null);
  const [editing, setEditing] = useState<WateringRow | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const closePhoto = useCallback(() => setPhoto(null), []);
  // signed links change with every refresh: keep the first one of each picture, or all load again
  const [big, setBig] = useState(picture);
  if (big?.id !== picture?.id) setBig(picture);
  const [urls, setUrls] = useState<Record<string, string | null>>(() => Object.fromEntries(newest.map((x) => [x.id, x.url])));
  if (newest.some((x) => !(x.id in urls))) setUrls({ ...Object.fromEntries(newest.map((x) => [x.id, x.url])), ...urls });
  const photos = newest.map((x) => ({ ...x, url: urls[x.id] ?? x.url }));

  const entry = logged(p.id);
  const seen = entry?.plant ?? p;
  const kind = kindOf(seen);
  const give = kind === "water" || kind === "soon";
  const ml = give ? seen.recommended_ml : null;
  const answered = entryOf(detectedKey(p.id));
  const detected = answered && answered.state !== "undone" ? answered : undefined;
  const withRise = detected?.plant ?? p;
  const open = (x: NonNullable<typeof sheet>) => tap(() => setSheet(x));
  const shown = all ? waterings : waterings.slice(0, FIRST);

  return (
    <>
      <div className="pc-two">
        <div>
          {big ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={big.url} alt="" className="pc-hero" fetchPriority="high" />
          ) : (
            <div className="pc-hero pc-hero--none" aria-hidden="true"><LeafIcon className="size-8" /></div>
          )}
          {credit}
          <div className="pc-name">
            <h1 className="break-words">{p.name}</h1>
            {subtitle && <p>{subtitle}</p>}
          </div>

          <section className="pc-act" aria-label={m.plant.watering}>
            <Action plant={seen} soak={p.diagnosis?.cause === "repels"} entry={entry} hasSensor={hasSensor} now={now} t={t} m={m} locale={locale} />
            <div className="pc-act__under">
              {entry ? (
                <button type="button" id="act-undo" className="pc-quiet" disabled={resting !== null} onClick={() => void undo([entry], give ? "act" : "act-log")}>{m.water.undo}</button>
              ) : give && ml ? (
                <button type="button" className="pc-quiet" onClick={() => open({ planned: ml })}>{t.otherMl}</button>
              ) : give ? null : (
                <button type="button" id="act-log" className="pc-quiet" onClick={() => open({ planned: null })}>{kind === "wet" ? t.iWateredAnyway : t.iWatered}</button>
              )}
            </div>
            {error && <p role="alert" className="m-field__error">{error}</p>}
            {give && (
              <div className="pc-dock">
                {entry ? (
                  <p id="act-done" role="status" tabIndex={-1} className="pc-dock__done"><CheckIcon className="size-6" /> {t.logged}</p>
                ) : (
                  <button
                    type="button"
                    id="act"
                    className="btn pc-main-btn"
                    onClick={() => {
                      if (!ml) return open({ planned: null });
                      tap(() => {
                        focusOn("act-done");
                        void log([{ plant: p, ml }]);
                      });
                    }}
                  >
                    {ml ? fmt(t.done, { ml: num(ml, 0, locale) }) : t.iWatered}
                  </button>
                )}
              </div>
            )}
          </section>

          {withRise.pending_waterings.length > 0 && (
            <section className="pc-block pc-ask">
              <h2>{t.detected}</h2>
              <Detected
                plant={withRise}
                entry={detected}
                armed={resting === null}
                onOther={(ts) => open({ planned: detectedMl(p), detected: ts })}
                onConfirm={(ts, amount) => tap(() => {
                  focusOn(`undo-${p.id}`);
                  void log([{ plant: p, ml: amount, detected: ts }], "moved");
                })}
                onReject={(ts) => tap(() => {
                  focusOn(`undo-${p.id}`);
                  void reject(p, ts);
                })}
                onUndo={() => void undo([detected!], "plant-soil")}
              />
            </section>
          )}

          <Soil plant={p} target={p.target} fresh={!!entry && !late(entry) && kind !== "wet"} t={t} locale={locale} />

          {p.diagnosis && !(entry && p.diagnosis.cause === "thirst") && <Wrong d={p.diagnosis} now={now} t={t} locale={locale} />}
        </div>

        <div>
          <section className="pc-block pc-text">
            <h2>{t.like}</h2>
            {like}
          </section>

          <section className="pc-block">
            <h2>{t.history}</h2>
            <HistoryStrip points={points} waterings={waterings} photos={photos} pots={pots} target={p.target} now={now} onPhoto={setPhoto} />
          </section>

          <section className="pc-block" id="log">
            <h2>{t.log}</h2>
            {waterings.length === 0 && <p className="pc-note">{m.water.empty}</p>}
            <ul className="pc-log">
              {shown.map((w) => (
                <li key={w.id}>
                  <span>{day(w.ts, now, locale)}</span>
                  <span>
                    {w.amount_ml === null ? t.noAmount : `${num(w.amount_ml, 0, locale)} ml`}
                    <small>{[w.source === "detected" && m.water.detectedTag, w.runoff && t.ran, w.during_vacation && m.water.vacationTag].filter(Boolean).join(", ")}</small>
                  </span>
                  <button type="button" className="pc-quiet" aria-label={fmt(t.editAria, { date: dateTime(w.ts, locale) })} onClick={() => tap(() => setEditing(w))}>{t.edit}</button>
                </li>
              ))}
            </ul>
            {waterings.length > FIRST && (
              <button type="button" className="pc-quiet" aria-expanded={all} onClick={() => setAll(!all)}>{all ? t.showLess : fmt(t.showAll, { n: waterings.length })}</button>
            )}
          </section>

          <section className="pc-block">
            <h2>{t.more}</h2>
            <div className="pc-more">
              {more}
              <details>
                <summary>{t.photos}<small>{photos[0] ? fmt(t.photosLast, { n: photos.length, date: day(photos[0].taken_at, now, locale) }) : t.photosNone}</small></summary>
                <div>
                  {p.photo_request && <p>{photoRequestText(p.photo_request, locale)}</p>}
                  <PhotoUpload plantId={p.id} reason={p.photo_request?.reason ?? null} />
                  <PhotoGrid photos={photos} onOpen={setPhoto} />
                </div>
              </details>
              <Link href={`/plants/${p.id}/settings`} transitionTypes={NAV_FORWARD}>{t.editPlant}<span aria-hidden="true">›</span></Link>
            </div>
          </section>
        </div>
      </div>

      {sheet && (
        <AmountSheet
          name={p.name}
          planned={sheet.planned}
          time={sheet.detected ? undefined : ""}
          onClose={() => {
            rest("all");
            setSheet(null);
          }}
          onSave={(amount, runoff, ts) => {
            const { detected } = sheet;
            setSheet(null);
            focusOn(detected ? `undo-${p.id}` : "act-undo");
            void log([{ plant: p, ml: amount, runoff, detected, ts }], "moved");
          }}
        />
      )}
      {editing && (
        <EditSheet
          name={p.name}
          row={editing}
          onClose={() => {
            rest("all");
            setEditing(null);
          }}
          onChanged={() => forget(editing.ts)}
        />
      )}
      {photo && <PhotoSheet photos={photos} id={photo} onOpen={setPhoto} onClose={closePhoto} />}
    </>
  );
}

type Texts = { t: Messages["plantPage"]; locale: Locale };

/** The first statement: always something to do or not to do, never a number. */
function Action({ plant: p, soak, entry, hasSensor, now, t, m, locale }: { plant: TodayPlant; /** from below this time */ soak: boolean; entry?: Entry; hasSensor: boolean; now: number; m: Messages } & Texts) {
  const kind = kindOf(p);
  const ml = p.recommended_ml ? num(p.recommended_ml, 0, locale) : null;
  const state = (cls: string, icon: React.ReactNode, text: string) => <span className={`pc-state ${cls}`}>{icon}{text}</span>;
  if (entry)
    return (
      <>
        {state("", <CheckIcon className="size-4" />, t.logged)}
        <h2>{entry.ml === null ? t.logged : fmt(t.done, { ml: num(entry.ml, 0, locale) })}</h2>
        <p>{entry.state === "queued" ? t.waitingText : late(entry) ? fmt(t.loggedLater, { date: day(entry.ts, now, locale) }) : kind === "wet" ? t.loggedWet : t.loggedText}</p>
      </>
    );
  if (kind === "water")
    return (
      <>
        {state("pc-state--now", <DropIcon className="size-4" />, t.labelNow)}
        <h2>{ml ? fmt(t.waterMl, { ml }) : t.waterEven}</h2>
        <p>{soak ? t.drySoak : ml ? t.dry : t.dryNoMl}</p>
      </>
    );
  const left = daysLeft(p, now);
  const when = left === null ? null : left === 0 ? m.today.today : left === 1 ? m.today.tomorrow : left < 7 ? weekday(now + left * DAY, locale) : relTime(new Date(now + left * DAY).toISOString(), now, locale);
  if (kind === "soon")
    return (
      <>
        {state("", <DropIcon className="size-4" />, t.labelSoon)}
        <h2>{ml ? fmt(t.soonMl, { ml }) : t.soon}</h2>
        <p>{when && fmt(left === 0 ? m.today.dueToday : m.today.due, { when })}</p>
      </>
    );
  if (kind === "wet")
    return (
      <>
        {state("pc-state--no", <NoDropIcon className="size-4" />, m.today.wet)}
        <h2>{t.dont}</h2>
        <p>{p.moisture === null ? m.today.tooWetOld : fmt(m.today.tooWet, { value: num(p.moisture, 0, locale) })}</p>
      </>
    );
  if (kind === "check")
    return (
      <>
        {state("", null, m.today.barely)}
        <h2>{t.check}</h2>
        <p>{m.today.barelyText}</p>
      </>
    );
  if (kind === "silent")
    return (
      <>
        {state("", null, m.today.silent)}
        <h2>{t.unknown}</h2>
        <p>{fmt(m.today.silentText, { when: relTime(p.last_reading_at ?? null, now, locale) })}</p>
      </>
    );
  if (kind === "unknown")
    return (
      <>
        <h2>{t.noValues}</h2>
        <p>{hasSensor ? m.plant.sensorSilent : m.plant.noSensor}</p>
        {!hasSensor && <Link href={`/plants/${p.id}/settings`} transitionTypes={NAV_FORWARD} className="m-btn">{m.plant.assignSensor}</Link>}
      </>
    );
  return (
    <>
      {state("", <LeafIcon className="size-4" />, t.labelRest)}
      <h2>{t.nothing}</h2>
      <p>{p.hints.some((h) => h.code === "just_watered") ? t.justWatered : when ? fmt(t.next, { when }) : t.restText}</p>
    </>
  );
}

/** Moisture as a word and as a place in her own range. */
function Soil({ plant: p, target, fresh, t, locale }: { plant: TodayPlant; target: { min: number; max: number }; fresh: boolean } & Texts) {
  const withTarget = { ...p, target };
  const word = soilWord(withTarget);
  const q = share(withTarget);
  const value = num(p.moisture, 0, locale);
  const zone = q === null || fresh ? -1 : q <= 0 ? 0 : q <= 1 ? 1 : 2;
  return (
    <section className="pc-soil" id="plant-soil" tabIndex={-1} aria-label={t.soil[word]}>
      <p>
        <b>{fresh ? t.soil.fresh : t.soil[word]}</b>
        {p.moisture !== null && <span>{fresh ? fmt(t.before, { value }) : `${value} %`}</span>}
      </p>
      <div className="pc-soil__bar" role="img" aria-label={q === null ? fmt(t.scaleNone, target) : fmt(t.scaleAria, { word: t.soil[word], value, ...target })}>
        <i className="pc-soil__zone" />
        {/* the range takes the middle 60 %; far outside sticks to the ends */}
        {q !== null && <i className="pc-soil__mark" style={{ left: `${20 + 60 * Math.max(-0.3, Math.min(1.3, q))}%` }} />}
      </div>
      <p className="pc-soil__words" aria-hidden="true">{t.scale.map((w, i) => <span key={w} className={i === zone ? "font-semibold text-ink" : undefined}>{w}</span>)}</p>
    </section>
  );
}

/** One cause, one step, one day to look again. */
function Wrong({ d, now, t, locale }: { d: Diagnosis; now: number } & Texts) {
  const text = t.cause[d.cause];
  const at = Date.parse(d.look_again_at);
  const when = at - now < 6.5 * DAY ? weekday(at, locale) : day(d.look_again_at, now, locale);
  return (
    <section className="pc-block pc-text">
      <h2>{t.wrong}</h2>
      <p><b>{text.what}</b> {text.why}</p>
      {d.photo && <p>{fmt(t.onPhoto, { date: day(d.photo.taken_at, now, locale), text: d.photo.summary })}</p>}
      <p>{(d.cause === "photo" && d.photo?.step) || text.step}</p>
      <p>{at - now < DAY / 2 ? t.lookToday : fmt(t.lookAgain, { day: when })}</p>
    </section>
  );
}

function EditSheet({ name, row, onClose, onChanged }: { name: string; row: WateringRow; onClose: () => void; onChanged: () => void }) {
  const m = useMessages();
  const t = m.plantPage;
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const run = (action: () => Promise<{ ok: true } | { ok: false; error: string }>) =>
    start(async () => {
      const r = await action().catch((e): { ok: false; error: string } => {
        if (isRedirect(e)) throw e; // signed out
        return { ok: false, error: m.water.offlineFailed };
      });
      if (!r.ok) return setError(r.error);
      onChanged();
      onClose();
    });
  return (
    <AmountSheet
      name={name}
      planned={row.amount_ml}
      time={row.ts}
      ran={row.runoff}
      title={t.editTitle}
      saveLabel={pending ? "…" : t.save}
      onClose={onClose}
      onSave={(ml, runoff, ts) => !pending && run(() => updateWatering({ id: row.id, amountMl: ml || null, runoff, ts }))}
    >
      {error && <p role="alert" className="m-field__error">{error}</p>}
      <ConfirmButton disabled={pending} question={m.water.deleteQ} onConfirm={() => run(() => deleteWatering(row.id))}>{m.water.delete}</ConfirmButton>
    </AmountSheet>
  );
}
