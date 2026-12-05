/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { formatAmount, scheduleSummary, validateMedication } from "../../src/core/medication.js";
import { med, at } from "./helpers.js";

/** A valid form submission, as the form would send it. */
function form(over = {}) {
  return {
    id: "",
    createdAt: undefined,
    name: "  Metformin ",
    strength: "500 mg",
    form: "tablet",
    doseAmount: "1",
    doseUnit: "tablet",
    instructions: "with food",
    times: ["20:00", "08:00", "08:00", ""],
    days: ["1", "0"],
    startDate: "2026-12-01",
    endDate: "",
    stock: "30",
    refillAt: "7",
    refillUnit: "days",
    ...over,
  };
}

test("a valid form becomes a medicine: trimmed, sorted, unique times and days", () => {
  const r = validateMedication(form(), { now: at(2026, 12, 4, 9, 0), requireId: false });
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.value.name, "Metformin");
  assert.deepEqual(r.value.times, ["08:00", "20:00"]);
  assert.deepEqual(r.value.days, [0, 1]);
  assert.equal(r.value.endDate, null);
  assert.equal(r.value.doseAmount, 1);
  assert.equal(r.value.stock, 30);
  assert.ok(r.value.id.length >= 8, "a new id is made");
});

test("a new medicine uses the current time as its created time", () => {
  const now = at(2026, 12, 4, 9, 0);
  const r = validateMedication(form(), { now, requireId: false });
  assert.ok(r.ok && r.value.createdAt === now);
});

test("missing and wrong values are reported field by field", () => {
  const r = validateMedication(form({ name: "", doseAmount: "0", stock: "", times: ["25:00"], days: [], startDate: "2026-02-30" }), {
    now: 0,
    requireId: false,
  });
  assert.equal(r.ok, false);
  if (r.ok) return;
  assert.deepEqual(Object.keys(r.errors).sort(), ["days", "doseAmount", "name", "startDate", "stock", "times"].sort());
  assert.match(r.errors.times, /24-hour/);
});

test("an end date before the start date is refused", () => {
  const r = validateMedication(form({ endDate: "2026-11-30" }), { now: 0, requireId: false });
  assert.equal(r.ok, false);
  assert.match(!r.ok ? r.errors.endDate : "", /before the start/);
});

test("a valid end date is kept", () => {
  const r = validateMedication(form({ endDate: "2027-01-31" }), { now: 0, requireId: false });
  assert.ok(r.ok && r.value.endDate === "2027-01-31");
});

test("a backup must carry an id, and a form may not invent one that is malformed", () => {
  const noId = validateMedication(form(), { now: 0, requireId: true });
  assert.equal(noId.ok, false);
  const badId = validateMedication(form({ id: "bad id with spaces" }), { now: 0, requireId: false });
  assert.equal(badId.ok, false);
  const good = validateMedication(form({ id: "abc-123" }), { now: 0, requireId: true });
  assert.ok(good.ok && good.value.id === "abc-123");
});

test("more than twelve times a day is refused", () => {
  const times = Array.from({ length: 13 }, (_, i) => `${String(i).padStart(2, "0")}:00`);
  const r = validateMedication(form({ times }), { now: 0, requireId: false });
  assert.match(!r.ok ? r.errors.times : "", /Up to 12/);
});

test("the warning unit decides the warning range", () => {
  const days = validateMedication(form({ refillAt: "400", refillUnit: "days" }), { now: 0, requireId: false });
  assert.equal(days.ok, false);
  const units = validateMedication(form({ refillAt: "400", refillUnit: "units" }), { now: 0, requireId: false });
  assert.ok(units.ok && units.value.refillUnit === "units");
});

test("long text is refused, not cut", () => {
  const r = validateMedication(form({ instructions: "x".repeat(201) }), { now: 0, requireId: false });
  assert.match(!r.ok ? r.errors.instructions : "", /under 200/);
});

test("schedule summary reads naturally", () => {
  assert.equal(scheduleSummary(med({ times: ["08:00", "20:00"] })), "Every day at 08:00, 20:00");
  assert.equal(scheduleSummary(med({ days: [1, 3], times: ["07:30"] })), "Mon, Wed at 07:30");
});

test("amounts print without noise", () => {
  assert.equal(formatAmount(2), "2");
  assert.equal(formatAmount(0.5), "0.5");
  assert.equal(formatAmount(1.333), "1.33");
});
