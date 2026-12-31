// Watering logic: learning from waterings, drying-rate forecast, status, hints and photo requests.
// Pure functions without Deno/Supabase imports, so they run under `node --test` too.
// All timestamps are epoch milliseconds (UTC).

export type SoilType = "universal" | "cactus" | "orchid" | "herb" | "peat_free" | "other";
export type Season = "winter" | "spring" | "summer" | "autumn";
export type Status = "ok" | "water_soon" | "water_now" | "no_data";
export type LearningSource = "learned" | "previous_pot" | "pot_size" | "none";
export type PhotoReason = "repot" | "anomaly" | "season" | "scheduled";

export interface HourPoint {
  hour: number;
  moisture: number | null;
}

export interface Watering {
  ts: number;
  /** null: watered, amount unknown (confirmed detection) */
  amount_ml: number | null;
  during_vacation: boolean;
  /** water ran out of the bottom: amount not trustworthy, but the pot was full */
  runoff?: boolean;
}

export interface Pot {
  started_at: number;
  volume_l: number | null;
  soil_type: SoilType;
}

export interface PotPeriod {
  pot: Pot;
  series: HourPoint[];
  waterings: Watering[];
}

export interface PlantInput {
  moisture_min: number;
  moisture_max: number;
  photo_interval_days: number;
  current: PotPeriod;
  previous: PotPeriod | null;
  latest_moisture: { value: number; ts: number } | null;
  last_photo_at: number | null;
  /** detected rises the user has rejected ("that was no watering") */
  dismissed?: number[];
  now: number;
}

export interface Hint {
  code: string;
  severity: "info" | "warning";
  message: string;
  /** Values in the message, so the web app can word it in another language. */
  params?: Record<string, number>;
}

export interface Rise {
  ts: number; // first hour of the rise
  before: number;
  peak: number;
}

export interface Learning {
  ml_per_point: number | null;
  dry_rate_per_day: number | null;
  source: LearningSource;
  samples: number;
  confidence: "estimate" | "low" | "medium" | "high";
  pot_since: number;
  /** upper limit for one watering (ml), null without pot size or logged amounts */
  max_ml: number | null;
  /** moisture at which water ran out of the bottom (pot full), null if never logged */
  saturation: number | null;
}

export interface PlantSummary {
  moisture: number | null;
  status: Status;
  recommended_ml: number | null;
  next_watering_at: number | null;
  learning: Learning;
  pending_waterings: Rise[];
  hints: Hint[];
  photo_request: { reason: PhotoReason; message: string } | null;
  /** a watering was logged within the last 24 hours: nothing to water, whatever the sensor says */
  resting: boolean;
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

// A rise of at least this many points within RISE_WINDOW counts as a watering.
const RISE_MIN_POINTS = 8;
const RISE_WINDOW = 3 * HOUR;
const PEAK_WINDOW = 6 * HOUR;
// After watering, water redistributes in the pot; skip this before measuring the drying rate.
const SETTLE_TIME = 12 * HOUR;
const MIN_SEGMENT = 24 * HOUR;
const MATCH_WINDOW = 3 * HOUR;
const STALE_AFTER = 3 * HOUR;
// After a logged watering the sensor needs a while to show the rise; until then the plant counts as watered.
const JUST_WATERED = 2 * HOUR;
/** After a logged watering never ask again for this long: a sensor that lags or sits badly must not
 *  make the user water twice. */
export const REST_AFTER_WATERING = 24 * HOUR;
/** A watering that raised the moisture by less than this share of the expected points did not reach
 *  the sensor (ran past dry soil, loose sensor): it says nothing about the amount the plant needs. */
const WEAK_RISE_SHARE = 0.4;
/** Only judged when the amount should give at least this many points: a sip says nothing either way. */
const MIN_EXPECTED_RISE = 8;
/** This many weak rises in a row that agree with each other are the truth: the pot size was wrong. */
const WEAK_ROW = 3;
const WEAK_ROW_SPREAD = 1.4;
const RECENCY_HALF_LIFE_DAYS = 60;
const OTHER_SEASON_WEIGHT = 0.3;

// Share of the pot volume that holds water between "dry" and "full" (formula start value).
const SOIL_FACTOR: Record<SoilType, number> = {
  universal: 0.4,
  herb: 0.4,
  peat_free: 0.35,
  other: 0.35,
  cactus: 0.25,
  orchid: 0.2,
};

export function seasonOf(ts: number): Season {
  const month = new Date(ts).getUTCMonth(); // 0 = January
  if (month === 11 || month <= 1) return "winter";
  if (month <= 4) return "spring";
  if (month <= 7) return "summer";
  return "autumn";
}

function points(series: HourPoint[]): { hour: number; m: number }[] {
  return series.filter((p) => p.moisture !== null).map((p) => ({ hour: p.hour, m: p.moisture as number }));
}

function sampleWeight(ts: number, now: number): number {
  const ageDays = (now - ts) / DAY;
  const recency = Math.pow(0.5, ageDays / RECENCY_HALF_LIFE_DAYS);
  return recency * (seasonOf(ts) === seasonOf(now) ? 1 : OTHER_SEASON_WEIGHT);
}

function weightedMedian(samples: { value: number; weight: number }[]): number | null {
  if (samples.length === 0) return null;
  const sorted = [...samples].sort((a, b) => a.value - b.value);
  const total = sorted.reduce((s, x) => s + x.weight, 0);
  let acc = 0;
  for (const s of sorted) {
    acc += s.weight;
    if (acc >= total / 2) return s.value;
  }
  return sorted[sorted.length - 1].value;
}

/**
 * Weighted lower quartile: with several samples the app leans towards the smaller ml-per-point
 * values. Too little water is an honest measurement (all of it went into the soil); too much
 * runs out of the bottom unnoticed and makes the learned value too high.
 */
function weightedLowerQuartile(samples: { value: number; weight: number }[]): number | null {
  if (samples.length === 0) return null;
  const sorted = [...samples].sort((a, b) => a.value - b.value);
  const total = sorted.reduce((s, x) => s + x.weight, 0);
  let acc = 0;
  for (const s of sorted) {
    acc += s.weight;
    if (acc >= total / 4) return s.value;
  }
  return sorted[sorted.length - 1].value;
}

/** Finds sudden moisture jumps, i.e. waterings (logged or not). */
export function detectRises(series: HourPoint[]): Rise[] {
  const pts = points(series);
  const rises: Rise[] = [];
  let i = 0;
  while (i < pts.length - 1) {
    const base = pts[i];
    let j = i + 1;
    let top = i;
    while (j < pts.length && pts[j].hour - base.hour <= RISE_WINDOW) {
      if (pts[j].m > pts[top].m) top = j;
      j++;
    }
    if (pts[top].m - base.m >= RISE_MIN_POINTS) {
      // The rise starts after the lowest point before the top (base may be hours earlier).
      let low = i;
      for (let k = i; k < top; k++) if (pts[k].m <= pts[low].m) low = k;
      let peak = top;
      for (let k = top; k < pts.length && pts[k].hour - pts[low].hour <= PEAK_WINDOW; k++) {
        if (pts[k].m > pts[peak].m) peak = k;
      }
      rises.push({ ts: pts[low + 1].hour, before: pts[low].m, peak: pts[peak].m });
      i = peak + 1;
    } else {
      i++;
    }
  }
  return rises;
}

/** Moisture before and peak after a logged watering, from the hourly series. */
export function measureWatering(series: HourPoint[], ts: number): { before: number; peak: number } | null {
  const pts = points(series);
  // An hourly value averages the whole hour: the hour the watering falls in already contains
  // readings after it, so "before" has to be an hour that ended before the watering.
  const before = [...pts].reverse().find((p) => p.hour + HOUR <= ts && ts - p.hour <= MATCH_WINDOW + HOUR);
  const after = pts.filter((p) => p.hour >= ts - HOUR && p.hour <= ts + PEAK_WINDOW);
  if (!before || after.length === 0) return null;
  return { before: before.m, peak: Math.max(...after.map((p) => p.m)) };
}

/** Did far less arrive at the sensor than the amount should give? `reference`: expected ml per point. */
function weakRise(amount_ml: number | null, rise: number, reference: number | null): boolean {
  if (amount_ml === null || reference === null) return false;
  const expected = amount_ml / reference;
  return expected >= MIN_EXPECTED_RISE && rise < WEAK_RISE_SHARE * expected;
}

/**
 * The ml per point to judge rises by, or null when there is none. The pot size is often a guess: when
 * the latest rises are all weak but agree (same ml per point), the guess is wrong, not the sensor.
 */
function trustedReference(period: PotPeriod, reference: number | null): number | null {
  if (reference === null) return null;
  const latest = period.waterings
    .filter((w) => !w.during_vacation && !w.runoff && w.amount_ml !== null && w.amount_ml / reference >= MIN_EXPECTED_RISE)
    .sort((a, b) => b.ts - a.ts)
    .map((w) => ({ ml: w.amount_ml!, m: measureWatering(period.series, w.ts) }))
    .filter((x): x is { ml: number; m: { before: number; peak: number } } => x.m !== null)
    .slice(0, WEAK_ROW)
    .map((x) => ({ ml: x.ml, rise: x.m.peak - x.m.before }));
  if (latest.length < WEAK_ROW || !latest.every((x) => x.rise >= 3 && weakRise(x.ml, x.rise, reference))) return reference;
  const perPoint = latest.map((x) => x.ml / x.rise);
  return Math.max(...perPoint) / Math.min(...perPoint) <= WEAK_ROW_SPREAD ? null : reference;
}

/**
 * ml per moisture point from logged waterings, newest and same-season samples weighted higher.
 * With a reference (pot size or previous pot) waterings that barely reached the sensor are left out.
 */
export function learnMlPerPoint(period: PotPeriod, now: number, reference: number | null = null): { value: number | null; samples: number } {
  const samples: { value: number; weight: number }[] = [];
  for (const w of period.waterings) {
    if (w.during_vacation || w.runoff || w.amount_ml === null) continue;
    const m = measureWatering(period.series, w.ts);
    if (!m || m.peak - m.before < 3 || weakRise(w.amount_ml, m.peak - m.before, reference)) continue;
    samples.push({ value: w.amount_ml / (m.peak - m.before), weight: sampleWeight(w.ts, now) });
  }
  return { value: weightedLowerQuartile(samples), samples: samples.length };
}

/**
 * How full the pot can get: the lowest peak after a watering that ran out of the bottom. Not when
 * the soil was bone dry before (below the minimum): dried-out soil repels water and lets it run
 * straight through, so the pot was not full at all.
 */
export function saturationOf(period: PotPeriod, min: number): number | null {
  const peaks = period.waterings
    .filter((w) => w.runoff)
    .map((w) => measureWatering(period.series, w.ts))
    .filter((m): m is { before: number; peak: number } => m !== null && m.before >= min)
    .map((m) => m.peak);
  return peaks.length === 0 ? null : Math.min(...peaks);
}

/** Fill only three quarters of the way from min to max: rather water again a bit earlier. */
const FILL_SHARE = 0.75;
/** Stay this many points below the moisture at which water ran out. */
const SATURATION_MARGIN = 2;

/** Moisture a watering should reach: below the maximum and below the pot's saturation point. */
export function fillTarget(min: number, max: number, saturation: number | null): number {
  const top = saturation === null ? max : Math.min(max, saturation - SATURATION_MARGIN);
  return Math.max(min + 1, min + FILL_SHARE * (top - min));
}

/** Drying rate in points per day, from the stretches between waterings. */
export function learnDryRate(period: PotPeriod, now: number): number | null {
  const pts = points(period.series);
  const breaks = [
    ...detectRises(period.series).map((r) => r.ts),
    ...period.waterings.map((w) => w.ts),
  ].sort((a, b) => a - b);

  const samples: { value: number; weight: number }[] = [];
  const bounds = [pts[0]?.hour ?? 0, ...breaks, Infinity];
  for (let b = 0; b < bounds.length - 1; b++) {
    const start = b === 0 ? bounds[0] : bounds[b] + SETTLE_TIME;
    const seg = pts.filter((p) => p.hour >= start && p.hour < bounds[b + 1]);
    if (seg.length < 2 || seg[seg.length - 1].hour - seg[0].hour < MIN_SEGMENT) continue;

    // Least-squares slope in points per hour.
    const n = seg.length;
    const mx = seg.reduce((s, p) => s + p.hour, 0) / n;
    const my = seg.reduce((s, p) => s + p.m, 0) / n;
    let num = 0;
    let den = 0;
    for (const p of seg) {
      num += (p.hour - mx) * (p.m - my);
      den += (p.hour - mx) ** 2;
    }
    const perDay = (-num / den) * DAY;
    if (perDay < 0.2 || perDay > 40) continue; // flat or noise
    const duration = seg[n - 1].hour - seg[0].hour;
    samples.push({ value: perDay, weight: (duration / DAY) * sampleWeight(seg[n - 1].hour, now) });
  }
  return weightedMedian(samples);
}

/**
 * Pot volume in litres; without a measured volume it is estimated from the top diameter, for a
 * usual tapered pot about as high as it is wide (≈ 0.49 · d³).
 */
export function potVolumeL(volume_l: number | null, diameter_cm: number | null): number | null {
  if (volume_l !== null) return volume_l;
  if (diameter_cm === null || diameter_cm <= 0) return null;
  return Math.round(0.49 * diameter_cm ** 3 / 100) / 10;
}

function formulaMlPerPoint(pot: Pot): number | null {
  if (pot.volume_l === null) return null;
  return (pot.volume_l * 1000 * SOIL_FACTOR[pot.soil_type]) / 100;
}

/** Share of the pot volume the soil can hold as water; more just runs out of the bottom. */
const POT_WATER_SHARE = 0.3;
/** With few measured waterings, recommend at most this multiple of the largest logged amount. */
const FEW_SAMPLES_FACTOR = 1.5;
/** After water ran out of the bottom, recommend at most this share of that amount. */
const RUNOFF_FACTOR = 0.8;

/**
 * Upper limit for one watering. A single measurement must not be extrapolated far: 1 litre that
 * raised the moisture by 7 points does not mean 5 litres for 35 points (water drains away, the
 * sensor sits at one spot of a large pot). So: at most what the pot can hold, and while there are
 * few samples at most 1.5 × the largest amount watered in this pot.
 */
export function maxMl(period: PotPeriod, samples: number, min: number, reference: number | null = null, guessWasWrong = false): number | null {
  const limits: number[] = [];
  if (period.pot.volume_l !== null) limits.push(period.pot.volume_l * 1000 * POT_WATER_SHARE);
  // Runoff from bone-dry soil says nothing about how much the pot holds (the water ran through).
  const dry = (w: Watering) => {
    const m = measureWatering(period.series, w.ts);
    return m !== null && m.before < min;
  };
  const amounts = period.waterings.filter((w) => !w.during_vacation && (!w.runoff || dry(w)) && w.amount_ml !== null).map((w) => w.amount_ml!);
  // Also when the pot size turned out wrong: go up step by step, each watering confirms the next.
  if ((samples <= 2 || guessWasWrong) && amounts.length > 0) limits.push(Math.max(...amounts) * FEW_SAMPLES_FACTOR);
  const overflowed = period.waterings.filter((w) => w.runoff && w.amount_ml !== null && !dry(w)).map((w) => w.amount_ml!);
  if (overflowed.length > 0) limits.push(Math.min(...overflowed) * RUNOFF_FACTOR);
  // The latest measured watering barely reached the sensor: never suggest more than that amount.
  const measured = period.waterings
    .filter((w) => !w.during_vacation && w.amount_ml !== null)
    .sort((a, b) => b.ts - a.ts)
    .map((w) => ({ w, m: measureWatering(period.series, w.ts) }))
    .find((x) => x.m !== null);
  if (measured && weakRise(measured.w.amount_ml, measured.m!.peak - measured.m!.before, reference)) limits.push(measured.w.amount_ml!);
  return limits.length === 0 ? null : roundTo10(Math.min(...limits));
}

function confidenceOf(samples: number): Learning["confidence"] {
  if (samples === 0) return "estimate";
  if (samples <= 2) return "low";
  if (samples <= 5) return "medium";
  return "high";
}

/**
 * Combines what was learned in the current pot with a prior: the previous pot's learned values
 * scaled to the new pot, or else the pot-size formula. The prior counts like one watering, so
 * real data takes over quickly (1 watering: 50/50, 3 waterings: 75 % learned).
 */
export function learn(input: PlantInput): Learning {
  return learnWithPrior(input).learning;
}

function learnWithPrior(input: PlantInput): { learning: Learning; reference: number | null } {
  const { current, previous, now } = input;
  const ownRate = learnDryRate(current, now);

  let prior: number | null = null;
  let priorRate: number | null = null;
  let priorSource: LearningSource = "none";
  if (previous && previous.pot.volume_l && current.pot.volume_l) {
    const prev = learnMlPerPoint(previous, now);
    const volumeRatio = current.pot.volume_l / previous.pot.volume_l;
    const soilRatio = SOIL_FACTOR[current.pot.soil_type] / SOIL_FACTOR[previous.pot.soil_type];
    if (prev.value !== null) {
      prior = prev.value * volumeRatio * soilRatio;
      priorSource = "previous_pot";
    }
    const prevRate = learnDryRate(previous, now);
    // Larger pots dry slower, but less than proportionally (evaporation happens at the surface).
    if (prevRate !== null) priorRate = prevRate / Math.sqrt(volumeRatio);
  }
  if (prior === null) {
    prior = formulaMlPerPoint(current.pot);
    if (prior !== null) priorSource = "pot_size";
  }
  const reference = trustedReference(current, prior);
  const own = learnMlPerPoint(current, now, reference);

  let ml: number | null;
  let source: LearningSource;
  if (own.value !== null && prior !== null) {
    ml = (own.value * own.samples + prior) / (own.samples + 1);
    source = "learned";
  } else if (own.value !== null) {
    ml = own.value;
    source = "learned";
  } else {
    ml = prior;
    source = priorSource;
  }

  const rate = ownRate ?? priorRate;
  const learning: Learning = {
    ml_per_point: ml === null ? null : Math.round(ml * 10) / 10,
    dry_rate_per_day: rate === null ? null : Math.round(rate * 10) / 10,
    source,
    samples: own.samples,
    confidence: confidenceOf(own.samples),
    pot_since: current.pot.started_at,
    max_ml: maxMl(current, own.samples, input.moisture_min, reference, prior !== null && reference === null),
    saturation: saturationOf(current, input.moisture_min),
  };
  return { learning, reference };
}

function roundTo10(ml: number): number {
  return Math.max(10, Math.round(ml / 10) * 10);
}

export function summarize(input: PlantInput): PlantSummary {
  const { current, now, moisture_min: min, moisture_max: max } = input;
  const { learning, reference } = learnWithPrior(input);
  const hints: Hint[] = [];

  const latest = input.latest_moisture;
  const moisture = latest && now - latest.ts <= STALE_AFTER ? latest.value : null;

  let status: Status = "no_data";
  let nextAt: number | null = null;
  let recommended: number | null = null;
  if (moisture !== null) {
    if (learning.dry_rate_per_day && moisture > min) {
      nextAt = now + ((moisture - min) / learning.dry_rate_per_day) * DAY;
    }
    if (moisture <= min) status = "water_now";
    else if (nextAt !== null && nextAt - now <= 2 * DAY) status = "water_soon";
    else status = "ok";

    const target = fillTarget(min, max, learning.saturation);
    if (status !== "ok" && learning.ml_per_point !== null && moisture < target) {
      recommended = Math.min(roundTo10((target - moisture) * learning.ml_per_point), learning.max_ml ?? Infinity);
    }
  }

  const last = current.waterings.filter((w) => w.ts <= now).reduce<Watering | null>((a, w) => (a && a.ts > w.ts ? a : w), null);
  const since = last ? now - last.ts : Infinity;
  const resting = since < REST_AFTER_WATERING;
  const silenced = resting && (status === "water_now" || status === "water_soon");
  if (silenced) {
    status = "ok";
    recommended = null;
    nextAt = null;
  }
  if (silenced || since <= JUST_WATERED) {
    hints.push({
      code: "just_watered",
      severity: "info",
      message: "Gegossen – jetzt nicht noch einmal gießen. Der Sensor zeigt den Anstieg manchmal erst nach Stunden.",
    });
  }

  // The last watering barely showed at the sensor: ask to feel the soil, and give no amount to water again.
  // Stays until the next watering while the plant is due; otherwise it is old news after three days.
  const due = status === "water_now" || status === "water_soon";
  const roseLater = last !== null && detectRises(current.series).some((r) => r.ts > last.ts + MATCH_WINDOW);
  if (last && since >= PEAK_WINDOW && (due || since <= 3 * DAY) && !roseLater) {
    const m = measureWatering(current.series, last.ts);
    const rise = m ? m.peak - m.before : 0;
    // a sip cannot raise the moisture much; without an amount or a pot size only "no rise at all" counts
    const judged = last.amount_ml === null || reference === null || last.amount_ml / reference >= MIN_EXPECTED_RISE;
    if (m && judged && (rise < 3 || weakRise(last.amount_ml, rise, reference)) && m.peak < fillTarget(min, max, learning.saturation)) {
      recommended = null;
      hints.push({
        code: "no_recovery",
        severity: "warning",
        message: "Feuchte ist nach dem Gießen kaum gestiegen – erst mit dem Finger prüfen, ob die Erde feucht ist, und ob der Sensor fest steckt. Nur gießen, wenn sie sich trocken anfühlt.",
      });
    }
  }

  // Ran out of the bottom although the soil was dry: it repels water, soaking from below helps.
  // Only the last watering counts: once she was soaked, it is dealt with.
  const dryRunoff = last !== null && !!last.runoff && now - last.ts <= 14 * DAY && (() => {
    const m = measureWatering(current.series, last.ts);
    return m !== null && m.before < min;
  })();
  if (dryRunoff) {
    hints.push({
      code: "dry_soil_runoff",
      severity: "info",
      message: "Die Erde war so trocken, dass sie das Wasser kaum aufgenommen hat – von unten wässern: Topf 15–20 Minuten in eine Schüssel Wasser stellen, dann abtropfen lassen.",
    });
  }

  // Waterings seen in the data but not logged (last 7 days): the user should confirm the amount.
  const pending = detectRises(current.series).filter(
    (r) =>
      now - r.ts <= 7 * DAY &&
      !current.waterings.some((w) => Math.abs(w.ts - r.ts) <= MATCH_WINDOW) &&
      !input.dismissed?.some((ts) => Math.abs(ts - r.ts) <= MATCH_WINDOW),
  );
  if (pending.length > 0) {
    hints.push({
      code: "confirm_watering",
      severity: "info",
      message: `Gießen erkannt – bitte Menge eintragen, damit die App daraus lernt.`,
    });
  }

  if (now - current.pot.started_at <= 21 * DAY) {
    hints.push({
      code: "relearning",
      severity: "info",
      message: "Neuer Topf – die Empfehlungen werden in den nächsten Gießvorgängen neu gelernt.",
    });
  }

  const pts = points(current.series);
  const last3Days = pts.filter((p) => p.hour >= now - 3 * DAY);
  if (last3Days.length >= 48 && last3Days.every((p) => p.m > max)) {
    hints.push({
      code: "stays_wet",
      severity: "warning",
      message: "Erde ist seit mindestens 3 Tagen zu nass – nicht gießen, bis sie abgetrocknet ist. Steht Wasser im Übertopf, ausleeren.",
    });
  }

  if (learning.dry_rate_per_day && (max - min) / learning.dry_rate_per_day < 2) {
    hints.push({
      code: "dries_fast",
      severity: "warning",
      message: "Trocknet in unter 2 Tagen aus – größerer Topf oder wasserspeichernde Erde könnte helfen.",
    });
  }

  return {
    moisture,
    status,
    recommended_ml: recommended,
    next_watering_at: nextAt === null ? null : Math.round(nextAt),
    learning,
    pending_waterings: pending,
    hints,
    photo_request: photoRequest(input, hints),
    resting,
  };
}

const ANOMALY_CODES = new Set(["stays_wet", "dries_fast", "no_recovery"]);

const ANOMALY_PHOTO_GAP_DAYS = 14;

export function photoRequest(input: PlantInput, hints: Hint[]): PlantSummary["photo_request"] {
  const { now, last_photo_at: last } = input;
  const potStart = input.current.pot.started_at;
  const since = (ts: number) => last !== null && last >= ts;

  if (now - potStart <= 14 * DAY && !since(potStart)) {
    return { reason: "repot", message: "Neu umgetopft – mach ein Foto als Ausgangspunkt." };
  }
  // Fewer requests: an anomaly asks again only after two weeks without a photo, and there is no
  // extra request at the start of a season – the regular interval (default 30 days) covers it.
  if (hints.some((h) => ANOMALY_CODES.has(h.code)) && !since(now - ANOMALY_PHOTO_GAP_DAYS * DAY)) {
    return { reason: "anomaly", message: "Die Messwerte sind auffällig – ein Foto hilft, die Ursache zu finden." };
  }
  if (!since(now - input.photo_interval_days * DAY)) {
    return { reason: "scheduled", message: "Zeit für ein neues Foto fürs Pflanzentagebuch." };
  }
  return null;
}
