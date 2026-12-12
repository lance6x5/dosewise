/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
import { h } from "../ui/dom.js";
import { clockLabel, dayLabel, ymdOf } from "../core/time.js";
import { todayRows, countsForStock } from "../core/today.js";
import { estimateRunOut, refillWarning } from "../core/stock.js";
import { doseLabel, strengthLabel } from "../core/medication.js";
import { isPending, SNOOZE_OPTIONS } from "../core/doses.js";
import { countUp, tickIcon } from "../ui/fx.js";
import { icon } from "../ui/icons.js";
import { weekOrganiser } from "./week.js";

/** @typedef {import("../context.js").Ctx} Ctx */
/** @typedef {import("../core/today.js").TodayRow} TodayRow */
/** @typedef {import("../core/medication.js").Medication} Medication */

/**
 * Words and symbols for each state. The symbol means the same thing without colour.
 * @type {Record<string, { label: string, icon: import("../ui/icons.js").IconName }>}
 */
export const STATUS = {
  upcoming: { label: "Upcoming", icon: "clock" },
  due: { label: "Due now", icon: "bell" },
  overdue: { label: "Overdue", icon: "alert" },
  snoozed: { label: "Snoozed", icon: "snooze" },
  taken: { label: "Taken", icon: "check" },
  skipped: { label: "Skipped", icon: "skip" },
  missed: { label: "Missed", icon: "missed" },
};

/** @param {Ctx} ctx */
export function renderToday(ctx) {
  const { data, now, ui, act } = ctx;
  const win = data.settings.windowMinutes;
  const today = ymdOf(now);
  const rows = todayRows(data.meds, data.records, now, win);
  const todays = rows.filter((r) => r.isToday);
  const taken = todays.filter((r) => r.status === "taken").length;
  const overdue = rows.filter((r) => r.status === "overdue").length;
  const medById = new Map(data.meds.map((m) => [m.id, m]));

  const head = h(
    "header",
    { class: "page-head" },
    h("p", { class: "eyebrow" }, dayLabel(today)),
    h("h1", { tabindex: "-1" }, "Today"),
  );

  if (data.meds.length === 0) {
    return h(
      "div",
      { class: "screen" },
      head,
      h(
        "section",
        { class: "card empty", "aria-labelledby": "empty-title" },
        icon("pill", "empty-icon"),
        h("h2", { id: "empty-title" }, "No medicines yet"),
        h(
          "p",
          { class: "muted" },
          "Add each medicine with its times and days. Dosewise then lists your doses here, in time order.",
        ),
        h("a", { class: "btn primary", href: "#medicines/new" }, icon("plus"), "Add a medicine"),
      ),
    );
  }

  const total = todays.length;
  const pct = total === 0 ? 0 : Math.round((taken * 100) / total);
  const countEl = h("span", { class: "count", "aria-hidden": "true" }, "0");
  countUp(countEl, "today-taken", taken);

  const summary = h(
    "section",
    { class: "card summary", "aria-label": "Today's progress" },
    h("p", { class: "summary-kicker", "aria-hidden": "true" }, "Today's tally"),
    h(
      "p",
      { class: "summary-text" },
      countEl,
      h("span", { class: "sr-only" }, `${taken}`),
      total === 0
        ? " Nothing is scheduled for today."
        : ` of ${total} dose${total === 1 ? "" : "s"} taken today.`,
    ),
    total === 0
      ? null
      : h(
          "div",
          {
            class: "progress",
            role: "progressbar",
            "aria-label": "Doses taken today",
            "aria-valuemin": "0",
            "aria-valuemax": String(total),
            "aria-valuenow": String(taken),
            "aria-valuetext": `${taken} of ${total} taken`,
          },
          h("span", { class: "progress-fill", vars: { p: pct } }),
        ),
  );

  const notices = [];
  if (overdue > 0) {
    notices.push(
      h(
        "div",
        { class: "notice warn", role: "status" },
        icon("alert", "notice-icon"),
        `${overdue} dose${overdue === 1 ? " is" : "s are"} overdue. Mark ${overdue === 1 ? "it" : "them"} taken or skipped when you have dealt with ${overdue === 1 ? "it" : "them"}.`,
      ),
    );
  }
  const counts = countsForStock(data.records, now, win);
  for (const med of data.meds) {
    const run = estimateRunOut(med, med.stock, today, counts);
    const w = refillWarning(med, med.stock, run.daysLeft);
    if (!w) continue;
    notices.push(
      h(
        "div",
        { class: `notice ${w.level === "out" ? "warn" : "soft"}`, role: "note" },
        icon("box", "notice-icon"),
        h("strong", null, `${med.name}: `),
        w.message,
        run.runOutYmd ? ` Stock runs out around ${dayLabel(run.runOutYmd)}.` : null,
      ),
    );
  }

  const list =
    rows.length === 0
      ? h("p", { class: "empty-line muted" }, "No doses to show right now.")
      : h(
          "ol",
          { class: "dose-list", "aria-label": "Doses in time order" },
          rows.map((row, i) => {
            const med = medById.get(row.dose.medId);
            return med ? h("li", { class: "dose-item" }, doseCard(row, i, med, ctx)) : null;
          }),
        );

  // One column on a phone; on a wide screen the doses sit on the left and the
  // tally, notices and week organiser on the right (see .today-grid in styles.css).
  return h(
    "div",
    { class: "screen today" },
    head,
    h(
      "div",
      { class: "today-grid" },
      summary,
      notices.length ? h("div", { class: "today-notices" }, notices) : null,
      h("div", { class: "today-main" }, h("h2", { class: "section-title list-title" }, "Doses"), list),
      weekOrganiser(ctx),
    ),
  );
}

/**
 * @param {TodayRow} row
 * @param {number} index
 * @param {Medication} med
 * @param {Ctx} ctx
 */
function doseCard(row, index, med, ctx) {
  const { dose, record, status, isToday } = row;
  const { ui, act, animate, data, now } = ctx;
  const st = STATUS[status];
  const time = clockLabel(dose.at);
  let stateText = st.label;
  if (status === "taken" && record) stateText = `Taken at ${clockLabel(record.at)}`;
  if (status === "skipped" && record?.reason) stateText = `Skipped: ${record.reason}`;
  if (status === "snoozed" && record?.snoozedUntil !== undefined) stateText = `Snoozed until ${clockLabel(record.snoozedUntil)}`;

  const classes = [
    "dose",
    `is-${status}`,
    animate ? "enter" : "",
    ui.justKey === dose.key ? "just-done" : "",
    isToday ? "" : "from-yesterday",
  ]
    .filter(Boolean)
    .join(" ");
  const details = [strengthLabel(med), `${doseLabel(med)}`].filter(Boolean).join(" · ");
  const pending = isPending(status);

  return h(
    "article",
    {
      class: classes,
      "data-dose-key": dose.key,
      "data-status": status,
      "data-focus-key": `card:${dose.key}`,
      tabindex: "-1",
      "aria-label": `${med.name}, ${time}, ${stateText}`,
      vars: { i: index },
    },
    h(
      "div",
      { class: "dose-when" },
      h("span", { class: "dose-time" }, time),
      isToday ? h("span", { class: "dose-day" }, "Today") : h("span", { class: "tag" }, "Yesterday"),
      status === "taken" ? icon("check", `when-check${ui.justKey === dose.key ? " tick" : ""}`) : null,
    ),
    h(
      "div",
      { class: "dose-body" },
      h(
        "span",
        { class: `chip s-${status}` },
        status === "taken" ? (ui.justKey === dose.key ? tickIcon() : icon("check")) : icon(st.icon),
        ` ${stateText}`,
      ),
      h("h3", { class: "dose-name" }, med.name),
      details ? h("p", { class: "dose-details" }, details) : null,
      med.instructions ? h("p", { class: "instr" }, icon("info"), h("span", null, med.instructions)) : null,
    ),
    pending ? pendingActions(row, med, ctx) : resolvedActions(row, med, ctx),
    ui.skipKey === dose.key ? skipForm(dose.key, med, ctx) : null,
  );
}

/**
 * @param {TodayRow} row @param {Medication} med @param {Ctx} ctx
 */
function pendingActions(row, med, ctx) {
  const { act, ui } = ctx;
  const key = row.dose.key;
  const time = clockLabel(row.dose.at);
  return h(
    "div",
    { class: "dose-actions" },
    h(
      "button",
      {
        type: "button",
        class: "btn primary press",
        "data-action": "take",
        "aria-label": `Mark ${med.name} at ${time} as taken`,
        onclick: () => act.take(key),
      },
      icon("check"),
      "Taken",
    ),
    h(
      "button",
      {
        type: "button",
        class: "btn ghost press",
        "data-action": "skip",
        "aria-label": `Skip ${med.name} at ${time}`,
        onclick: () => {
          ui.skipKey = key;
          act.redraw("skip-reason");
        },
      },
      icon("skip"),
      "Skip",
    ),
    h(
      "div",
      { class: "snooze", role: "group", "aria-label": `Snooze ${med.name} at ${time}` },
      h("span", { class: "snooze-label", "aria-hidden": "true" }, icon("snooze"), "Snooze"),
      SNOOZE_OPTIONS.map((m) =>
        h(
          "button",
          {
            type: "button",
            class: "btn soft press small",
            "data-action": "snooze",
            "data-minutes": String(m),
            "aria-label": `Snooze ${med.name} for ${m} minutes`,
            onclick: () => act.snooze(key, m),
          },
          `+${m} min`,
        ),
      ),
    ),
  );
}

/**
 * @param {TodayRow} row @param {Medication} med @param {Ctx} ctx
 */
function resolvedActions(row, med, ctx) {
  const { act } = ctx;
  const key = row.dose.key;
  const buttons = [];
  if (row.status === "missed") {
    buttons.push(
      h(
        "button",
        {
          type: "button",
          class: "btn soft press small",
          "data-action": "take",
          "aria-label": `Record ${med.name} as taken late`,
          onclick: () => act.take(key),
        },
        icon("check"),
        "Mark taken late",
      ),
    );
  }
  if (row.record) {
    buttons.push(
      h(
        "button",
        {
          type: "button",
          class: "btn ghost small press",
          "data-action": "undo",
          "aria-label": `Undo the record for ${med.name} at ${clockLabel(row.dose.at)}`,
          onclick: () => act.undo(key),
        },
        icon("undo"),
        "Undo",
      ),
    );
  }
  return buttons.length ? h("div", { class: "dose-actions" }, buttons) : null;
}

/**
 * @param {string} key @param {Medication} med @param {Ctx} ctx
 */
function skipForm(key, med, ctx) {
  const { act, ui } = ctx;
  return h(
    "form",
    {
      class: "skip-form",
      "aria-label": `Skip ${med.name}`,
      onsubmit: (/** @type {Event} */ e) => {
        e.preventDefault();
        const reason = String(new FormData(/** @type {HTMLFormElement} */ (e.currentTarget)).get("reason") ?? "");
        act.skip(key, reason);
      },
    },
    h(
      "div",
      { class: "field" },
      h("label", { for: "skip-reason" }, "Reason (optional)"),
      h("input", {
        id: "skip-reason",
        name: "reason",
        type: "text",
        maxlength: "200",
        autocomplete: "off",
        "data-focus-key": "skip-reason",
      }),
    ),
    h(
      "div",
      { class: "dose-actions" },
      h("button", { type: "submit", class: "btn primary small", "data-action": "confirm-skip" }, "Confirm skip"),
      h(
        "button",
        {
          type: "button",
          class: "btn ghost small",
          "data-action": "cancel-skip",
          onclick: () => {
            ui.skipKey = null;
            act.redraw(`card:${key}`);
          },
        },
        "Cancel",
      ),
    ),
  );
}
