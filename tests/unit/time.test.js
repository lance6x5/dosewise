/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, daysBetween, isYmd, localInstant, parseHm, shiftMonth, weekdayOf, ymdOf, hmOf } from "../../src/core/time.js";
import { at } from "./helpers.js";

test("isYmd accepts real calendar dates only", () => {
  assert.equal(isYmd("2026-12-04"), true);
  assert.equal(isYmd("2024-02-29"), true);
  assert.equal(isYmd("2026-02-29"), false);
  assert.equal(isYmd("2026-13-01"), false);
  assert.equal(isYmd("2026-1-01"), false);
  assert.equal(isYmd(20261204), false);
});

test("addDays and daysBetween cross month and year ends", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
  assert.equal(addDays("2028-02-28", 1), "2028-02-29");
  assert.equal(daysBetween("2026-12-01", "2026-12-31"), 30);
  assert.equal(daysBetween("2026-12-31", "2026-12-01"), -30);
});

test("weekdayOf: 0 is Sunday", () => {
  assert.equal(weekdayOf("2026-12-06"), 0); // a Sunday
  assert.equal(weekdayOf("2026-12-04"), 5); // a Friday
});

test("parseHm only accepts 24-hour HH:MM", () => {
  assert.deepEqual(parseHm("08:05"), { h: 8, min: 5 });
  assert.equal(parseHm("8:05"), null);
  assert.equal(parseHm("24:00"), null);
  assert.equal(parseHm("12:60"), null);
});

test("localInstant is the local wall-clock time on that day", () => {
  const ms = localInstant("2026-12-04", "20:30");
  assert.equal(new Date(ms).getHours(), 20);
  assert.equal(new Date(ms).getMinutes(), 30);
  assert.equal(ms, at(2026, 12, 4, 20, 30));
});

test("ymdOf and hmOf read local time back", () => {
  const ms = at(2026, 12, 4, 7, 9);
  assert.equal(ymdOf(ms), "2026-12-04");
  assert.equal(hmOf(ms), "07:09");
});

test("shiftMonth moves across years", () => {
  assert.equal(shiftMonth("2026-12", 1), "2027-01");
  assert.equal(shiftMonth("2027-01", -1), "2026-12");
  assert.equal(shiftMonth("2026-03", 0), "2026-03");
});
