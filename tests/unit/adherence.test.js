/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { adherence, daySummary } from "../../src/core/adherence.js";
import { expandDoses } from "../../src/core/schedule.js";
import { med, at } from "./helpers.js";

const WIN = 120;

test("percent is taken over settled doses (taken, skipped, missed)", () => {
  const doses = expandDoses([med({ times: ["08:00", "20:00"] })], "2026-12-01", "2026-12-04");
  // It is 5 Dec, so all 8 doses are settled.
  const now = at(2026, 12, 5, 9, 0);
  const taken = { status: /** @type {const} */ ("taken"), at: 1 };
  const skipped = { status: /** @type {const} */ ("skipped"), at: 1 };
  const records = {
    [doses[0].key]: taken,
    [doses[1].key]: taken,
    [doses[2].key]: skipped,
    [doses[3].key]: taken,
  };
  const a = adherence(doses, records, now, WIN);
  assert.equal(a.taken, 3);
  assert.equal(a.skipped, 1);
  assert.equal(a.missed, 4);
  assert.equal(a.settled, 8);
  assert.equal(a.percent, 38); // 3 of 8 is 37.5, rounded
});

test("doses still to come are not counted", () => {
  const doses = expandDoses([med({ times: ["08:00", "20:00"] })], "2026-12-04", "2026-12-04");
  const now = at(2026, 12, 4, 9, 0); // 08:00 is due, 20:00 is upcoming
  const a = adherence(doses, {}, now, WIN);
  assert.equal(a.settled, 0);
  assert.equal(a.percent, null);
});

test("a fully taken range is 100 percent", () => {
  const doses = expandDoses([med()], "2026-12-01", "2026-12-03");
  const records = Object.fromEntries(doses.map((d) => [d.key, { status: /** @type {const} */ ("taken"), at: 1 }]));
  assert.equal(adherence(doses, records, at(2026, 12, 10, 0), WIN).percent, 100);
});

test("day summary tells the states apart", () => {
  const doses = expandDoses([med({ times: ["08:00", "20:00"] })], "2026-12-04", "2026-12-04");
  const now = at(2026, 12, 5, 9, 0);
  const [morning, evening] = doses;
  const taken = { status: /** @type {const} */ ("taken"), at: 1 };
  const skipped = { status: /** @type {const} */ ("skipped"), at: 1 };
  assert.equal(daySummary([], {}, now, WIN), "none");
  assert.equal(daySummary(doses, { [morning.key]: taken, [evening.key]: taken }, now, WIN), "all");
  assert.equal(daySummary(doses, { [morning.key]: taken }, now, WIN), "some");
  assert.equal(daySummary(doses, {}, now, WIN), "missed");
  assert.equal(daySummary(doses, { [morning.key]: skipped, [evening.key]: skipped }, now, WIN), "skipped");
  assert.equal(daySummary(doses, {}, at(2026, 12, 4, 7, 0), WIN), "pending");
});
