/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// A medicine as the person enters it: what it is, how much, when, and how much
// is left. Validation is shared by the form and by backup import, so both
// accept exactly the same data.
import { isYmd, parseHm } from "./time.js";

export const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

/** @typedef {'days'|'units'} RefillUnit */
/**
 * @typedef {Object} Medication
 * @property {string} id
 * @property {string} name
 * @property {string} strength       Free text, e.g. "10 mg"
 * @property {string} form           Free text, e.g. "tablet"
 * @property {number} doseAmount     Units taken per dose
 * @property {string} doseUnit       Free text, e.g. "tablet"
 * @property {string} instructions   Free text, e.g. "with food"
 * @property {string[]} times        "HH:MM", sorted, unique
 * @property {number[]} days         0 (Sunday) to 6, sorted, unique, never empty
 * @property {string} startDate      "YYYY-MM-DD"
 * @property {string|null} endDate   "YYYY-MM-DD" or null for no end
 * @property {number} stock          Units in stock
 * @property {number} refillAt       Warn when stock is at or below this (in days or units)
 * @property {RefillUnit} refillUnit
 * @property {number} createdAt
 */

/**
 * Check a medicine from the form or from a backup file.
 * @param {Record<string, unknown>} raw
 * @param {{ now: number, requireId?: boolean }} ctx  requireId: a backup must carry an id; the form makes one
 * @returns {{ ok: true, value: Medication } | { ok: false, errors: Record<string, string> }}
 */
export function validateMedication(raw, ctx) {
  /** @type {Record<string, string>} */
  const errors = {};

  /** @param {string} key @param {number} max */
  const text = (key, max) => {
    const v = raw[key];
    if (v === undefined || v === null) return "";
    if (typeof v !== "string") {
      errors[key] = "Use plain text.";
      return "";
    }
    const t = v.trim();
    if (t.length > max) errors[key] = `Keep this under ${max} characters.`;
    return t;
  };

  /** @param {string} key @param {number} min @param {number} max @param {string} message */
  const amount = (key, min, max, message) => {
    const v = raw[key];
    const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
    if (!Number.isFinite(n) || n < min || n > max) {
      errors[key] = message;
      return 0;
    }
    return n;
  };

  const name = text("name", 80);
  if (!name) errors.name = "Enter the medicine name.";
  const strength = text("strength", 40);
  const form = text("form", 40);
  const doseUnit = text("doseUnit", 24);
  if (!doseUnit) errors.doseUnit = "Say the unit, for example tablet.";
  const instructions = text("instructions", 200);

  const doseAmount = amount("doseAmount", 0.01, 1000, "Enter how many units make one dose (above zero).");
  const stock = amount("stock", 0, 100000, "Enter how many units you have (0 or more).");

  /** @type {RefillUnit} */
  const refillUnit = raw.refillUnit === "units" ? "units" : "days";
  if (raw.refillUnit !== undefined && raw.refillUnit !== "" && raw.refillUnit !== "days" && raw.refillUnit !== "units") {
    errors.refillUnit = "Choose days or units.";
  }
  const refillAt = amount(
    "refillAt",
    0,
    refillUnit === "units" ? 100000 : 365,
    refillUnit === "units" ? "Enter a warning level in units (0 or more)." : "Enter a warning level in days (0 to 365).",
  );

  const rawTimes = Array.isArray(raw.times) ? raw.times : [];
  /** @type {string[]} */
  const times = [];
  let timeError = "";
  for (const t of rawTimes) {
    const s = typeof t === "string" ? t.trim() : "";
    if (!s) continue;
    if (!parseHm(s)) {
      timeError = "Use the 24-hour form, for example 08:00.";
      continue;
    }
    if (!times.includes(s)) times.push(s);
  }
  times.sort();
  if (timeError) errors.times = timeError;
  else if (times.length === 0) errors.times = "Add at least one time.";
  else if (times.length > 12) errors.times = "Up to 12 times a day.";

  const rawDays = Array.isArray(raw.days) ? raw.days : [];
  const days = [...new Set(rawDays.map(Number))]
    .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
    .sort((a, b) => a - b);
  if (days.length === 0) errors.days = "Choose at least one day.";

  const startDate = typeof raw.startDate === "string" ? raw.startDate : "";
  if (!isYmd(startDate)) errors.startDate = "Choose a start date.";
  const endText = typeof raw.endDate === "string" ? raw.endDate.trim() : "";
  /** @type {string|null} */
  let endDate = null;
  if (endText) {
    if (!isYmd(endText)) errors.endDate = "Use a real date, or leave this empty.";
    else if (isYmd(startDate) && endText < startDate) errors.endDate = "The end date is before the start date.";
    else endDate = endText;
  }

  const rawId = typeof raw.id === "string" ? raw.id : "";
  /** @type {string} */
  let id;
  if (ctx.requireId || rawId) {
    if (!ID_RE.test(rawId)) errors.id = "This medicine has no valid id.";
    id = rawId;
  } else {
    id = newId();
  }

  const createdAt =
    typeof raw.createdAt === "number" && Number.isFinite(raw.createdAt) && raw.createdAt >= 0 ? raw.createdAt : ctx.now;

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      id,
      name,
      strength,
      form,
      doseAmount,
      doseUnit,
      instructions,
      times,
      days,
      startDate,
      endDate,
      stock,
      refillAt,
      refillUnit,
      createdAt,
    },
  };
}

/** @returns {string} */
export function newId() {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === "function") return c.randomUUID();
  return `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

/** Plain number for display: 2 stays "2", 0.5 stays "0.5". @param {number} n */
export function formatAmount(n) {
  return Number.isInteger(n) ? String(n) : String(Number(n.toFixed(2)));
}

/** e.g. "Every day at 08:00, 20:00" or "Mon, Wed at 08:00". @param {Medication} med */
export function scheduleSummary(med) {
  const when = med.days.length === 7 ? "Every day" : med.days.map((d) => DAYS[d]).join(", ");
  return `${when} at ${med.times.join(", ")}`;
}

/** @param {Medication} med */
export function doseLabel(med) {
  return `${formatAmount(med.doseAmount)} ${med.doseUnit}`;
}

/** @param {Medication} med */
export function strengthLabel(med) {
  return [med.strength, med.form].filter(Boolean).join(" ");
}
