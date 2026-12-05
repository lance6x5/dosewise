/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Date and time helpers. Calendar dates are "YYYY-MM-DD" strings and are added
// in UTC, so they never shift with the local time zone. Instants (when a dose
// is due) come from local wall-clock time, so 08:00 stays 08:00 when the clocks
// change.

export const MINUTE_MS = 60_000;
export const DAY_MS = 86_400_000;

const YMD_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const HM_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** @param {number} y @param {number} m @param {number} d */
export function fmtYmd(y, m, d) {
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** @param {unknown} s @returns {boolean} */
export function isYmd(s) {
  if (typeof s !== "string") return false;
  const m = YMD_RE.exec(s);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (y < 1900) return false;
  const t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d;
}

/** @param {string} ymd */
function utcDay(ymd) {
  const [y, m, d] = ymd.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

/** @param {string} ymd @param {number} n */
export function addDays(ymd, n) {
  const t = new Date(utcDay(ymd) + n * DAY_MS);
  return fmtYmd(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}

/** Whole days from `from` to `to`; negative when `to` is earlier. @param {string} from @param {string} to */
export function daysBetween(from, to) {
  return Math.round((utcDay(to) - utcDay(from)) / DAY_MS);
}

/** 0 = Sunday ... 6 = Saturday. @param {string} ymd */
export function weekdayOf(ymd) {
  return new Date(utcDay(ymd)).getUTCDay();
}

/** Local calendar date of an instant. @param {number} ms */
export function ymdOf(ms) {
  const d = new Date(ms);
  return fmtYmd(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

/** Local "HH:MM" of an instant. @param {number} ms */
export function hmOf(ms) {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/** @param {string} s @returns {{ h: number, min: number } | null} */
export function parseHm(s) {
  const m = HM_RE.exec(s);
  return m ? { h: Number(m[1]), min: Number(m[2]) } : null;
}

/**
 * Epoch milliseconds of a local wall-clock time on a calendar date. On the day
 * the clocks jump forward, a time that doesn't exist (02:30) becomes the next
 * real minute, the same as the clock on the wall.
 * @param {string} ymd @param {string} hm
 */
export function localInstant(ymd, hm) {
  const t = parseHm(hm);
  if (!t) throw new Error(`Not a time: ${hm}`);
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d, t.h, t.min, 0, 0).getTime();
}

/** Short clock label for people, e.g. "8:00 AM" or "08:00", following the browser locale. @param {number} ms */
export function clockLabel(ms) {
  return new Date(ms).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

/** @param {string} ymd */
export function dayLabel(ymd) {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d, 12).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
}

/** @param {string} ymd */
export function longDate(ymd) {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d, 12).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

/** "YYYY-MM" for the month of a calendar date. @param {string} ymd */
export function monthOf(ymd) {
  return ymd.slice(0, 7);
}

/** @param {string} ym "YYYY-MM" @param {number} n months to add (may be negative) */
export function shiftMonth(ym, n) {
  const [y, m] = ym.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1 + n, 1));
  return fmtYmd(t.getUTCFullYear(), t.getUTCMonth() + 1, 1).slice(0, 7);
}

/** @param {string} ym "YYYY-MM" @param {string} [locale] */
export function monthLabel(ym, locale) {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m - 1, 1, 12).toLocaleDateString(locale, { month: "long", year: "numeric" });
}
