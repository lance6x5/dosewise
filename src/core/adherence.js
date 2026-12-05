/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// How often doses were taken. Only doses that are settled count: taken,
// skipped, or missed. Doses still to come are left out of the percentage.
import { doseStatus } from "./doses.js";

/**
 * @typedef {import("./doses.js").DoseRecord} DoseRecord
 * @typedef {import("./schedule.js").Dose} Dose
 */

/**
 * @param {Dose[]} doses
 * @param {Record<string, DoseRecord>} records
 * @param {number} now
 * @param {number} windowMin
 * @returns {{ taken: number, skipped: number, missed: number, settled: number, percent: number | null }}
 */
export function adherence(doses, records, now, windowMin) {
  let taken = 0;
  let skipped = 0;
  let missed = 0;
  for (const dose of doses) {
    const status = doseStatus(dose, records[dose.key], now, windowMin);
    if (status === "taken") taken++;
    else if (status === "skipped") skipped++;
    else if (status === "missed") missed++;
  }
  const settled = taken + skipped + missed;
  return { taken, skipped, missed, settled, percent: settled === 0 ? null : Math.round((taken * 100) / settled) };
}

/**
 * The state of one calendar day, for the log.
 * @param {Dose[]} doses
 * @param {Record<string, DoseRecord>} records
 * @param {number} now
 * @param {number} windowMin
 * @returns {'none'|'pending'|'all'|'some'|'missed'|'skipped'}
 */
export function daySummary(doses, records, now, windowMin) {
  if (doses.length === 0) return "none";
  let taken = 0;
  let pending = 0;
  let missed = 0;
  for (const dose of doses) {
    const status = doseStatus(dose, records[dose.key], now, windowMin);
    if (status === "taken") taken++;
    else if (status === "missed") missed++;
    else if (status === "upcoming" || status === "due" || status === "overdue" || status === "snoozed") pending++;
  }
  if (pending > 0) return "pending";
  if (taken === doses.length) return "all";
  if (taken > 0) return "some";
  if (missed > 0) return "missed";
  return "skipped";
}
