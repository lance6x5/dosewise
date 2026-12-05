/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// The Today checklist: today's doses, plus yesterday's doses that are still
// open (their window hasn't closed yet), in time order.
import { addDays, ymdOf } from "./time.js";
import { expandDoses } from "./schedule.js";
import { doseStatus, isPending, shouldAlert } from "./doses.js";

/**
 * @typedef {import("./doses.js").DoseStatus} DoseStatus
 * @typedef {import("./doses.js").DoseRecord} DoseRecord
 * @typedef {import("./schedule.js").Dose} Dose
 * @typedef {{ dose: Dose, record: DoseRecord|undefined, status: DoseStatus, isToday: boolean }} TodayRow
 */

/**
 * @param {{ id: string, times: string[], days: number[], startDate: string, endDate: string|null }[]} meds
 * @param {Record<string, DoseRecord>} records
 * @param {number} now
 * @param {number} windowMin
 * @returns {TodayRow[]}
 */
export function todayRows(meds, records, now, windowMin) {
  const today = ymdOf(now);
  /** @type {TodayRow[]} */
  const rows = [];
  for (const dose of expandDoses(meds, addDays(today, -1), today)) {
    const record = records[dose.key];
    const status = doseStatus(dose, record, now, windowMin);
    const isToday = dose.date === today;
    if (isToday || isPending(status)) rows.push({ dose, record, status, isToday });
  }
  return rows;
}

/** Today's doses that still need an answer. @param {TodayRow[]} rows */
export function pendingToday(rows) {
  return rows.filter((r) => r.isToday && isPending(r.status)).length;
}

/**
 * Doses whose reminder should fire on this tick.
 * @param {{ id: string, times: string[], days: number[], startDate: string, endDate: string|null }[]} meds
 * @param {Record<string, DoseRecord>} records
 * @param {number} lastTick
 * @param {number} now
 * @param {number} windowMin
 * @returns {Dose[]}
 */
export function alertsFor(meds, records, lastTick, now, windowMin) {
  const today = ymdOf(now);
  return expandDoses(meds, addDays(today, -1), today).filter((d) =>
    shouldAlert(d, records[d.key], lastTick, now, windowMin),
  );
}

/**
 * A predicate for estimateRunOut: a dose uses up stock only while it can still be taken.
 * @param {Record<string, DoseRecord>} records
 * @param {number} now
 * @param {number} windowMin
 * @returns {(dose: Dose) => boolean}
 */
export function countsForStock(records, now, windowMin) {
  return (dose) => isPending(doseStatus(dose, records[dose.key], now, windowMin));
}
