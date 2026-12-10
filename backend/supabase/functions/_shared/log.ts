// Einziger Weg zu loggen (Mo’s Standard M6). Feld-Allowlist: nie Pflanzennamen, Freitext, Tokens oder
// Fehlermeldungen fremder Dienste – die können Daten enthalten. Erlaubt: Funktion, Status, Code, Fehlertyp, Zähler.
// Ohne Deno-/Supabase-Imports, damit `node --test` es prüfen kann.

type Fields = {
  fn?: string;
  status?: number;
  code?: string;
  count?: number;
  error?: unknown;
};

const TOKEN = /^[a-z][a-z0-9_]{0,40}$/;
const CODE = /^[A-Z0-9_]{1,12}$/; // z. B. Postgres "23505", PostgREST "PGRST116" – nie Freitext
const NAME = /^[A-Za-z]{1,40}$/;

function errorInfo(error: unknown): { error_name?: string; status?: number; code?: string } {
  if (!error || typeof error !== "object") return {};
  const e = error as { name?: unknown; status?: unknown; code?: unknown; constructor?: { name?: unknown } };
  const name = typeof e.name === "string" ? e.name : typeof e.constructor?.name === "string" ? e.constructor.name : undefined;
  return {
    error_name: name && NAME.test(name) ? name : undefined,
    status: typeof e.status === "number" ? e.status : undefined,
    code: typeof e.code === "string" && CODE.test(e.code) ? e.code : undefined,
  };
}

export function formatLog(event: string, fields: Fields = {}, level: "error" | "info" = "error"): string {
  const err = errorInfo(fields.error);
  const out: Record<string, string | number> = { level, event: TOKEN.test(event) ? event : "invalid_event" };
  if (fields.fn && TOKEN.test(fields.fn.replace(/-/g, "_"))) out.fn = fields.fn;
  const status = typeof fields.status === "number" ? fields.status : err.status;
  if (typeof status === "number" && Number.isInteger(status)) out.status = status;
  const code = typeof fields.code === "string" && CODE.test(fields.code) ? fields.code : err.code;
  if (code) out.code = code;
  if (typeof fields.count === "number" && Number.isFinite(fields.count)) out.count = fields.count;
  if (err.error_name) out.error_name = err.error_name;
  return JSON.stringify(out);
}

export function logError(event: string, fields: Fields = {}): void {
  console.error(formatLog(event, fields, "error"));
}
