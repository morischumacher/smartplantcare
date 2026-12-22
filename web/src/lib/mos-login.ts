// Zentrale Anmeldung auth.momacher.com (Mo’s Standard M10, Homebase Loop 6). Sie ist in Supabase als eigener
// OIDC-Anbieter eingetragen. Aus, bis MOS_LOGIN=1 gesetzt ist; Passkey und Passwort bleiben als Ersatzweg.
// Ohne Next-Imports, damit `node --test` es prüfen kann.
export const MOS_PROVIDER = "custom:mos";
export const MOS_FAILED = "/login?mos=failed";

export const mosLoginEnabled = (value: string | undefined = process.env.MOS_LOGIN) => value === "1";

/** Supabase hängt `code` nur bei Erfolg an; alles andere (Abbruch, fremdes Konto) ist ein Fehlschlag. */
export function callbackCode(url: URL): string | null {
  const code = url.searchParams.get("code");
  return code && !url.searchParams.has("error") ? code : null;
}

/**
 * Eigene Adresse für Hin- und Rückweg. Produktion: immer der feste Name (dort gilt die Erlaubt-Liste in Supabase);
 * sonst der Name, unter dem der Browser die Seite geöffnet hat – `nextUrl` nennt lokal „localhost“, die Cookies liegen
 * dann unter einem anderen Namen.
 */
export function ownOrigin(url: URL, host: string | null, vercelEnv: string | undefined, canonicalHost: string): string {
  if (vercelEnv === "production") return `https://${canonicalHost}`;
  return host ? `${url.protocol}//${host}` : url.origin;
}
