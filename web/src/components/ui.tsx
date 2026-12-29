import type { DisplayStatus, Status } from "@/lib/types";
import { StatusLabel } from "@/components/labels";
import { MoistureSr } from "@/components/labels";

/** Zustand als Text: „jetzt gießen“ mit orangem Quadrat (.m-now), „alles gut“ mit grünem (.pc-ok, Moritz 2026-12-22), sonst Tinte. */
export function StatusPill({ status }: { status: DisplayStatus }) {
  if (status === "water_now")
    return (
      <span className="m-now">
        <StatusLabel status={status} />
      </span>
    );
  return (
    <span className={status === "ok" ? "pc-ok" : `text-sm whitespace-nowrap ${status === "water_soon" || status === "too_wet" || status === "silent" ? "font-semibold text-ink" : "text-ink-2"}`}>
      <StatusLabel status={status} />
    </span>
  );
}

/** Feuchte als Band (.m-band): Skala 0–100 %, Zielbereich getönt, Marke = aktueller Wert. */
export function MoistureBar({ value, min, max }: { value: number | null; min: number; max: number; status?: Status }) {
  const pos = value === null ? null : Math.min(100, Math.max(0, value));
  return (
    <div className="pc-target">
      <div className="m-band" aria-hidden="true">
        <span className="m-band__track" />
        <span className="m-band__zone" style={{ left: `${min}%`, width: `${max - min}%` }} />
        {pos !== null && <span className="m-band__mark" style={{ left: `${pos}%` }} />}
      </div>
      <div className="m-band__scale" aria-hidden="true">
        {min >= 12 && <span className="m-band__tick m-band__tick--start" style={{ left: "0%" }}>0</span>}
        <span className="m-band__tick" style={{ left: `${min}%` }}>{min}</span>
        <span className="m-band__tick" style={{ left: `${max}%` }}>{max}</span>
        {max <= 85 && <span className="m-band__tick m-band__tick--end" style={{ left: "100%" }}>100 %</span>}
      </div>
      <span className="m-sr">
        <MoistureSr value={value} min={min} max={max} />
      </span>
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="m-empty">
      <p className="m-empty__text">{children}</p>
    </div>
  );
}
