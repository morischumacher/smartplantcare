// Sprache wählen (Mo’s Standard M9): ausdrückliche Wahl im Cookie, sonst die Gerätesprache, sonst Englisch.
// Reine Funktion ohne Next-Imports, damit `node --test` sie prüfen kann.
export const LOCALES = ["en", "de"] as const;
export type Locale = (typeof LOCALES)[number];
export const LOCALE_COOKIE = "lang";

export function pickLocale(cookie: string | undefined, acceptLanguage: string | null | undefined): Locale {
  if (cookie === "de" || cookie === "en") return cookie;
  const wanted = (acceptLanguage ?? "")
    .split(",")
    .map((part) => {
      const [tag, q] = part.trim().split(";q=");
      return { lang: tag.toLowerCase().slice(0, 2), q: q === undefined ? 1 : Number(q) || 0 };
    })
    .filter((x) => x.lang)
    .sort((a, b) => b.q - a.q);
  for (const { lang } of wanted) if (lang === "de" || lang === "en") return lang;
  return "en";
}

/** Ersetzt {name}-Platzhalter. */
export function fmt(text: string, params: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m));
}
