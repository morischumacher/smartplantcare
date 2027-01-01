import { kindOf } from "./today.ts";
import type { PlantSummary } from "./types.ts";

// Who needs water while nobody is home, on which days, and how much. Days are whole days from today (0).
// The same rules as for every watering (backend `_shared/watering.ts`): fill three quarters of the range,
// never more than the pot takes.

export type TripPlant = Pick<
  PlantSummary,
  "id" | "name" | "moisture" | "target" | "winter" | "status" | "problem" | "hints" | "last_reading_at" | "recommended_ml" | "last_watering"
> & { room: string; learning: Pick<PlantSummary["learning"], "ml_per_point" | "dry_rate_per_day" | "max_ml" | "saturation"> };

/** ml: null = amount unknown. feel: no trustworthy value, so touch the soil first. */
export type Give = { plant: TripPlant; ml: number | null; feel: boolean };

export interface Trip {
  /** dry now and there is still time: water these today */
  today: Give[];
  before: Give[];
  visits: { day: number; give: Give[] }[];
  /** never due while someone comes (or, without visits, not at all) */
  never: TripPlant[];
  /** in winter rest and below their minimum for a while, which does no harm */
  dryRest: TripPlant[];
  /** cannot bridge the time between two waterings */
  fragile: { plant: TripPlant; days: number }[];
}

const FILL_SHARE = 0.75;
const SATURATION_MARGIN = 2;
/** At most a week between visits: easy to remember, and most plants last that long. */
const WEEK = 7;
/** A plant that lasts less than this does not set the rhythm; nobody comes every other day. */
const FRAGILE = 3;
/** One dry day does no harm. */
const GRACE = 1;
/** Due this many days before leaving: wait and water once, right before. */
const LEAD = 3;
/** In winter rest, two dry weeks do no harm. */
const REST_GRACE = 14;
/** Less than this share of a full watering is not worth it. */
const WORTH = 0.15;

export const MAX_DAYS = 120;

const DAY = 86_400_000;

export function fillTo(p: TripPlant) {
  const { min, max } = p.target;
  const sat = p.learning.saturation ?? null;
  const top = sat === null ? max : Math.min(max, sat - SATURATION_MARGIN);
  return Math.max(min + 1, min + FILL_SHARE * (top - min));
}

/** An amount people can measure, never rounded up past what the pot takes (backend `pourable`). */
export function pourable(ml: number, max: number | null = null) {
  const step = ml >= 150 ? 50 : 10;
  const rounded = Math.max(10, Math.round(ml / step) * step);
  return max !== null && rounded > max ? Math.max(10, Math.floor(ml / step) * step) : rounded;
}

/** Points per day; not learned yet: what she lost since the last watering, null when even that is unknown. */
export function rateOf(p: TripPlant, now: number): number | null {
  if (p.learning.dry_rate_per_day) return p.learning.dry_rate_per_day;
  if (p.moisture === null || !p.last_watering) return null;
  const since = (now - Date.parse(p.last_watering.ts)) / DAY;
  const lost = fillTo(p) - p.moisture;
  return since >= 0.5 && lost >= 2 ? lost / since : null;
}

/** Days a full watering lasts, null when the plant has not been watched long enough. */
export function lasts(p: TripPlant, now: number) {
  const rate = rateOf(p, now);
  return rate ? (fillTo(p) - p.target.min) / rate : null;
}

/** Moisture now; without a current value what it should be since the last watering. */
function moistureNow(p: TripPlant, now: number): number {
  const kind = kindOf(p);
  const fill = fillTo(p);
  if (p.moisture !== null) return p.hints.some((h) => h.code === "just_watered") ? Math.max(fill, p.moisture) : p.moisture;
  if (kind === "wet") return p.target.max;
  if (!p.last_watering) return p.target.min;
  return Math.max(p.target.min, fill - ((p.learning.dry_rate_per_day ?? 0) * (now - Date.parse(p.last_watering.ts))) / DAY);
}

/**
 * Visit days at most `gap` apart; the last stretch may be a day longer. One or two visits are spread evenly,
 * more keep a steady rhythm (the same weekday), which is easier to remember.
 */
export function visitDays(from: number, to: number, gap: number): number[] {
  const length = to - from;
  const parts = Math.max(1, Math.ceil((length - GRACE) / gap));
  if (parts > 3) return Array.from({ length: parts - 1 }, (_, i) => from + (i + 1) * gap);
  return Array.from({ length: parts - 1 }, (_, i) => from + Math.floor(((i + 1) * length) / parts));
}

/** `from`: day of departure, `to`: day of return. A trip that has begun has a negative `from`. */
export function planTrip(plants: TripPlant[], from: number, to: number, now: number): Trip {
  const usual = simulate(plants, from, to, now, false);
  if (usual.visits.length === 0) return usual;
  // filling up everyone before leaving costs little when it saves somebody a visit
  const full = simulate(plants, from, to, now, true);
  return full.visits.length < usual.visits.length ? full : usual;
}

function simulate(plants: TripPlant[], from: number, to: number, now: number, fillAll: boolean): Trip {
  const begun = from < 0;
  const graceOf = (p: TripPlant) => (p.winter === "rest" ? REST_GRACE : GRACE);
  const known = plants.filter((p) => rateOf(p, now));
  const gapFor = (list: TripPlant[]) => Math.min(WEEK, ...list.map((p) => Math.floor(lasts(p, now)! + graceOf(p))));
  const sturdy = known.filter((p) => lasts(p, now)! >= FRAGILE);
  const days = visitDays(from, to, gapFor(sturdy)).filter((d) => d >= 0);
  const stretch = Math.max(...[from, ...days].map((d, i) => ([...days, to][i] ?? to) - d));
  const fragile = known.filter((p) => lasts(p, now)! < FRAGILE && lasts(p, now)! + graceOf(p) < stretch);

  const state = new Map(plants.map((p) => [p, { day: 0, value: moistureNow(p, now) }]));
  const feel = (p: TripPlant) => p.moisture === null || kindOf(p) === "check";
  const dryNow = (p: TripPlant) => kindOf(p) === "water" || kindOf(p) === "check";
  const rate = (p: TripPlant) => rateOf(p, now) ?? 0;
  /** soil dries ever slower below the minimum, so the shortfall stays limited */
  const valueAt = (p: TripPlant, day: number) => {
    const s = state.get(p)!;
    return Math.max(Math.min(s.value, p.target.min / 2), s.value - rate(p) * (day - s.day));
  };
  const emptyAt = (p: TripPlant, day: number) => day + (valueAt(p, day) - p.target.min) / rate(p) + (p.winter === "rest" ? REST_GRACE : 0);
  const worth = (p: TripPlant, day: number) => fillTo(p) - valueAt(p, day) >= WORTH * (fillTo(p) - p.target.min);

  const given = new Set<TripPlant>();
  const give = (p: TripPlant, day: number): Give => {
    const first = !given.has(p) && day <= 1;
    given.add(p);
    // never watched long enough: a full watering, if the soil is dry
    const blind = !rate(p) && !first;
    const perPoint = p.learning.ml_per_point;
    const max = p.learning.max_ml ?? null;
    const value = blind ? p.target.min : valueAt(p, day);
    const need = perPoint ? Math.min((fillTo(p) - value) * perPoint, max ?? Infinity) : null;
    // dry today: exactly what Today says
    const ml = first && kindOf(p) === "water" && p.recommended_ml ? p.recommended_ml : need && pourable(need, max);
    state.set(p, { day, value: ml && perPoint ? value + ml / perPoint : fillTo(p) });
    return { plant: p, ml: kindOf(p) === "check" && first ? null : ml, feel: feel(p) || blind };
  };
  const giveAll = (list: TripPlant[], day: number) => list.map((p) => give(p, day));

  // leaving today or tomorrow: one round right before is enough
  const soon = from <= 1;
  const early = (!soon || begun) && days[0] !== 0 ? giveAll(plants.filter(dryNow), 0) : [];

  // everyday life until then: who would be dry for days before you leave is watered when due, as Today says
  for (const p of plants) {
    if (!rate(p)) continue;
    let day = Math.max(1, Math.ceil(emptyAt(p, 0)));
    while (day < from - LEAD) {
      state.set(p, { day, value: fillTo(p) });
      day = Math.max(day + 1, Math.ceil(emptyAt(p, day)));
    }
  }

  const opportunities = [from, ...days, to];
  /** the day a plant has to reach when it is skipped on `day`; the last one may be dry for a day */
  const mustReach = (day: number) => Math.min(opportunities.find((d) => d > day) ?? to, to - GRACE);

  const enough = new Set(plants.filter((p) => p.moisture === null && !(emptyAt(p, from) < mustReach(from) && worth(p, from))));
  let before: Give[] = [];
  if (!begun) {
    before = giveAll(
      plants.filter((p) => {
        if (soon && dryNow(p)) return true;
        if (soon && kindOf(p) === "wet") return false;
        if (p.moisture === null) return true; // silent: always touch the soil before leaving
        if (!rate(p)) return worth(p, from);
        return emptyAt(p, from) < (fillAll ? to - GRACE : mustReach(from)) && worth(p, from);
      }),
      from,
    );
    // estimated to have enough: only touch, no amount
    before = before.map((g) => (enough.has(g.plant) ? { ...g, ml: null } : g));
  }

  const visits: Trip["visits"] = [];
  for (const day of days) {
    const due = plants.filter((p) => !fragile.includes(p) && (!rate(p) || (emptyAt(p, day) < mustReach(day) && worth(p, day))));
    if (due.length > 0) visits.push({ day, give: giveAll(due, day) });
  }

  const handed = visits.length > 0 ? [...visits.flatMap((v) => v.give), ...(begun ? early : [])] : [...early, ...before];
  const touched = new Set(handed.map((g) => g.plant));
  return {
    today: early,
    before,
    visits,
    never: plants.filter((p) => !touched.has(p) && !fragile.includes(p)),
    dryRest: plants.filter((p) => p.winter === "rest" && rate(p) && emptyAt(p, to) - REST_GRACE < to),
    fragile: fragile.map((plant) => ({ plant, days: Math.max(1, Math.round(lasts(plant, now)!)) })),
  };
}
