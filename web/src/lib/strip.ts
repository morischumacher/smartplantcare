// The history strip on a plant's page: moisture over months, waterings and photos on one time line.

const DAY = 86_400_000;
export const YEAR = 365 * DAY;
/** One value per this many hours (plant_history). */
export const BUCKET_HOURS = 6;
/** Width of a day in rem: a year is a strip to swipe through, a season about fits a phone. */
export const REM_PER_DAY = 0.25;
const PHOTO_REM = 3.75;

export type StripPoint = [t: number, moisture: number];

const viennaMonth = (t: number) => {
  const [y, m] = new Date(t).toLocaleDateString("sv-SE", { timeZone: "Europe/Vienna" }).split("-").map(Number);
  return { y, m };
};

/** Start of the current half-year: October (heating, little light) or April; shorter than 30 days → the one before. */
export function seasonStart(now: number): { t: number; month: 4 | 10 } {
  const at = (t: number) => {
    const { y, m } = viennaMonth(t);
    return m >= 10 ? { t: Date.UTC(y, 9, 1), month: 10 as const } : m >= 4 ? { t: Date.UTC(y, 3, 1), month: 4 as const } : { t: Date.UTC(y - 1, 9, 1), month: 10 as const };
  };
  const s = at(now);
  return now - s.t < 30 * DAY ? at(s.t - DAY) : s;
}

/** First of each month within the range, without one that would stick out at the right edge. */
export function months(from: number, to: number): number[] {
  const { y, m } = viennaMonth(from);
  return Array.from({ length: 14 }, (_, i) => Date.UTC(y, m - 1 + i, 1)).filter((t) => t >= from && t < to - 10 * DAY);
}

/** SVG path in a 0–100 box; gaps in the readings stay gaps. */
export function linePath(points: StripPoint[], x: (t: number) => number, y: (v: number) => number): string {
  const gap = 2.5 * BUCKET_HOURS * 3_600_000;
  return points.map(([t, v], i) => `${i === 0 || t - points[i - 1][0] > gap ? "M" : "L"}${x(t).toFixed(2)} ${y(v).toFixed(1)}`).join("");
}

/** Newest first; a photo that would cover a newer one is left out (all of them are in the list below). */
export function visiblePhotos<P extends { taken_at: string }>(photos: P[], from: number, to: number): P[] {
  const out: P[] = [];
  const right = ((to - from) / DAY) * REM_PER_DAY - PHOTO_REM;
  let last = Infinity;
  for (const p of [...photos].sort((a, b) => Date.parse(b.taken_at) - Date.parse(a.taken_at))) {
    const t = Date.parse(p.taken_at);
    if (t < from || t > to) continue;
    const left = Math.max(0, Math.min(right, ((t - from) / DAY) * REM_PER_DAY - PHOTO_REM / 2));
    if (last - left < PHOTO_REM) continue;
    last = left;
    out.push(p);
  }
  return out;
}

/** Lowest and highest value per week, for the text version. */
export function weeks(points: StripPoint[], from: number): { start: number; min: number; max: number }[] {
  const by = new Map<number, { start: number; min: number; max: number }>();
  for (const [t, v] of points) {
    const start = from + Math.floor((t - from) / (7 * DAY)) * 7 * DAY;
    const w = by.get(start) ?? { start, min: v, max: v };
    by.set(start, { start, min: Math.min(w.min, v), max: Math.max(w.max, v) });
  }
  return [...by.values()].sort((a, b) => b.start - a.start);
}
