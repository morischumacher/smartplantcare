"use client";

import { useId, useRef, useState } from "react";
import { StatusPill } from "@/components/ui";
import { STATUS, lightCategory, num } from "@/lib/format";
import { plantTodos } from "@/lib/todos";
import { displayStatus } from "@/lib/plant-state";
import type { FloorPlan, PlantSummary, DisplayStatus } from "@/lib/types";
import { LightLabel, StatusLabel } from "@/components/labels";
import { useLocale, useMessages } from "@/lib/i18n/client";
import { fmt, type Locale } from "@/lib/i18n/locale";
import type { Messages } from "@/lib/i18n/messages";

// Abstract top-down room map (robot-vacuum style): walls, windows, doors, heaters, furniture
// and plants as status-coloured pins with a light halo. Hover/tap a pin for details and to-dos.
// In edit mode, plants and furniture can be dragged and elements selected for removal.

type Pos = { x: number; y: number };
type PlantPos = Pos & { h?: number | null };
export type Selection = { kind: "feature" | "furniture"; index: number } | { kind: "plant"; id: string } | null;

const PAD = 0.45; // metres of margin around the room
const STACK_M = 0.3; // pins closer than this share a spot (e.g. shelves of one cupboard)
const STACK_GAP = 0.42;

/** Resistance past a wall: the further out, the less the pin follows (never more than `dim`). */
function rubberband(overshoot: number, dim: number, c = 0.55) {
  return (overshoot * dim * c) / (dim + c * Math.abs(overshoot));
}
function rubber(v: number, lo: number, hi: number) {
  if (v < lo) return lo - rubberband(lo - v, PAD);
  if (v > hi) return hi + rubberband(v - hi, PAD);
  return v;
}

/** Spreads pins that stand at the same spot (stacked on shelves) into a column, highest on top. */
function spread<T extends { pos: PlantPos }>(entries: T[]): (T & { shown: Pos })[] {
  const groups: T[][] = [];
  for (const e of entries) {
    const g = groups.find((g) => Math.hypot(g[0].pos.x - e.pos.x, g[0].pos.y - e.pos.y) < STACK_M);
    if (g) g.push(e);
    else groups.push([e]);
  }
  return groups.flatMap((g) =>
    [...g]
      .sort((a, b) => (b.pos.h ?? 0) - (a.pos.h ?? 0))
      .map((e, i) => ({ ...e, shown: { x: e.pos.x, y: e.pos.y + (i - (g.length - 1) / 2) * STACK_GAP } })),
  );
}

const heightLabel = (h: number | null | undefined, locale: Locale) => (h && h >= 0.05 ? `${num(h, 1, locale)} m` : null);

type Props = {
  plan: FloorPlan;
  plants: PlantSummary[];
  /** Detected plants not set up yet, drawn as dashed pins. */
  candidates?: { id: string; x: number; y: number; label: string }[];
  /** Overrides plant.map while editing. */
  positions?: Record<string, PlantPos | null>;
  editable?: boolean;
  compact?: boolean;
  selected?: Selection;
  /** Plant to point out, e.g. while its card is hovered: enlarged, labelled, the others dimmed. */
  highlight?: string | null;
  onMovePlant?: (id: string, pos: Pos) => void;
  onMoveFurniture?: (index: number, pos: Pos) => void;
  onSelect?: (s: Selection) => void;
};

const sub = (a: Pos, b: Pos) => ({ x: a.x - b.x, y: a.y - b.y });
const len = (v: Pos) => Math.hypot(v.x, v.y);

function distToSegment(p: Pos, a: Pos, b: Pos) {
  const ab = sub(b, a);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * ab.x + (p.y - a.y) * ab.y) / (ab.x ** 2 + ab.y ** 2 || 1)));
  return len(sub(p, { x: a.x + t * ab.x, y: a.y + t * ab.y }));
}

/** Unit normal of segment a→b that points towards the room's centre. */
function inwardNormal(a: Pos, b: Pos, centre: Pos): Pos {
  const d = sub(b, a);
  const l = len(d) || 1;
  const n = { x: -d.y / l, y: d.x / l };
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const toCentre = sub(centre, mid);
  return n.x * toCentre.x + n.y * toCentre.y >= 0 ? n : { x: -n.x, y: -n.y };
}

function nearby(pos: PlantPos, plan: FloorPlan, t: Messages["floorPlan"], locale: Locale) {
  const m = (v: number) => num(v, 1, locale);
  const notes: string[] = [];
  if (heightLabel(pos.h, locale)) notes.push(fmt(t.height, { h: heightLabel(pos.h, locale)! }));
  const nearest = (kind: string) =>
    Math.min(
      Infinity,
      ...plan.features.filter((f) => f.kind === kind).map((f) => distToSegment(pos, { x: f.x1, y: f.y1 }, { x: f.x2, y: f.y2 })),
    );
  const heater = nearest("heater");
  const window = nearest("window");
  const door = nearest("door");
  if (heater < 1) notes.push(fmt(t.heater, { m: m(heater) }));
  if (window < 0.8) notes.push(fmt(t.atWindow, { m: m(window) }));
  else if (window < 2) notes.push(fmt(t.fromWindow, { m: m(window) }));
  else if (window !== Infinity) notes.push(fmt(t.farWindow, { m: m(window) }));
  if (door < 1) notes.push(t.door);
  return notes;
}

/** Floor, furniture, walls, windows, heaters and doors, in metres: for an <svg> of this file or of room-plan.tsx. */
export function PlanDrawing({ plan, editable = false, selected = null, onSelect, onFurnitureDown }: {
  plan: FloorPlan;
  editable?: boolean;
  selected?: Selection;
  onSelect?: (s: Selection) => void;
  onFurnitureDown?: (e: React.PointerEvent, index: number, at: Pos) => void;
}) {
  const uid = useId().replace(/:/g, "");
  const [w, d] = [plan.width_m, plan.depth_m];
  const outline = plan.outline.length >= 3 ? plan.outline : [[0, 0], [w, 0], [w, d], [0, d]];
  const centre = { x: w / 2, y: d / 2 };
  return (
    <>
      <defs>
        <pattern id={`grid-${uid}`} width="0.5" height="0.5" patternUnits="userSpaceOnUse">
          <path d="M 0.5 0 L 0 0 0 0.5" fill="none" className="stroke-ink/[0.06]" strokeWidth="0.01" />
        </pattern>
      </defs>

      {/* floor and walls */}
      <polygon points={outline.map((p) => p.join(",")).join(" ")} className="fill-band" />
      <polygon points={outline.map((p) => p.join(",")).join(" ")} fill={`url(#grid-${uid})`} />

      {/* furniture */}
      {plan.furniture.map((f, i) => {
        const isSel = selected?.kind === "furniture" && selected.index === i;
        return (
          <g
            key={`f${i}`}
            className={editable ? "cursor-move" : undefined}
            onPointerDown={onFurnitureDown && ((e) => onFurnitureDown(e, i, f))}
          >
            <rect
              x={f.x}
              y={f.y}
              width={f.w}
              height={f.h}
              rx={Math.min(0.1, f.w / 4, f.h / 4)}
              className={`fill-rule ${isSel ? "stroke-ink" : "stroke-control"}`}
              strokeWidth={isSel ? 0.05 : 0.015}
            />
          </g>
        );
      })}

      <polygon
        points={outline.map((p) => p.join(",")).join(" ")}
        fill="none"
        className="stroke-ink"
        strokeWidth="0.1"
        strokeLinejoin="round"
      />

      {/* windows, doors, heaters */}
      {plan.features.map((f, i) => {
        const a = { x: f.x1, y: f.y1 };
        const b = { x: f.x2, y: f.y2 };
        const n = inwardNormal(a, b, centre);
        const isSel = selected?.kind === "feature" && selected.index === i;
        const select = editable
          ? (e: React.PointerEvent) => {
              e.stopPropagation();
              onSelect?.({ kind: "feature", index: i });
            }
          : undefined;
        const hl = isSel ? <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="stroke-ink" strokeWidth="0.3" strokeOpacity="0.4" strokeLinecap="round" /> : null;
        if (f.kind === "window") {
          return (
            <g key={`w${i}`} onPointerDown={select} className={editable ? "cursor-pointer" : undefined}>
              {hl}
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="stroke-ink-2" strokeWidth="0.16" />
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="stroke-band" strokeWidth="0.04" />
            </g>
          );
        }
        if (f.kind === "heater") {
          const o = 0.14;
          return (
            <g key={`h${i}`} onPointerDown={select} className={editable ? "cursor-pointer" : undefined}>
              {hl}
              <line
                x1={a.x + n.x * o}
                y1={a.y + n.y * o}
                x2={b.x + n.x * o}
                y2={b.y + n.y * o}
                className="stroke-ink-3"
                strokeWidth="0.12"
                strokeLinecap="round"
              />
              <line
                x1={a.x + n.x * o}
                y1={a.y + n.y * o}
                x2={b.x + n.x * o}
                y2={b.y + n.y * o}
                className="stroke-band"
                strokeWidth="0.12"
                strokeDasharray="0.02 0.06"
              />
            </g>
          );
        }
        // door: gap in the wall, leaf and swing arc
        const l = len(sub(b, a));
        const tip = { x: a.x + n.x * l, y: a.y + n.y * l };
        const ab = sub(b, a);
        const sweep = ab.x * n.y - ab.y * n.x > 0 ? 1 : 0;
        return (
          <g key={`d${i}`} onPointerDown={select} className={editable ? "cursor-pointer" : undefined}>
            {hl}
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="stroke-band" strokeWidth="0.12" />
            <path
              d={`M ${b.x} ${b.y} A ${l} ${l} 0 0 ${sweep} ${tip.x} ${tip.y}`}
              fill="none"
              className="stroke-ink-3"
              strokeWidth="0.02"
              strokeDasharray="0.05 0.04"
            />
            <line x1={a.x} y1={a.y} x2={tip.x} y2={tip.y} className="stroke-ink-2" strokeWidth="0.035" />
          </g>
        );
      })}
    </>
  );
}

export function FloorPlanMap({
  plan,
  plants,
  candidates = [],
  positions,
  editable = false,
  compact = false,
  selected = null,
  highlight = null,
  onMovePlant,
  onMoveFurniture,
  onSelect,
}: Props) {
  const t = useMessages().floorPlan;
  const locale = useLocale();
  const svgRef = useRef<SVGSVGElement>(null);
  const [active, setActive] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const drag = useRef<{ kind: "plant" | "furniture"; id: string; index: number; offset: Pos; last: Pos } | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);

  const w = plan.width_m;
  const d = plan.depth_m;
  const vb = { x: -PAD, y: -PAD, w: w + 2 * PAD, h: d + 2 * PAD };
  /** Text sits as HTML over the drawing: fixed size on every screen, and pushed inwards near the walls. */
  const at = (x: number, y: number) => ({ left: `${((x - vb.x) / vb.w) * 100}%`, top: `${((y - vb.y) / vb.h) * 100}%` });
  /** Centred under the pin, but never across an outer wall (cqw = width of the map). */
  const within = (x: number) => {
    const left = ((x - 0.1) / vb.w) * 100;
    const right = ((w - 0.1 - x) / vb.w) * 100;
    return { transform: `translateX(max(min(-50%, calc(${right}cqw - 100%)), ${-left}cqw))` };
  };

  const placed = spread(
    plants
      .map((p) => ({ plant: p, pos: positions && p.id in positions ? positions[p.id] : p.map }))
      .filter((e): e is { plant: PlantSummary; pos: PlantPos } => e.pos !== null && e.pos !== undefined),
  );

  // Neighbours on the same height: on a small map every second name moves one line down, so names never overlap.
  const lowered = new Set<string>();
  for (const e of [...placed].sort((a, b) => a.shown.x - b.shown.x)) {
    const clash = placed.some(
      (o) => o !== e && !lowered.has(o.plant.id) && o.shown.x <= e.shown.x && e.shown.x - o.shown.x < 1.7 && Math.abs(o.shown.y - e.shown.y) < 0.35,
    );
    if (clash) lowered.add(e.plant.id);
  }

  /** Another pin right below: the name goes above its own pin instead of covering that one. */
  const pinBelow = (p: Pos) =>
    [...placed.map((o) => o.shown), ...candidates].some((o) => o.y - p.y >= 0.35 && o.y - p.y < 0.8 && Math.abs(o.x - p.x) < 0.8);

  function toRoom(e: React.PointerEvent): Pos {
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM()!.inverse());
    return { x: p.x, y: p.y };
  }
  const clamp = (p: Pos) => ({
    x: Math.round(Math.min(w, Math.max(0, p.x)) * 100) / 100,
    y: Math.round(Math.min(d, Math.max(0, p.y)) * 100) / 100,
  });

  function startDrag(e: React.PointerEvent, kind: "plant" | "furniture", id: string, index: number, origin: Pos) {
    if (!editable) return;
    e.stopPropagation();
    (e.target as Element).setPointerCapture(e.pointerId);
    const p = toRoom(e);
    drag.current = { kind, id, index, offset: sub(p, origin), last: origin };
    if (kind === "plant") setDragging(id);
    if (kind === "furniture") onSelect?.({ kind: "furniture", index });
  }
  function moveDrag(e: React.PointerEvent) {
    const dr = drag.current;
    if (!dr) return;
    const p = sub(toRoom(e), dr.offset);
    dr.last = p;
    // pins follow past the walls with growing resistance and settle back inside on release
    if (dr.kind === "plant") onMovePlant?.(dr.id, { x: rubber(p.x, 0, w), y: rubber(p.y, 0, d) });
    else onMoveFurniture?.(dr.index, clamp(p));
  }
  const endDrag = () => {
    const dr = drag.current;
    drag.current = null;
    setDragging(null);
    if (dr?.kind === "plant") onMovePlant?.(dr.id, clamp(dr.last));
  };

  const shown = pinned ?? active;
  const shownEntry = placed.find((e) => e.plant.id === shown);

  return (
    <div className="relative select-none" onPointerLeave={() => setActive(null)}>
      <svg
        ref={svgRef}
        viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
        // only the editor needs touch-none (dragging pins and furniture); in the normal view a swipe
        // over the plan must still scroll the page
        className={`h-auto w-full ${editable ? "touch-none" : ""}`}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onPointerDown={() => {
          setPinned(null);
          onSelect?.(null);
        }}
        role="img"
        aria-label={t.label}
      >
        <PlanDrawing plan={plan} editable={editable} selected={selected} onSelect={onSelect} onFurnitureDown={(e, i, f) => startDrag(e, "furniture", "", i, { x: f.x, y: f.y })} />

        {/* detected, not yet set up */}
        {candidates.map((c) => (
          <g key={c.id} transform={`translate(${c.x} ${c.y})`} className="pointer-events-none">
            <circle r={0.17} className="fill-surface/80 stroke-ink-2" strokeWidth="0.03" strokeDasharray="0.06 0.04" />
            <text fontSize={0.2} textAnchor="middle" dominantBaseline="central" className="fill-ink-2 font-medium">?</text>
          </g>
        ))}

        {/* plants */}
        {placed.map(({ plant, pos, shown: spot }) => {
          const light = lightCategory(plant.light_peak_7d);
          const r = 0.17;
          const lit = highlight === plant.id;
          const isActive = lit || shown === plant.id || (selected?.kind === "plant" && selected.id === plant.id);
          const lifted = dragging === plant.id;
          const stacked = spot.y !== pos.y;
          return (
            <g
              key={plant.id}
              // CSS transform (user units) so a released pin glides to its spot; while dragging it tracks 1:1
              style={{
                transform: `translate(${spot.x}px, ${spot.y}px)`,
                transition: lifted ? "opacity 200ms" : "transform 380ms var(--m-ease), opacity 200ms",
              }}
              opacity={highlight && !lit ? 0.35 : 1}
              className={`motion-reduce:transition-none! ${editable ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"}`}
              onPointerEnter={(e) => e.pointerType === "mouse" && setActive(plant.id)}
              onPointerDown={(e) => {
                e.stopPropagation();
                if (editable) {
                  onSelect?.({ kind: "plant", id: plant.id });
                  startDrag(e, "plant", plant.id, 0, pos);
                }
                else setPinned((cur) => (cur === plant.id ? null : plant.id));
              }}
            >
              {stacked && (
                <line x1={0} y1={0} x2={0} y2={pos.y - spot.y} className="pointer-events-none stroke-ink-3" strokeWidth="0.015" strokeDasharray="0.04 0.03" />
              )}
              {light && <circle r={0.22 + light.level * 0.13} fill="none" className="pointer-events-none stroke-ink-3" strokeWidth="0.02" strokeDasharray="0.05 0.05" />}
              {lit && <circle r={r * 1.9} fill="none" className="pointer-events-none stroke-ink" strokeWidth="0.035" />}
              <PlantMark status={displayStatus(plant)} r={lifted || lit ? r * 1.35 : isActive ? r * 1.15 : r} />
            </g>
          );
        })}
      </svg>

      {/* labels */}
      <div className="@container pointer-events-none absolute inset-0 text-xs" aria-hidden="true">
        {!compact &&
          plan.furniture
            // a plant standing on it would cover the name
            .filter((f) => !placed.some(({ shown: p }) => p.x >= f.x - 0.2 && p.x <= f.x + f.w + 0.2 && p.y >= f.y - 0.3 && p.y <= f.y + f.h + 0.2))
            .map((f, i) => (
              <span key={i} className="absolute max-w-24 -translate-1/2 truncate text-ink-2" style={at(f.x + f.w / 2, f.y + f.h / 2)}>
                {f.label}
              </span>
            ))}
        {!compact &&
          candidates.map((c) => (
            <span key={c.id} className="absolute mt-0.5 max-w-28 truncate bg-band px-0.5 text-ink-2" style={{ ...at(c.x, c.y + 0.2), ...within(c.x) }}>
              {c.label}
            </span>
          ))}
        {placed.map(({ plant, pos, shown: p }) => {
          const lit = highlight === plant.id;
          if (compact && !lit) return null;
          // stacked pins: label beside the pin, towards the room's middle
          const stacked = p.y !== pos.y;
          const left = p.x > w / 2;
          const above = !stacked && pinBelow(p);
          return (
            <span
              key={plant.id}
              className={`absolute max-w-28 truncate bg-band px-0.5 font-medium text-ink ${stacked ? `-translate-y-1/2 ${left ? "-translate-x-full" : ""}` : above ? "-mt-0.5" : lowered.has(plant.id) ? "mt-0.5 @max-md:mt-5" : "mt-0.5"}`}
              style={stacked ? at(p.x + (left ? -0.24 : 0.24), p.y) : { ...at(p.x, p.y + (lit ? 0.33 : 0.2) * (above ? -1 : 1)), ...within(p.x), translate: above ? "0 -100%" : undefined }}
            >
              {plant.name}
            </span>
          );
        })}
      </div>

      {shownEntry && !editable && (
        <PlantTooltip
          plant={shownEntry.plant}
          notes={nearby(shownEntry.pos, plan, t, locale)}
          left={((shownEntry.shown.x - vb.x) / vb.w) * 100}
          top={((shownEntry.shown.y - vb.y) / vb.h) * 100}
          onClose={() => setPinned(null)}
        />
      )}
    </div>
  );
}

function PlantTooltip({
  plant,
  notes,
  left,
  top,
  onClose,
}: {
  plant: PlantSummary;
  notes: string[];
  left: number;
  top: number;
  onClose: () => void;
}) {
  const t = useMessages().floorPlan;
  const locale = useLocale();
  const todos = plantTodos(plant, locale);
  const light = lightCategory(plant.light_peak_7d);
  const below = top < 45;
  const align = left < 30 ? "0%" : left > 70 ? "-100%" : "-50%";
  return (
    <div
      className="pointer-events-auto absolute z-20 w-64 max-w-[80vw]"
      style={{ left: `${left}%`, top: `${top}%`, transform: `translate(${align}, ${below ? "18px" : "calc(-100% - 18px)"})` }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="border border-ink bg-surface p-3 text-sm">
        <div className="mb-2 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <a href={`/plants/${plant.id}`} className="block truncate font-medium hover:text-ink">
              {plant.name}
            </a>
            {plant.species && <p className="truncate text-xs text-ink-2 italic">{plant.species}</p>}
          </div>
          <StatusPill status={displayStatus(plant)} />
        </div>
        <dl className="grid grid-cols-3 gap-2 text-xs">
          <div className="border-t border-rule py-1.5">
            <dt className="text-ink-2">{t.moisture}</dt>
            <dd className="font-medium tabular-nums">{num(plant.moisture, 0, locale)} %</dd>
          </div>
          <div className="border-t border-rule py-1.5">
            <dt className="text-ink-2">{t.temp}</dt>
            <dd className="font-medium tabular-nums">{num(plant.temperature, 1, locale)} °C</dd>
          </div>
          <div className="border-t border-rule py-1.5">
            <dt className="text-ink-2">{t.light}</dt>
            <dd className="font-medium">{light ? <LightLabel light={light.key} /> : "–"}</dd>
          </div>
        </dl>
        {plant.light_peak_7d !== null && (
          <p className="mt-2 text-xs text-ink-2">{fmt(t.peak, { lx: num(plant.light_peak_7d, 0, locale) })}</p>
        )}
        {todos.length > 0 && (
          <ul className="mt-2 space-y-1 border-t border-band pt-2 text-xs">
            {todos.map((td) => (
              <li key={td.text} className="flex gap-1.5">
                <span
                  className={`mt-1 size-1.5 shrink-0 ${td.level === "urgent" ? "bg-signal" : td.level === "todo" ? "bg-ink" : td.level === "done" ? "bg-leaf" : "bg-ink-2"}`}
                />
                <span className={td.level === "urgent" ? "font-medium" : undefined}>{td.text}</span>
              </li>
            ))}
          </ul>
        )}
        {notes.length > 0 && (
          <ul className="mt-2 space-y-0.5 border-t border-band pt-2 text-xs text-ink-2">
            {notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        )}
        <button onClick={onClose} className="absolute top-1 right-1 hidden rounded p-1 text-ink-2 [@media(hover:none)]:block" aria-label={t.close}>
          ×
        </button>
      </div>
    </div>
  );
}

/**
 * A plant's state by shape as well as colour (red-green blindness): square = water now, ring = soon, disc = fine,
 * dark disc = too wet, small grey dot = no data or silent sensor.
 */
function PlantMark({ status, r }: { status: DisplayStatus; r: number }) {
  const s = STATUS[status];
  // orange alone is too weak on the light floor (2.8:1), so the square gets an ink edge
  const stroke = status === "water_soon" || status === "water_now" ? "var(--m-ink)" : "var(--m-surface)";
  const move = { transition: "all 200ms var(--m-ease)" };
  if (status === "no_data" || status === "silent") return <circle r={r * 0.65} style={move} fill={s.fill} stroke={stroke} strokeWidth="0.045" />;
  return (
    <>
      {status === "water_now" ? (
        <rect x={-r} y={-r} width={2 * r} height={2 * r} style={move} fill={s.fill} stroke={stroke} strokeWidth="0.03" />
      ) : (
        <circle r={r} style={move} fill={s.fill} stroke={stroke} strokeWidth="0.045" />
      )}
      <path
        d="M-0.07 0.06c0-0.08 0.05-0.13 0.14-0.14-0.01 0.09-0.06 0.14-0.14 0.14Zm0 0 0.07-0.07"
        fill="none"
        stroke={s.line}
        strokeWidth="0.022"
        strokeLinecap="round"
        className="pointer-events-none"
      />
    </>
  );
}

/** Legend explaining map symbols. */
export function MapLegend() {
  const t = useMessages().floorPlan;
  return (
    <div className="m-legend">
      {(["water_now", "water_soon", "too_wet", "ok", "no_data"] as const).map((s) => (
        <span key={s} className="flex items-center gap-1.5">
          <span className={`${s === "no_data" ? "size-1.5" : "size-2.5"} ${s === "water_now" ? "" : "rounded-full"} ${STATUS[s].dot}`} /> <StatusLabel status={s} />
        </span>
      ))}
      <span className="flex items-center gap-1.5"><span className="h-1 w-4 bg-ink-2" /> {t.window}</span>
      <span className="flex items-center gap-1.5"><span className="h-1.5 w-4 border-x-4 border-double border-ink-3" /> {t.heaterLegend}</span>
      <span className="flex items-center gap-1.5"><span className="size-3 rounded-full border border-dashed border-ink-3" /> {t.lightLegend}</span>
    </div>
  );
}
