/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// The printable doctor summary: the disclaimer first, then the medicine list
// with schedules, and the last 30 days of doses. Print CSS hides the app chrome.
import { h } from "../ui/dom.js";
import { icon } from "../ui/icons.js";
import { addDays, longDate, ymdOf, clockLabel } from "../core/time.js";
import { expandDoses } from "../core/schedule.js";
import { adherence } from "../core/adherence.js";
import { doseLabel, scheduleSummary, strengthLabel } from "../core/medication.js";

/** @typedef {import("../context.js").Ctx} Ctx */

/** @param {Ctx} ctx */
export function renderPrint(ctx) {
  const { data, now } = ctx;
  const win = data.settings.windowMinutes;
  const today = ymdOf(now);
  const from = addDays(today, -29);
  const doses = expandDoses(data.meds, from, today);

  const rows = data.meds.map((med) =>
    h(
      "tr",
      null,
      h("td", null, med.name),
      h("td", null, strengthLabel(med) || "–"),
      h("td", null, doseLabel(med)),
      h("td", null, scheduleSummary(med)),
      h("td", null, med.instructions || "–"),
      h("td", null, `${med.startDate}${med.endDate ? ` to ${med.endDate}` : " (no end date)"}`),
    ),
  );

  const adherenceRows = data.meds.map((med) => {
    const a = adherence(
      doses.filter((d) => d.medId === med.id),
      data.records,
      now,
      win,
    );
    return h(
      "tr",
      null,
      h("td", null, med.name),
      h("td", null, String(a.taken)),
      h("td", null, String(a.missed)),
      h("td", null, String(a.skipped)),
      h("td", null, a.percent === null ? "No settled doses" : `${a.percent}%`),
    );
  });

  return h(
    "article",
    { class: "doctor-summary", "aria-labelledby": "print-title" },
    h(
      "div",
      { class: "no-print print-actions" },
      h("button", { type: "button", class: "btn primary press", id: "print-btn", onclick: () => window.print() }, icon("print"), "Print or save as PDF"),
      h("a", { class: "btn ghost", href: "#settings" }, icon("left"), "Back to settings"),
    ),
    h(
      "section",
      { class: "print-disclaimer", role: "note", "aria-label": "Important" },
      h("p", { class: "important-title" }, "Important: Dosewise does not give medical advice."),
      h(
        "p",
        null,
        "It does not check doses or interactions, and it does not replace a prescriber or pharmacist. Follow the instructions on the prescription label. Ask a pharmacist or doctor about any change.",
      ),
    ),
    h("h1", { id: "print-title", tabindex: "-1" }, "Medicine summary"),
    h(
      "p",
      { class: "muted" },
      `Prepared ${longDate(today)} from the records kept in Dosewise. It shows what was entered and recorded on this device; it is not a clinical record.`,
    ),
    h("h2", null, "Medicines"),
    data.meds.length === 0
      ? h("p", null, "No medicines recorded.")
      : h(
          "table",
          { class: "print-table" },
          h(
            "thead",
            null,
            h(
              "tr",
              null,
              h("th", null, "Medicine"),
              h("th", null, "Strength and form"),
              h("th", null, "Dose"),
              h("th", null, "When"),
              h("th", null, "Instructions"),
              h("th", null, "Dates"),
            ),
          ),
          h("tbody", null, rows),
        ),
    h("h2", null, "Last 30 days (doses recorded)"),
    h(
      "p",
      { class: "muted small" },
      `From ${from} to ${today}. Percent taken counts taken, missed and skipped doses; doses not yet due are left out.`,
    ),
    data.meds.length === 0
      ? null
      : h(
          "table",
          { class: "print-table" },
          h(
            "thead",
            null,
            h(
              "tr",
              null,
              h("th", null, "Medicine"),
              h("th", null, "Taken"),
              h("th", null, "Missed"),
              h("th", null, "Skipped"),
              h("th", null, "Percent taken"),
            ),
          ),
          h("tbody", null, adherenceRows),
        ),
    h(
      "p",
      { class: "muted small print-foot" },
      `Missed-dose window: ${win} minutes. Generated ${longDate(today)} at ${clockLabel(now)}.`,
    ),
    h(
      "footer",
      { class: "print-disclaimer small" },
      "Dosewise does not give medical advice and does not replace your prescriber or pharmacist.",
    ),
  );
}
