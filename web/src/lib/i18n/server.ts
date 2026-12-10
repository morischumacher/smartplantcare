import "server-only";
import { cookies, headers } from "next/headers";
import { LOCALE_COOKIE, pickLocale, type Locale } from "./locale";
import { MESSAGES } from "./messages";

/** Sprache dieser Anfrage (Cookie, sonst Accept-Language, sonst Englisch). */
export async function getLocale(): Promise<Locale> {
  const [c, h] = await Promise.all([cookies(), headers()]);
  return pickLocale(c.get(LOCALE_COOKIE)?.value, h.get("accept-language"));
}

/** Texte für Server-Komponenten und Server Actions. */
export async function getMessages() {
  return MESSAGES[await getLocale()];
}
