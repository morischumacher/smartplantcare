"use client";

// Beschriftungen aus den Wörterbüchern – nutzbar in Server- und Client-Komponenten (Mo’s Standard M9).
import type { LightKey, PhotoReasonKey, SoilKey } from "@/lib/format";
import { useMessages } from "@/lib/i18n/client";
import { fmt } from "@/lib/i18n/locale";
import type { Status } from "@/lib/types";

export function StatusLabel({ status }: { status: Status }) {
  return <>{useMessages().status[status]}</>;
}
export function LightLabel({ light }: { light: LightKey }) {
  return <>{useMessages().light[light]}</>;
}
export function SoilLabel({ soil }: { soil: string }) {
  const m = useMessages().soil;
  return <>{m[soil as SoilKey] ?? soil}</>;
}
export function PhotoReasonLabel({ reason }: { reason: string }) {
  const m = useMessages().photoReason;
  return <>{m[reason as PhotoReasonKey] ?? reason}</>;
}
export function MoistureSr({ value, min, max }: { value: string; min: number; max: number }) {
  return <>{fmt(useMessages().pages.moistureSr, { value, min, max })}</>;
}
