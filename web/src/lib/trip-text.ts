import { fmt, type Locale } from "./i18n/locale.ts";
import { MESSAGES } from "./i18n/messages.ts";
import type { Give, Trip, TripPlant } from "./trip.ts";

// Calendar days of a trip ("YYYY-MM-DD") and the list the sitter gets as a message.

const DAY = 86_400_000;
const TAG: Record<Locale, string> = { de: "de-DE", en: "en-GB" };

export const viennaDate = (t: number) => new Date(t).toLocaleDateString("sv-SE", { timeZone: "Europe/Vienna" });
export const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * DAY).toISOString().slice(0, 10);
/** whole days from `a` to `b` */
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / DAY);
export const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T12:00:00Z`)) && new Date(`${s}T12:00:00Z`).toISOString().slice(0, 10) === s;

/** "Friday 9 January", or without the weekday */
export const longDay = (iso: string, locale: Locale, weekday = true) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString(TAG[locale], { ...(weekday && { weekday: "long" }), day: "numeric", month: "long", timeZone: "UTC" });

export const nameList = (plants: TripPlant[]) => plants.map((p) => p.name).join(", ");

/** Gives in the order of the rooms. */
export function byRoom(give: Give[]) {
  const rooms = new Map<string, Give[]>();
  for (const g of give) rooms.set(g.plant.room, [...(rooms.get(g.plant.room) ?? []), g]);
  return [...rooms].map(([room, list]) => ({ room, list }));
}

export function sitterText(trip: Trip, today: string, from: string, to: string, locale: Locale, inCans: (ml: number) => string | null = () => null): string {
  const t = MESSAGES[locale].trip;
  const line = (g: Give) => {
    const can = g.ml === null ? null : inCans(g.ml);
    const amount = g.ml === null ? t.sitterSome : `${g.ml} ml${can ? ` (${can})` : ""}`;
    return `• ${g.plant.name}: ${amount}${g.feel ? `, ${t.onlyDry}` : ""}`;
  };
  const visits = trip.visits.map((v) =>
    [longDay(addDays(today, v.day), locale), ...byRoom(v.give).flatMap(({ room, list }) => [`${room}:`, ...list.map(line)])].join("\n"),
  );
  return [
    fmt(t.sitterTitle, { from: longDay(from, locale, false), to: longDay(to, locale, false) }),
    ...visits,
    trip.never.length > 0 && fmt(t.sitterNever, { names: nameList(trip.never) }),
    trip.fragile.length > 0 && fmt(t.sitterFragile, { names: nameList(trip.fragile.map((f) => f.plant)) }),
    t.sitterRules,
  ].filter(Boolean).join("\n\n");
}
