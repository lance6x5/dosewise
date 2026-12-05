/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
// Scheduled times must stay on the wall clock when the clocks change. The
// check runs in a child process so each time zone is set before Node starts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ROOT } from "./helpers.js";

/** @param {string} tz @param {string} from @param {string} to */
function dosesIn(tz, from, to) {
  const child = path.join(ROOT, "tests", "unit", "dst-child.mjs");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dosewise-dst-"));
  const out = path.join(dir, "doses.json");
  try {
    const r = spawnSync(process.execPath, [child, from, to, out], { env: { ...process.env, TZ: tz }, encoding: "utf8" });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(fs.readFileSync(out, "utf8"));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/** @param {{ at: number }[]} doses */
function gapsInHours(doses) {
  return doses.slice(1).map((d, i) => Math.round((d.at - doses[i].at) / 3_600_000));
}

test("New York: 08:00 stays 08:00 across the spring-forward day (23-hour gap)", () => {
  const doses = dosesIn("America/New_York", "2026-03-06", "2026-03-10");
  assert.ok(doses.every((d) => d.h === 8 && d.m === 0), JSON.stringify(doses));
  assert.deepEqual(gapsInHours(doses), [24, 23, 24, 24]);
});

test("New York: 08:00 stays 08:00 across the autumn fall-back day (25-hour gap)", () => {
  const doses = dosesIn("America/New_York", "2026-10-31", "2026-11-03");
  assert.ok(doses.every((d) => d.h === 8 && d.m === 0), JSON.stringify(doses));
  // Nov 1 2026 is the day the clocks go back: the 31 Oct to 1 Nov gap is 25 hours.
  assert.deepEqual(gapsInHours(doses), [25, 24, 24]);
});

test("London: 08:00 stays 08:00 across the spring-forward day", () => {
  const doses = dosesIn("Europe/London", "2026-03-27", "2026-03-31");
  assert.ok(doses.every((d) => d.h === 8 && d.m === 0), JSON.stringify(doses));
  assert.deepEqual(gapsInHours(doses), [24, 23, 24, 24]);
});

test("Sydney (southern hemisphere): 08:00 stays 08:00 across its October change", () => {
  const doses = dosesIn("Australia/Sydney", "2026-10-03", "2026-10-07");
  assert.ok(doses.every((d) => d.h === 8 && d.m === 0), JSON.stringify(doses));
});
