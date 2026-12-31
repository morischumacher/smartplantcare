// "What is wrong with her?": one most likely cause, one step, one day to look again. Pure logic.
// The apps word it by `cause`; the facts behind it come along so the text can name them.

import type { Hint } from "./watering.ts";

const DAY = 86_400_000;

export type Cause =
  | "wet_cold" // too wet and cold: roots rot, the most urgent one
  | "wet"
  | "not_arrived" // watered, but the soil at the sensor stayed dry
  | "repels" // bone-dry soil let the water run through
  | "thirst" // dry, and the photo shows it
  | "cold"
  | "hot"
  | "dries_fast" // pot too small for her
  | "dark"
  | "photo"; // only the photo check found something

export interface Diagnosis {
  cause: Cause;
  look_again_at: number;
  /** finding of the newest photo check, when there is one from the last two weeks */
  photo: { taken_at: number; summary: string; step: string | null } | null;
}

export interface DiagnosisInput {
  status: string;
  moisture: number | null;
  max: number;
  dry_rate_per_day: number | null;
  resting: boolean;
  hints: Pick<Hint, "code">[];
  photo: Diagnosis["photo"];
  /** the photo shows what a dry plant looks like (see looksDry) */
  looks_dry?: boolean;
  /** the photo shows something that gets worse by waiting (see isUrgent) */
  urgent?: boolean;
  now: number;
}

const URGENT = ["pests", "mold", "root_rot_signs"];

/** Pests, mould or rot: comes before cold, dark and the like. */
export const isUrgent = (a: { issues?: { type: string }[] }): boolean => (a.issues ?? []).some((i) => URGENT.includes(i.type));

/** Drooping or brown tips, and nothing in the photo that speaks for another cause: pests are no thirst. */
export function looksDry(a: { watering_assessment?: string; issues?: { type: string }[] }): boolean {
  const types = (a.issues ?? []).map((i) => i.type);
  if (a.watering_assessment === "too_wet" || isUrgent(a) || types.includes("sunburn")) return false;
  return a.watering_assessment === "too_dry" || types.includes("drooping") || types.includes("brown_tips");
}

/** Days until the soil is back below the maximum, at least 2 and at most 7. */
function daysToDry(p: DiagnosisInput): number {
  if (p.moisture === null || !p.dry_rate_per_day) return 3;
  return Math.min(7, Math.max(2, Math.ceil((p.moisture - p.max) / p.dry_rate_per_day)));
}

/**
 * The next day of a fixed grid, at least a day ahead: counted from "now" the day would move along with every
 * look and never come.
 */
const gridDays = (now: number, every: number): number => (Math.ceil((now + DAY) / (every * DAY)) * every * DAY - now) / DAY;

export function diagnose(p: DiagnosisInput): Diagnosis | null {
  const has = (...codes: string[]) => p.hints.some((h) => codes.includes(h.code));
  const found = (cause: Cause, days: number): Diagnosis => ({ cause, look_again_at: p.now + days * DAY, photo: p.photo });
  // a week after the photo, so the day stays the same however often one looks
  const byPhoto = () => found("photo", Math.max(0, 7 - (p.now - p.photo!.taken_at) / DAY));
  const cold = has("too_cold", "room_cold");
  if (has("stays_wet")) return found(cold ? "wet_cold" : "wet", daysToDry(p));
  // while a watering is less than a day old the sensor may still catch up
  if (!p.resting) {
    if (has("no_recovery")) return found("not_arrived", 1);
    if (p.photo && p.urgent) return byPhoto();
    // only while the soil is dry again: soaking a moist plant would drown her
    if (has("dry_soil_runoff") && p.status === "water_now") return found("repels", 1);
    if (p.photo && p.looks_dry && p.status === "water_now") return found("thirst", 2);
  }
  if (p.photo && p.urgent) return byPhoto();
  if (cold) return found("cold", gridDays(p.now, 2));
  if (has("too_hot", "room_hot")) return found("hot", gridDays(p.now, 2));
  if (p.photo && !has("too_dark", "dries_fast")) return byPhoto();
  if (has("dries_fast")) return found("dries_fast", gridDays(p.now, 14));
  if (has("too_dark")) return found("dark", gridDays(p.now, 14));
  return null;
}
