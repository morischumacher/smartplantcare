"use client";

import Link from "next/link";
import { lightCategory, num } from "@/lib/format";
import { plantTodos } from "@/lib/todos";
import type { PlantSummary } from "@/lib/types";
import { NAV_FORWARD } from "@/components/page-transition";
import { useLocale, useMessages } from "@/lib/i18n/client";
import { fmt } from "@/lib/i18n/locale";
import { StatusLabel } from "@/components/labels";

// One plant as a list row (.m-item): moisture in mono, name, the most important thing to do; water_now = orange mark.
// Rows are short so a whole room fits on one phone screen.

const ORDER = { water_now: 0, water_soon: 1, ok: 2, no_data: 3 };

/** Plants that need something first, plants without readings last. */
export function byUrgency(plants: PlantSummary[]): PlantSummary[] {
  return [...plants].sort((a, b) => ORDER[a.status] - ORDER[b.status] || a.name.localeCompare(b.name));
}

export function PlantRow({ plant }: { plant: PlantSummary }) {
  const locale = useLocale();
  const m = useMessages();
  const todo = plantTodos(plant, locale).find((t) => t.level !== "info");
  const light = lightCategory(plant.light_peak_7d);
  const values = [light && m.light[light.key], plant.temperature != null && `${num(plant.temperature, 1, locale)} °C`];
  // "✓ Gerade gegossen" is good news, not a task: keep the values after it
  const detail = (
    todo?.level === "done"
      ? [todo.text, ...values]
      : todo
        ? [todo.text]
        : [plant.moisture != null && m.todo.moistureOk, ...values]
  )
    .filter(Boolean)
    .join(" · ");
  const species = plant.species && plant.species !== plant.name ? plant.species : null;

  const urgent = plant.status === "water_now";
  return (
    <Link href={`/plants/${plant.id}`} transitionTypes={NAV_FORWARD} className="m-item">
      <span
        className="pc-moist"
        aria-label={fmt(m.todo.moistureAria, { value: num(plant.moisture, 0, locale), status: m.status[plant.status] })}
      >
        {plant.moisture == null ? "–" : num(plant.moisture, 0, locale)}
        <span className="pc-moist__unit">%</span>
      </span>
      <span className="min-w-0">
        <span className="m-item__title truncate">{plant.name}</span>
        {species && <span className="m-item__text truncate italic">{species}</span>}
        <span className={`m-item__text truncate ${todo?.level === "urgent" || todo?.level === "done" ? "font-semibold text-ink" : ""}`}>
          {urgent && <span className="m-now mr-2">{m.status.water_now}</span>}
          {plant.status === "ok" && <span className="pc-ok-mark" aria-hidden="true" />}
          {plant.status === "ok" && todo && todo.level !== "done" && `${m.status.ok} · `}
          {detail || <StatusLabel status={plant.status} />}
        </span>
      </span>
      <span className="m-item__go" aria-hidden="true">›</span>
    </Link>
  );
}

export function PlantList({ plants, onHover }: { plants: PlantSummary[]; onHover?: (id: string | null) => void }) {
  return (
    <ul className="m-list">
      {byUrgency(plants).map((p) => (
        <li
          key={p.id}
          onMouseEnter={onHover && (() => onHover(p.id))}
          onMouseLeave={onHover && (() => onHover(null))}
          onFocus={onHover && (() => onHover(p.id))}
          onBlur={onHover && (() => onHover(null))}
        >
          <PlantRow plant={p} />
        </li>
      ))}
    </ul>
  );
}
