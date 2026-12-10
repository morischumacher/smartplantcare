import { fmt, type Locale } from "./i18n/locale.ts";
import { MESSAGES } from "./i18n/messages.ts";
import type { Hint } from "./types.ts";

// Backend hints carry a code (and for some, values); the text is chosen here in the app's language.
// Unknown codes or missing values fall back to the backend's German text, so nothing gets lost.

const number = (v: number, locale: Locale) => v.toLocaleString(locale === "en" ? "en-GB" : "de-DE", { maximumFractionDigits: 1 });

export function hintText(h: Hint, locale: Locale): string {
  const text = MESSAGES[locale].hint[h.code];
  if (!text) return h.message;
  const needed = [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
  if (needed.some((k) => typeof h.params?.[k] !== "number")) return h.message;
  return fmt(text, Object.fromEntries(needed.map((k) => [k, number(h.params![k], locale)])));
}

export function photoRequestText(r: { reason: string; message: string }, locale: Locale): string {
  return MESSAGES[locale].photoRequest[r.reason] ?? r.message;
}
