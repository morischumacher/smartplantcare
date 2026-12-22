import { test } from "node:test";
import assert from "node:assert/strict";
import { callbackCode, mosLoginEnabled, ownOrigin } from "./mos-login.ts";

test("zentrale Anmeldung ist aus, bis sie ausdrücklich eingeschaltet wird", () => {
  assert.equal(mosLoginEnabled("1"), true);
  for (const v of ["", "0", "true"]) assert.equal(mosLoginEnabled(v), false, v);
});

test("Rückkehr: nur mit Code und ohne Fehler", () => {
  const at = (q: string) => callbackCode(new URL(`https://plantcare.example/login/callback${q}`));
  assert.equal(at("?code=fake"), "fake");
  assert.equal(at("?code=fake&error=access_denied"), null);
  assert.equal(at("?error=access_denied&error_description=Signups"), null);
  assert.equal(at(""), null);
});

test("eigene Adresse: Produktion fest, sonst wie aufgerufen", () => {
  const url = new URL("http://localhost:3110/login/mos");
  assert.equal(ownOrigin(url, "evil.example", "production", "plantcare.example"), "https://plantcare.example");
  assert.equal(ownOrigin(url, "127.0.0.1:3110", undefined, "plantcare.example"), "http://127.0.0.1:3110");
  assert.equal(ownOrigin(url, null, "preview", "plantcare.example"), "http://localhost:3110");
});
