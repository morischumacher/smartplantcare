"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AmountSheet } from "@/components/amount-sheet";
import { CheckIcon, LeafIcon, NoDropIcon, DropIcon } from "@/components/icons";
import { takeBack, useSaveWatering } from "@/components/outbox";
import { NAV_FORWARD } from "@/components/page-transition";
import { num, relTime, weekday } from "@/lib/format";
import { hintText } from "@/lib/hints";
import { useLocale, useMessages } from "@/lib/i18n/client";
import { fmt, type Locale } from "@/lib/i18n/locale";
import type { Messages } from "@/lib/i18n/messages";
import { SENT_EVENT } from "@/lib/outbox";
import { byDaysLeft, detectedMl, gatewayDown, kindOf, lookAt, needsLook, roomAlerts, type TodayPlant } from "@/lib/today";
import type { Summary } from "@/lib/types";

const REST_MS = 24 * 3_600_000; // REST_AFTER_WATERING in the backend
const REST_TAP_MS = 800;

export type TodayRoom = { id: string | null; name: string; plants: TodayPlant[] };

/** What was logged or taken back since the page was opened. `plant` as it was then, so its row can stay. */
type Entry = { plant: TodayPlant; ml: number; ts: string; state: "done" | "queued" | "undone"; batch: number;
  /** state of the data when the server had confirmed it; anything newer already contains it */
  seen?: string };

type Row = { plant: TodayPlant; entry?: Entry; open: boolean };

/**
 * The round. Rows never move while someone is tapping: a logged plant keeps its row (with "undo"), the
 * order is fixed (by name, not by urgency), and the main button stays where it is.
 */
export function Today({ rooms, alerts, asOf, otherSilent, silentSince, pictures, children }: {
  rooms: TodayRoom[];
  alerts: Summary["alerts"];
  asOf: string;
  /** silent sensors that no plant row tells about (hygrometers) */
  otherSilent: { n: number; since: string } | null;
  silentSince: string | null;
  pictures: Record<string, string>;
  /** the next watering day, shown under "next up" */
  children?: React.ReactNode;
}) {
  const m = useMessages();
  const t = m.today;
  const locale = useLocale();
  const save = useSaveWatering();
  const now = Date.parse(asOf);
  const [entries, setEntries] = useState<Record<string, Entry>>({});
  const [taken, setTaken] = useState<string[]>([]);
  const [sheet, setSheet] = useState<{ plant: TodayPlant; planned: number | null; ts?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  // after a tap the button that appears in the same place ignores taps for a moment, in both directions
  const [resting, setResting] = useState<"undo" | "log" | null>(null);
  // signed picture links change with every refresh and stop for plants that are done: keep the first
  const [pics, setPics] = useState(pictures);
  if (Object.keys(pictures).some((id) => !(id in pics))) setPics({ ...pictures, ...pics });
  const latest = useRef(asOf);
  const batch = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    latest.current = asOf;
  }, [asOf]);

  const rest = (what: "undo" | "log") => {
    setResting(what);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setResting(null), REST_TAP_MS);
  };

  // an entry that waited for the network has arrived
  useEffect(() => {
    const onSent = (e: Event) => {
      const { plantId, ts } = (e as CustomEvent<{ plantId: string; ts: string }>).detail;
      setEntries((all) => (all[plantId]?.ts === ts && all[plantId].state === "queued" ? { ...all, [plantId]: { ...all[plantId], state: "done", seen: latest.current } } : all));
    };
    window.addEventListener(SENT_EVENT, onSent);
    return () => {
      window.removeEventListener(SENT_EVENT, onSent);
      clearTimeout(timer.current);
    };
  }, []);

  const plants = rooms.flatMap((r) => r.plants);
  const down = gatewayDown(plants);
  // an entry only bridges the time until the server knows: a page left open for a day, or an entry changed
  // on the plant's page, must not hide a thirsty plant or call a watered one dry
  const entryOf = (id: string) => {
    const e = entries[id];
    if (!e || now - Date.parse(e.ts) >= REST_MS) return undefined;
    const newer = e.seen !== undefined && e.seen !== asOf;
    const current = plants.find((p) => p.id === id);
    return newer && (e.state === "undone" || (current && ["water", "check"].includes(kindOf(current)))) ? undefined : e;
  };
  const logged = (id: string) => {
    const e = entryOf(id);
    return e && e.state !== "undone" ? e : undefined;
  };

  const inRound = (p: TodayPlant) => kindOf(p) === "water" || (kindOf(p) === "soon" && taken.includes(p.id));
  const rounds = rooms
    .map((room) => {
      const rows: Row[] = [];
      for (const current of [...room.plants].sort((a, b) => a.name.localeCompare(b.name))) {
        const entry = entryOf(current.id);
        // after logging, the server calls the plant "fine"; its row keeps showing it as it was
        const plant = entry && !["water", "soon"].includes(kindOf(current)) ? entry.plant : current;
        if (logged(current.id)) {
          if (kindOf(entry!.plant) === "water" || kindOf(entry!.plant) === "soon") rows.push({ plant: entry!.plant, entry, open: false });
        } else if (kindOf(plant) === "water" || kindOf(plant) === "soon") rows.push({ plant, open: inRound(plant) });
      }
      return { room, rows };
    })
    .filter((r) => r.rows.length > 0);

  const open = rounds.flatMap((r) => r.rows).filter((r) => r.open).map((r) => r.plant);
  const planned = open.filter((p) => p.recommended_ml);
  const done = Object.keys(entries).map(logged).filter((e): e is Entry => e !== undefined);
  const wet = plants.filter((p) => kindOf(p) === "wet");
  const look = plants.filter((p) => needsLook(p) && !(down && kindOf(p) === "silent") && !(kindOf(p) === "check" && logged(p.id)));
  const other = down ? null : otherSilent; // the headline says it already
  const air = roomAlerts(alerts, rooms);

  async function log(items: { plant: TodayPlant; ml: number; runoff?: boolean; ts?: string }[]) {
    setError(null);
    rest("undo");
    const mine = ++batch.current;
    // shown as logged at once; one timestamp each, so undo and resend find exactly this entry
    const list = items.map((x, i) => ({ ...x, at: new Date(Date.now() + i).toISOString() }));
    setEntries((all) => ({ ...all, ...Object.fromEntries(list.map((x) => [x.plant.id, { plant: x.plant, ml: x.ml, ts: x.at, state: "done" as const, batch: mine }])) }));
    for (const x of list) {
      const r = await save({ plantId: x.plant.id, amountMl: x.ml, ts: x.at, runoff: x.runoff });
      setEntries((all) => {
        const e = all[x.plant.id];
        if (e?.ts !== x.at || e.state === "undone") return all;
        return { ...all, [x.plant.id]: { ...e, state: !r.ok ? "undone" : r.queued ? "queued" : "done", seen: r.ok && r.queued ? undefined : latest.current } };
      });
      if (!r.ok) setError(`${x.plant.name}: ${r.error}`);
    }
  }

  async function undo(list: Entry[]) {
    rest("log");
    setEntries((all) => ({ ...all, ...Object.fromEntries(list.map((e) => [e.plant.id, { ...e, state: "undone" as const, seen: undefined }])) }));
    for (const e of list) {
      await takeBack({ plantId: e.plant.id, ts: e.ts });
      setEntries((all) => (all[e.plant.id]?.ts === e.ts ? { ...all, [e.plant.id]: { ...all[e.plant.id], seen: latest.current } } : all));
    }
  }

  const lastBatch = Math.max(0, ...done.map((e) => e.batch));
  const liters = (ml: number) => (ml >= 1000 ? `${num(ml / 1000, ml % 1000 === 0 ? 0 : 1, locale)}\u00a0${t.liter}` : `${num(ml, 0, locale)}\u00a0ml`);
  const sum = (list: { ml: number | null }[]) => liters(list.reduce((s, x) => s + (x.ml ?? 0), 0));
  const looks = wet.length + look.length + air.length + (other ? 1 : 0);
  const next = byDaysLeft(plants, now);
  const first = next.find((x) => x.days !== null && x.days > 0);
  const watered = done.length > 0 || plants.some((p) => p.hints.some((h) => h.code === "just_watered"));
  const ways = rounds.filter((r) => r.rows.some((x) => x.open)).map((r) => r.room.name);

  return (
    <>
      <header className="pc-say">
        <h1>
          {headline({ t, down, due: open.length, wet, looks, watered, allKnown: plants.length > 0 && plants.every((p) => kindOf(p) !== "unknown") }).map((line) => (
            <span key={line} className="block">{line}</span>
          ))}
        </h1>
        <p>
          {down
            ? fmt(t.downText, { since: relTime(silentSince, now, locale) })
            : open.length > 0
              ? [
                  planned.length > 0 && fmt(t.total, { amount: sum(planned.map((p) => ({ ml: p.recommended_ml }))) }),
                  ways.length > 1 ? fmt(t.wayMany, { first: ways[0], rest: list(ways.slice(1), t.and) }) : fmt(t.wayOne, { room: ways[0] }),
                ].filter(Boolean).join(" ")
              : [done.length > 0 && fmt(t.poured, { amount: sum(done) }), first && fmt(t.next, { name: first.plant.name, when: when(first.days!, now, t, locale) })].filter(Boolean).join(" ")}
        </p>
      </header>

      <div className="pc-two">
        <div>
          {wet.map((p) => (
            <Link key={p.id} href={`/plants/${p.id}`} transitionTypes={NAV_FORWARD} className="pc-warn">
              <Picture src={pics[p.id]} />
              <span className="min-w-0">
                <span className="pc-state pc-state--no"><NoDropIcon className="size-4" /> {t.noWater}</span>
                <span className="pc-row__name break-words">{p.name}</span>
                <span className="pc-row__text">{fmt(t.tooWet, { value: num(p.moisture, 0, locale) })}</span>
              </span>
              <span aria-hidden="true">›</span>
            </Link>
          ))}

          {/* stays after logging: the rows below must not move */}
          {rounds.length > 0 && <p className="pc-note">{t.stop}</p>}

          {rounds.map(({ room, rows }) => (
            <section key={room.id ?? "none"} className="pc-block" aria-label={room.name}>
              <h2>{room.name}</h2>
              <ul>
                {rows.map(({ plant: p, entry, open: isOpen }) =>
                  !entry && !isOpen ? (
                    <li key={p.id} className="pc-row pc-row--soon">
                      <Link href={`/plants/${p.id}`} transitionTypes={NAV_FORWARD} className="min-w-0">
                        <span className="pc-row__name break-words">{p.name}</span>
                        <span className="pc-row__text">{dueText(p, now, t, locale)}</span>
                      </Link>
                      <button type="button" className="btn-ghost shrink-0" aria-label={fmt(t.takeAria, { name: p.name })} onClick={() => setTaken((x) => [...x, p.id])}>
                        {t.take}
                      </button>
                    </li>
                  ) : (
                    <RoundRow
                      key={p.id}
                      plant={p}
                      entry={entry}
                      soon={kindOf(p) === "soon"}
                      armed={resting !== "undo"}
                      picture={pics[p.id]}
                      text={kindOf(p) === "soon" ? dueText(p, now, t, locale) : t.dry}
                      onTick={() => (p.recommended_ml ? void log([{ plant: p, ml: p.recommended_ml }]) : setSheet({ plant: p, planned: null }))}
                      onAmount={() => setSheet({ plant: p, planned: p.recommended_ml })}
                      onUndo={() => void undo([entry!])}
                      onLeave={() => setTaken((x) => x.filter((id) => id !== p.id))}
                    />
                  ),
                )}
              </ul>
            </section>
          ))}

          {error && <p role="alert" className="m-field__error pc-note">{error}</p>}

          {planned.length > 0 ? (
            <div className="pc-dock">
              <button type="button" className="btn pc-main-btn" onClick={() => resting !== "log" && void log(planned.map((p) => ({ plant: p, ml: p.recommended_ml! })))}>
                {planned.length === 1 ? fmt(t.one, { name: planned[0].name, ml: num(planned[0].recommended_ml, 0, locale) }) : fmt(t.all, { n: planned.length })}
              </button>
            </div>
          ) : done.length > 0 ? (
            <div className="pc-dock">
              <div className="pc-dock__done">
                <p role="status">{done.length === 1 ? t.loggedOne : fmt(t.loggedMany, { n: done.length })}</p>
                <button type="button" className="btn-ghost" disabled={resting === "undo"} onClick={() => void undo(done.filter((e) => e.batch === lastBatch))}>
                  {m.water.undo}
                </button>
              </div>
            </div>
          ) : null}
        </div>

        <div>
          {look.length + air.length > 0 || other ? (
            <section className="pc-block" aria-label={t.look}>
              <h2>{t.look}</h2>
              <ul>
                {look.map((p) => (
                  <LookRow
                    key={p.id}
                    plant={p}
                    now={now}
                    picture={pics[p.id]}
                    onLogged={() => setSheet({ plant: p, planned: null })}
                    onOther={(ts) => setSheet({ plant: p, planned: detectedMl(p), ts })}
                    onError={setError}
                  />
                ))}
                {air.map((a) => (
                  <li key={`${a.room}-${a.kind}`} className="pc-look">
                    <div>
                      <Link href={`/rooms/${rooms.find((r) => r.name === a.room)?.id ?? ""}`} transitionTypes={NAV_FORWARD} className="pc-look__name">{a.room}</Link>
                      <p>{fmt(m.home.alert[`${a.kind}_${a.direction}`], { value: num(a.value, a.kind === "temperature" ? 1 : 0, locale) })}</p>
                    </div>
                  </li>
                ))}
                {other && (
                  <li className="pc-look">
                    <div>
                      <Link href="/settings/sensors" transitionTypes={NAV_FORWARD} className="pc-look__name">{other.n === 1 ? t.otherSensor : fmt(t.otherSensors, { n: other.n })}</Link>
                      <p>{fmt(t.otherSensorText, { when: relTime(other.since, now, locale) })}</p>
                    </div>
                  </li>
                )}
              </ul>
            </section>
          ) : null}

          {plants.length > 0 && (
            <section className="pc-block" aria-label={t.nextTitle}>
              <h2>{t.nextTitle}</h2>
              {children}
              <p className="pc-note">{t.nextText}</p>
              <ul className="pc-gauge">
                {next.map(({ plant: p, days }) => (
                  <Gauge key={p.id} plant={p} days={logged(p.id) && days === 0 ? null : days} logged={!!logged(p.id)} t={t} now={now} locale={locale} />
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>

      {sheet && (
        <AmountSheet
          name={sheet.plant.name}
          planned={sheet.planned}
          onClose={() => setSheet(null)}
          onSave={(ml, runoff) => {
            const { plant, ts } = sheet;
            setSheet(null);
            if (ts) void save({ plantId: plant.id, amountMl: ml, ts, source: "detected", runoff }).then((r) => !r.ok && setError(`${plant.name}: ${r.error}`));
            else void log([{ plant, ml, runoff }]);
          }}
        />
      )}
    </>
  );
}

const list = (words: string[], and: string) => (words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} ${and} ${words.at(-1)}`);

/** "tomorrow", "Thursday", "in 9 days" as the end of a sentence. */
function when(days: number, now: number, t: Messages["today"], locale: Locale): string {
  if (days === 0) return t.today;
  if (days === 1) return t.tomorrow;
  return days < 7 ? weekday(now + days * 86_400_000, locale) : relTime(new Date(now + days * 86_400_000).toISOString(), now, locale);
}

function dueText(p: TodayPlant, now: number, t: Messages["today"], locale: Locale) {
  const days = byDaysLeft([p], now)[0].days;
  return days === null ? "" : days === 0 ? t.dueToday : fmt(t.due, { when: when(days, now, t, locale) });
}

function headline({ t, down, due, wet, looks, watered, allKnown }: { t: Messages["today"]; down: boolean; due: number; wet: TodayPlant[]; looks: number; watered: boolean; allKnown: boolean }): string[] {
  const words = t.numbers.split(",");
  const word = (n: number, start: boolean) => (words[n] ? (start ? words[n] : words[n].toLowerCase()) : String(n));
  if (down) return [t.down];
  if (due > 0) {
    const n = word(due, t.water.startsWith("{n}"));
    if (wet.length === 0) return [fmt(t.waterOnly, { n })];
    return [fmt(t.water, { n }), wet.length === 1 ? fmt(t.notOne, { name: wet[0].name }) : fmt(t.notMany, { n: word(wet.length, false) })];
  }
  const what = watered ? t.done : t.nothing;
  if (looks > 0) return [`${what},`, looks === 1 ? t.lookOne : fmt(t.lookMany, { n: word(looks, false) })];
  return watered || !allKnown ? [`${what}.`] : [t.allGood];
}

function Picture({ src }: { src?: string }) {
  return (
    <span className="pc-pic" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt="" loading="lazy" decoding="async" /> : <LeafIcon className="size-6" />}
    </span>
  );
}

function RoundRow({ plant: p, entry, soon, armed, picture, text, onTick, onAmount, onUndo, onLeave }: {
  plant: TodayPlant;
  entry?: Entry;
  soon: boolean;
  armed: boolean;
  picture?: string;
  text: string;
  onTick: () => void;
  onAmount: () => void;
  onUndo: () => void;
  onLeave: () => void;
}) {
  const m = useMessages();
  const t = m.today;
  const locale = useLocale();
  const ml = entry?.ml ?? p.recommended_ml;
  return (
    <li className="pc-row">
      <Picture src={picture} />
      <div className="min-w-0">
        <Link href={`/plants/${p.id}`} transitionTypes={NAV_FORWARD}>
          <span className={`pc-state ${entry ? "" : "pc-state--now"}`} role={entry ? "status" : undefined}>
            {entry ? (entry.state === "queued" ? t.waiting : t.logged) : <><DropIcon className="size-4" /> {soon ? t.comes : t.label}</>}
          </span>
          <span className="pc-row__name break-words">{p.name}</span>
        </Link>
        <div className="pc-row__under">
          {entry ? (
            <button type="button" className="pc-quiet" disabled={!armed} aria-label={fmt(t.undoAria, { name: p.name })} onClick={onUndo}>{m.water.undo}</button>
          ) : soon ? (
            <button type="button" className="pc-quiet" aria-label={fmt(t.leaveAria, { name: p.name })} onClick={onLeave}>{t.leave}</button>
          ) : (
            <span className="pc-row__text">{text}</span>
          )}
        </div>
      </div>
      <div className="pc-give">
        {entry ? (
          <span className="pc-ml">{num(ml, 0, locale)} ml</span>
        ) : (
          <button
            type="button"
            className="pc-ml pc-ml--change"
            aria-label={ml ? fmt(t.amountAria, { name: p.name, ml: num(ml, 0, locale) }) : fmt(t.amountAskAria, { name: p.name })}
            onClick={onAmount}
          >
            {ml ? `${num(ml, 0, locale)} ml` : t.amountAsk}
          </button>
        )}
        {/* stays focusable after the tap, so keyboard and screen reader keep their place */}
        <button
          type="button"
          className="pc-tick"
          aria-disabled={entry ? true : undefined}
          aria-label={entry ? fmt(t.tickedAria, { name: p.name }) : ml ? fmt(t.tickAria, { name: p.name, ml: num(ml, 0, locale) }) : fmt(t.amountAskAria, { name: p.name })}
          onClick={() => !entry && onTick()}
        >
          <CheckIcon className="size-8" />
        </button>
      </div>
    </li>
  );
}

function LookRow({ plant: p, now, picture, onLogged, onOther, onError }: {
  plant: TodayPlant;
  now: number;
  picture?: string;
  onLogged: () => void;
  onOther: (ts: string) => void;
  onError: (e: string) => void;
}) {
  const m = useMessages();
  const t = m.today;
  const locale = useLocale();
  const save = useSaveWatering();
  const [busy, setBusy] = useState(false);
  const kind = kindOf(p);
  const hint = lookAt(p);
  const what =
    kind === "silent" ? t.silent
    : kind === "check" ? t.barely
    : hint ? (hint.code === "too_dark" ? t.dark : hint.code.endsWith("cold") ? t.cold : t.hot)
    : t.detected;
  const detected = p.pending_waterings[0];
  const ml = detectedMl(p);
  const confirm = async (amountMl: number | null) => {
    setBusy(true);
    const r = await save({ plantId: p.id, amountMl, ts: detected.ts, source: "detected" });
    setBusy(false);
    if (!r.ok) onError(`${p.name}: ${r.error}`);
  };
  return (
    <li className="pc-look">
      <Picture src={picture} />
      <div className="min-w-0">
        <Link href={`/plants/${p.id}`} transitionTypes={NAV_FORWARD} className="pc-look__name">
          <span className="min-w-0 break-words">{p.name}: {what}</span>
        </Link>
        {kind === "silent" && <p>{fmt(t.silentText, { when: relTime(p.last_reading_at ?? null, now, locale) })}</p>}
        {kind === "check" && <p>{t.barelyText}</p>}
        {hint && hint.code !== "no_recovery" && <p>{hintText(hint, locale)}</p>}
        {kind === "check" && <div className="pc-answers"><button type="button" className="btn-ghost" onClick={onLogged}>{t.barelyLog}</button></div>}
        {detected && (
          <>
            <p>
              {fmt(t.detectedText, { day: weekday(Date.parse(detected.ts), locale, true), before: num(detected.before, 0, locale), peak: num(detected.peak, 0, locale) })}
              {ml && ` ${fmt(t.detectedMl, { ml: num(ml, 0, locale) })}`}
            </p>
            <div className="pc-answers">
              {ml && <button type="button" className="btn-ghost" disabled={busy} onClick={() => void confirm(ml)}>{t.yes}</button>}
              <button type="button" className="btn-ghost" disabled={busy} onClick={() => onOther(detected.ts)}>{ml ? t.other : t.amountAsk}</button>
              <button type="button" className="pc-quiet" disabled={busy} onClick={() => void confirm(null)}>{t.unknown}</button>
            </div>
          </>
        )}
      </div>
    </li>
  );
}

const GAUGE_DAYS = 28;

function Gauge({ plant: p, days, logged, t, now, locale }: { plant: TodayPlant; days: number | null; logged: boolean; t: Messages["today"]; now: number; locale: Locale }) {
  const kind = kindOf(p);
  const text =
    kind === "wet" ? t.wet
    : kind === "silent" ? t.quiet
    : kind === "check" && !logged ? t.feel
    : days === null ? (logged ? t.logged : kind === "unknown" ? t.noValue : t.learning)
    : days < 2 ? when(days, now, t, locale)
    : fmt(t.inDays, { n: days });
  return (
    <li>
      <Link href={`/plants/${p.id}`} transitionTypes={NAV_FORWARD}>
        <span className="pc-gauge__name">{p.name}</span>
        <span className="pc-gauge__bar">
          {days !== null && days > 0 && <i style={{ width: `${(Math.min(GAUGE_DAYS, days) / GAUGE_DAYS) * 50}%` }} aria-hidden="true" />}
          <span>{text}</span>
        </span>
      </Link>
    </li>
  );
}
