// Neuer Secret Key statt des alten service_role-JWT (gilt laut Supabase nur bis Ende 2026).
// Supabase stellt Edge Functions SUPABASE_SECRET_KEYS als JSON bereit, Schlüssel nach Name ("default").
// Kein Rückfall auf den alten Schlüssel: fehlt der neue, soll das sofort auffallen.
// Ohne Deno-Imports, damit `node --test` es prüfen kann; `env` ist z. B. `(n) => Deno.env.get(n)`.

export function secretKey(env: (name: string) => string | undefined, name = "default"): string {
  const raw = env("SUPABASE_SECRET_KEYS");
  let keys: unknown;
  try {
    keys = raw ? JSON.parse(raw) : undefined;
  } catch {
    keys = undefined;
  }
  if (!keys || typeof keys !== "object") throw new Error("SUPABASE_SECRET_KEYS fehlt oder ist kein JSON");
  const key = (keys as Record<string, unknown>)[name];
  if (typeof key !== "string" || !key.startsWith("sb_secret_")) {
    throw new Error(`SUPABASE_SECRET_KEYS["${name}"] ist kein sb_secret_-Schlüssel`);
  }
  return key;
}
