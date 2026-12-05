/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
import { h } from "../ui/dom.js";
import { addDays, daysBetween, monthLabel, shiftMonth, weekdayOf, ymdOf } from "../core/time.js";
import { expandDoses } from "../core/schedule.js";
import { adherence, daySummary } from "../core/adherence.js";
import { ring } from "../ui/fx.js";

/** @typedef {import("../context.js").Ctx} Ctx */
/** @typedef {import("../core/schedule.js").Dose} Dose */

/** Symbol, label and colour class for each day state. Symbols keep it readable without colour. */
const CELL = {
  none: { glyph: "", label: "No doses scheduled", cls: "c-none" },
  pending: { glyph: "·", label: "Not finished yet", cls: "c-pending" },
  all: { glyph: "✓", label: "All doses taken", cls: "c-all" },
  some: { glyph: "◐", label: "Some doses taken", cls: "c-some" },
  missed: { glyph: "✕", label: "Doses missed", cls: "c-missed" },
  skipped: { glyph: "–", label: "Doses skipped", cls: "c-skipped" },
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** @param {Ctx} ctx */
export function renderLog(ctx) {
  const { data, now, ui, act, animate } = ctx;
  const win = data.settings.windowMinutes;
  const today = ymdOf(now);
  const month = ui.month || today.slice(0, 7);
  const first = `${month}-01`;
  const next = shiftMonth(month, 1) + "-01";
  const last = addDays(next, -1);

  /** @type {Map<string, Dose[]>} */
  const byDay = new Map();
  for (const d of expandDoses(data.meds, first, last)) {
    const list = byDay.get(d.date) ?? [];
    list.push(d);
    byDay.set(d.date, list);
  }

  const cells = [];
  for (let i = 0; i < weekdayOf(first); i++) cells.push(h("div", { class: "cell blank", "aria-hidden": "true" }));
  const count = daysBetween(first, last) + 1;
  for (let i = 0; i < count; i++) {
    const ymd = addDays(first, i);
    const summary = daySummary(byDay.get(ymd) ?? [], data.records, now, win);
    const c = CELL[summary];
    const day = Number(ymd.slice(8));
    const isToday = ymd === today;
    cells.push(
      h(
        "div",
        {
          class: `cell ${c.cls} ${isToday ? "is-today" : ""} ${animate ? "enter-fade" : ""}`,
          vars: { i: i + weekdayOf(first) },
          role: "img",
          "aria-label": `${ymd}: ${c.label}${isToday ? " (today)" : ""}`,
        },
        h("span", { class: "day-num", "aria-hidden": "true" }, String(day)),
        h("span", { class: "day-glyph", "aria-hidden": "true" }, c.glyph),
      ),
    );
  }

  const calendar = h(
    "section",
    { class: "card", "aria-labelledby": "cal-title" },
    h(
      "div",
      { class: "cal-nav" },
      h(
        "button",
        {
          type: "button",
          class: "btn ghost small",
          id: "cal-prev",
          "data-focus-key": "cal-prev",
          "aria-label": "Previous month",
          onclick: () => {
            ui.month = shiftMonth(month, -1);
            act.redraw("cal-prev");
          },
        },
        "‹ Prev",
      ),
      h("h2", { id: "cal-title", class: "cal-title", "aria-live": "polite" }, monthLabel(month)),
      h(
        "button",
        {
          type: "button",
          class: "btn ghost small",
          id: "cal-next",
          "data-focus-key": "cal-next",
          "aria-label": "Next month",
          onclick: () => {
            ui.month = shiftMonth(month, 1);
            act.redraw("cal-next");
          },
        },
        "Next ›",
      ),
    ),
    h(
      "div",
      { class: "cal-grid", role: "group", "aria-label": `Days in ${monthLabel(month)}` },
      WEEKDAYS.map((w) => h("div", { class: "cell head", "aria-hidden": "true" }, w)),
      cells,
    ),
    h(
      "ul",
      { class: "legend", "aria-label": "Key" },
      Object.values(CELL)
        .filter((c) => c.glyph)
        .map((c) => h("li", null, h("span", { class: `key ${c.cls}`, "aria-hidden": "true" }, c.glyph), ` ${c.label}`)),
    ),
  );

  const range = ui.rangeDays;
  const from = addDays(today, -(range - 1));
  const recent = expandDoses(data.meds, from, today);
  const overall = adherence(recent, data.records, now, win);
  const rangeButton = (/** @type {number} */ days) =>
    h(
      "button",
      {
        type: "button",
        class: `btn small ${range === days ? "primary" : "ghost"}`,
        "aria-pressed": range === days ? "true" : "false",
        "data-focus-key": `range-${days}`,
        onclick: () => {
          ui.rangeDays = days;
          act.redraw(`range-${days}`);
        },
      },
      `Last ${days} days`,
    );

  const perMed = data.meds.map((med, i) => {
    const doses = recent.filter((d) => d.medId === med.id);
    const a = adherence(doses, data.records, now, win);
    return h(
      "li",
      { class: `med-adherence ${animate ? "enter" : ""}`, vars: { i } },
      ring(a.percent, `med-${med.id}-${range}`, `${med.name} adherence`),
      h(
        "div",
        null,
        h("h3", { class: "med-name" }, med.name),
        h("p", { class: "muted small" }, adherenceText(a)),
      ),
    );
  });

  const adherenceCard = h(
    "section",
    { class: "card", "aria-labelledby": "adh-title" },
    h("h2", { id: "adh-title" }, "How often you took your doses"),
    h("div", { class: "segmented", role: "group", "aria-label": "Range" }, rangeButton(7), rangeButton(30)),
    h(
      "div",
      { class: "overall" },
      ring(overall.percent, `overall-${range}`, "All medicines"),
      h(
        "div",
        null,
        h("p", { class: "big" }, overall.percent === null ? "No settled doses yet" : `${overall.percent}% taken`),
        h("p", { class: "muted small" }, adherenceText(overall)),
        h(
          "p",
          { class: "muted small" },
          "Doses still to come are not counted. Missed doses count against the percentage; skipped doses do too.",
        ),
      ),
    ),
    data.meds.length === 0
      ? h("p", { class: "muted" }, "Add a medicine to see how often you take it.")
      : h("ul", { class: "adherence-list", "aria-label": "Per medicine" }, perMed),
  );

  return h(
    "div",
    { class: "screen" },
    h(
      "header",
      { class: "page-head" },
      h("p", { class: "eyebrow" }, "Your record"),
      h("h1", { tabindex: "-1" }, "Log"),
    ),
    calendar,
    adherenceCard,
  );
}

/** @param {{ taken: number, skipped: number, missed: number, settled: number }} a */
function adherenceText(a) {
  if (a.settled === 0) return "Nothing has been settled in this range yet.";
  return `${a.taken} taken, ${a.missed} missed, ${a.skipped} skipped, out of ${a.settled} settled doses.`;
}

