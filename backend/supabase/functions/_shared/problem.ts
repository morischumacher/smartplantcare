// What is wrong with a plant although it needs no water: the watering status only knows "dry", so a
// soaked plant or a dead sensor would look like "all good". Pure logic.

export type PlantProblem = "too_wet" | "silent";

/** Same limit as the push notifications (SENSOR_SILENT_AFTER). */
export const SILENT_AFTER = 6 * 3_600_000;

/**
 * "too_wet": above the maximum for days. "silent": the plant has a sensor that reported before, but
 * not for hours. A plant without a sensor, or one that never reported, is neither.
 */
export function plantProblem(p: { moisture: number | null; last_reading_at: number | null; hints: { code: string }[] }, now: number): PlantProblem | null {
  if (p.moisture === null && p.last_reading_at !== null && now - p.last_reading_at > SILENT_AFTER) return "silent";
  if (p.hints.some((h) => h.code === "stays_wet")) return "too_wet";
  return null;
}
