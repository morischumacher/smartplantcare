import { kindOf, type Kind } from "./today.ts";
import type { FloorPlan, PlantSummary, RoomSummary } from "./types.ts";

// What "Home" says about a room: where each plant's picture and name go on the plan, and the one
// piece of advice. Pure logic.

type Pos = { x: number; y: number };

export const PAD = 0.12; // metres of margin around the room, enough for its walls

// ---------- Pins

/** The narrowest map (px, 320 px phone); on wider ones the same shares leave more room, never less. */
const NARROW = 280;
const PIN_W = 84;
const PIC = 44;
const LINE = 16;
const LINE_CHARS = 13;
/** Further from the true spot than this (px on the narrowest map) the picture would mislead. */
const MAX_SHIFT = 60;
const MARK = 26;

/** Rough width in average letters. */
const textWidth = (s: string) => [...s].reduce((n, c) => n + (/[MWmw]/.test(c) ? 1.6 : /\p{Lu}/u.test(c) ? 1.25 : 1), 0);

export interface Pin {
  id: string;
  /** centre of picture or number, share of the map in % */
  left: number;
  top: number;
}

type Box = { id: string; x: number; y: number; w: number; h: number; ox: number; oy: number };

const overlap = (a: Box, b: Box) => ({
  x: Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x),
  y: Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y),
});

/** Pushes boxes apart until none covers another; false when they do not fit. */
function separate(boxes: Box[], w: number, h: number): boolean {
  const clamp = (b: Box) => {
    b.x = Math.max(0, Math.min(w - b.w, b.x));
    b.y = Math.max(0, Math.min(h - b.h, b.y));
  };
  boxes.forEach(clamp);
  for (let round = 0; round < 200; round++) {
    let moved = false;
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const [a, b] = [boxes[i], boxes[j]];
        const o = overlap(a, b);
        if (o.x <= 0.5 || o.y <= 0.5) continue;
        moved = true;
        const axis = o.x <= o.y ? "x" : "y";
        const first = a[axis] === b[axis] ? true : a[axis] < b[axis];
        const step = o[axis] / 2 + 0.3;
        a[axis] += first ? -step : step;
        b[axis] += first ? step : -step;
        clamp(a);
        clamp(b);
      }
    }
    if (!moved) return true;
  }
  return false;
}

/**
 * Pictures with names when they fit without covering each other, else numbers in the plan and the
 * names in a list below. `lines`: rows of text under the picture.
 */
export function layoutPins(plan: Pick<FloorPlan, "width_m" | "depth_m">, plants: { id: string; pos: Pos; name: string; state: boolean }[]): { named: boolean; pins: Pin[] } {
  const scale = NARROW / (plan.width_m + 2 * PAD);
  const [w, h] = [NARROW, (plan.depth_m + 2 * PAD) * scale];
  const at = (p: Pos) => ({ x: (p.x + PAD) * scale, y: (p.y + PAD) * scale });
  // top row first, so plants pushed apart keep their order
  const list = [...plants].sort((a, b) => a.pos.y - b.pos.y || a.pos.x - b.pos.x || a.id.localeCompare(b.id));
  const build = (bw: number, pic: number, text: (p: (typeof list)[number]) => number): Box[] =>
    list.map((p) => {
      const c = at(p.pos);
      return { id: p.id, x: c.x - bw / 2, y: c.y - pic / 2, w: bw, h: pic + text(p), ox: c.x, oy: c.y };
    });
  const pins = (boxes: Box[], pic: number): Pin[] => boxes.map((b) => ({ id: b.id, left: ((b.x + b.w / 2) / w) * 100, top: ((b.y + pic / 2) / h) * 100 }));

  const named = build(PIN_W, PIC, (p) => LINE * ((textWidth(p.name) > LINE_CHARS ? 2 : 1) + (p.state ? 1 : 0)) + 4);
  const fits = separate(named, w, h) && named.every((b) => Math.hypot(b.x + b.w / 2 - b.ox, b.y + PIC / 2 - b.oy) <= MAX_SHIFT);
  if (fits) return { named: true, pins: pins(named, PIC) };
  const marks = build(MARK, MARK, () => 0);
  separate(marks, w, h);
  // numbered as one reads: rows from the top, each from the left
  const row = (b: Box) => Math.round(b.y / MARK);
  marks.sort((a, b) => row(a) - row(b) || a.x - b.x);
  return { named: false, pins: pins(marks, MARK) };
}

/** The word next to a plant's name; null when there is nothing to say. */
export type Word = Extract<Kind, "water" | "wet" | "silent" | "check">;
export function wordOf(p: PlantSummary): Word | null {
  const k = kindOf(p);
  return k === "water" || k === "wet" || k === "silent" || k === "check" ? k : null;
}

// ---------- A brighter spot

function distToSegment(p: Pos, f: { x1: number; y1: number; x2: number; y2: number }) {
  const [dx, dy] = [f.x2 - f.x1, f.y2 - f.y1];
  const t = Math.max(0, Math.min(1, ((p.x - f.x1) * dx + (p.y - f.y1) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - f.x1 - t * dx, p.y - f.y1 - t * dy);
}

function inside(p: Pos, outline: [number, number][]) {
  let hit = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [xi, yi] = outline[i];
    const [xj, yj] = outline[j];
    if (yi > p.y !== yj > p.y && p.x < ((xj - xi) * (p.y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

const nearest = (p: Pos, plan: FloorPlan, kind: FloorPlan["features"][number]["kind"]) =>
  Math.min(Infinity, ...plan.features.filter((f) => f.kind === kind).map((f) => distToSegment(p, f)));

/** This close to a window counts as "at the window". */
const AT_WINDOW = 1.3;

/** Can one carry it there in a straight line, or is a wall in between? */
function inSight(a: Pos, b: Pos, outline: [number, number][]) {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.05);
  // the plant itself may stand right at a wall, so the first steps do not count
  for (let i = 4; i < n; i++) if (!inside({ x: a.x + ((b.x - a.x) * i) / n, y: a.y + ((b.y - a.y) * i) / n }, outline)) return false;
  return true;
}

/**
 * The free spot near a window that is closest to the plant: never at a heater, a door, on furniture
 * or on another plant. null when there is none or the plant already stands at the window, "hidden" when
 * it lies around a corner.
 */
export function brighterSpot(from: Pos, others: Pos[], plan: FloorPlan): Pos | "hidden" | null {
  const now = nearest(from, plan, "window");
  if (now === Infinity || now <= AT_WINDOW) return null;
  const outline: [number, number][] = plan.outline.length >= 3 ? plan.outline : [[0, 0], [plan.width_m, 0], [plan.width_m, plan.depth_m], [0, plan.depth_m]];
  let best: Pos | null = null;
  let hidden = false;
  for (let x = 0.25; x < plan.width_m; x += 0.25) {
    for (let y = 0.25; y < plan.depth_m; y += 0.25) {
      const p = { x, y };
      const far = (min: number) => (o: Pos) => Math.hypot(o.x - x, o.y - y) >= min;
      if (
        nearest(p, plan, "window") > AT_WINDOW ||
        now - nearest(p, plan, "window") < 0.5 ||
        nearest(p, plan, "heater") < 0.6 ||
        nearest(p, plan, "door") < 0.9 ||
        !inside(p, outline) ||
        plan.furniture.some((f) => x > f.x - 0.1 && x < f.x + f.w + 0.1 && y > f.y - 0.1 && y < f.y + f.h + 0.1) ||
        !others.every(far(0.6))
      ) continue;
      if (!inSight(from, p, outline)) {
        hidden = true;
        continue;
      }
      if (!best || Math.hypot(x - from.x, y - from.y) < Math.hypot(best.x - from.x, best.y - from.y)) best = p;
    }
  }
  return best ?? (hidden ? "hidden" : null);
}

// ---------- One piece of advice per room

export type Advice =
  | { kind: "cold"; plants: string[]; limit: number; better: { room: string; temperature: number } | null }
  | { kind: "hot"; plants: string[]; limit: number }
  /** where: the arrow's end; "window" = no plan to point on; "lamp" = no better spot here */
  | { kind: "dark"; id: string; plant: string; where: Pos | "window" | "lamp"; heater: boolean };

/** No room to send a plant to, whatever its own limit says. */
const HOT_ROOM = 28;

const has = (p: PlantSummary, codes: string[]) => p.hints.find((h) => codes.includes(h.code));

export function roomAdvice(room: RoomSummary, rooms: RoomSummary[]): Advice | null {
  const cold = room.plants.filter((p) => has(p, ["too_cold", "room_cold"]));
  if (cold.length > 0) {
    const limit = Math.max(...cold.map((p) => has(p, ["too_cold", "room_cold"])!.params?.limit ?? 0));
    // the mildest room that is warm enough with a degree to spare, never one that is too hot itself
    const better = rooms
      .filter((r) => r.id !== room.id && r.climate?.temperature != null && r.climate.temperature >= limit + 1 && r.climate.temperature <= HOT_ROOM && !r.plants.some((p) => has(p, ["too_hot", "room_hot"])))
      .sort((a, b) => a.climate!.temperature! - b.climate!.temperature!)[0];
    return { kind: "cold", plants: cold.map((p) => p.name), limit, better: better ? { room: better.name, temperature: better.climate!.temperature! } : null };
  }
  const hot = room.plants.filter((p) => has(p, ["too_hot", "room_hot"]));
  if (hot.length > 0) return { kind: "hot", plants: hot.map((p) => p.name), limit: Math.min(...hot.map((p) => has(p, ["too_hot", "room_hot"])!.params?.limit ?? 99)) };

  // the darkest one first: moving one plant is a task, moving five is a project
  const lack = (p: PlantSummary) => {
    const h = has(p, ["too_dark"])!.params;
    return h?.min ? h.peak / h.min : 1;
  };
  const dark = room.plants.filter((p) => has(p, ["too_dark"])).sort((a, b) => lack(a) - lack(b))[0];
  if (!dark) return null;
  const plan = room.floor_plan;
  const base = { kind: "dark" as const, id: dark.id, plant: dark.name, heater: plan?.features.some((f) => f.kind === "heater") ?? true };
  if (!plan || !dark.map || !plan.features.some((f) => f.kind === "window")) return { ...base, where: "window" };
  const others = room.plants.filter((p) => p.id !== dark.id && p.map).map((p) => p.map!);
  const spot = brighterSpot(dark.map, others, plan);
  return { ...base, where: spot === "hidden" ? "window" : (spot ?? "lamp") };
}
