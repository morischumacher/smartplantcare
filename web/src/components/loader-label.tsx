"use client";

import { useMessages } from "@/lib/i18n/client";

/** Standardtext des Laders in der gewählten Sprache. */
export function DefaultLabel() {
  return <>{useMessages().loader.default}</>;
}
