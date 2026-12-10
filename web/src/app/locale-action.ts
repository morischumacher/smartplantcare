"use server";

import { cookies } from "next/headers";
import { LOCALE_COOKIE, type Locale } from "@/lib/i18n/locale";
import { COOKIE_OPTIONS } from "@/lib/supabase/cookie-options";

// Sprache wechseln (M9, F34): merkt die Wahl im Cookie; die Seite bleibt, wo sie ist (der Aufrufer lädt neu).
// Bewusst ohne requireUser(): auch auf der Anmeldeseite wählbar; setzt nur die eigene Sprache.
export async function setLocale(locale: Locale): Promise<void> {
  if (locale !== "de" && locale !== "en") return;
  (await cookies()).set(LOCALE_COOKIE, locale, { ...COOKIE_OPTIONS, maxAge: 400 * 24 * 60 * 60 });
}
