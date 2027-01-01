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
  /** dry now and there is still time before leaving: water these today */
  today: Give[];
  before: Give[];
  visits: { day: number; give: Give[] }[];
  /** never due while someone comes (or, without visits, not at all) */
  never: TripPlant[];
  /** no current value and nobody comes: the app cannot say whether they manage */
  unsure: TripPlant[];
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
  const last = p.last_watering;
  // only after a real watering: after a sip nobody knows where she started
  if (p.moisture === null || !last?.amount_ml || !p.learning.ml_per_point || last.amount_ml / p.learning.ml_per_point < (fillTo(p) - p.target.min) / 2) return null;
  const since = (now - Date.parse(last.ts)) / DAY;
  const lost = fillTo(p) - p.moisture;
  return since >= 0.5 && lost >= 2 ? lost / since : null;
}

/** Points the largest allowed watering adds. */
const mostPoints = ({ learning: { max_ml, ml_per_point } }: TripPlant) => (max_ml && ml_per_point ? pourable(max_ml, max_ml) / ml_per_point : Infinity);

/** Days a plant may stand dry such that one watering still makes up for it: none where the pot takes too little. */
export const slack = (p: TripPlant, rate: number, wanted: number) => Math.min(wanted, Math.max(0, mostPoints(p) - (fillTo(p) - p.target.min)) / rate);
/** Moisture after one watering from the minimum. */
export const reached = (p: TripPlant) => p.target.min + Math.min(fillTo(p) - p.target.min, mostPoints(p));

/** Days one watering lasts (less when the pot takes less than a full one), null when the plant has not been watched long enough. */
export function lasts(p: TripPlant, now: number) {
  const rate = rateOf(p, now);
  return rate ? (reached(p) - p.target.min) / rate : null;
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
  const rate = (p: TripPlant) => rateOf(p, now) ?? 0;
  /** days she may stand dry in winter rest */
  const waits = (p: TripPlant) => (p.winter === "rest" ? slack(p, rate(p), REST_GRACE) : 0);
  const graceOf = (p: TripPlant) => (p.winter === "rest" ? waits(p) : slack(p, rate(p), GRACE));
  const known = plants.filter((p) => rateOf(p, now));
  const gapOf = (p: TripPlant) => Math.floor(lasts(p, now)! + graceOf(p));
  const gapFor = (list: TripPlant[]) => Math.min(WEEK, ...list.map(gapOf));
  const sturdy = known.filter((p) => lasts(p, now)! >= FRAGILE);
  const days = visitDays(from, to, gapFor(sturdy)).filter((d) => d >= 0);
  const stretch = Math.max(...[from, ...days].map((d, i) => ([...days, to][i] ?? to) - d));
  const fragile = known.filter((p) => lasts(p, now)! < FRAGILE && lasts(p, now)! + graceOf(p) < stretch);

  const state = new Map(plants.map((p) => [p, { day: 0, value: moistureNow(p, now) }]));
  // the last watering barely arrived: no amount until someone felt the soil, as on Today
  const barely = (p: TripPlant) => p.hints.some((h) => h.code === "no_recovery") && kindOf(p) !== "rest";
  const silent = (p: TripPlant) => p.moisture === null && kindOf(p) !== "wet";
  const dryNow = (p: TripPlant) => kindOf(p) === "water" || kindOf(p) === "check";
  /** soil dries ever slower below the minimum, so the shortfall stays limited */
  const valueAt = (p: TripPlant, day: number) => {
    const s = state.get(p)!;
    return Math.max(Math.min(s.value, p.target.min / 2), s.value - rate(p) * (day - s.day));
  };
  /** the day she must have water at the latest */
  const emptyAt = (p: TripPlant) => {
    const s = state.get(p)!;
    return s.day + (s.value - p.target.min) / rate(p) + waits(p);
  };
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
    return { plant: p, ml: barely(p) && first ? null : ml, feel: p.moisture === null || barely(p) || blind };
  };
  const giveAll = (list: TripPlant[], day: number) => list.map((p) => give(p, day));

  // leaving today or tomorrow: one round right before is enough
  const soon = from <= 1;
  const early = !soon ? giveAll(plants.filter(dryNow), 0) : [];
  // on the way already: what is dry now needs someone today
  if (begun && days[0] !== 0 && plants.some(dryNow)) days.unshift(0);

  // everyday life until then: who would be dry for days before you leave is watered when due, as Today says
  for (const p of plants) {
    if (!rate(p)) continue;
    let day = Math.max(1, Math.ceil(emptyAt(p) - waits(p)));
    while (day < from - slack(p, rate(p), LEAD)) {
      state.set(p, { day, value: reached(p) });
      day = Math.max(day + 1, Math.ceil(emptyAt(p) - waits(p)));
    }
  }

  const opportunities = [from, ...days, to];
  /** the day a plant has to reach when it is skipped on `day`; the last one may be dry for a day */
  const mustReach = (day: number) => Math.min(opportunities.find((d) => d > day) ?? to, to - GRACE);

  const enough = new Set(plants.filter((p) => p.moisture === null && !(emptyAt(p) < mustReach(from) && worth(p, from))));
  let before: Give[] = [];
  if (!begun) {
    before = plants
      .filter((p) => {
        if (soon && dryNow(p)) return true;
        if (soon && kindOf(p) === "wet") return false;
        if (p.moisture === null) return true; // silent: always touch the soil before leaving
        if (!rate(p)) return worth(p, from);
        return emptyAt(p) < (fillAll ? to - GRACE : mustReach(from)) && worth(p, from);
      })
      // estimated to have enough: only touch, no amount
      .map((p) => (enough.has(p) ? { plant: p, ml: null, feel: true } : give(p, from)));
  }

  const visits: Trip["visits"] = [];
  for (const day of days) {
    const due = new Set(plants.filter((p) => !rate(p) || (day === 0 && dryNow(p)) || (emptyAt(p) < mustReach(day) && worth(p, day))));
    // who is lost anyway is no reason to come, but gets water when someone does
    if (![...due].some((p) => !fragile.includes(p) || (day === 0 && dryNow(p)))) continue;
    visits.push({
      day,
      give: plants.filter((p) => due.has(p) || silent(p)).map((p) => (due.has(p) ? give(p, day) : { plant: p, ml: null, feel: true })),
    });
  }

  const handed = visits.length > 0 ? visits.flatMap((v) => v.give) : [...early, ...before];
  const touched = new Set(handed.map((g) => g.plant));
  return {
    today: early,
    before,
    visits,
    never: plants.filter((p) => !touched.has(p) && !fragile.includes(p) && !silent(p)),
    unsure: plants.filter((p) => !touched.has(p) && silent(p)),
    dryRest: plants.filter((p) => p.winter === "rest" && rate(p) && emptyAt(p) - waits(p) < to),
    fragile: fragile.map((plant) => ({ plant, days: Math.max(1, Math.round(lasts(plant, now)!)) })),
  };
}
