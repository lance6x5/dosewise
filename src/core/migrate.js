/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Reads what was saved in this browser. Version 1 is the only layout so far;
// anything else is refused rather than guessed at, so nothing is lost silently.
import { checkMedications, checkRecords, checkWindow, isObject } from "./backup.js";
import { PIN_ALGO } from "./pin.js";

/** @typedef {import("./store.js").AppData} AppData */

export const STORED_VERSION = 1;

/**
 * @param {unknown} pin
 * @returns {import("./pin.js").PinRecord | null}
 */
function checkPin(pin) {
  if (pin === null || pin === undefined) return null;
  if (!isObject(pin)) return null;
  const { algo, salt, hash, iterations } = pin;
  if (algo !== PIN_ALGO || typeof salt !== "string" || typeof hash !== "string") return null;
  if (typeof iterations !== "number" || !Number.isInteger(iterations) || iterations < 1000) return null;
  if (salt.length > 100 || hash.length > 200) return null;
  return { algo, salt, hash, iterations };
}

/**
 * @param {unknown} raw
 * @param {number} now
 * @returns {{ ok: true, data: AppData } | { ok: false, error: string }}
 */
export function migrateStored(raw, now) {
  if (!isObject(raw)) return { ok: false, error: "The saved data is not in a form Dosewise knows." };
  if (raw.version !== STORED_VERSION) {
    return { ok: false, error: `The saved data is version ${String(raw.version)}, which this version cannot read.` };
  }
  if (!Array.isArray(raw.meds)) return { ok: false, error: "The saved medicines list is missing." };
  const meds = checkMedications(raw.meds, now);
  if (meds.errors.length > 0) return { ok: false, error: meds.errors[0] };
  const ids = new Set(meds.meds.map((m) => m.id));
  const recs = checkRecords(raw.records ?? {}, ids);
  if (recs.errors.length > 0) return { ok: false, error: recs.errors[0] };
  const settings = isObject(raw.settings) ? raw.settings : {};
  const win = checkWindow(settings.windowMinutes);
  const ackAt = typeof settings.ackAt === "number" && Number.isFinite(settings.ackAt) ? settings.ackAt : null;
  const pin = checkPin(settings.pin);
  if (settings.pin !== undefined && settings.pin !== null && pin === null) {
    return { ok: false, error: "The saved PIN settings are damaged." };
  }
  return {
    ok: true,
    data: {
      meds: meds.meds,
      records: recs.records,
      settings: { windowMinutes: win.windowMinutes, ackAt, sound: settings.sound === true, pin },
    },
  };
}
