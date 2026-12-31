"use client";

import Link from "next/link";
import { useId } from "react";
import { PlanDrawing } from "@/components/floor-plan";
import { LeafIcon } from "@/components/icons";
import { NAV_FORWARD } from "@/components/page-transition";
import { layoutPins, PAD, wordOf } from "@/lib/home";
import { useMessages } from "@/lib/i18n/client";
import type { FloorPlan, PlantSummary } from "@/lib/types";

// "Home": a room from above with a picture and the name of every plant. For reading only; moving
// things happens in components/room-map-editor.tsx.

type Props = { plants: PlantSummary[]; pictures: Record<string, string> };

function Pic({ src }: { src?: string }) {
  return (
    <span className="pc-pin__pic" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt="" loading="lazy" decoding="async" /> : <LeafIcon className="size-5" />}
    </span>
  );
}

function Name({ plant: p, number }: { plant: PlantSummary; number?: number }) {
  const t = useMessages().rooms;
  const word = wordOf(p);
  return (
    <span className="pc-pin__text">
      <span className="pc-pin__name">{number ? `${number}. ` : ""}{p.name}</span>
      {word && <span className={`pc-pin__state pc-pin__state--${word}`}>{t.word[word]}</span>}
    </span>
  );
}

/** Plants side by side, for a room without a plan and for those not on it yet. */
export function PlantBoard({ plants, pictures, numbers }: Props & { numbers?: Map<string, number> }) {
  const list = numbers ? [...plants].sort((a, b) => numbers.get(a.id)! - numbers.get(b.id)!) : [...plants].sort((a, b) => a.name.localeCompare(b.name));
  return (
    <ul className="pc-board">
      {list.map((p) => (
        <li key={p.id}>
          <Link href={`/plants/${p.id}`} transitionTypes={NAV_FORWARD} className="pc-pin">
            <Pic src={pictures[p.id]} />
            <Name plant={p} number={numbers?.get(p.id)} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function RoomPlan({ plan, plants, pictures, arrow }: Props & { plan: FloorPlan; arrow: { id: string; to: { x: number; y: number } } | null }) {
  const m = useMessages();
  const uid = useId().replace(/:/g, "");
  const placed = plants.filter((p) => p.map);
  const { named, pins } = layoutPins(plan, placed.map((p) => ({ id: p.id, name: p.name, pos: p.map!, state: wordOf(p) !== null })));
  const byId = new Map(placed.map((p) => [p.id, p]));
  const [w, h] = [plan.width_m + 2 * PAD, plan.depth_m + 2 * PAD];
  const start = arrow && pins.find((p) => p.id === arrow.id);
  const from = start && { x: (start.left / 100) * w - PAD, y: (start.top / 100) * h - PAD };
  return (
    <>
      <div className="pc-plan">
        <svg viewBox={`${-PAD} ${-PAD} ${w} ${h}`} role="img" aria-label={m.floorPlan.label}>
          <PlanDrawing plan={plan} />
          {from && (
            <>
              <defs>
                <marker id={`tip-${uid}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                  <path d="M1 1L8 5L1 9" fill="none" className="stroke-signal-text" strokeWidth="1.6" />
                </marker>
              </defs>
              <line x1={from.x} y1={from.y} x2={arrow!.to.x} y2={arrow!.to.y} className="stroke-signal-text" strokeWidth="0.05" strokeDasharray="0.12 0.08" markerEnd={`url(#tip-${uid})`} />
            </>
          )}
        </svg>
        {/* only where no picture or name stands */}
        {plan.furniture
          .filter((f) => (f.w / w) * 280 > f.label.length * 6) // fits on the narrowest phone
          .map((f) => ({ label: f.label, left: ((f.x + f.w / 2 + PAD) / w) * 100, top: ((f.y + f.h / 2 + PAD) / h) * 100 }))
          .filter((f) => !pins.some((p) => Math.abs(p.left - f.left) < 28 && f.top - p.top > -12 && f.top - p.top < 34))
          .map((f, i) => <span key={i} className="pc-plan__thing" style={{ left: `${f.left}%`, top: `${f.top}%` }}>{f.label}</span>)}
        {named ? (
          <ul>
            {pins.map((pin) => {
              const p = byId.get(pin.id)!;
              return (
                <li key={pin.id} style={{ left: `${pin.left}%`, top: `${pin.top}%` }}>
                  <Link href={`/plants/${p.id}`} transitionTypes={NAV_FORWARD} className="pc-pin">
                    <Pic src={pictures[p.id]} />
                    <Name plant={p} />
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <div aria-hidden="true">
            {pins.map((pin, i) => (
              <span key={pin.id} className={`pc-mark ${wordOf(byId.get(pin.id)!) === "water" ? "pc-mark--water" : ""}`} style={{ left: `${pin.left}%`, top: `${pin.top}%` }}>{i + 1}</span>
            ))}
          </div>
        )}
      </div>
      {!named && <PlantBoard plants={placed} pictures={pictures} numbers={new Map(pins.map((p, i) => [p.id, i + 1]))} />}
    </>
  );
}
