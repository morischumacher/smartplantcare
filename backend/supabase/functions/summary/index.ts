// Compact, read-only overview for all clients (web app, Scriptable widget, Garmin glance).
//
// GET /functions/v1/summary            full overview (web app)
// GET /functions/v1/summary?view=compact   slim list for the Scriptable widget and the Garmin glance
// GET /functions/v1/summary?view=plant&id=…  one plant with a 7-day moisture history (Garmin detail)
// GET /functions/v1/summary?view=room&id=…   one room with its last 24 hours of climate (Garmin)
// Header: x-read-token: <SUMMARY_TOKEN>   (widget, Garmin)
//    or: Authorization: Bearer <user access token>   (web app)
//
// Per room: current climate from its hygrometer. Per plant: current values, watering status,
// recommended amount, forecast, what was learned, unconfirmed waterings, hints and photo requests.

import { createClient } from "npm:@supabase/supabase-js@2.118.0";
import { secretsMatch } from "../ingest/validate.ts";
import { climateAlerts, plantTemperatureHint } from "../_shared/climate.ts";
import { compactSummary } from "../_shared/compact.ts";
import { plantDetail, roomDetail } from "../_shared/detail.ts";
import { diagnose, isUrgent, looksDry } from "../_shared/diagnosis.ts";
import { plantProblem } from "../_shared/problem.ts";
import { lightHint, seasonTargets, winterNote } from "../_shared/season.ts";
import { applyRoutine, wateringDays, pourable } from "../_shared/schedule.ts";
import { type HourPoint, type PlantInput, type PlantSummary, type Pot, type PotPeriod, fillTarget, potVolumeL, summarize } from "../_shared/watering.ts";
import { logError } from "../_shared/log.ts";
import { secretKey } from "../_shared/keys.ts";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  secretKey((n) => Deno.env.get(n)),
  { auth: { persistSession: false } },
);
const SUMMARY_TOKEN = Deno.env.get("SUMMARY_TOKEN") ?? "";

const DAY = 86_400_000;
const CURRENT_WINDOW = 60 * DAY;
const PREVIOUS_WINDOW = 120 * DAY;
const STALE_AFTER = 3 * 3_600_000;
const PHOTO_FINDINGS_DAYS = 14;
const STATUS_ORDER: Record<string, number> = { water_now: 0, water_soon: 1, no_data: 2, ok: 3 };

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

const ms = (ts: string) => Date.parse(ts);
const iso = (t: number | null) => (t === null ? null : new Date(t).toISOString());
const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

async function query<T>(promise: PromiseLike<{ data: T | null; error: unknown }>): Promise<T> {
  const { data, error } = await promise;
  if (error) throw error;
  return data as T;
}

/** Average of the daily maximum light over the last 7 full and partial days (lux). */
function dailyPeakLight(hourly: { hour: string; light: number | null }[], now: number): number | null {
  const peaks = new Map<string, number>();
  for (const h of hourly) {
    if (h.light === null || ms(h.hour) < now - 7 * DAY) continue;
    const day = h.hour.slice(0, 10);
    peaks.set(day, Math.max(peaks.get(day) ?? 0, Number(h.light)));
  }
  if (peaks.size === 0) return null;
  return Math.round([...peaks.values()].reduce((s, v) => s + v, 0) / peaks.size);
}

/** Average temperature over the last 7 days (°C), from the hourly values. */
function avgTemp7d(hourly: { hour: string; temperature: number | null }[], now: number): number | null {
  const temps = hourly.filter((h) => h.temperature !== null && ms(h.hour) >= now - 7 * DAY).map((h) => Number(h.temperature));
  return temps.length === 0 ? null : temps.reduce((s, v) => s + v, 0) / temps.length;
}

function climateStatus(humidity: number | null, min: number, max: number) {
  if (humidity === null) return "no_data";
  if (humidity < min) return "too_dry";
  if (humidity > max) return "too_humid";
  return "ok";
}

// Hourly moisture and waterings per plant, kept aside for the plant detail view.
type History = Map<string, { series: HourPoint[]; waterings: { ts: number }[] }>;

async function buildSummary(now: number, history: History = new Map()) {
  const [rooms, plants, pots, links, latest, photos, species, care, dismissed] = await Promise.all([
    query(supabase.from("rooms").select("id, name, humidity_min, humidity_max, floor_plan").order("name")),
    query(supabase.from("plants").select("id, name, species, species_id, room_id, moisture_min, moisture_max, temp_min_c, temp_max_c, light_min_lux, light_max_lux, conductivity_min, conductivity_max, photo_interval_days, created_at, map_x, map_y, map_height_m").is("archived_at", null).order("name")),
    query(supabase.from("pots").select("plant_id, started_at, volume_l, diameter_cm, soil_type").order("started_at", { ascending: false })),
    query(supabase.from("plant_sensors").select("plant_id, sensor_id")),
    query(supabase.from("sensor_latest").select("sensor_id, type, room_id, ts, moisture, temperature, light, conductivity, humidity")),
    query(supabase.from("plant_photos").select("plant_id, taken_at, analysis").order("taken_at", { ascending: false })),
    query(supabase.from("species").select("id, winter_rest, winter_moisture_min")),
    query(supabase.from("care_settings").select("watering_days").maybeSingle()),
    // Only "ask again or not" hangs on this. If the function is live before the table is, widget and watch must not fail.
    query(supabase.from("dismissed_waterings").select("plant_id, ts").gte("ts", new Date(now - 8 * DAY).toISOString()))
      .catch(() => {
        logError("summary.dismissed_waterings");
        return [];
      }),
  ]);
  // watering routine: the coming watering days (noon Berlin), empty = every plant on its own day
  const weekdays: number[] = (care as { watering_days: number[] } | null)?.watering_days ?? [];
  const days = wateringDays(weekdays, now);
  const speciesById = new Map(species.map((s) => [s.id, s]));

  const latestBySensor = new Map(latest.map((r) => [r.sensor_id, r]));

  // for the diagnosis below, which needs the temperature hints of the rooms
  const findings = new Map<string, NonNullable<Parameters<typeof diagnose>[0]["photo"]>>();
  const dryLook = new Set<string>();
  const urgent = new Set<string>();
  const resting = new Set<string>();

  const plantSummaries = await Promise.all(plants.map(async (plant) => {
    const plantPots = pots.filter((p) => p.plant_id === plant.id);
    const toPot = (p: (typeof pots)[number] | undefined, fallbackStart: number): Pot => ({
      started_at: p ? ms(p.started_at) : fallbackStart,
      volume_l: p ? potVolumeL(num(p.volume_l), num(p.diameter_cm)) : null,
      soil_type: p?.soil_type ?? "universal",
    });
    const currentPot = toPot(plantPots[0], ms(plant.created_at));
    const previousPot = plantPots[1] ? toPot(plantPots[1], 0) : null;

    const currentFrom = Math.max(currentPot.started_at, now - CURRENT_WINDOW);
    const from = previousPot ? Math.max(previousPot.started_at, currentPot.started_at - PREVIOUS_WINDOW) : currentFrom;

    const [hourly, waterings] = await Promise.all([
      query(supabase.rpc("plant_hourly", { p_plant_id: plant.id, p_since: new Date(from).toISOString() })),
      query(supabase.from("waterings").select("ts, amount_ml, during_vacation, runoff").eq("plant_id", plant.id).gte("ts", new Date(from).toISOString())),
    ]) as [{ hour: string; moisture: number | null; light: number | null; temperature: number | null }[], { ts: string; amount_ml: number | null; during_vacation: boolean }[]];

    const series: HourPoint[] = hourly.map((h) => ({ hour: ms(h.hour), moisture: num(h.moisture) }));
    const ws = waterings.map((w) => ({ ts: ms(w.ts), amount_ml: w.amount_ml, during_vacation: w.during_vacation, runoff: w.runoff }));
    history.set(plant.id, { series, waterings: ws });
    const lastWatering = ws.reduce<(typeof ws)[number] | null>((a, w) => (a && a.ts > w.ts ? a : w), null);
    const slice = (a: number, b: number): Pick<PotPeriod, "series" | "waterings"> => ({
      series: series.filter((p) => p.hour >= a && p.hour < b),
      waterings: ws.filter((w) => w.ts >= a && w.ts < b),
    });

    // Current values: average over the plant's sensors with a recent reading.
    const sensorRows = links
      .filter((l) => l.plant_id === plant.id)
      .map((l) => latestBySensor.get(l.sensor_id))
      .filter((r) => r && now - ms(r.ts) <= STALE_AFTER);
    const avg = (field: "moisture" | "temperature" | "light" | "conductivity") => {
      const values = sensorRows.map((r) => num(r![field])).filter((v): v is number => v !== null);
      return values.length ? Math.round((values.reduce((s, v) => s + v, 0) / values.length) * 10) / 10 : null;
    };
    const moisture = avg("moisture");
    const readingTimes = links.filter((l) => l.plant_id === plant.id).map((l) => latestBySensor.get(l.sensor_id)?.ts).filter(Boolean).map((t) => ms(t!));
    const lastReading = readingTimes.length === 0 ? null : Math.max(...readingTimes);
    const lastPhoto = photos.find((x) => x.plant_id === plant.id);

    // winter pause / rest: targets for now (moisture threshold, temperature, light, fertiliser)
    const lightPeak = dailyPeakLight(hourly, now);
    const sp = plant.species_id ? speciesById.get(plant.species_id) : undefined;
    const season = seasonTargets({
      moisture: { min: Number(plant.moisture_min), max: Number(plant.moisture_max) },
      temp: { min: num(plant.temp_min_c), max: num(plant.temp_max_c) },
      light: { min: num(plant.light_min_lux), max: num(plant.light_max_lux) },
      ec: { min: num(plant.conductivity_min), max: num(plant.conductivity_max) },
      winter_rest: sp?.winter_rest ?? false,
      winter_moisture_min: num(sp?.winter_moisture_min ?? null),
      light_peak: lightPeak,
      temp_avg_7d: avgTemp7d(hourly, now),
      now,
    });

    const input: PlantInput = {
      moisture_min: season.moisture.min,
      moisture_max: Number(plant.moisture_max),
      photo_interval_days: plant.photo_interval_days,
      current: { pot: currentPot, ...slice(currentFrom, Infinity) },
      previous: previousPot ? { pot: previousPot, ...slice(from, currentPot.started_at) } : null,
      latest_moisture: moisture === null ? null : { value: moisture, ts: Math.max(...sensorRows.map((r) => ms(r!.ts))) },
      last_photo_at: lastPhoto ? ms(lastPhoto.taken_at) : null,
      dismissed: dismissed.filter((d) => d.plant_id === plant.id).map((d) => ms(d.ts)),
      now,
    };
    const s: PlantSummary = summarize(input);
    if (s.resting) resting.add(plant.id);
    const fillTo = fillTarget(input.moisture_min, input.moisture_max, s.learning.saturation);
    const routine = applyRoutine({
      status: s.status,
      moisture: s.moisture,
      min: input.moisture_min,
      max: input.moisture_max,
      next_watering_at: s.next_watering_at,
      recommended_ml: s.recommended_ml,
      dry_rate_per_day: s.learning.dry_rate_per_day,
      ml_per_point: s.learning.ml_per_point,
      max_ml: s.learning.max_ml,
      fill_to: fillTo,
      resting: s.resting,
      hints: s.hints,
    }, days, now);
    s.status = routine.status as PlantSummary["status"];
    s.next_watering_at = routine.next_watering_at;
    s.recommended_ml = pourable(routine.recommended_ml, s.learning.max_ml);
    s.hints = routine.hints;
    const dark = lightHint(lightPeak, season);
    if (dark) s.hints.push(dark);
    if (season.rest_too_warm) {
      s.hints.push({
        code: "rest_too_warm",
        severity: "info",
        message: "Steht für eine Winterruhe zu warm – deshalb normal weitergießen. Kühler (12–15 °C) dürfte sie im Winter trockener stehen.",
      });
    }

    // Findings of the AI photo check, while the photo is recent.
    const analysis = lastPhoto?.analysis as (Parameters<typeof looksDry>[0] & { health?: string; summary?: string; recommendations?: string[] }) | null;
    if (analysis?.summary && analysis.health !== "good" && now - ms(lastPhoto!.taken_at) <= PHOTO_FINDINGS_DAYS * DAY) {
      findings.set(plant.id, { taken_at: ms(lastPhoto!.taken_at), summary: analysis.summary, step: analysis.recommendations?.[0] ?? null });
      if (looksDry(analysis)) dryLook.add(plant.id);
      if (isUrgent(analysis)) urgent.add(plant.id);
      s.hints.push({
        code: "photo_findings",
        severity: analysis.health === "poor" ? "warning" : "info",
        message: `Foto-Check: ${analysis.summary}`,
      });
    }

    return {
      id: plant.id,
      name: plant.name,
      species: plant.species,
      room_id: plant.room_id,
      map: plant.map_x === null
        ? null
        : { x: Number(plant.map_x), y: Number(plant.map_y), h: plant.map_height_m === null ? null : Number(plant.map_height_m) },
      moisture: s.moisture,
      temperature: avg("temperature"),
      light: avg("light"),
      conductivity: avg("conductivity"),
      light_peak_7d: lightPeak,
      target: { min: input.moisture_min, max: input.moisture_max },
      temp_target: season.temp,
      light_target: season.light,
      light_season: season.light_season,
      ec_target: season.ec,
      winter: season.winter,
      winter_temp_min: season.winter_temp_min,
      // the plant's own year-round targets; target / temp_target / ec_target above are the ones for now
      year_target: {
        moisture: { min: Number(plant.moisture_min), max: Number(plant.moisture_max) },
        temp: { min: num(plant.temp_min_c), max: num(plant.temp_max_c) },
        ec: { min: num(plant.conductivity_min), max: num(plant.conductivity_max) },
      },
      winter_note: winterNote(season.winter),
      // on a watering day ("day") or in between ("extra"), null without routine or data
      routine: routine.routine ? { kind: routine.routine.kind, at: iso(routine.routine.at), ml: pourable(routine.routine.ml, s.learning.max_ml), too_fast: routine.routine.too_fast } : null,
      status: s.status,
      // what is wrong although `status` is not "water": "too_wet" or "silent" (sensor), else null
      problem: plantProblem({ moisture: s.moisture, last_reading_at: lastReading, hints: s.hints }, now),
      last_reading_at: iso(lastReading),
      recommended_ml: s.recommended_ml,
      next_watering_at: iso(s.next_watering_at),
      last_watering: lastWatering ? { ts: iso(lastWatering.ts)!, amount_ml: lastWatering.amount_ml } : null,
      // how long one planned watering lasts her at the moment (days)
      fill_lasts_days: s.learning.dry_rate_per_day ? Math.round((fillTo - input.moisture_min) / s.learning.dry_rate_per_day) : null,
      learning: { ...s.learning, pot_since: iso(s.learning.pot_since) },
      pending_waterings: s.pending_waterings.map((r) => ({ ...r, ts: iso(r.ts) })),
      hints: s.hints,
      photo_request: s.photo_request,
    };
  }));

  plantSummaries.sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || a.name.localeCompare(b.name));

  type RoomEntry = {
    id: string | null;
    name: string;
    climate: {
      temperature: number | null;
      humidity: number | null;
      status: string;
      target: { min: number; max: number };
      [k: string]: unknown;
    } | null;
    floor_plan: unknown;
    plants: typeof plantSummaries;
  };
  const roomEntries: RoomEntry[] = rooms.map((room) => {
    const hygro = latest.find((r) => r.type === "hygrometer" && r.room_id === room.id && now - ms(r.ts) <= STALE_AFTER);
    const humidity = hygro ? num(hygro.humidity) : null;
    return {
      id: room.id,
      name: room.name,
      climate: {
        temperature: hygro ? num(hygro.temperature) : null,
        humidity,
        target: { min: Number(room.humidity_min), max: Number(room.humidity_max) },
        status: climateStatus(humidity, Number(room.humidity_min), Number(room.humidity_max)),
        ts: hygro ? hygro.ts : null,
      },
      floor_plan: room.floor_plan,
      plants: plantSummaries.filter((p) => p.room_id === room.id),
    };
  });
  const unassigned = plantSummaries.filter((p) => !p.room_id || !rooms.some((r) => r.id === p.room_id));
  if (unassigned.length > 0) roomEntries.push({ id: null, name: "Ohne Raum", climate: null, floor_plan: null, plants: unassigned });

  const alerts = climateAlerts(roomEntries.filter((r) => r.climate).map((r) => {
    const temps = r.plants.map((p) => p.temperature).filter((v): v is number => v !== null);
    return {
      name: r.name,
      humidity: r.climate!.humidity,
      humidity_min: Number(r.climate!.target.min),
      humidity_max: Number(r.climate!.target.max),
      temperature: r.climate!.temperature ?? (temps.length ? temps.reduce((s, v) => s + v, 0) / temps.length : null),
      plant_targets: r.plants.map((p) => ({ temp_min_c: p.temp_target.min, temp_max_c: p.temp_target.max })),
    };
  }));

  // Temperature at each plant's own sensor. When its room already reports the same problem the hint
  // has its own code, so the plant says it too but does not push once per plant.
  for (const r of roomEntries) {
    const roomAlert = alerts.find((a) => a.room === r.name && a.kind === "temperature")?.direction ?? null;
    for (const p of r.plants) {
      const hint = plantTemperatureHint(
        { temperature: p.temperature, temp_min_c: p.temp_target.min, temp_max_c: p.temp_target.max },
        r.climate ? roomAlert : null,
      );
      if (hint) p.hints.push(hint);
    }
  }

  const diagnosed = (p: (typeof plantSummaries)[number]) => {
    const d = diagnose({
      status: p.status, moisture: p.moisture, max: p.target.max, dry_rate_per_day: p.learning.dry_rate_per_day,
      resting: resting.has(p.id), hints: p.hints, photo: findings.get(p.id) ?? null, looks_dry: dryLook.has(p.id), urgent: urgent.has(p.id), now,
    });
    return d && { ...d, look_again_at: iso(d.look_again_at), photo: d.photo && { ...d.photo, taken_at: iso(d.photo.taken_at) } };
  };

  // the next watering day and who gets water on it
  const nextDay = days[0] ?? null;
  const onNextDay = nextDay === null ? [] : plantSummaries.filter((p) => p.routine?.kind === "day" && p.routine.at === iso(nextDay));
  return {
    generated_at: iso(now),
    routine: weekdays.length === 0 ? null : {
      weekdays,
      next_day: iso(nextDay),
      plants: onNextDay.map((p) => ({ id: p.id, name: p.name, ml: p.routine!.ml })),
    },
    alerts,
    attention: plantSummaries.filter((p) => p.status === "water_now" || p.status === "water_soon").length,
    rooms: roomEntries.map((r) => ({ ...r, plants: r.plants.map((p) => ({ ...p, diagnosis: diagnosed(p) })) })),
  };
}

// Widget and Garmin send the read token; the web app sends the signed-in user's access token.
async function authorized(req: Request): Promise<boolean> {
  if (secretsMatch(req.headers.get("x-read-token"), SUMMARY_TOKEN)) return true;
  const token = req.headers.get("authorization")?.replace(/^Bearer /i, "");
  if (!token) return false;
  const { data } = await supabase.auth.getUser(token);
  return Boolean(data?.user);
}

Deno.serve(async (req) => {
  if (req.method !== "GET") return json(405, { error: "method not allowed" });
  if (!(await authorized(req))) return json(401, { error: "unauthorized" });
  try {
    const params = new URL(req.url).searchParams;
    const view = params.get("view");
    const id = params.get("id");
    const now = Date.now();
    const history: History = new Map();
    const summary = await buildSummary(now, history);
    if (view === "compact") return json(200, compactSummary(summary, now));
    if (view === "plant") {
      const plant = summary.rooms.flatMap((r) => r.plants).find((p) => p.id === id);
      if (!plant) return json(404, { error: "plant not found" });
      const h = history.get(plant.id)!;
      return json(200, plantDetail(plant, h.series.map((x) => ({ ts: x.hour, moisture: x.moisture })), h.waterings, now));
    }
    if (view === "room") {
      const room = summary.rooms.find((r) => r.id === id);
      if (!room) return json(404, { error: "room not found" });
      const readings = await query(
        supabase.from("readings").select("ts, humidity, temperature, sensors!inner(type, room_id)")
          .eq("sensors.type", "hygrometer").eq("sensors.room_id", id)
          .gte("ts", new Date(now - 25 * 3_600_000).toISOString()),
      ) as { ts: string; humidity: number | null; temperature: number | null }[];
      return json(200, roomDetail(room, readings.map((r) => ({ ts: ms(r.ts), humidity: num(r.humidity), temperature: num(r.temperature) })), now));
    }
    return json(200, summary);
  } catch (e) {
    logError("failed", { fn: "summary", error: e });
    return json(500, { error: "database error" });
  }
});
