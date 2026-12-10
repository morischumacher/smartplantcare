// M14/L-5: Server Actions lassen sich über jede Route aufrufen – auch über /login, die der Proxy durchlässt.
// Darum prüft jede Action außer signIn/signOut zuerst selbst die Anmeldung (requireUser).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const OPEN = new Set(["signIn", "signOut"]);

test("jede Server Action beginnt mit await requireUser()", () => {
  const path = new URL("../app/actions.ts", import.meta.url);
  const file = ts.createSourceFile("actions.ts", readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true);
  const missing: string[] = [];
  let count = 0;
  for (const st of file.statements) {
    if (!ts.isFunctionDeclaration(st) || !st.name || !st.body) continue;
    const exported = st.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
    if (!exported) continue;
    count++;
    if (OPEN.has(st.name.text)) continue;
    const first = st.body.statements[0]?.getText(file) ?? "";
    if (first !== "await requireUser();") missing.push(st.name.text);
  }
  assert.ok(count >= 30, `nur ${count} Actions gefunden`);
  assert.deepEqual(missing, []);
});
