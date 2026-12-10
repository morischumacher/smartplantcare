// check:messages (Mo’s Standard M9): jeder Schlüssel in beiden Sprachen, gleiche Platzhalter, keine fest verdrahteten
// deutschen Texte in Komponenten. Noch nicht übersetzte Dateien stehen in PENDING – die Liste darf nur schrumpfen.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fmt, pickLocale } from "./i18n/locale.ts";
import { MESSAGES } from "./i18n/messages.ts";

test("Sprache: Cookie vor Gerät, sonst Englisch", () => {
  assert.equal(pickLocale("de", "en-US"), "de");
  assert.equal(pickLocale(undefined, "de-AT,de;q=0.9,en;q=0.8"), "de");
  assert.equal(pickLocale(undefined, "fr-FR,en;q=0.5,de;q=0.3"), "en");
  assert.equal(pickLocale(undefined, "fr-FR"), "en");
  assert.equal(pickLocale("xx", null), "en");
});

test("fmt ersetzt Platzhalter", () => {
  assert.equal(fmt("{n} Pflanzen", { n: 3 }), "3 Pflanzen");
  assert.equal(fmt("{x}", {}), "{x}");
});

type Tree = { [k: string]: string | Tree };
const leaves = (t: Tree, p = ""): [string, string][] =>
  Object.entries(t).flatMap(([k, v]) => (typeof v === "string" ? [[p + k, v] as [string, string]] : leaves(v, `${p}${k}.`)));

test("de und en: gleiche Schlüssel, keine leeren Texte, gleiche Platzhalter", () => {
  const de = new Map(leaves(MESSAGES.de as unknown as Tree));
  const en = new Map(leaves(MESSAGES.en as unknown as Tree));
  assert.deepEqual([...de.keys()].sort(), [...en.keys()].sort());
  for (const [k, v] of de) {
    assert.ok(v.trim() && en.get(k)!.trim(), `leer: ${k}`);
    const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    assert.equal(ph(en.get(k)!), ph(v), `Platzhalter: ${k}`);
  }
});

// Dateien, die noch deutsche Texte direkt enthalten (Übersetzung läuft in Paketen, P14). Nur löschen, nie ergänzen.
const PENDING = new Set<string>([
  "src/app/actions.ts",
  "src/app/page.tsx",
  "src/app/plants/[id]/page.tsx",
  "src/app/plants/[id]/settings/page.tsx",
  "src/app/plants/new/page.tsx",
  "src/app/rooms/[id]/page.tsx",
  "src/app/settings/ai/page.tsx",
  "src/app/settings/archive/page.tsx",
  "src/app/settings/notifications/page.tsx",
  "src/app/settings/page.tsx",
  "src/app/settings/rooms/page.tsx",
  "src/app/settings/sensors/page.tsx",
  "src/app/settings/vacation/page.tsx",
  "src/app/settings/watering/page.tsx",
  "src/app/species/[id]/page.tsx",
  "src/app/species/page.tsx",
  "src/components/candidates.tsx",
  "src/components/charts.tsx",
  "src/components/plant-card.tsx",
  "src/components/ui.tsx",
  "src/components/confirm-button.tsx",
  "src/components/floor-plan.tsx",
  "src/components/install-hint.tsx",
  "src/components/photos.tsx",
  "src/components/plant-forms.tsx",
  "src/components/room-map-editor.tsx",
  "src/components/settings-forms.tsx",
  "src/components/species-ui.tsx",
  "src/components/watering.tsx",
  "src/lib/ifc-plan.ts",
  "src/lib/image.ts",
  "src/lib/sitter.ts",
  "src/lib/todos.ts",
]);

const GERMAN = /[äöüÄÖÜß]|\b(und|oder|bitte|nicht|kein|keine|Pflanze|Pflanzen|Raum|Speichern|Löschen|Gießen|gegossen|noch|seit|heute|gestern|Tage?n?|Feuchte|Bodenfeuchte|Standort|Erde|Gerade)\b/;
const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");

test("keine fest verdrahteten deutschen Texte außerhalb von messages.ts", () => {
  const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "src"], { cwd: new URL("../..", import.meta.url) })
    .toString()
    .split("\n")
    .filter((f) => /\.tsx?$/.test(f) && !f.endsWith(".test.ts") && f !== "src/lib/i18n/messages.ts");
  const offenders = files.filter((f) => GERMAN.test(stripComments(readFileSync(new URL(`../../${f}`, import.meta.url), "utf8"))));
  const unexpected = offenders.filter((f) => !PENDING.has(f));
  assert.deepEqual(unexpected, [], "neue oder vergessene deutsche Texte");
  const done = [...PENDING].filter((f) => !offenders.includes(f));
  assert.deepEqual(done, [], "Datei ist übersetzt – aus PENDING streichen");
});
