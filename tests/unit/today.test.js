/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { alertsFor, pendingToday, todayRows } from "../../src/core/today.js";
import { med, at } from "./helpers.js";

test("today's rows are in time order and carry their status", () => {
  const meds = [med({ times: ["20:00", "08:00"], startDate: "2026-12-01" })];
  const rows = todayRows(meds, {}, at(2026, 12, 4, 9, 0), 120);
  assert.deepEqual(rows.map((r) => r.dose.time), ["08:00", "20:00"]);
  assert.deepEqual(rows.map((r) => r.status), ["overdue", "upcoming"]);
  assert.equal(pendingToday(rows), 2);
});

test("yesterday's doses appear only while they are still open", () => {
  const meds = [med({ times: ["23:30"], startDate: "2026-12-01" })];
  // At 00:30 on the 4th the 23:30 dose from the 3rd is an hour old, inside a 120-minute window.
  const open = todayRows(meds, {}, at(2026, 12, 4, 0, 30), 120);
  assert.equal(open.length, 2);
  assert.equal(open[0].isToday, false);
  // Once its window has closed it leaves the list.
  const closed = todayRows(meds, {}, at(2026, 12, 4, 2, 0), 120);
  assert.equal(closed.filter((r) => !r.isToday).length, 0);
  // Yesterday's dose does not count towards today's pending total.
  assert.equal(pendingToday(open), 1);
});

test("alerts fire for doses that came due in the last tick", () => {
  const meds = [med({ times: ["08:00", "12:00"], startDate: "2026-12-01" })];
  const due = alertsFor(meds, {}, at(2026, 12, 4, 7, 59), at(2026, 12, 4, 8, 0), 120);
  assert.deepEqual(due.map((d) => d.time), ["08:00"]);
  const none = alertsFor(meds, {}, at(2026, 12, 4, 8, 0), at(2026, 12, 4, 8, 1), 120);
  assert.equal(none.length, 0);
});
