/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { applyBackup, clearRecord, emptyData, markSkipped, markTaken, removeMedication, snoozeDose, upsertMedication } from "../../src/core/store.js";
import { med, at } from "./helpers.js";

const KEY = "m1|2026-12-04|08:00";
const NOW = at(2026, 12, 4, 8, 5);

/** @returns {import("../../src/core/store.js").AppData} */
function withMed(over = {}) {
  return upsertMedication(emptyData(), med({ stock: 10, doseAmount: 2, ...over }));
}

test("marking a dose taken takes its units from stock and records how many", () => {
  const next = markTaken(withMed(), KEY, NOW);
  assert.equal(next.meds[0].stock, 8);
  assert.deepEqual(next.records[KEY], { status: "taken", at: NOW, used: 2 });
});

test("taking a dose twice does not take the stock twice", () => {
  const once = markTaken(withMed(), KEY, NOW);
  assert.equal(markTaken(once, KEY, NOW + 1000), once);
  assert.equal(once.meds[0].stock, 8);
});

test("undoing a taken dose gives its units back", () => {
  const taken = markTaken(withMed(), KEY, NOW);
  const undone = clearRecord(taken, KEY);
  assert.equal(undone.meds[0].stock, 10);
  assert.equal(undone.records[KEY], undefined);
});

test("a dose with less stock left only takes what is there", () => {
  const next = markTaken(withMed({ stock: 1 }), KEY, NOW);
  assert.equal(next.meds[0].stock, 0);
  assert.equal(next.records[KEY].used, 1);
  assert.equal(clearRecord(next, KEY).meds[0].stock, 1);
});

test("switching a taken dose to skipped gives the stock back", () => {
  const taken = markTaken(withMed(), KEY, NOW);
  const skipped = markSkipped(taken, KEY, "  felt sick  ", NOW + 1);
  assert.equal(skipped.meds[0].stock, 10);
  assert.deepEqual(skipped.records[KEY], { status: "skipped", at: NOW + 1, reason: "felt sick" });
});

test("a skip without a reason keeps no reason", () => {
  const skipped = markSkipped(withMed(), KEY, "   ", NOW);
  assert.equal(skipped.records[KEY].reason, undefined);
});

test("snoozing records the snooze end and leaves stock alone", () => {
  const snoozed = snoozeDose(withMed(), KEY, 15, NOW);
  assert.equal(snoozed.records[KEY].snoozedUntil, NOW + 15 * 60_000);
  assert.equal(snoozed.meds[0].stock, 10);
});

test("a dose for a medicine that no longer exists changes nothing", () => {
  const data = withMed();
  assert.equal(markTaken(data, "gone|2026-12-04|08:00", NOW), data);
});

test("removing a medicine removes its dose records too", () => {
  let data = withMed();
  data = upsertMedication(data, med({ id: "other" }));
  data = markTaken(data, KEY, NOW);
  data = markTaken(data, "other|2026-12-04|08:00", NOW);
  const after = removeMedication(data, "m1");
  assert.deepEqual(after.meds.map((m) => m.id), ["other"]);
  assert.deepEqual(Object.keys(after.records), ["other|2026-12-04|08:00"]);
});

test("applying a backup keeps this device's PIN and acknowledgement", () => {
  const base = { ...emptyData(), settings: { windowMinutes: 120, ackAt: 5, sound: true, pin: { algo: "PBKDF2-SHA256", salt: "s", hash: "h", iterations: 1000 } } };
  const next = applyBackup(base, { medications: [med({ id: "new" })], records: {}, windowMinutes: 60 });
  assert.deepEqual(next.meds.map((m) => m.id), ["new"]);
  assert.equal(next.settings.windowMinutes, 60);
  assert.equal(next.settings.ackAt, 5);
  assert.equal(next.settings.pin?.hash, "h");
});
