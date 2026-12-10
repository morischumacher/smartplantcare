// Leck-Scan (Mo’s Standard M5): findet in allen versionierten Dateien, was nie ins öffentliche Repo darf –
// Supabase-Secret-/Service-Keys, Anthropic-Keys, echte Werte für Read-Token und Ingest-Secret, Secret-Dateien.
// Meldet nur Datei, Zeile und Regel, nie den Wert. Aufruf: node tools/check-leaks.mjs
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const SECRET_FILES = [/(^|\/)Secrets\.mc$/, /(^|\/)secrets\.yaml$/, /(^|\/)\.env(\.[^/]*)?$/];
const ALLOWED_FILES = [/\.example$/];
const PLACEHOLDER = /^(change-me|changeme|<[^>]*>|x+|\.\.\.|…)?$/i;

const RULES = [
  { rule: "supabase-secret-key", re: /sb_secret_[A-Za-z0-9_-]{20,}/g },
  { rule: "anthropic-key", re: /sk-ant-[A-Za-z0-9_-]{20,}/g },
  {
    rule: "supabase-service-role-jwt",
    re: /eyJ[A-Za-z0-9_-]+\.(eyJ[A-Za-z0-9_-]+)\.[A-Za-z0-9_-]+/g,
    check: (m) => {
      try {
        return /service_role/.test(Buffer.from(m[1], "base64url").toString());
      } catch {
        return false;
      }
    },
  },
  {
    rule: "app-token",
    re: /(summary[_-]?token|ingest[_-]?secret|read[_-]?token|service[_-]?role[_-]?key)["']?\s*[:=]\s*["']?([^\s"',;]*)/gi,
    check: (m) => !PLACEHOLDER.test(m[2]) && m[2].length >= 16 && !/^(process|Deno|env|Keychain)\b/.test(m[2]),
  },
];

export function findLeaks(path, text) {
  const hits = [];
  if (ALLOWED_FILES.some((r) => r.test(path))) return hits;
  if (SECRET_FILES.some((r) => r.test(path))) hits.push({ path, line: 0, rule: "secret-file" });
  const lines = text.split("\n");
  lines.forEach((content, i) => {
    for (const { rule, re, check } of RULES) {
      for (const m of content.matchAll(re)) {
        if (!check || check(m)) hits.push({ path, line: i + 1, rule });
      }
    }
  });
  return hits;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const files = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"])
    .toString()
    .split("\0")
    .filter((f) => f && !/\.(png|jpe?g|webp|mp4|wasm|ico|iq|prg)$/i.test(f) && !f.startsWith("tools/check-leaks"));
  const hits = files.flatMap((f) => {
    let text = "";
    try {
      text = readFileSync(f, "utf8");
    } catch {
      return [];
    }
    return findLeaks(f, text);
  });
  for (const h of hits) console.error(`Leck: ${h.path}:${h.line} (${h.rule})`);
  console.log(`check-leaks: ${files.length} Dateien, ${hits.length} Funde`);
  process.exit(hits.length ? 1 : 0);
}
