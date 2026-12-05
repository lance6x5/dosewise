/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Export and import of the JSON backup. Import checks every field, so a file
// that was edited by hand, or that comes from elsewhere, can't put bad data in
// the app. The PIN is never exported.
import { validateMedication } from "./medication.js";
import { WINDOW_OPTIONS } from "./doses.js";
import { isYmd } from "./time.js";

/**
 * @typedef {import("./medication.js").Medication} Medication
 * @typedef {import("./doses.js").DoseRecord} DoseRecord
 * @typedef {import("./store.js").AppData} AppData
 */

export const BACKUP_FORMAT = "dosewise-backup";
export const BACKUP_VERSION = 1;
export const MAX_IMPORT_CHARS = 5_000_000;
export const MAX_MEDICINES = 200;
export const MAX_RECORDS = 50_000;

const RECORD_KEY_RE = /^([A-Za-z0-9_-]{1,64})\|(\d{4}-\d{2}-\d{2})\|([01]\d|2[0-3]):[0-5]\d$/;

/** @param {unknown} v @returns {v is Record<string, unknown>} */
export function isObject(v) {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/**
 * @param {AppData} data
 * @param {number} now
 */
export function buildBackup(data, now) {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date(now).toISOString(),
    settings: { windowMinutes: data.settings.windowMinutes },
    medications: data.meds,
    records: data.records,
  };
}

/**
 * @param {unknown[]} list
 * @param {number} now
 * @returns {{ meds: Medication[], errors: string[] }}
 */
export function checkMedications(list, now) {
  /** @type {string[]} */
  const errors = [];
  /** @type {Medication[]} */
  const meds = [];
  if (list.length > MAX_MEDICINES) {
    return { meds, errors: [`There are more than ${MAX_MEDICINES} medicines.`] };
  }
  const seen = new Set();
  list.forEach((raw, i) => {
    if (!isObject(raw)) {
      errors.push(`Medicine ${i + 1} is not an object.`);
      return;
    }
    const r = validateMedication(raw, { now, requireId: true });
    if (!r.ok) {
      for (const [field, message] of Object.entries(r.errors)) errors.push(`Medicine ${i + 1}, ${field}: ${message}`);
      return;
    }
    if (seen.has(r.value.id)) {
      errors.push(`Medicine ${i + 1} has an id that another medicine already uses.`);
      return;
    }
    seen.add(r.value.id);
    meds.push(r.value);
  });
  return { meds, errors };
}

/**
 * @param {unknown} raw
 * @param {Set<string>} medIds
 * @returns {{ records: Record<string, DoseRecord>, errors: string[] }}
 */
export function checkRecords(raw, medIds) {
  /** @type {string[]} */
  const errors = [];
  /** @type {Record<string, DoseRecord>} */
  const records = {};
  if (!isObject(raw)) return { records, errors: ["Dose records must be an object."] };
  const entries = Object.entries(raw);
  if (entries.length > MAX_RECORDS) return { records, errors: [`There are more than ${MAX_RECORDS} dose records.`] };
  for (const [key, value] of entries) {
    const m = RECORD_KEY_RE.exec(key);
    if (!m || !medIds.has(m[1]) || !isYmd(m[2])) {
      errors.push(`A dose record does not belong to a medicine in this file.`);
      continue;
    }
    if (!isObject(value)) {
      errors.push(`A dose record is not an object.`);
      continue;
    }
    const status = value.status;
    if (status !== "taken" && status !== "skipped" && status !== "snoozed") {
      errors.push(`A dose record has an unknown status.`);
      continue;
    }
    const at = value.at;
    if (typeof at !== "number" || !Number.isFinite(at) || at < 0) {
      errors.push(`A dose record has no valid time.`);
      continue;
    }
    /** @type {DoseRecord} */
    const rec = { status, at };
    if (status === "snoozed") {
      const until = value.snoozedUntil;
      if (typeof until !== "number" || !Number.isFinite(until)) {
        errors.push(`A snoozed dose has no valid snooze time.`);
        continue;
      }
      rec.snoozedUntil = until;
    }
    if (value.reason !== undefined) {
      if (typeof value.reason !== "string" || value.reason.length > 200) {
        errors.push(`A dose reason is not text of 200 characters or fewer.`);
        continue;
      }
      if (value.reason.trim()) rec.reason = value.reason.trim();
    }
    if (value.used !== undefined) {
      const used = value.used;
      if (typeof used !== "number" || !Number.isFinite(used) || used < 0 || used > 100000) {
        errors.push(`A dose record has an invalid amount used.`);
        continue;
      }
      rec.used = used;
    }
    records[key] = rec;
  }
  return { records, errors };
}

/**
 * @param {unknown} raw
 * @returns {{ windowMinutes: number, errors: string[] }}
 */
export function checkWindow(raw) {
  if (raw === undefined) return { windowMinutes: 120, errors: [] };
  if (typeof raw === "number" && WINDOW_OPTIONS.includes(raw)) return { windowMinutes: raw, errors: [] };
  return { windowMinutes: 120, errors: ["The missed-dose window is not one of the allowed times."] };
}

/**
 * Reads a backup file's text. Nothing is changed until the caller applies it.
 * @param {string} text
 * @param {number} now
 * @returns {{ ok: true, value: { medications: Medication[], records: Record<string, DoseRecord>, windowMinutes: number } } | { ok: false, errors: string[] }}
 */
export function parseBackup(text, now) {
  /** @param {string[]} errors */
  const fail = (errors) => ({ ok: /** @type {const} */ (false), errors: errors.slice(0, 20) });
  if (typeof text !== "string" || text.trim() === "") return fail(["The file is empty."]);
  if (text.length > MAX_IMPORT_CHARS) return fail(["The file is too large to be a Dosewise backup."]);
  /** @type {unknown} */
  let obj;
  try {
    obj = JSON.parse(text);
  } catch {
    return fail(["This file is not valid JSON."]);
  }
  if (!isObject(obj) || obj.format !== BACKUP_FORMAT) return fail(["This file is not a Dosewise backup."]);
  if (obj.version !== BACKUP_VERSION) {
    return fail([`This backup is version ${String(obj.version)}, which this version of Dosewise cannot read.`]);
  }
  if (!Array.isArray(obj.medications)) return fail(["The medicines list is missing."]);
  const meds = checkMedications(obj.medications, now);
  const ids = new Set(meds.meds.map((m) => m.id));
  const recs = checkRecords(obj.records ?? {}, ids);
  const win = checkWindow(isObject(obj.settings) ? obj.settings.windowMinutes : undefined);
  const errors = [...meds.errors, ...recs.errors, ...win.errors];
  if (errors.length > 0) return fail(errors);
  return {
    ok: true,
    value: { medications: meds.meds, records: recs.records, windowMinutes: win.windowMinutes },
  };
}
