// Sitzungs-Cookies (PLAN L-3a, Mo’s Standard M10): host-only (kein `domain`), Secure, SameSite=Lax, Pfad `/`.
// httpOnly bleibt aus: der Browser-Client braucht die Sitzung für direkte Uploads in den Storage.
// Ohne Next-/Supabase-Imports, damit `node --test` es prüfen kann.
export const COOKIE_OPTIONS = {
  path: "/",
  sameSite: "lax",
  secure: true,
} as const;
