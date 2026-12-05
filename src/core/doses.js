/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// What state each dose is in at a given moment. Pure: the caller passes the
// clock (`now`), so every rule can be tested with a fixed time.
import { MINUTE_MS } from "./time.js";

/** A dose becomes "overdue" this long after its time, while still inside its window. */
export const OVERDUE_AFTER_MIN = 30;
/** Choices for "mark as missed after", in minutes. */
export const WINDOW_OPTIONS = [30, 60, 120, 180, 240, 360, 720];
export const SNOOZE_OPTIONS = [10, 15, 30];

/** @typedef {'upcoming'|'due'|'overdue'|'snoozed'|'taken'|'skipped'|'missed'} DoseStatus */
/**
 * What the person recorded. A dose with no record and past its window is "missed".
 * @typedef {Object} DoseRecord
 * @property {'taken'|'skipped'|'snoozed'} status
 * @property {number} at              When the record was made (epoch ms)
 * @property {number} [snoozedUntil]  Epoch ms, for snoozed doses
 * @property {string} [reason]        Optional note for a skipped dose
 * @property {number} [used]          Units taken from stock (given back on undo)
 */

const PENDING = new Set(["upcoming", "due", "overdue", "snoozed"]);

/** @param {DoseStatus} status */
export function isPending(status) {
  return PENDING.has(status);
}

/**
 * @param {{ at: number }} dose
 * @param {DoseRecord|undefined} record
 * @param {number} now
 * @param {number} windowMin
 * @returns {DoseStatus}
 */
export function doseStatus(dose, record, now, windowMin) {
  if (record) {
    if (record.status === "taken") return "taken";
    if (record.status === "skipped") return "skipped";
  }
  if (now >= dose.at + windowMin * MINUTE_MS) return "missed";
  if (record && record.status === "snoozed" && record.snoozedUntil !== undefined && now < record.snoozedUntil) {
    return "snoozed";
  }
  if (now < dose.at) return "upcoming";
  if (now >= dose.at + OVERDUE_AFTER_MIN * MINUTE_MS) return "overdue";
  return "due";
}

/**
 * Should a reminder fire on this clock tick? It fires once: when a dose comes
 * due, or when a snooze runs out. Ticks are (lastTick, now].
 * @param {{ at: number }} dose
 * @param {DoseRecord|undefined} record
 * @param {number} lastTick
 * @param {number} now
 * @param {number} windowMin
 */
export function shouldAlert(dose, record, lastTick, now, windowMin) {
  const status = doseStatus(dose, record, now, windowMin);
  if (!isPending(status) || status === "snoozed") return false;
  const dueAt =
    record && record.status === "snoozed" && record.snoozedUntil !== undefined ? record.snoozedUntil : dose.at;
  return dueAt > lastTick && dueAt <= now;
}
