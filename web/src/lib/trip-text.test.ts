import assert from "node:assert/strict";
import { test } from "node:test";
import { type TripPlant } from "./trip.ts";
import { addDays, daysBetween, isDate, sitterText, viennaDate } from "./trip-text.ts";

const plant = (name: string, room: string) => ({ id: name, name, room }) as TripPlant;

test("die Liste nennt Tage, Mengen, Ausnahmen und wer nicht durchhält", () => {
  const [monstera, ivy, aloe, basil] = [plant("Monstera", "Wohnzimmer"), plant("Efeutute", "Küche"), plant("Aloe", "Bad"), plant("Basilikum", "Küche")];
  const trip = {
    today: [], before: [], unsure: [], dryRest: [], never: [aloe], fragile: [{ plant: basil, days: 2 }],
    visits: [
      { day: 0, give: [{ plant: monstera, ml: 650, feel: false }] },
      { day: 7, give: [{ plant: ivy, ml: null, feel: true }, { plant: basil, ml: 130, feel: false }] },
    ],
  };
  const de = sitterText(trip, "2026-12-29", "2026-12-26", "2027-01-09", "de");
  for (const part of ["Dienstag, 29. Dezember", "Monstera: 650 ml", "Dienstag, 5. Januar", "Efeutute: etwas Wasser, nur wenn", "Basilikum: 130 ml", "NICHT gießen: Aloe", "nicht an dir: Basilikum"]) {
    assert.ok(de.includes(part), `${part}\n${de}`);
  }
  assert.ok(de.indexOf("Monstera") < de.indexOf("Efeutute"));
  assert.match(sitterText(trip, "2026-12-29", "2026-12-26", "2027-01-09", "en"), /Monstera: 650 ml/);
});

test("Tage zählen in Wien, auch um Mitternacht und bei der Zeitumstellung", () => {
  assert.equal(viennaDate(Date.parse("2026-07-01T22:30:00Z")), "2026-07-02");
  assert.equal(viennaDate(Date.parse("2026-12-31T22:30:00Z")), "2026-12-31");
  assert.equal(addDays("2026-03-28", 2), "2026-03-30");
  assert.equal(daysBetween("2026-10-24", "2026-10-26"), 2);
  assert.ok(isDate("2028-02-29") && !isDate("2027-02-29") && !isDate(""));
});
