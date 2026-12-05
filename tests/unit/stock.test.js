/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { estimateRunOut, refillWarning, unitsConsumed } from "../../src/core/stock.js";
import { med } from "./helpers.js";

test("a dose takes its amount from stock, never more than is there", () => {
  assert.equal(unitsConsumed(10, 2), 2);
  assert.equal(unitsConsumed(1, 2), 1);
  assert.equal(unitsConsumed(0, 2), 0);
});

test("run-out date: 10 tablets, two per dose, once a day, from 4 Dec", () => {
  const m = med({ doseAmount: 2, times: ["08:00"], startDate: "2026-12-01" });
  // Doses on 4, 5, 6, 7 and 8 Dec use the 10 tablets; the dose on 9 Dec cannot be covered.
  const run = estimateRunOut(m, 10, "2026-12-04");
  assert.equal(run.runOutYmd, "2026-12-09");
  assert.equal(run.daysLeft, 5);
});

test("only counted doses use up stock", () => {
  const m = med({ doseAmount: 1, times: ["08:00", "20:00"] });
  // Count only the evening doses: 10 stock covers 10 evenings, so the 11th evening is short.
  const run = estimateRunOut(m, 10, "2026-12-04", (d) => d.time === "20:00");
  assert.equal(run.runOutYmd, "2026-12-14");
});

test("a medicine that ends before the stock runs out has no run-out date", () => {
  const m = med({ endDate: "2026-12-10", times: ["08:00"] });
  assert.deepEqual(estimateRunOut(m, 100, "2026-12-04"), { runOutYmd: null, daysLeft: null });
});

test("zero stock runs out at the first counted dose", () => {
  const run = estimateRunOut(med({ times: ["08:00"] }), 0, "2026-12-04");
  assert.equal(run.runOutYmd, "2026-12-04");
  assert.equal(run.daysLeft, 0);
});

test("refill warning in days: at or below the threshold only", () => {
  const m = med({ refillAt: 5, refillUnit: "days" });
  assert.equal(refillWarning(m, 20, 6), null);
  assert.equal(refillWarning(m, 20, 5)?.level, "low");
  assert.match(refillWarning(m, 20, 5)?.message ?? "", /5 days/);
  assert.equal(refillWarning(m, 20, null), null);
});

test("refill warning in units: at or below the threshold only", () => {
  const m = med({ refillAt: 4, refillUnit: "units", doseUnit: "tablet" });
  assert.equal(refillWarning(m, 5, 2), null);
  assert.equal(refillWarning(m, 4, 2)?.level, "low");
});

test("out of stock is always a warning", () => {
  assert.equal(refillWarning(med(), 0, null)?.level, "out");
});
