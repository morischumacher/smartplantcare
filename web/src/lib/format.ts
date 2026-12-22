import type { Status } from "@/lib/types";
import type { Locale } from "@/lib/i18n/locale";
import { MESSAGES } from "@/lib/i18n/messages";

// Formatting helpers for both languages, usable on server and client (default: de, as before).

const TAG: Record<Locale, string> = { de: "de-DE", en: "en-GB" };
const units: [Intl.RelativeTimeFormatUnit, number][] = [
  ["day", 86_400_000],
  ["hour", 3_600_000],
  ["minute", 60_000],
];

/** "vor 3 Stunden", "in 2 Tagen", "gerade eben". */
export function relTime(iso: string | null, now = Date.now(), locale: Locale): string {
  if (!iso) return "–";
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const diff = new Date(iso).getTime() - now;
  for (const [unit, ms] of units) {
    if (Math.abs(diff) >= ms) return rtf.format(Math.round(diff / ms), unit);
  }
  return MESSAGES[locale].time.justNow;
}

export function dateTime(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleString(TAG[locale], {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Vienna",
  });
}

export function date(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleDateString(TAG[locale], { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Vienna" });
}

export function num(v: number | null | undefined, digits = 0, locale: Locale): string {
  if (v === null || v === undefined) return "–";
  return v.toLocaleString(TAG[locale], { maximumFractionDigits: digits, minimumFractionDigits: digits });
}

export const STATUS: Record<Status, { dot: string; pill: string; fill: string }> = {
  water_now: {
    dot: "bg-signal",
    pill: "bg-tint text-signal-text",
    fill: "var(--m-orange)",
  },
  water_soon: {
    dot: "bg-ink-2",
    pill: "bg-band text-ink-2",
    fill: "var(--m-ink-2)",
  },
  ok: {
    dot: "bg-ink",
    pill: "bg-band text-ink",
    fill: "var(--m-ink)",
  },
  no_data: {
    dot: "bg-ink-3",
    pill: "bg-rule text-ink",
    fill: "var(--m-ink-3)",
  },
};

/** Rough light category from the brightest hour of the last 7 days (lux). */
export type LightKey = keyof (typeof MESSAGES)["de"]["light"];
export function lightCategory(peak: number | null): { key: LightKey; level: number } | null {
  if (peak === null) return null;
  if (peak < 1000) return { key: "shade", level: 1 };
  if (peak < 5000) return { key: "bright_indirect", level: 2 };
  if (peak < 20000) return { key: "bright", level: 3 };
  return { key: "sunny", level: 4 };
}

export type SoilKey = keyof (typeof MESSAGES)["de"]["soil"];
export const SOIL_KEYS = Object.keys(MESSAGES.de.soil) as SoilKey[];
export type PhotoReasonKey = keyof (typeof MESSAGES)["de"]["photoReason"];

/** Route ids are UUIDs; anything else would make the database query fail instead of showing "not found". */
export const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
