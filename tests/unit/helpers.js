/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
// Shared fixtures for the unit tests. Pure data, no DOM.
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

/** @param {string} rel */
export const fileUrl = (rel) => pathToFileURL(path.join(ROOT, rel)).href;

/**
 * @param {Partial<import("../../src/core/medication.js").Medication>} [over]
 * @returns {import("../../src/core/medication.js").Medication}
 */
export function med(over = {}) {
  return {
    id: "m1",
    name: "Test med",
    strength: "10 mg",
    form: "tablet",
    doseAmount: 1,
    doseUnit: "tablet",
    instructions: "",
    times: ["08:00"],
    days: [0, 1, 2, 3, 4, 5, 6],
    startDate: "2026-12-01",
    endDate: null,
    stock: 20,
    refillAt: 5,
    refillUnit: "days",
    createdAt: 0,
    ...over,
  };
}

/** Local wall-clock instant, so tests read the way a person would write it. */
/** @param {number} y @param {number} mo @param {number} d @param {number} h @param {number} [mi] */
export const at = (y, mo, d, h, mi = 0) => new Date(y, mo - 1, d, h, mi, 0, 0).getTime();
