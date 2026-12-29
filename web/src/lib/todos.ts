import { num, relTime } from "@/lib/format";
import { fmt, type Locale } from "@/lib/i18n/locale";
import { MESSAGES } from "@/lib/i18n/messages";
import { hintText } from "@/lib/hints";
import type { PlantSummary } from "@/lib/types";

// Turns a plant's summary into the short list of things to do, used on cards and map tooltips.

export type Todo = { level: "urgent" | "todo" | "done" | "info"; text: string };

export function plantTodos(p: PlantSummary, locale: Locale = "de"): Todo[] {
  const t = MESSAGES[locale].todo;
  const todos: Todo[] = [];
  if (p.status === "water_now") {
    todos.push({ level: "urgent", text: p.recommended_ml ? fmt(t.waterNowMl, { ml: num(p.recommended_ml, 0, locale) }) : t.waterNow });
  } else if (p.status === "water_soon" && p.next_watering_at) {
    todos.push({ level: "todo", text: fmt(t.waterIn, { when: relTime(p.next_watering_at, Date.now(), locale) }) });
  } else if (p.status === "no_data") {
    todos.push(p.problem === "silent" ? { level: "urgent", text: fmt(t.silentSince, { when: relTime(p.last_reading_at ?? null, Date.now(), locale) }) } : { level: "todo", text: t.noReadings });
  }
  if (p.pending_waterings.length > 0) {
    todos.push({
      level: "todo",
      text: p.pending_waterings.length === 1 ? t.confirmOne : fmt(t.confirmMany, { n: p.pending_waterings.length }),
    });
  }
  for (const h of p.hints) {
    if (h.code === "confirm_watering") continue; // covered by pending_waterings
    if (h.code === "just_watered") {
      todos.unshift({ level: "done", text: t.justWatered });
      continue;
    }
    todos.push({ level: h.severity === "warning" ? "urgent" : "info", text: hintText(h, locale) });
  }
  // a photo can wait: after every warning, so it never hides one
  if (p.photo_request) todos.push({ level: "todo", text: t.photoDue });
  return todos;
}
