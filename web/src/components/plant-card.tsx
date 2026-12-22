"use client";

import Link from "next/link";
import { ChevronIcon } from "@/components/icons";
import { STATUS, lightCategory, num } from "@/lib/format";
import { plantTodos } from "@/lib/todos";
import type { PlantSummary } from "@/lib/types";
import { NAV_FORWARD } from "@/components/page-transition";
import { useLocale, useMessages } from "@/lib/i18n/client";
import { fmt } from "@/lib/i18n/locale";
import { StatusLabel } from "@/components/labels";

// One plant as a list row (like iOS Settings): moisture badge, name, the most important thing to do.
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
  const s = STATUS[plant.status];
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

  return (
    <Link href={`/plants/${plant.id}`} transitionTypes={NAV_FORWARD} className="row group flex items-center gap-3 px-4 py-3 hover:bg-paper active:bg-band">
      <span
        className="flex size-12 shrink-0 flex-col items-center justify-center rounded-full border-[3px] tabular-nums"
        style={{ borderColor: s.fill }}
        aria-label={fmt(m.todo.moistureAria, { value: num(plant.moisture, 0, locale), status: m.status[plant.status] })}
      >
        <span className="text-sm leading-none font-semibold">{plant.moisture == null ? "–" : num(plant.moisture, 0, locale)}</span>
        <span className="text-xs leading-none text-ink-2">%</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span className="max-w-full shrink-0 truncate font-medium group-hover:text-ink">{plant.name}</span>
          {species && <span className="min-w-0 truncate text-xs text-ink-2 italic">{species}</span>}
        </span>
        <span
          className={`block truncate text-sm ${
            todo?.level === "urgent"
              ? "font-medium text-signal-text"
              : todo?.level === "done"
                ? "font-medium text-ink"
                : todo
                  ? "text-ink-2"
                  : "text-ink-2"
          }`}
        >
          {detail || <StatusLabel status={plant.status} />}
        </span>
      </span>
      <ChevronIcon className="size-4 shrink-0 text-control" />
    </Link>
  );
}

export function PlantList({ plants, onHover }: { plants: PlantSummary[]; onHover?: (id: string | null) => void }) {
  return (
    <ul className="card divide-y divide-band overflow-hidden">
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
