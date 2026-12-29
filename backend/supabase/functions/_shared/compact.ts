// Slim summary for small clients (Scriptable widget, Garmin): no floor plans, learning details or
// hint lists – a Garmin background service has only a few KB for the response. Pure logic.

import type { ClimateAlert } from "./climate.ts";
import { hoursFrom } from "./detail.ts";
import type { PlantProblem } from "./problem.ts";

export interface FullPlant {
  id: string;
  name: string;
  status: string;
  moisture: number | null;
  recommended_ml: number | null;
  next_watering_at: string | null;
  hints: { severity: string; message: string }[];
  problem?: PlantProblem | null;
}

export interface FullRoom {
  id: string | null;
  name: string;
  climate: { temperature: number | null; humidity: number | null; status: string } | null;
  plants: FullPlant[];
}

const STATUS_ORDER: Record<string, number> = { water_now: 0, water_soon: 1, no_data: 2, ok: 3 };
const MAX_PLANTS = 20;
const MAX_ALERTS = 5;

/**
 * Soaked plants and dead sensors as alerts of their room, so widget and watch show them where they
 * already show climate alerts, without needing an update. If nothing reports any more the gateway is
 * down: the clients say "no sensor data" themselves, one alert per plant would only bury that.
 */
function plantAlerts(rooms: FullRoom[]) {
  const allSilent = rooms.flatMap((r) => r.plants).every((p) => p.status === "no_data");
  const of = (problem: PlantProblem, message: (p: FullPlant) => string) =>
    rooms.flatMap((r) => r.plants.filter((p) => p.problem === problem).map((p) => ({ room: r.name, kind: problem as string, severity: "warning", message: message(p) })));
  return [
    ...of("too_wet", (p) => `${p.name} zu nass${p.moisture === null ? "" : ` (${Math.round(p.moisture)} %)`} – nicht gießen`),
    ...(allSilent ? [] : of("silent", (p) => `${p.name}: Sensor stumm (keine Werte) – Batterie prüfen`)),
  ];
}

export function compactSummary(full: { generated_at: string | null; alerts: ClimateAlert[]; rooms: FullRoom[] }, now = Date.now()) {
  const plants = full.rooms
    .flatMap((r) =>
      r.plants.map((p) => ({
        id: p.id,
        name: p.name,
        room: r.name,
        status: p.status,
        moisture: p.moisture === null ? null : Math.round(p.moisture),
        ml: p.recommended_ml,
        next: p.next_watering_at,
        // hours until then, for the Garmin list (negative = overdue)
        next_h: hoursFrom(p.next_watering_at, now),
        // most important hint, for the widget's second line
        problem: p.problem ?? null,
        hint: (p.hints.find((h) => h.severity === "warning") ?? null)?.message ?? null,
      })),
    )
    .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || a.name.localeCompare(b.name))
    .slice(0, MAX_PLANTS);
  const climate = full.alerts.map((a) => ({ room: a.room, kind: a.kind as string, severity: a.severity as string, message: a.message }));
  return {
    generated_at: full.generated_at,
    // only what has to be done now; "soon" is listed but not counted
    attention: plants.filter((p) => p.status === "water_now").length,
    // critical climate, soaked plants and dead sensors, other climate; the clients show them between
    // "water now" and "water soon"
    alerts: [...climate.filter((a) => a.severity === "critical"), ...plantAlerts(full.rooms), ...climate.filter((a) => a.severity !== "critical")].slice(0, MAX_ALERTS),
    plants,
    rooms: full.rooms
      .filter((r) => r.climate)
      .map((r) => ({
        id: r.id,
        name: r.name,
        humidity: r.climate!.humidity === null ? null : Math.round(r.climate!.humidity),
        temperature: r.climate!.temperature,
        status: r.climate!.status,
      })),
  };
}
