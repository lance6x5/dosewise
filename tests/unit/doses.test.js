/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { doseStatus, isPending, shouldAlert, OVERDUE_AFTER_MIN, WINDOW_OPTIONS } from "../../src/core/doses.js";
import { at } from "./helpers.js";

const dose = { at: at(2026, 12, 4, 8, 0) };
/** @param {number} m minutes after 08:00 */
const minutes = (m) => at(2026, 12, 4, 8, 0) + m * 60_000;

test("before the time a dose is upcoming", () => {
  assert.equal(doseStatus(dose, undefined, minutes(-1), 120), "upcoming");
});

test("at the time it is due, and overdue after 30 minutes", () => {
  assert.equal(doseStatus(dose, undefined, minutes(0), 120), "due");
  assert.equal(doseStatus(dose, undefined, minutes(OVERDUE_AFTER_MIN - 1), 120), "due");
  assert.equal(doseStatus(dose, undefined, minutes(OVERDUE_AFTER_MIN), 120), "overdue");
  assert.equal(doseStatus(dose, undefined, minutes(119), 120), "overdue");
});

test("with no record, the dose is missed exactly when its window ends", () => {
  assert.equal(doseStatus(dose, undefined, minutes(120), 120), "missed");
  assert.equal(doseStatus(dose, undefined, minutes(60), 60), "missed");
  assert.equal(doseStatus(dose, undefined, minutes(59), 60), "overdue");
});

test("a 30-minute window is honoured for missed doses", () => {
  assert.equal(doseStatus(dose, undefined, minutes(29), 30), "due");
  assert.equal(doseStatus(dose, undefined, minutes(30), 30), "missed");
});

test("taken and skipped records win over the clock", () => {
  assert.equal(doseStatus(dose, { status: "taken", at: minutes(5) }, minutes(500), 120), "taken");
  assert.equal(doseStatus(dose, { status: "skipped", at: minutes(5) }, minutes(500), 120), "skipped");
});

test("a late 'taken' is still recorded after the window closed", () => {
  assert.equal(doseStatus(dose, { status: "taken", at: minutes(200) }, minutes(200), 120), "taken");
});

test("a snoozed dose is snoozed until the snooze ends, then due again", () => {
  const snoozed = { status: /** @type {const} */ ("snoozed"), at: minutes(0), snoozedUntil: minutes(10) };
  assert.equal(doseStatus(dose, snoozed, minutes(5), 120), "snoozed");
  assert.equal(doseStatus(dose, snoozed, minutes(10), 120), "due");
  assert.equal(doseStatus(dose, snoozed, minutes(40), 120), "overdue");
});

test("a snooze that runs past the window ends in missed", () => {
  const snoozed = { status: /** @type {const} */ ("snoozed"), at: minutes(0), snoozedUntil: minutes(130) };
  assert.equal(doseStatus(dose, snoozed, minutes(125), 120), "missed");
});

test("pending means not yet answered", () => {
  for (const s of ["upcoming", "due", "overdue", "snoozed"]) {
    assert.equal(isPending(/** @type {any} */ (s)), true);
  }
  for (const s of ["taken", "skipped", "missed"]) {
    assert.equal(isPending(/** @type {any} */ (s)), false);
  }
});

test("a reminder fires once, when the dose comes due", () => {
  assert.equal(shouldAlert(dose, undefined, minutes(-1), minutes(0), 120), true);
  assert.equal(shouldAlert(dose, undefined, minutes(0), minutes(0.5), 120), false);
  assert.equal(shouldAlert(dose, { status: "taken", at: minutes(0) }, minutes(-1), minutes(0), 120), false);
});

test("a reminder fires again when a snooze ends", () => {
  const snoozed = { status: /** @type {const} */ ("snoozed"), at: minutes(0), snoozedUntil: minutes(10) };
  assert.equal(shouldAlert(dose, snoozed, minutes(9), minutes(9.5), 120), false);
  assert.equal(shouldAlert(dose, snoozed, minutes(9.5), minutes(10), 120), true);
});

test("the window options include the default and stay sorted", () => {
  assert.ok(WINDOW_OPTIONS.includes(120));
  assert.deepEqual([...WINDOW_OPTIONS].sort((a, b) => a - b), WINDOW_OPTIONS);
});
