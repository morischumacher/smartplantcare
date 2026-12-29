import type { DisplayStatus, PlantSummary } from "./types.ts";

// What a plant shows. The watering status only knows "dry", so on its own a soaked plant or a dead
// sensor would read "all good" / "no data". `problem` is missing while an older backend answers.

export function displayStatus(p: Pick<PlantSummary, "status" | "problem">): DisplayStatus {
  return p.problem ?? p.status;
}

const LOOK_AT = new Set(["too_cold", "too_hot", "room_cold", "room_hot"]);

/**
 * Plants that need a look but no water: too wet, sensor silent, too cold or too hot. When no plant
 * reports any more the gateway is down; the page says so once instead of listing every plant.
 */
export function plantsToCheck<P extends Pick<PlantSummary, "status" | "problem" | "hints">>(plants: P[]): P[] {
  const gatewayDown = plants.every((p) => p.status === "no_data");
  return plants.filter((p) => {
    if (p.problem === "silent") return !gatewayDown;
    return p.problem === "too_wet" || p.hints.some((h) => LOOK_AT.has(h.code));
  });
}
