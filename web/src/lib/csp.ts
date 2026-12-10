// Content-Security-Policy mit Nonce je Aufruf (Mo’s Standard P10, Weg A – Entscheidung Moritz 2026-12-10).
// Der Proxy erzeugt den Nonce; Next hängt ihn an seine eigenen Skripte. Reine Funktionen ohne Next-Imports.
// Erlaubt: eigene Origin, das Supabase-Projekt (API, Realtime, Storage-Bilder), Wikimedia-Artbilder.

export function newNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}

export function buildCsp(nonce: string, supabaseUrl: string, isDev = false): string {
  if (!/^[A-Za-z0-9+/=]{16,}$/.test(nonce)) throw new Error("ungültiger Nonce");
  const supabase = new URL(supabaseUrl);
  const wss = `${supabase.protocol === "https:" ? "wss" : "ws"}://${supabase.host}`;
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    // 'strict-dynamic': vom Nonce-Skript geladene Skripte gelten; 'wasm-unsafe-eval' nur für WebAssembly (web-ifc, HEIC).
    "script-src": ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", "'wasm-unsafe-eval'", ...(isDev ? ["'unsafe-eval'"] : [])],
    "style-src": ["'self'", `'nonce-${nonce}'`],
    // style-Attribute (Diagramme, Positionen) lassen sich nicht per Nonce erlauben; sie können keinen Code ausführen.
    "style-src-attr": ["'unsafe-inline'"],
    "img-src": ["'self'", "blob:", "data:", supabase.origin, "https://upload.wikimedia.org"],
    "font-src": ["'self'"],
    "connect-src": ["'self'", supabase.origin, wss],
    "worker-src": ["'self'", "blob:"],
    "manifest-src": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'none'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  return Object.entries(directives)
    .map(([k, v]) => `${k} ${v.join(" ")}`)
    .join("; ");
}
