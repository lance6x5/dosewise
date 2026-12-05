/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Stock on hand, refill warnings and the estimated run-out date.
import { addDays, daysBetween } from "./time.js";
import { expandDoses } from "./schedule.js";
import { formatAmount } from "./medication.js";

/**
 * Units a dose takes from stock: all of it if less is left.
 * @param {number} stock @param {number} doseAmount
 */
export function unitsConsumed(stock, doseAmount) {
  return Math.min(Math.max(stock, 0), doseAmount);
}

/**
 * Walk the schedule from `fromYmd` and find the first counted dose that the
 * stock can no longer cover. Only doses that `counts` accepts use up stock
 * (doses already taken, skipped or missed do not).
 * @param {{ id: string, times: string[], days: number[], startDate: string, endDate: string|null, doseAmount: number }} med
 * @param {number} stock
 * @param {string} fromYmd
 * @param {(dose: import("./schedule.js").Dose) => boolean} [counts]
 * @param {number} [horizonDays]
 * @returns {{ runOutYmd: string|null, daysLeft: number|null }}
 */
export function estimateRunOut(med, stock, fromYmd, counts = () => true, horizonDays = 730) {
  if (!(med.doseAmount > 0)) return { runOutYmd: null, daysLeft: null };
  let left = stock;
  for (const dose of expandDoses([med], fromYmd, addDays(fromYmd, horizonDays))) {
    if (!counts(dose)) continue;
    if (left < med.doseAmount) {
      return { runOutYmd: dose.date, daysLeft: daysBetween(fromYmd, dose.date) };
    }
    left -= med.doseAmount;
  }
  return { runOutYmd: null, daysLeft: null };
}

/**
 * @param {{ refillAt: number, refillUnit: 'days'|'units', doseUnit: string }} med
 * @param {number} stock
 * @param {number|null} daysLeft  From estimateRunOut
 * @returns {{ level: 'out'|'low', message: string } | null}
 */
export function refillWarning(med, stock, daysLeft) {
  if (stock <= 0) return { level: "out", message: "Out of stock." };
  if (med.refillUnit === "units") {
    if (stock > med.refillAt) return null;
    return {
      level: "low",
      message: `${formatAmount(stock)} ${med.doseUnit} left, at or below your warning of ${formatAmount(med.refillAt)}.`,
    };
  }
  if (daysLeft === null || daysLeft > med.refillAt) return null;
  return {
    level: "low",
    message: `About ${daysLeft} day${daysLeft === 1 ? "" : "s"} of stock left, within your warning of ${med.refillAt} day${med.refillAt === 1 ? "" : "s"}.`,
  };
}
