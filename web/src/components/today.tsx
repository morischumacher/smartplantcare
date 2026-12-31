"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { AmountSheet } from "@/components/amount-sheet";
import { CheckIcon, LeafIcon, NoDropIcon, DropIcon } from "@/components/icons";
import { takeBack, useSaveWaterings } from "@/components/outbox";
import { NAV_FORWARD } from "@/components/page-transition";
import { num, relTime, weekday } from "@/lib/format";
import { hintText } from "@/lib/hints";
import { useLocale, useMessages } from "@/lib/i18n/client";
import { fmt, type Locale } from "@/lib/i18n/locale";
import type { Messages } from "@/lib/i18n/messages";
import { DROPPED_EVENT, readOutbox, SENT_EVENT } from "@/lib/outbox";
import { byDaysLeft, detectedMl, gatewayDown, kindOf, lookAt, needsLook, roomAlerts, type TodayPlant } from "@/lib/today";
import type { Summary } from "@/lib/types";

const REST_MS = 24 * 3_600_000; // REST_AFTER_WATERING in the backend
const REST_TAP_MS = 800;
const nowMs = () => Date.now(); // only called from taps

export type TodayRoom = { id: string | null; name: string; plants: TodayPlant[] };

/** What was logged or taken back since the page was opened. `plant` as it was then, so its row can stay. */
type Entry = {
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
  /** state of the data when the server had confirmed it; anything newer already contains it */
  seen?: string;
};

type Item = { plant: TodayPlant; ml: number | null; runoff?: boolean; detected?: string };

/** A plant can be in the round and have a detected watering to confirm: two separate entries. */
const detectedKey = (id: string) => `${id}:detected`;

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
  const saveAll = useSaveWaterings();
  const router = useRouter();
  const now = Date.parse(asOf);
  const [entries, setEntries] = useState<Record<string, Entry>>({});
  const [taken, setTaken] = useState<string[]>([]);
  const [sheet, setSheet] = useState<{ plant: TodayPlant; planned: number | null; ts?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  // When a tap moves something, whatever lands under the finger ignores taps for a moment.
  const [resting, setResting] = useState<"undo" | "all" | null>(null);
  // signed picture links change with every refresh and stop for plants that are done: keep the first
  const [pics, setPics] = useState(pictures);
  if (Object.keys(pictures).some((id) => !(id in pics))) setPics({ ...pictures, ...pics });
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
    const all = rooms.flatMap((r) => r.plants);
    setEntries((old) => {
      const next = { ...old };
      for (const w of waiting) {
        const plant = all.find((p) => p.id === w.plantId);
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

  const plants = rooms.flatMap((r) => r.plants);
  const down = gatewayDown(plants);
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
  const done = plants.map((p) => logged(p.id)).filter((e): e is Entry => e !== undefined);
  const wet = plants.filter((p) => kindOf(p) === "wet");
  // here too an answered row stays where it is, with its undo
  const look = plants
    .map((p) => {
      const entry = logged(detectedKey(p.id)) ?? (logged(p.id) && kindOf(logged(p.id)!.plant) === "check" ? logged(p.id) : undefined);
      return { plant: entry?.plant ?? p, entry };
    })
    .filter(({ plant: p, entry }) => entry || (needsLook(p) && !(down && kindOf(p) === "silent" && p.pending_waterings.length === 0)));
  const other = down ? null : otherSilent; // the headline says it already
  const air = roomAlerts(alerts, rooms);

  async function log(items: Item[], from: "tick" | "moved" = "tick") {
    setError(null);
    rest(from === "tick" ? "undo" : "all");
    const mine = ++batch.current;
    // shown as logged at once; one timestamp each, so undo and resend find exactly this entry
    const at = nowMs();
    const list: Entry[] = items.map((x, i) => ({
      key: x.detected ? detectedKey(x.plant.id) : x.plant.id,
      plant: x.plant, ml: x.ml, ts: x.detected ?? new Date(at + i).toISOString(), at, state: "done", batch: mine,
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
    focusNext.current = focus;
    setEntries((all) => ({ ...all, ...Object.fromEntries(list.map((e) => [e.key, { ...e, state: "undone" as const, seen: undefined }])) }));
    await Promise.all(list.map((e) => takeBack({ plantId: e.plant.id, ts: e.ts })));
    setEntries((all) => ({ ...all, ...Object.fromEntries(list.filter((e) => all[e.key]?.ts === e.ts).map((e) => [e.key, { ...all[e.key], seen: latest.current }])) }));
  }

  /** Runs a tap that logs something, unless it is the second half of a double tap. */
  const tap = (run: () => void) => {
    if (resting !== "all") run();
  };
  const openSheet = (x: NonNullable<typeof sheet>) => tap(() => setSheet(x));

  const lastBatch = Math.max(0, ...done.map((e) => e.batch));
  const last = done.filter((e) => e.batch === lastBatch);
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
                <span className="pc-row__text">{p.moisture === null ? t.tooWetOld : fmt(t.tooWet, { value: num(p.moisture, 0, locale) })}</span>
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
                      <button
                        type="button"
                        id={`take-${p.id}`}
                        className="btn-ghost shrink-0"
                        aria-label={fmt(t.takeAria, { name: p.name })}
                        onClick={() => tap(() => {
                          rest("all"); // the check button appears right here
                          focusNext.current = `tick-${p.id}`;
                          setTaken((x) => [...x, p.id]);
                        })}
                      >
                        {t.take}
                      </button>
                    </li>
                  ) : (
                    <RoundRow
                      key={p.id}
                      plant={p}
                      entry={entry}
                      soon={kindOf(p) === "soon"}
                      armed={resting === null}
                      picture={pics[p.id]}
                      text={kindOf(p) === "soon" ? dueText(p, now, t, locale) : t.dry}
                      onTick={() => (p.recommended_ml ? tap(() => void log([{ plant: p, ml: p.recommended_ml }])) : openSheet({ plant: p, planned: null }))}
                      onAmount={() => openSheet({ plant: p, planned: p.recommended_ml })}
                      onUndo={() => void undo([entry!], `tick-${p.id}`)}
                      onLeave={() => tap(() => {
                        rest("all");
                        focusNext.current = `take-${p.id}`;
                        setTaken((x) => x.filter((id) => id !== p.id));
                      })}
                    />
                  ),
                )}
              </ul>
            </section>
          ))}

          {error && <p role="alert" className="m-field__error pc-note">{error}</p>}

          {planned.length > 0 ? (
            <div className="pc-dock">
              <button
                type="button"
                id="dock"
                className="btn pc-main-btn"
                onClick={() => tap(() => {
                  focusNext.current = "dock-done";
                  void log(planned.map((p) => ({ plant: p, ml: p.recommended_ml })));
                })}
              >
                {planned.length === 1 ? fmt(t.one, { name: planned[0].name, ml: num(planned[0].recommended_ml, 0, locale) }) : fmt(t.all, { n: planned.length })}
              </button>
            </div>
          ) : done.length > 0 ? (
            <div className="pc-dock">
              {/* undo stands above, never where the main button was: tapping there again must not delete */}
              <button type="button" className="pc-quiet" disabled={resting !== null} onClick={() => void undo(last, "dock")}>
                {last.length === 1 ? fmt(t.undoOne, { name: last[0].plant.name }) : fmt(t.undoMany, { n: last.length })}
              </button>
              <p id="dock-done" role="status" tabIndex={-1} className="pc-dock__done">
                <CheckIcon className="size-6" /> {done.length === 1 ? t.loggedOne : fmt(t.loggedMany, { n: done.length })}
              </p>
            </div>
          ) : null}
        </div>

        <div>
          {look.length + air.length > 0 || other ? (
            <section className="pc-block" aria-label={t.look}>
              <h2>{t.look}</h2>
              <ul>
                {look.map(({ plant: p, entry }) => (
                  <LookRow
                    key={p.id}
                    plant={p}
                    entry={entry}
                    armed={resting === null}
                    now={now}
                    picture={pics[p.id]}
                    onLogged={() => openSheet({ plant: p, planned: null })}
                    onOther={(ts) => openSheet({ plant: p, planned: detectedMl(p), ts })}
                    onConfirm={(ts, ml) => tap(() => {
                      focusNext.current = `undo-${p.id}`;
                      void log([{ plant: p, ml, detected: ts }], "moved");
                    })}
                    onUndo={() => void undo([entry!], `look-${p.id}`)}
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
          onClose={() => {
            rest("all"); // whatever was under the sheet
            setSheet(null);
          }}
          onSave={(ml, runoff) => {
            const { plant, ts } = sheet;
            setSheet(null);
            focusNext.current = document.getElementById(`tick-${plant.id}`) ? `tick-${plant.id}` : `undo-${plant.id}`;
            void log([{ plant, ml, runoff, detected: ts }], "moved");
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
          id={`tick-${p.id}`}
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

function LookRow({ plant: p, entry, armed, now, picture, onLogged, onOther, onConfirm, onUndo }: {
  plant: TodayPlant;
  entry?: Entry;
  armed: boolean;
  now: number;
  picture?: string;
  onLogged: () => void;
  onOther: (ts: string) => void;
  onConfirm: (ts: string, ml: number | null) => void;
  onUndo: () => void;
}) {
  const m = useMessages();
  const t = m.today;
  const locale = useLocale();
  const kind = kindOf(p);
  const hint = lookAt(p);
  const what =
    kind === "silent" ? t.silent
    : kind === "check" ? t.barely
    : hint ? (hint.code.endsWith("cold") ? t.cold : t.hot)
    : t.detected;
  const detected = p.pending_waterings[0];
  const ml = detectedMl(p);
  // the answers keep their space when answered, so the next question does not slide under the finger
  const answers = (buttons: React.ReactNode, answered: boolean) => (
    <div className="pc-answers">
      <div className={answered ? "invisible" : undefined}>{buttons}</div>
      {answered && (
        <div>
          <span role="status">{entry!.state === "queued" ? t.waiting : t.logged}{entry!.ml !== null && ` · ${num(entry!.ml, 0, locale)} ml`}</span>
          <button type="button" id={`undo-${p.id}`} className="pc-quiet" disabled={!armed} aria-label={fmt(t.undoAria, { name: p.name })} onClick={onUndo}>{m.water.undo}</button>
        </div>
      )}
    </div>
  );
  return (
    <li className="pc-look">
      <Picture src={picture} />
      <div className="min-w-0">
        <Link href={`/plants/${p.id}`} id={`look-${p.id}`} transitionTypes={NAV_FORWARD} className="pc-look__name">
          <span className="min-w-0 break-words">{p.name}: {what}</span>
        </Link>
        {kind === "silent" && <p>{fmt(t.silentText, { when: relTime(p.last_reading_at ?? null, now, locale) })}</p>}
        {kind === "check" && <p>{t.barelyText}</p>}
        {hint && hint.code !== "no_recovery" && <p>{hintText(hint, locale)}</p>}
        {kind === "check" && answers(<button type="button" className="btn-ghost" onClick={onLogged}>{t.barelyLog}</button>, entry?.key === p.id)}
        {detected && (
          <>
            <p>
              {fmt(t.detectedText, { day: weekday(Date.parse(detected.ts), locale, true), before: num(detected.before, 0, locale), peak: num(detected.peak, 0, locale) })}
              {ml && ` ${fmt(t.detectedMl, { ml: num(ml, 0, locale) })}`}
            </p>
            {answers(
              <>
                {ml && <button type="button" className="btn-ghost" onClick={() => onConfirm(detected.ts, ml)}>{t.yes}</button>}
                <button type="button" className="btn-ghost" onClick={() => onOther(detected.ts)}>{ml ? t.other : t.amountAsk}</button>
                <button type="button" className="pc-quiet" onClick={() => onConfirm(detected.ts, null)}>{t.unknown}</button>
              </>,
              entry !== undefined && entry.key !== p.id,
            )}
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
