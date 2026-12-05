/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Changes to the app's data. Each function takes the data and returns new data;
// nothing is mutated, so the UI can compare before and after.
import { MINUTE_MS } from "./time.js";
import { unitsConsumed } from "./stock.js";

/**
 * @typedef {import("./medication.js").Medication} Medication
 * @typedef {import("./doses.js").DoseRecord} DoseRecord
 * @typedef {{ windowMinutes: number, ackAt: number|null, sound: boolean, pin: import("./pin.js").PinRecord|null }} Settings
 * @typedef {{ meds: Medication[], records: Record<string, DoseRecord>, settings: Settings }} AppData
 */

/** @returns {AppData} */
export function emptyData() {
  return { meds: [], records: {}, settings: { windowMinutes: 120, ackAt: null, sound: false, pin: null } };
}

/** @param {string} key */
export function medIdOf(key) {
  return key.split("|")[0];
}

/**
 * @param {AppData} data
 * @param {Medication} med
 * @returns {AppData}
 */
export function upsertMedication(data, med) {
  const exists = data.meds.some((m) => m.id === med.id);
  const meds = exists ? data.meds.map((m) => (m.id === med.id ? med : m)) : [...data.meds, med];
  return { ...data, meds };
}

/** Removes the medicine and its dose records. @param {AppData} data @param {string} id */
export function removeMedication(data, id) {
  /** @type {Record<string, DoseRecord>} */
  const records = {};
  for (const [key, rec] of Object.entries(data.records)) {
    if (medIdOf(key) !== id) records[key] = rec;
  }
  return { ...data, meds: data.meds.filter((m) => m.id !== id), records };
}

/**
 * Removes the record for a dose. A taken dose gives its units back to stock.
 * @param {AppData} data @param {string} key
 * @returns {AppData}
 */
export function clearRecord(data, key) {
  const prev = data.records[key];
  if (!prev) return data;
  let next = data;
  if (prev.status === "taken" && prev.used) {
    const med = data.meds.find((m) => m.id === medIdOf(key));
    if (med) next = upsertMedication(next, { ...med, stock: med.stock + prev.used });
  }
  const records = { ...next.records };
  delete records[key];
  return { ...next, records };
}

/**
 * @param {AppData} data @param {string} key @param {DoseRecord} rec
 * @returns {AppData}
 */
function setRecord(data, key, rec) {
  return { ...data, records: { ...data.records, [key]: rec } };
}

/**
 * Marks a dose taken and takes its units from stock. Taking a dose that is
 * already taken changes nothing.
 * @param {AppData} data @param {string} key @param {number} now
 * @returns {AppData}
 */
export function markTaken(data, key, now) {
  const prev = data.records[key];
  if (prev && prev.status === "taken") return data;
  const base = clearRecord(data, key);
  const med = base.meds.find((m) => m.id === medIdOf(key));
  if (!med) return data;
  const used = unitsConsumed(med.stock, med.doseAmount);
  const updated = upsertMedication(base, { ...med, stock: med.stock - used });
  return setRecord(updated, key, { status: "taken", at: now, used });
}

/**
 * @param {AppData} data @param {string} key @param {string} reason @param {number} now
 * @returns {AppData}
 */
export function markSkipped(data, key, reason, now) {
  const base = clearRecord(data, key);
  const text = reason.trim().slice(0, 200);
  return setRecord(base, key, text ? { status: "skipped", at: now, reason: text } : { status: "skipped", at: now });
}

/**
 * @param {AppData} data @param {string} key @param {number} minutes @param {number} now
 * @returns {AppData}
 */
export function snoozeDose(data, key, minutes, now) {
  const base = clearRecord(data, key);
  return setRecord(base, key, { status: "snoozed", at: now, snoozedUntil: now + minutes * MINUTE_MS });
}

/**
 * Keeps what the backup carries (medicines, records, window); keeps this
 * device's own settings such as the PIN and the acknowledgement.
 * @param {AppData} data
 * @param {{ medications: Medication[], records: Record<string, DoseRecord>, windowMinutes: number }} backup
 * @returns {AppData}
 */
export function applyBackup(data, backup) {
  return {
    ...data,
    meds: backup.medications,
    records: backup.records,
    settings: { ...data.settings, windowMinutes: backup.windowMinutes },
  };
}
