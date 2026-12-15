"use client";

import { useMessages } from "@/lib/i18n/client";

/** Standardtext des Laders in der gewählten Sprache. */
export function DefaultLabel() {
  return <>{useMessages().loader.default}</>;
}

/** Text eines Laders aus den Wörterbüchern (für Server-Komponenten, die keinen Hook nutzen können). */
export function LoaderText({ k }: { k: "default" | "plants" | "plant" }) {
  return <>{useMessages().loader[k]}</>;
}
