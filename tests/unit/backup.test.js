/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildBackup, parseBackup, BACKUP_FORMAT, MAX_IMPORT_CHARS } from "../../src/core/backup.js";
import { emptyData, markTaken, upsertMedication } from "../../src/core/store.js";
import { med, at } from "./helpers.js";

const NOW = at(2026, 12, 4, 9, 0);

/** A small but real data set. */
function sample() {
  let data = upsertMedication(emptyData(), med({ id: "abc-1", stock: 10, times: ["08:00", "20:00"] }));
  data = markTaken(data, "abc-1|2026-12-04|08:00", NOW);
  data = { ...data, settings: { ...data.settings, windowMinutes: 180, pin: { algo: "PBKDF2-SHA256", salt: "c2FsdA==", hash: "aGFzaA==", iterations: 210000 } } };
  return data;
}

test("a backup round-trips: what goes out comes back in", () => {
  const text = JSON.stringify(buildBackup(sample(), NOW));
  const r = parseBackup(text, NOW);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.value.medications.length, 1);
  assert.equal(r.value.medications[0].id, "abc-1");
  assert.deepEqual(r.value.medications[0].times, ["08:00", "20:00"]);
  assert.equal(r.value.medications[0].stock, 9);
  assert.equal(r.value.records["abc-1|2026-12-04|08:00"].status, "taken");
  assert.equal(r.value.windowMinutes, 180);
});

test("the PIN and its hash are never exported", () => {
  const text = JSON.stringify(buildBackup(sample(), NOW));
  assert.equal(text.includes("aGFzaA=="), false);
  assert.equal(text.includes("PBKDF2"), false);
  assert.equal(text.includes('"pin"'), false);
});

test("the export is marked with the format and version", () => {
  const b = buildBackup(sample(), NOW);
  assert.equal(b.format, BACKUP_FORMAT);
  assert.equal(b.version, 1);
  assert.equal(b.exportedAt, new Date(NOW).toISOString());
});

test("text that is not JSON is refused", () => {
  const r = parseBackup("{not json", NOW);
  assert.deepEqual(r, { ok: false, errors: ["This file is not valid JSON."] });
});

test("empty, oversized and foreign files are refused", () => {
  assert.equal(parseBackup("   ", NOW).ok, false);
  assert.equal(parseBackup("x".repeat(MAX_IMPORT_CHARS + 1), NOW).ok, false);
  const other = parseBackup(JSON.stringify({ format: "something-else", version: 1 }), NOW);
  assert.deepEqual(other, { ok: false, errors: ["This file is not a Dosewise backup."] });
});

test("a backup from a newer version is refused with a clear message", () => {
  const r = parseBackup(JSON.stringify({ format: BACKUP_FORMAT, version: 2, medications: [] }), NOW);
  assert.equal(r.ok, false);
  assert.match(!r.ok ? r.errors[0] : "", /version 2/);
});

test("bad medicine values are reported with the medicine's number", () => {
  const b = buildBackup(sample(), NOW);
  const bad = JSON.parse(JSON.stringify(b));
  bad.medications[0].times = ["8am"];
  bad.medications.push({ ...bad.medications[0], id: "second", name: "" });
  const r = parseBackup(JSON.stringify(bad), NOW);
  assert.equal(r.ok, false);
  if (r.ok) return;
  assert.ok(r.errors.some((e) => e.startsWith("Medicine 1, times:")));
  assert.ok(r.errors.some((e) => e.startsWith("Medicine 2, name:")));
});

test("a duplicate medicine id is refused", () => {
  const b = JSON.parse(JSON.stringify(buildBackup(sample(), NOW)));
  b.medications.push({ ...b.medications[0] });
  const r = parseBackup(JSON.stringify(b), NOW);
  assert.equal(r.ok, false);
  assert.match(!r.ok ? r.errors.join(" ") : "", /already uses/);
});

test("dose records must belong to a medicine in the file and be well formed", () => {
  const b = JSON.parse(JSON.stringify(buildBackup(sample(), NOW)));
  b.records["ghost|2026-12-04|08:00"] = { status: "taken", at: 1 };
  b.records["abc-1|2026-12-04|08:00"] = { status: "eaten", at: 1 };
  const r = parseBackup(JSON.stringify(b), NOW);
  assert.equal(r.ok, false);
  if (r.ok) return;
  assert.ok(r.errors.includes("A dose record does not belong to a medicine in this file."));
  assert.ok(r.errors.includes("A dose record has an unknown status."));
});

test("a snoozed record needs a snooze time", () => {
  const b = JSON.parse(JSON.stringify(buildBackup(sample(), NOW)));
  b.records["abc-1|2026-12-04|20:00"] = { status: "snoozed", at: 1 };
  const r = parseBackup(JSON.stringify(b), NOW);
  assert.match(!r.ok ? r.errors.join(" ") : "", /snooze time/);
});

test("the window must be one of the allowed choices", () => {
  const b = JSON.parse(JSON.stringify(buildBackup(sample(), NOW)));
  b.settings.windowMinutes = 7;
  const r = parseBackup(JSON.stringify(b), NOW);
  assert.match(!r.ok ? r.errors.join(" ") : "", /window/);
});

test("prototype-pollution keys are not carried into the data", () => {
  const text = '{"format":"dosewise-backup","version":1,"medications":[],"records":{"__proto__":{"status":"taken","at":1}}}';
  const r = parseBackup(text, NOW);
  assert.equal(r.ok, false);
  assert.equal(({}).status, undefined);
});
