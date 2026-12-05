/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
// Child process for dst.test.js: writes the doses for a range as JSON to a
// file, given as the last argument. The time zone comes from the environment.
import fs from "node:fs";
import { expandDoses } from "../../src/core/schedule.js";

const [from, to, outFile] = process.argv.slice(2);
const meds = [{ id: "a", times: ["08:00"], days: [0, 1, 2, 3, 4, 5, 6], startDate: "2020-01-01", endDate: null }];
const doses = expandDoses(meds, from, to);
fs.writeFileSync(
  outFile,
  JSON.stringify(doses.map((d) => ({ date: d.date, at: d.at, h: new Date(d.at).getHours(), m: new Date(d.at).getMinutes() }))),
);
