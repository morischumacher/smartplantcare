// Calendar days in Vienna for the charts. Never the runtime's own time zone: the server renders in UTC, the phone
// in Vienna, and both must produce the same HTML.

const HOUR = 3_600_000;
const parts = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Vienna",
  hourCycle: "h23",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
});

/** Vienna's wall-clock time, written as if it were UTC. */
function wall(t: number): number {
  const p = Object.fromEntries(parts.formatToParts(t).map((x) => [x.type, Number(x.value)]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
}

/** The Vienna midnights after `from`, up to and including `to`. */
export function dayStarts(from: number, to: number): number[] {
  const out: number[] = [];
  const day = new Date(wall(from));
  for (let i = 1; ; i++) {
    const midnight = Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate() + i);
    // clocks change at 01:00 UTC, so the offset one hour before midnight is the offset at midnight
    const t = midnight - (wall(midnight - 2 * HOUR) - (midnight - 2 * HOUR));
    if (t > to) return out;
    out.push(t);
  }
}

/** Lowest and highest value per day; the first and last day may be partial. Days without values are left out. */
export function dayRanges(points: { t: number; v: number }[], from: number, to: number) {
  const starts = [from, ...dayStarts(from, to)];
  return starts.flatMap((start, i) => {
    const vs = points.filter((p) => p.t >= start && p.t < (starts[i + 1] ?? Infinity)).map((p) => p.v);
    return vs.length ? [{ start, min: Math.min(...vs), max: Math.max(...vs) }] : [];
  });
}

/** Noon in Vienna of every day that touches the range and whose noon lies inside it: where a day's label belongs. */
export function dayNoons(from: number, to: number): number[] {
  return dayStarts(from - 24 * HOUR, to + 24 * HOUR)
    .map((midnight) => {
      const t = midnight + 12 * HOUR;
      return t - (wall(t) - (wall(midnight) + 12 * HOUR)); // an hour off on the days the clocks change
    })
    .filter((t) => t >= from && t <= to);
}
