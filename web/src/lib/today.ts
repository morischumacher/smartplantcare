import type { PlantSummary, Summary } from "./types.ts";

// What the start page says about each plant. Every plant has exactly one kind, so the headline, the
// round and the list below never contradict each other.

export type Kind =
  | "wet" // too wet: do not water
  | "water" // water today
  | "soon" // due in the next days, can come along
  | "check" // dry, but the last watering barely arrived: feel the soil, no amount
  | "silent" // sensor silent: unknown
  | "unknown" // never had readings (no sensor)
  | "rest"; // nothing to do

export type TodayPlant = Pick<
  PlantSummary,
  "id" | "name" | "moisture" | "status" | "problem" | "last_reading_at" | "recommended_ml" | "next_watering_at" | "hints" | "pending_waterings"
> & { ml_per_point: number | null };

export function kindOf(p: Pick<TodayPlant, "status" | "problem" | "hints" | "last_reading_at">): Kind {
  if (p.problem === "too_wet") return "wet";
  if (p.status === "water_now") return p.hints.some((h) => h.code === "no_recovery") ? "check" : "water";
  if (p.status === "water_soon") return "soon";
  // no value for hours or days: "unknown" is only for a plant that never had any
  if (p.status === "no_data") return p.problem === "silent" || p.last_reading_at ? "silent" : "unknown";
  return "rest";
}

const LOOK_AT = ["no_recovery", "too_cold", "room_cold", "too_hot", "room_hot"];

// Too dark is no task for today: it lasts for months and stands on the plant's own page.
/** The hint worth a look today, most important first; null when there is none. */
export const lookAt = (p: Pick<TodayPlant, "hints">) => LOOK_AT.map((c) => p.hints.find((h) => h.code === c)).find(Boolean) ?? null;

/** Needs a look, but is not part of the round. Too wet stands above the round already. */
export const needsLook = (p: TodayPlant): boolean => {
  const kind = kindOf(p);
  if (kind === "wet") return false;
  return kind === "check" || kind === "silent" || lookAt(p) !== null || p.pending_waterings.length > 0;
};

/** No plant has a current value although some had one: the gateway is down, said once instead of per plant. */
export const gatewayDown = (plants: TodayPlant[]) =>
  plants.some((p) => p.status === "no_data" && p.last_reading_at) && plants.every((p) => p.status === "no_data");

/** Room alerts that no plant already tells: humidity unless it is just the heating, temperature only without such a plant. */
export function roomAlerts(alerts: Summary["alerts"], rooms: { name: string; plants: TodayPlant[] }[], now: number) {
  return (alerts ?? []).filter(
    (a) => a.kind === "humidity" ? a.direction === "high" || !heatingAir(a.value, now) : !rooms.find((r) => r.name === a.room)?.plants.some((p) => p.hints.some((h) => ["too_cold", "room_cold", "too_hot", "room_hot"].includes(h.code))),
  );
}

const DAY = 86_400_000;
const viennaDay = (t: number) => Date.parse(new Date(t).toLocaleDateString("sv-SE", { timeZone: "Europe/Vienna" }) + "T00:00:00Z") / DAY;

/** Calendar days until the water runs out (0 = today or overdue), null when unknown. */
export function daysLeft(p: TodayPlant, now: number): number | null {
  const kind = kindOf(p);
  if (kind === "water" || kind === "check") return 0;
  if (kind === "silent" || kind === "unknown" || kind === "wet" || !p.next_watering_at) return null;
  return Math.max(0, viennaDay(Date.parse(p.next_watering_at)) - viennaDay(now));
}

/** Soonest first, plants without a date last. */
export function byDaysLeft(plants: TodayPlant[], now: number) {
  return plants
    .map((plant) => ({ plant, days: daysLeft(plant, now) }))
    .sort((a, b) => (a.days ?? Infinity) - (b.days ?? Infinity) || a.plant.name.localeCompare(b.plant.name));
}

/** What a detected rise probably was in ml, for the question "was that you?". */
export function detectedMl(p: TodayPlant): number | null {
  const d = p.pending_waterings[0];
  return d && p.ml_per_point ? Math.round(((d.peak - d.before) * p.ml_per_point) / 10) * 10 || null : null;
}

/** Dry air while the heating is on: 25 % and more is normal then and nothing one can fix today. */
export function heatingAir(humidity: number | null, now: number): boolean {
  const month = Number(new Date(now).toLocaleDateString("sv-SE", { timeZone: "Europe/Vienna" }).slice(5, 7));
  return humidity !== null && humidity >= 25 && (month >= 10 || month <= 4);
}
