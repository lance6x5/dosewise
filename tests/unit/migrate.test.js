/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { migrateStored } from "../../src/core/migrate.js";
import { buildBackup } from "../../src/core/backup.js";
import { emptyData, upsertMedication } from "../../src/core/store.js";
import { med, at } from "./helpers.js";

const NOW = at(2026, 12, 4, 9, 0);

/** What saveData writes. */
function stored() {
  const data = upsertMedication(emptyData(), med({ id: "s-1" }));
  return { version: 1, meds: data.meds, records: data.records, settings: { ...data.settings, ackAt: 42, sound: true } };
}

test("a saved version 1 record loads, keeping the settings", () => {
  const r = migrateStored(JSON.parse(JSON.stringify(stored())), NOW);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.data.meds[0].id, "s-1");
  assert.equal(r.data.settings.ackAt, 42);
  assert.equal(r.data.settings.sound, true);
  assert.equal(r.data.settings.windowMinutes, 120);
});

test("an unknown version is refused rather than guessed at", () => {
  const r = migrateStored({ ...stored(), version: 9 }, NOW);
  assert.equal(r.ok, false);
  assert.match(!r.ok ? r.error : "", /version 9/);
});

test("non-object saved data is refused", () => {
  assert.equal(migrateStored(null, NOW).ok, false);
  assert.equal(migrateStored([1, 2], NOW).ok, false);
});

test("damaged PIN settings are refused, not silently dropped", () => {
  const s = stored();
  const r = migrateStored({ ...s, settings: { ...s.settings, pin: { algo: "PBKDF2-SHA256", salt: 5 } } }, NOW);
  assert.equal(r.ok, false);
});

test("an old-style backup file's medicines are checked the same way", () => {
  const backup = buildBackup({ ...emptyData(), meds: [med({ id: "x-9" })] }, NOW);
  const r = migrateStored({ version: 1, meds: backup.medications, records: {}, settings: {} }, NOW);
  assert.equal(r.ok, true);
});
