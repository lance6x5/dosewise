/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Turns medicines' schedules into dated doses for any range of days.
import { addDays, daysBetween, localInstant, weekdayOf } from "./time.js";

/** Longest range expandDoses will work through (about two years). */
export const MAX_RANGE_DAYS = 800;

/**
 * @typedef {Object} Dose
 * @property {string} key      Stable id: medId|date|time
 * @property {string} medId
 * @property {string} date     "YYYY-MM-DD", the calendar day it belongs to
 * @property {string} time     "HH:MM"
 * @property {number} at       Epoch ms when it is due (local wall-clock time)
 */

/** @param {string} medId @param {string} date @param {string} time */
export function doseKey(medId, date, time) {
  return `${medId}|${date}|${time}`;
}

/**
 * @param {{ days: number[], startDate: string, endDate: string|null }} med
 * @param {string} ymd
 */
export function isActiveOn(med, ymd) {
  if (!med.days.includes(weekdayOf(ymd))) return false;
  if (ymd < med.startDate) return false;
  if (med.endDate !== null && ymd > med.endDate) return false;
  return true;
}

/**
 * All doses from `fromYmd` to `toYmd` inclusive, in time order.
 * @param {{ id: string, times: string[], days: number[], startDate: string, endDate: string|null }[]} meds
 * @param {string} fromYmd
 * @param {string} toYmd
 * @returns {Dose[]}
 */
export function expandDoses(meds, fromYmd, toYmd) {
  const span = daysBetween(fromYmd, toYmd);
  if (span < 0) return [];
  if (span > MAX_RANGE_DAYS) throw new RangeError(`Range is longer than ${MAX_RANGE_DAYS} days`);
  /** @type {Dose[]} */
  const out = [];
  for (let i = 0; i <= span; i++) {
    const date = addDays(fromYmd, i);
    for (const med of meds) {
      if (!isActiveOn(med, date)) continue;
      for (const time of med.times) {
        out.push({ key: doseKey(med.id, date, time), medId: med.id, date, time, at: localInstant(date, time) });
      }
    }
  }
  out.sort((a, b) => a.at - b.at || (a.medId < b.medId ? -1 : a.medId > b.medId ? 1 : 0));
  return out;
}
