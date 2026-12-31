import { kindOf, type TodayPlant } from "./today.ts";

export type SoilWord = "wet" | "unknown" | "dry" | "drying" | "moist" | "full";

type Soil = Pick<TodayPlant, "status" | "problem" | "hints" | "last_reading_at" | "moisture"> & { target: { min: number; max: number } };

/** Where the moisture stands in her own range: 0 = minimum, 1 = maximum. */
export const share = (p: Pick<Soil, "moisture" | "target">) => (p.moisture === null ? null : (p.moisture - p.target.min) / (p.target.max - p.target.min));

/** The moisture in a word. "Too wet" only once it has lasted: right after watering a pot may be full. */
export function soilWord(p: Soil): SoilWord {
  const q = share(p);
  if (q === null) return "unknown";
  if (kindOf(p) === "wet") return "wet";
  return q <= 0 ? "dry" : q <= 1 / 3 ? "drying" : q <= 1 ? "moist" : "full";
}

/** Usual amount: middle of the last five logged amounts, rounded to 10 ml. Needs three. */
export function usualMl(waterings: { amount_ml: number | null }[]): number | null {
  const ml = waterings.map((w) => w.amount_ml).filter((v): v is number => v !== null).slice(0, 5).sort((a, b) => a - b);
  return ml.length < 3 ? null : Math.round(ml[Math.floor(ml.length / 2)] / 10) * 10;
}
