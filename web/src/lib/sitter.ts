import type { RoomSummary } from "./types";
import { fmt, type Locale } from "./i18n/locale.ts";
import { MESSAGES } from "./i18n/messages.ts";

type T = (typeof MESSAGES)["de"]["sitter"];

// Watering list for whoever looks after the plants during a vacation: per plant how often and how much,
// from what the app has learned (watering from the target minimum up to the maximum).

export type SitterItem = { name: string; everyDays: number | null; ml: number | null };

export function sitterItems(rooms: RoomSummary[]): { room: string; plants: SitterItem[] }[] {
  return rooms
    .filter((r) => r.plants.length > 0)
    .map((r) => ({
      room: r.name,
      plants: r.plants.map((p) => {
        const span = p.target.max - p.target.min;
        const ml = p.learning.ml_per_point ? Math.max(10, Math.round((span * p.learning.ml_per_point) / 10) * 10) : null;
        const everyDays = p.learning.dry_rate_per_day ? Math.min(30, Math.max(1, Math.round(span / p.learning.dry_rate_per_day))) : null;
        return { name: p.name, everyDays, ml };
      }),
    }));
}

function line(p: SitterItem, t: T): string {
  if (p.everyDays && p.ml) return `${p.name}: ${p.everyDays === 1 ? t.daily : fmt(t.every, { n: p.everyDays })} ${t.about} ${p.ml} ml`;
  if (p.ml) return `${p.name}: ${t.about} ${p.ml} ml, ${t.whenDry}`;
  return `${p.name}: ${t.water}, ${t.whenDry}`;
}

export function sitterText(rooms: RoomSummary[], period?: string, locale: Locale = "de"): string {
  const t = MESSAGES[locale].sitter;
  const groups = sitterItems(rooms);
  const parts = [`${t.title}${period ? ` (${period})` : ""}`];
  for (const g of groups) parts.push([g.room, ...g.plants.map((p) => `• ${line(p, t)}`)].join("\n"));
  parts.push(t.closing);
  return parts.join("\n\n");
}
