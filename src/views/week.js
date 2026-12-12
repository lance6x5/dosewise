/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Day states shared by the log calendar and the week organiser on Today, and
// the organiser itself: seven compartments, Sunday to Saturday, like a pill box.
import { h } from "../ui/dom.js";
import { icon } from "../ui/icons.js";
import { addDays, dayLabel, weekdayOf, ymdOf } from "../core/time.js";
import { expandDoses } from "../core/schedule.js";
import { daySummary } from "../core/adherence.js";

/** @typedef {import("../context.js").Ctx} Ctx */
/** @typedef {import("../ui/icons.js").IconName} IconName */
/** @typedef {'none'|'pending'|'all'|'some'|'missed'|'skipped'} DayState */

/**
 * Word, symbol and colour class for each day state. The symbol and the word
 * mean the same thing without colour.
 * @type {Record<DayState, { label: string, short: string, icon: IconName|null, cls: string }>}
 */
export const DAY_STATE = {
  none: { label: "No doses scheduled", short: "None", icon: null, cls: "c-none" },
  pending: { label: "Not finished yet", short: "To come", icon: "clock", cls: "c-pending" },
  all: { label: "All doses taken", short: "All taken", icon: "check", cls: "c-all" },
  some: { label: "Some doses taken", short: "Some", icon: "half", cls: "c-some" },
  missed: { label: "Doses missed", short: "Missed", icon: "missed", cls: "c-missed" },
  skipped: { label: "Doses skipped", short: "Skipped", icon: "dash", cls: "c-skipped" },
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/**
 * The week containing today, as a seven-compartment organiser.
 * @param {Ctx} ctx
 */
export function weekOrganiser(ctx) {
  const { data, now, animate } = ctx;
  const win = data.settings.windowMinutes;
  const today = ymdOf(now);
  const first = addDays(today, -weekdayOf(today));
  const last = addDays(first, 6);
  const doses = expandDoses(data.meds, first, last);
  /** @type {Set<DayState>} */
  const seen = new Set();

  const compartments = WEEKDAYS.map((name, i) => {
    const ymd = addDays(first, i);
    const state = /** @type {DayState} */ (daySummary(doses.filter((d) => d.date === ymd), data.records, now, win));
    const s = DAY_STATE[state];
    seen.add(state);
    const isToday = ymd === today;
    return h(
      "li",
      {
        class: `comp ${s.cls} ${isToday ? "is-today" : ""} ${animate ? "enter" : ""}`,
        vars: { i },
        "aria-label": `${dayLabel(ymd)}: ${s.label}${isToday ? " (today)" : ""}`,
      },
      h("span", { class: "comp-lid", "aria-hidden": "true" }, name),
      h(
        "span",
        { class: "comp-well", "aria-hidden": "true" },
        h("span", { class: "comp-date" }, String(Number(ymd.slice(8)))),
        s.icon ? icon(s.icon, "comp-icon") : h("span", { class: "comp-icon comp-blank" }),
        h("span", { class: "comp-word" }, isToday ? "Today" : s.short),
      ),
    );
  });

  const keys = /** @type {DayState[]} */ (["all", "some", "pending", "missed", "skipped"]).filter((k) => seen.has(k));

  return h(
    "section",
    { class: "card organiser", "aria-labelledby": "week-title" },
    h("h2", { id: "week-title", class: "section-title" }, "This week"),
    h("ol", { class: "comps", "aria-label": "Sunday to Saturday" }, compartments),
    keys.length
      ? h(
          "ul",
          { class: "legend", "aria-label": "Key" },
          keys.map((k) =>
            h(
              "li",
              null,
              h("span", { class: `key ${DAY_STATE[k].cls}`, "aria-hidden": "true" }, icon(/** @type {IconName} */ (DAY_STATE[k].icon))),
              ` ${DAY_STATE[k].label}`,
            ),
          ),
        )
      : null,
  );
}
