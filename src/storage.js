/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Saves the app's data in this browser's localStorage. Everything stays on the device.
import { emptyData } from "./core/store.js";
import { migrateStored, STORED_VERSION } from "./core/migrate.js";

/** @typedef {import("./core/store.js").AppData} AppData */

export const STORAGE_KEY = "dosewise.data.v1";

/** @returns {Storage|null} */
export function getStorage() {
  try {
    const s = window.localStorage;
    s.getItem(STORAGE_KEY);
    return s;
  } catch {
    return null;
  }
}

/**
 * @param {Storage|null} storage
 * @param {number} now
 * @returns {{ data: AppData, problem: string|null }}
 */
export function loadData(storage, now = Date.now()) {
  if (!storage) {
    return {
      data: emptyData(),
      problem: "This browser will not save data here, so changes are lost when you close the page.",
    };
  }
  let raw;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return { data: emptyData(), problem: "This browser would not let Dosewise read its saved data." };
  }
  if (raw === null) return { data: emptyData(), problem: null };
  try {
    const parsed = migrateStored(JSON.parse(raw), now);
    if (parsed.ok) return { data: parsed.data, problem: null };
    // Keep the damaged copy aside so nothing is lost, then start clean.
    storage.setItem(`${STORAGE_KEY}.damaged`, raw);
    return {
      data: emptyData(),
      problem: `Your saved data could not be read (${parsed.error}). A copy was kept aside, and Dosewise started with an empty list.`,
    };
  } catch {
    return { data: emptyData(), problem: "Your saved data could not be read. Dosewise started with an empty list." };
  }
}

/**
 * @param {Storage|null} storage
 * @param {AppData} data
 * @returns {boolean} false if the browser refused the save
 */
export function saveData(storage, data) {
  if (!storage) return false;
  try {
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: STORED_VERSION, meds: data.meds, records: data.records, settings: data.settings }),
    );
    return true;
  } catch {
    return false;
  }
}
