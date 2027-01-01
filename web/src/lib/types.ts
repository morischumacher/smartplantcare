// Shapes returned by the `summary` Edge Function and stored in rooms.floor_plan.

export type Status = "ok" | "water_soon" | "water_now" | "no_data";

/** What the app shows: the watering status, or what is wrong although no water is needed. */
export type DisplayStatus = Status | "too_wet" | "silent";

export interface Hint {
  code: string;
  severity: "info" | "warning";
  message: string;
  params?: Record<string, number>;
}

export interface PlantSummary {
  id: string;
  name: string;
  species: string | null;
  room_id: string | null;
  /** h: height above the floor in m (shelf, windowsill), null if unknown. */
  map: { x: number; y: number; h: number | null } | null;
  moisture: number | null;
  temperature: number | null;
  light: number | null;
  conductivity: number | null;
  light_peak_7d: number | null;
  target: { min: number; max: number };
  /** set automatically in winter: "pause" for every plant, "rest" for species with a winter rest */
  winter: "pause" | "rest" | null;
  winter_note: string | null;
  /** watering routine: on a watering day ("day") or once in between ("extra"); null without routine */
  routine: { kind: "day" | "extra"; at: string; ml: number | null; too_fast: boolean } | null;
  /** daily light peak that is normal this month (winter only) */
  light_season: { min: number | null; max: number | null } | null;
  status: Status;
  /** wrong although `status` asks for nothing; missing from older backends */
  problem?: "too_wet" | "silent" | null;
  last_reading_at?: string | null;
  recommended_ml: number | null;
  next_watering_at: string | null;
  learning: {
    ml_per_point: number | null;
    dry_rate_per_day: number | null;
    source: "learned" | "previous_pot" | "pot_size" | "none";
    samples: number;
    confidence: "estimate" | "low" | "medium" | "high";
    pot_since: string;
    /** most one watering may be; null or missing when unknown */
    max_ml?: number | null;
    /** moisture at which water runs out of the bottom */
    saturation?: number | null;
  };
  last_watering?: { ts: string; amount_ml: number | null } | null;
  pending_waterings: { ts: string; before: number; peak: number }[];
  hints: Hint[];
  photo_request: { reason: string; message: string } | null;
  /** how many days one planned watering lasts at the moment; missing from older backends, like diagnosis */
  fill_lasts_days?: number | null;
  /** what is most likely wrong, null when nothing is */
  diagnosis?: Diagnosis | null;
}

export interface Diagnosis {
  cause: "wet_cold" | "wet" | "not_arrived" | "repels" | "thirst" | "cold" | "hot" | "dries_fast" | "dark" | "photo";
  look_again_at: string;
  photo: { taken_at: string; summary: string; step: string | null } | null;
}

export interface FloorPlan {
  width_m: number;
  depth_m: number;
  outline: [number, number][];
  features: { kind: "window" | "door" | "heater"; x1: number; y1: number; x2: number; y2: number }[];
  /** w × h is the footprint; height_m how tall it is (shelves, cupboards), optional. */
  furniture: { label: string; x: number; y: number; w: number; h: number; height_m?: number | null }[];
  source: "ai" | "manual" | "scan";
  generated_at?: string;
}

export interface RoomSummary {
  id: string | null;
  name: string;
  climate: {
    temperature: number | null;
    humidity: number | null;
    target: { min: number; max: number };
    status: "ok" | "too_dry" | "too_humid" | "no_data";
    ts: string | null;
  } | null;
  floor_plan: FloorPlan | null;
  plants: PlantSummary[];
}

export interface Summary {
  generated_at: string;
  /** shared watering days (ISO weekdays), the next one and who gets water then; null = off */
  routine: { weekdays: number[]; next_day: string | null; plants: { id: string; name: string; ml: number | null }[] } | null;
  attention: number;
  /** climate alerts per room; missing from older backends */
  alerts?: { kind: "humidity" | "temperature"; direction: "low" | "high"; severity: "warning" | "critical"; room: string; value: number; message: string }[];
  rooms: RoomSummary[];
}

export interface HourPoint {
  hour: string;
  moisture: number | null;
  temperature: number | null;
  light: number | null;
  conductivity: number | null;
}

export interface Species {
  id: string;
  scientific_name: string;
  common_name_de: string;
  aliases: string[];
  moisture_min: number;
  moisture_max: number;
  light_min_lux: number | null;
  light_max_lux: number | null;
  temp_min_c: number | null;
  temp_max_c: number | null;
  humidity_min: number | null;
  humidity_max: number | null;
  conductivity_min: number | null;
  conductivity_max: number | null;
  winter_rest: boolean;
  winter_moisture_min: number | null;
  fertilize_every_days: number | null;
  soil_type: string;
  toxic_to_pets: boolean | null;
  care_notes: string | null;
  image_url: string | null;
  image_author: string | null;
  image_license: string | null;
  image_source_url: string | null;
  image_checked_at: string | null;
  source: "curated" | "ai" | "manual";
}

export type Box = { x: number; y: number; w: number; h: number };

/** A plant spotted on room photos that is not set up yet. */
export interface Candidate {
  id: string;
  description: string | null;
  species_guess: string | null;
  species_id: string | null;
  /** German name of the matched species, else the guess. */
  label: string;
  confidence: "high" | "medium" | "low";
  map_x: number | null;
  map_y: number | null;
  map_height_m: number | null;
  box: Box | null;
  photo_url: string | null;
  closeup_url: string | null;
}

export interface CandidateSuggestion {
  description: string;
  species_guess: string;
  common_name_de: string;
  species_id: string | null;
  confidence: "high" | "medium" | "low";
  map_x: number;
  map_y: number;
  height_m: number;
  photo_path: string;
  box: Box;
}
