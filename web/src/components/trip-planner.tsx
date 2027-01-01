"use client";

import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { deleteTrip, saveTrip } from "@/app/actions";
import { CheckIcon } from "@/components/icons";
import { canText, Picture } from "@/components/today";
import { num } from "@/lib/format";
import { useLocale, useMessages } from "@/lib/i18n/client";
import { fmt } from "@/lib/i18n/locale";
import { type Give, MAX_DAYS, planTrip, type TripPlant } from "@/lib/trip";
import { addDays, daysBetween, isDate, longDay, nameList, sitterText, viennaDate } from "@/lib/trip-text";

type Saved = { id: string; starts_on: string; ends_on: string; notes: string | null };

const noSubscribe = () => () => {};

/** Length or dates in, out comes who waters what and when. Nothing has to be saved to see it. */
export function TripPlanner({ trips, plants, asOf, pictures, canMl }: {
  trips: Saved[];
  plants: TripPlant[];
  asOf: string;
  pictures: Record<string, string>;
  canMl: number | null;
}) {
  const m = useMessages();
  const t = m.trip;
  const locale = useLocale();
  const now = Date.parse(asOf);
  const today = viennaDate(now);
  const [id, setId] = useState<string | null>(trips[0]?.id ?? null);
  const [from, setFrom] = useState(trips[0]?.starts_on ?? addDays(today, 4));
  const [to, setTo] = useState(trips[0]?.ends_on ?? addDays(today, 18));
  const [removed, setRemoved] = useState<Saved | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState(trips[0]?.notes ?? "");
  const [copied, setCopied] = useState<{ text: string; ok: boolean } | null>(null);
  // after saving or deleting, the button is gone: the focus goes to the line that says so
  const line = useRef<HTMLParagraphElement>(null);
  const moveFocus = useRef(false);
  const [pending, start] = useTransition();
  // server render: "copy"; the client offers the share sheet where there is one
  const canShare = useSyncExternalStore(noSubscribe, () => "share" in navigator, () => false);

  const saved = trips.find((x) => x.id === id) ?? null;
  const same = saved !== null && saved.starts_on === from && saved.ends_on === to && (saved.notes ?? "") === note.trim();
  const length = isDate(from) && isDate(to) ? daysBetween(from, to) : 0;
  // a trip that has begun may keep its start
  const problem = length < 1 || length > MAX_DAYS ? t.invalid : from < today && saved?.starts_on !== from ? t.past : null;
  const trip = problem ? null : planTrip(plants, daysBetween(today, from), daysBetween(today, to), now);
  const begun = from < today;
  const inCans = (ml: number) => canText(ml, canMl, m.can, locale);
  const text = trip && trip.visits.length > 0 ? sitterText(trip, today, from, to, locale) : null;
  const n = trip?.visits.length ?? 0;

  // undo stands until the person starts planning something else
  const undo = removed && !saved && removed.starts_on === from && removed.ends_on === to && (removed.notes ?? "") === note.trim() ? removed : null;
  const state = `${same}-${removed?.id}`;
  useEffect(() => {
    if (moveFocus.current && line.current) {
      moveFocus.current = false;
      line.current.focus();
    }
  }, [state]);

  const show = (x: Saved) => {
    setNote(x.notes ?? "");
    setId(x.id);
    setFrom(x.starts_on);
    setTo(x.ends_on);
  };
  const run = (work: () => Promise<{ ok: true } | { ok: false; error: string }>) => {
    if (pending) return;
    start(async () => {
      setError(null);
      try {
        const res = await work();
        if (!res.ok) setError(res.error);
        else moveFocus.current = true;
      } catch {
        setError(m.rooms.offline);
      }
    });
  };
  const save = (x: { id?: string; starts: string; ends: string; notes?: string | null }) =>
    run(async () => {
      const res = await saveTrip(x);
      if (res.ok) {
        setId(res.id);
        setRemoved(null);
      }
      return res;
    });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text!);
      setCopied({ text: text!, ok: true });
    } catch {
      setCopied({ text: text!, ok: false });
    }
  };
  const share = async () => {
    try {
      await navigator.share({ text: text! });
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) await copy(); // closed on purpose: nothing to do
    }
  };

  const rows = (give: Give[]) => (
    <ul>
      {give.map((g) => {
        const can = g.ml === null ? null : inCans(g.ml);
        return (
          <li key={g.plant.id} className="pc-row">
            <Picture src={pictures[g.plant.id]} />
            <span className="min-w-0">
              <span className="pc-row__name break-words">{g.plant.name}</span>
              <span className="pc-row__text">{g.feel ? `${g.plant.room}, ${t.onlyDry}` : g.plant.room}</span>
            </span>
            <span className="pc-trip-ml">
              <b>{g.ml === null ? t.some : `${num(g.ml, 0, locale)}\u00a0ml`}</b>
              {can && <small>{can}</small>}
            </span>
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
      <header className="pc-say pc-say--short">
        <h1>{t.title}</h1>
        <p role="status">{problem ?? (plants.length === 0 ? t.noPlants : n === 0 ? t.nobody : n === 1 ? t.once : fmt(t.times, { n }))}{trip && trip.fragile.length > 0 && ` ${fmt(t.wontLast, { names: nameList(trip.fragile.map((f) => f.plant)) })}`}</p>
      </header>

      <div className="pc-trip-dates">
        <div className="pc-trip-len" role="group" aria-label={t.length}>
          {t.lengths.split(",").map((label, i) => (
            <button key={label} type="button" className="pc-chip" aria-pressed={length === (i + 1) * 7} disabled={!isDate(from)} onClick={() => setTo(addDays(from, (i + 1) * 7))}>{label}</button>
          ))}
        </div>
        <label>
          <span className="label">{t.from}</span>
          <input
            className="input"
            type="date"
            value={from}
            min={begun ? undefined : today}
            onChange={(e) => {
              const next = e.target.value;
              // moving the start keeps the length
              if (isDate(next) && length >= 1) setTo(addDays(next, length));
              setFrom(next);
            }}
          />
        </label>
        <label>
          <span className="label">{t.to}</span>
          <input className="input" type="date" value={to} min={isDate(from) ? addDays(from, 1) : undefined} onChange={(e) => setTo(e.target.value)} />
        </label>
      </div>

      {trip && plants.length > 0 && (
        <div className="pc-two pc-trip">
          <div>
            {trip.today.length > 0 && (
              <section className="pc-block" aria-labelledby="trip-today">
                <h2 id="trip-today">{t.todayTitle}</h2>
                {rows(trip.today)}
              </section>
            )}
            {!begun && (
              <section className="pc-block" aria-labelledby="trip-before">
                <h2 id="trip-before">{t.beforeTitle}</h2>
                {trip.before.length > 0 ? rows(trip.before) : <p className="pc-note">{t.beforeNone}</p>}
                {daysBetween(today, from) > 7 && <p className="pc-note">{t.later}</p>}
              </section>
            )}
          </div>
          <div>
            {trip.visits.map((v) => (
              <section key={v.day} className="pc-block" aria-labelledby={`visit-${v.day}`}>
                <h2 id={`visit-${v.day}`}>{longDay(addDays(today, v.day), locale)}</h2>
                {rows(v.give)}
              </section>
            ))}
            {trip.never.length > 0 && (
              <section className="pc-never" aria-labelledby="trip-never">
                <h2 id="trip-never">{n > 0 ? t.neverVisits : t.neverTitle}</h2>
                <p>{fmt(t.never, { names: nameList(trip.never) })}</p>
              </section>
            )}
            {trip.unsure.length > 0 && <p className="pc-note">{fmt(t.unsure, { names: nameList(trip.unsure) })}</p>}
            {trip.dryRest.length > 0 && <p className="pc-note">{fmt(t.dryRest, { names: nameList(trip.dryRest) })}</p>}
            {trip.fragile.map((f) => <p key={f.plant.id} className="pc-note">{fmt(t.fragileOne, { name: f.plant.name, n: f.days })}</p>)}
            {text && (
              <div className="pc-trip-share">
                <button type="button" className="btn-ghost" onClick={() => void (canShare ? share() : copy())}>{canShare ? t.share : t.copy}</button>
                <p role="status" className="pc-note">{copied?.text === text ? (copied?.ok ? t.copied : t.copyFailed) : ""}</p>
                <div className="pc-more">
                  <details>
                    <summary>{t.preview}</summary>
                    <div><p className="pc-trip-text">{text}</p></div>
                  </details>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {trips.length > (saved ? 1 : 0) && (
        <section className="pc-block" aria-labelledby="trip-others">
          <h2 id="trip-others">{t.others}</h2>
          <ul>
            {trips.filter((x) => x.id !== id).map((x) => (
              <li key={x.id} className="pc-line">
                <span className="pc-line__name">{fmt(m.settings.trip, { from: longDay(x.starts_on, locale, false), to: longDay(x.ends_on, locale, false) })}</span>
                <button type="button" className="pc-quiet" onClick={() => show(x)}>{t.open}</button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {saved && same && (
        <p>
          <button
            type="button"
            className="pc-quiet"
            onClick={() => {
              const last = trips.map((x) => x.ends_on).sort().at(-1)!;
              setId(null);
              setNote("");
              setFrom(addDays(last, 7));
              setTo(addDays(last, 21));
            }}
          >
            {t.another}
          </button>
        </p>
      )}
      <label className="pc-trip-note">
        <span className="label">{t.noteLabel}</span>
        <input className="input" value={note} maxLength={2000} placeholder={t.notePlaceholder} onChange={(e) => setNote(e.target.value)} />
      </label>
      <p className="pc-note">{t.note}</p>

      <div className="pc-dock">
        {error && <p role="alert" className="m-field__error">{error}</p>}
        {undo ? (
          <div className="pc-trip-saved">
            <p role="status" ref={line} tabIndex={-1}>{t.removed}</p>
            <button type="button" className="pc-quiet" disabled={pending} onClick={() => save({ starts: undo.starts_on, ends: undo.ends_on, notes: undo.notes })}>{m.water.undo}</button>
          </div>
        ) : same ? (
          <div className="pc-trip-saved">
            <p role="status" ref={line} tabIndex={-1}><CheckIcon className="size-5" /> {fmt(t.saved, { from: longDay(from, locale, false), to: longDay(to, locale, false) })}</p>
            <button
              type="button"
              className="pc-quiet"
              disabled={pending}
              onClick={() => run(async () => {
                const res = await deleteTrip(saved.id);
                if (res.ok) {
                  setRemoved(saved);
                  setId(null);
                }
                return res;
              })}
            >
              {t.remove}
            </button>
          </div>
        ) : (
          <button type="button" className="btn pc-main-btn" disabled={pending || problem !== null} onClick={() => save({ id: saved?.id, starts: from, ends: to, notes: note })}>{saved ? t.change : t.save}</button>
        )}
      </div>
    </>
  );
}
