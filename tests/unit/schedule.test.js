/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { expandDoses, isActiveOn, doseKey, MAX_RANGE_DAYS } from "../../src/core/schedule.js";
import { med } from "./helpers.js";

test("a daily medicine gives one dose per time per day, in time order", () => {
  const doses = expandDoses([med({ times: ["20:00", "08:00"] })], "2026-12-01", "2026-12-03");
  assert.equal(doses.length, 6);
  assert.deepEqual(
    doses.map((d) => `${d.date} ${d.time}`),
    ["2026-12-01 08:00", "2026-12-01 20:00", "2026-12-02 08:00", "2026-12-02 20:00", "2026-12-03 08:00", "2026-12-03 20:00"],
  );
  assert.equal(doses[0].key, doseKey("m1", "2026-12-01", "08:00"));
});

test("only the chosen weekdays get doses (Mon and Wed)", () => {
  // 2026-12-01 is a Tuesday, so Mon and Wed fall on 2 Dec (Wed) and 7 Dec (Mon).
  const doses = expandDoses([med({ days: [1, 3] })], "2026-12-01", "2026-12-07");
  assert.deepEqual(
    doses.map((d) => d.date),
    ["2026-12-02", "2026-12-07"],
  );
});

test("start and end dates bound the schedule, inclusively", () => {
  const m = med({ startDate: "2026-12-03", endDate: "2026-12-04" });
  const doses = expandDoses([m], "2026-12-01", "2026-12-06");
  assert.deepEqual([...new Set(doses.map((d) => d.date))], ["2026-12-03", "2026-12-04"]);
  assert.equal(isActiveOn(m, "2026-12-02"), false);
  assert.equal(isActiveOn(m, "2026-12-04"), true);
  assert.equal(isActiveOn(m, "2026-12-05"), false);
});

test("no end date means the medicine never stops", () => {
  const doses = expandDoses([med()], "2026-12-01", "2027-06-01");
  assert.equal(doses.at(-1).date, "2027-06-01");
});

test("several medicines interleave by time, then by id", () => {
  const a = med({ id: "b-id", name: "B", times: ["09:00"] });
  const b = med({ id: "a-id", name: "A", times: ["09:00", "07:00"] });
  const doses = expandDoses([a, b], "2026-12-01", "2026-12-01");
  assert.deepEqual(doses.map((d) => `${d.time} ${d.medId}`), ["07:00 a-id", "09:00 a-id", "09:00 b-id"]);
});

test("an empty or backwards range gives no doses", () => {
  assert.deepEqual(expandDoses([med()], "2026-12-05", "2026-12-01"), []);
});

test("ranges longer than the limit are refused", () => {
  const start = "2026-01-01";
  const end = new Date(Date.UTC(2026, 0, 1 + MAX_RANGE_DAYS + 1)).toISOString().slice(0, 10);
  assert.throws(() => expandDoses([med()], start, end), RangeError);
});
