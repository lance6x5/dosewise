/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
import { h } from "../ui/dom.js";
import { ymdOf } from "../core/time.js";
import { DAYS, doseLabel, scheduleSummary, strengthLabel } from "../core/medication.js";
import { estimateRunOut, refillWarning } from "../core/stock.js";
import { countsForStock } from "../core/today.js";
import { dayLabel } from "../core/time.js";
import { icon } from "../ui/icons.js";

/** @typedef {import("../context.js").Ctx} Ctx */
/** @typedef {import("../core/medication.js").Medication} Medication */

/** @param {Ctx} ctx */
export function renderMedicines(ctx) {
  if (ctx.route.mode === "new") return medicineForm(ctx, null);
  if (ctx.route.mode === "edit") {
    const med = ctx.data.meds.find((m) => m.id === ctx.route.id);
    if (!med) {
      return h(
        "div",
        { class: "screen" },
        h("header", { class: "page-head" }, h("h1", { tabindex: "-1" }, "Medicine not found")),
        h(
          "section",
          { class: "card" },
          h("p", null, "That medicine is no longer on this device."),
          h("a", { class: "btn primary", href: "#medicines" }, "Back to medicines"),
        ),
      );
    }
    return medicineForm(ctx, med);
  }
  return medicineList(ctx);
}

/** @param {Ctx} ctx */
function medicineList(ctx) {
  const { data, now, ui, act, animate } = ctx;
  const win = data.settings.windowMinutes;
  const today = ymdOf(now);
  const counts = countsForStock(data.records, now, win);

  const head = h(
    "header",
    { class: "page-head split" },
    h("div", null, h("p", { class: "eyebrow" }, "Your list"), h("h1", { tabindex: "-1" }, "Medicines")),
    h("a", { class: "btn primary", id: "add-med", href: "#medicines/new" }, icon("plus"), "Add medicine"),
  );

  if (data.meds.length === 0) {
    return h(
      "div",
      { class: "screen" },
      head,
      h(
        "section",
        { class: "card empty", "aria-labelledby": "no-meds" },
        icon("pill", "empty-icon"),
        h("h2", { id: "no-meds" }, "Nothing here yet"),
        h(
          "p",
          { class: "muted" },
          "Add the medicines you take. You can record the strength, the dose, the times and days, and how many you have.",
        ),
      ),
    );
  }

  return h(
    "div",
    { class: "screen" },
    head,
    h(
      "ul",
      { class: "cards", "aria-label": "Medicines" },
      data.meds.map((med, i) => {
        const run = estimateRunOut(med, med.stock, today, counts);
        const warn = refillWarning(med, med.stock, run.daysLeft);
        const confirming = ui.deleteId === med.id;
        return h(
          "li",
          null,
          h(
            "article",
            { class: `card med ${warn ? (warn.level === "out" ? "is-out" : "is-low") : ""} ${animate ? "enter" : ""}`, vars: { i }, "aria-labelledby": `med-${med.id}` },
            h(
              "header",
              { class: "rx-head" },
              h("h2", { id: `med-${med.id}`, class: "med-name" }, med.name),
              strengthLabel(med) ? h("p", { class: "rx-strength" }, strengthLabel(med)) : null,
            ),
            h("p", { class: "rx-row" }, h("span", { class: "label" }, "Dose: "), doseLabel(med)),
            h("p", { class: "rx-row" }, h("span", { class: "label" }, "When: "), scheduleSummary(med)),
            med.instructions ? h("p", { class: "instr" }, icon("info"), h("span", null, med.instructions)) : null,
            h(
              "p",
              { class: "stock rx-row" },
              h("span", { class: "label" }, "In stock: "),
              `${med.stock} ${med.doseUnit}`,
              run.runOutYmd ? ` · runs out around ${dayLabel(run.runOutYmd)}` : null,
            ),
            warn
              ? h(
                  "p",
                  { class: `notice ${warn.level === "out" ? "warn" : "soft"}`, role: "note" },
                  icon("box", "notice-icon"),
                  warn.message,
                )
              : null,
            confirming
              ? h(
                  "div",
                  { class: "notice warn confirm", role: "group", "aria-label": `Delete ${med.name}?` },
                  h(
                    "p",
                    null,
                    `Delete ${med.name}? Its schedule and dose history will be removed from this device.`,
                  ),
                  h(
                    "div",
                    { class: "dose-actions" },
                    h(
                      "button",
                      {
                        type: "button",
                        class: "btn danger small press",
                        id: `confirm-delete-${med.id}`,
                        "data-focus-key": "confirm-delete",
                        onclick: () => act.deleteMedicine(med.id),
                      },
                      icon("trash"),
                      "Yes, delete",
                    ),
                    h(
                      "button",
                      {
                        type: "button",
                        class: "btn ghost small press",
                        onclick: () => {
                          ui.deleteId = null;
                          act.redraw(`med-${med.id}`);
                        },
                      },
                      "Keep it",
                    ),
                  ),
                )
              : null,
            h(
              "div",
              { class: "dose-actions" },
              h("a", { class: "btn soft small press", href: `#medicines/edit/${med.id}`, "aria-label": `Edit ${med.name}` }, icon("edit"), "Edit"),
              confirming
                ? null
                : h(
                    "button",
                    {
                      type: "button",
                      class: "btn ghost small press",
                      "aria-label": `Delete ${med.name}`,
                      onclick: () => {
                        ui.deleteId = med.id;
                        act.redraw("confirm-delete");
                      },
                    },
                    icon("trash"),
                    "Delete",
                  ),
            ),
          ),
        );
      }),
    ),
  );
}

/**
 * @param {Ctx} ctx
 * @param {Medication|null} editing
 */
function medicineForm(ctx, editing) {
  const { now, ui, act } = ctx;
  const d = ui.draft ?? draftFrom(editing, now);
  const errors = ui.formErrors;
  const days = /** @type {number[]} */ (d.days ?? []);
  const times = /** @type {string[]} */ (d.times ?? []);

  const formOf = (/** @type {Element} */ el) => /** @type {HTMLFormElement} */ (el.closest("form"));

  return h(
    "div",
    { class: "screen" },
    h(
      "header",
      { class: "page-head" },
      h("p", { class: "eyebrow" }, "Medicine"),
      h("h1", { tabindex: "-1" }, editing ? "Edit medicine" : "Add medicine"),
    ),
    h(
      "p",
      { class: "notice soft" },
      icon("info", "notice-icon"),
      "Enter exactly what your prescription label says. Dosewise does not check doses, so ask your pharmacist if you are unsure.",
    ),
    h(
      "form",
      {
        class: "card form",
        id: "med-form",
        novalidate: true,
        "aria-label": editing ? "Edit medicine" : "New medicine",
        onsubmit: (/** @type {Event} */ e) => {
          e.preventDefault();
          act.saveMedicine(readDraft(/** @type {HTMLFormElement} */ (e.currentTarget)));
        },
      },
      h("input", { type: "hidden", name: "id", value: String(d.id ?? "") }),
      h("input", { type: "hidden", name: "createdAt", value: String(d.createdAt ?? "") }),
      textField("name", "Medicine name", d, errors, { required: true, maxlength: "80", autocomplete: "off" }),
      h(
        "div",
        { class: "row2" },
        textField("strength", "Strength", d, errors, { placeholder: "10 mg", maxlength: "40", hint: "Free text, as printed." }),
        textField("form", "Form", d, errors, { placeholder: "tablet", maxlength: "40" }),
      ),
      h(
        "div",
        { class: "row2" },
        numberField("doseAmount", "Units per dose", d, errors, { step: "any", min: "0.01", hint: "How many units you take each time." }),
        textField("doseUnit", "Unit name", d, errors, { placeholder: "tablet", maxlength: "24" }),
      ),
      textField("instructions", "Instructions (optional)", d, errors, {
        placeholder: "with food",
        maxlength: "200",
        hint: "Anything you want to remember, such as “with food”.",
      }),
      h(
        "fieldset",
        { class: "field", "aria-describedby": errors.times ? "times-error" : null },
        h("legend", null, "Times of day"),
        times.map((t, i) =>
          h(
            "div",
            { class: "time-row" },
            h("input", {
              type: "time",
              name: "times",
              value: t,
              "aria-label": `Time ${i + 1}`,
              "data-focus-key": i === 0 ? "field:times" : null,
              "aria-invalid": errors.times ? "true" : null,
            }),
            times.length > 1
              ? h(
                  "button",
                  {
                    type: "button",
                    class: "btn ghost small press",
                    "aria-label": `Remove time ${i + 1}`,
                    onclick: (/** @type {Event} */ e) => {
                      const draft = readDraft(formOf(/** @type {HTMLElement} */ (e.currentTarget)));
                      draft.times = /** @type {string[]} */ (draft.times).filter((_, j) => j !== i);
                      ui.draft = draft;
                      act.redraw("field:times");
                    },
                  },
                  "Remove",
                )
              : null,
          ),
        ),
        times.length < 12
          ? h(
              "button",
              {
                type: "button",
                class: "btn soft small press",
                "data-action": "add-time",
                onclick: (/** @type {Event} */ e) => {
                  const draft = readDraft(formOf(/** @type {HTMLElement} */ (e.currentTarget)));
                  draft.times = [.../** @type {string[]} */ (draft.times), "12:00"];
                  ui.draft = draft;
                  act.redraw(`field:times`);
                },
              },
              icon("plus"),
              "Add another time",
            )
          : null,
        errors.times ? h("p", { class: "error", id: "times-error", role: "alert" }, errors.times) : null,
      ),
      h(
        "fieldset",
        { class: "field", "aria-describedby": errors.days ? "days-error" : null },
        h("legend", null, "Days"),
        h(
          "div",
          { class: "days" },
          DAYS.map((label, i) =>
            h(
              "label",
              { class: "day" },
              h("input", {
                type: "checkbox",
                name: "days",
                value: String(i),
                checked: days.includes(i) ? true : null,
                "data-focus-key": i === 0 ? "field:days" : null,
              }),
              h("span", null, label),
            ),
          ),
        ),
        errors.days ? h("p", { class: "error", id: "days-error", role: "alert" }, errors.days) : null,
      ),
      h(
        "div",
        { class: "row2" },
        h(
          "div",
          { class: "field" },
          h("label", { for: "start-date" }, "Start date"),
          h("input", {
            id: "start-date",
            type: "date",
            name: "startDate",
            value: String(d.startDate ?? ""),
            "data-focus-key": "field:startDate",
            "aria-invalid": errors.startDate ? "true" : null,
            "aria-describedby": errors.startDate ? "startDate-error" : null,
          }),
          errors.startDate ? h("p", { class: "error", id: "startDate-error", role: "alert" }, errors.startDate) : null,
        ),
        h(
          "div",
          { class: "field" },
          h("label", { for: "end-date" }, "End date (optional)"),
          h("input", {
            id: "end-date",
            type: "date",
            name: "endDate",
            value: String(d.endDate ?? ""),
            "data-focus-key": "field:endDate",
            "aria-invalid": errors.endDate ? "true" : null,
            "aria-describedby": errors.endDate ? "endDate-error" : null,
          }),
          errors.endDate ? h("p", { class: "error", id: "endDate-error", role: "alert" }, errors.endDate) : null,
        ),
      ),
      h(
        "div",
        { class: "row2" },
        numberField("stock", "Units in stock", d, errors, {
          step: "any",
          min: "0",
          hint: "Goes down by one dose each time you mark a dose taken.",
        }),
        h(
          "div",
          { class: "field" },
          h("label", { for: "f-refillAt" }, "Warn me when stock is at or below"),
          h(
            "div",
            { class: "inline" },
            h("input", {
              id: "f-refillAt",
              type: "number",
              name: "refillAt",
              step: "any",
              min: "0",
              value: String(d.refillAt ?? ""),
              "data-focus-key": "field:refillAt",
              "aria-invalid": errors.refillAt ? "true" : null,
              "aria-describedby": errors.refillAt ? "refillAt-error" : null,
            }),
            h(
              "select",
              { name: "refillUnit", "aria-label": "Warning unit", "data-focus-key": "field:refillUnit" },
              h("option", { value: "days", selected: d.refillUnit !== "units" ? true : null }, "days of stock"),
              h("option", { value: "units", selected: d.refillUnit === "units" ? true : null }, "units"),
            ),
          ),
          errors.refillAt ? h("p", { class: "error", id: "refillAt-error", role: "alert" }, errors.refillAt) : null,
          errors.refillUnit ? h("p", { class: "error", role: "alert" }, errors.refillUnit) : null,
        ),
      ),
      errors.id ? h("p", { class: "error", role: "alert" }, errors.id) : null,
      h(
        "div",
        { class: "dose-actions form-actions" },
        h("button", { type: "submit", class: "btn primary press", id: "save-med" }, icon("check"), "Save medicine"),
        h("a", { class: "btn ghost", href: "#medicines" }, "Cancel"),
      ),
    ),
  );
}

/** @param {Medication|null} med @param {number} now */
function draftFrom(med, now) {
  if (med) {
    return {
      id: med.id,
      createdAt: med.createdAt,
      name: med.name,
      strength: med.strength,
      form: med.form,
      doseAmount: med.doseAmount,
      doseUnit: med.doseUnit,
      instructions: med.instructions,
      times: [...med.times],
      days: [...med.days],
      startDate: med.startDate,
      endDate: med.endDate ?? "",
      stock: med.stock,
      refillAt: med.refillAt,
      refillUnit: med.refillUnit,
    };
  }
  return {
    id: "",
    createdAt: "",
    name: "",
    strength: "",
    form: "tablet",
    doseAmount: 1,
    doseUnit: "tablet",
    instructions: "",
    times: ["08:00"],
    days: [0, 1, 2, 3, 4, 5, 6],
    startDate: ymdOf(now),
    endDate: "",
    stock: "",
    refillAt: 7,
    refillUnit: "days",
  };
}

/**
 * Reads the form into the raw values validateMedication expects.
 * @param {HTMLFormElement} form
 * @returns {Record<string, unknown>}
 */
export function readDraft(form) {
  const fd = new FormData(form);
  const createdAt = Number(fd.get("createdAt"));
  return {
    id: String(fd.get("id") ?? ""),
    createdAt: createdAt > 0 ? createdAt : undefined,
    name: String(fd.get("name") ?? ""),
    strength: String(fd.get("strength") ?? ""),
    form: String(fd.get("form") ?? ""),
    doseAmount: String(fd.get("doseAmount") ?? ""),
    doseUnit: String(fd.get("doseUnit") ?? ""),
    instructions: String(fd.get("instructions") ?? ""),
    times: fd.getAll("times").map(String),
    days: fd.getAll("days").map(Number),
    startDate: String(fd.get("startDate") ?? ""),
    endDate: String(fd.get("endDate") ?? ""),
    stock: String(fd.get("stock") ?? ""),
    refillAt: String(fd.get("refillAt") ?? ""),
    refillUnit: String(fd.get("refillUnit") ?? "days"),
  };
}

/**
 * @param {string} name @param {string} label @param {Record<string, any>} d
 * @param {Record<string, string>} errors
 * @param {Record<string, any>} [extra]
 */
function textField(name, label, d, errors, extra = {}) {
  const id = `f-${name}`;
  const err = errors[name];
  const { hint, ...attrs } = extra;
  return h(
    "div",
    { class: "field" },
    h("label", { for: id }, label),
    h("input", {
      id,
      name,
      type: "text",
      value: String(d[name] ?? ""),
      "data-focus-key": `field:${name}`,
      "aria-invalid": err ? "true" : null,
      "aria-describedby": describedBy(id, hint, err),
      ...attrs,
    }),
    hint ? h("p", { class: "hint", id: `${id}-hint` }, hint) : null,
    err ? h("p", { class: "error", id: `${id}-error`, role: "alert" }, err) : null,
  );
}

/**
 * @param {string} name @param {string} label @param {Record<string, any>} d
 * @param {Record<string, string>} errors
 * @param {Record<string, any>} [extra]
 */
function numberField(name, label, d, errors, extra = {}) {
  const id = `f-${name}`;
  const err = errors[name];
  const { hint, ...attrs } = extra;
  return h(
    "div",
    { class: "field" },
    h("label", { for: id }, label),
    h("input", {
      id,
      name,
      type: "number",
      inputmode: "decimal",
      value: String(d[name] ?? ""),
      "data-focus-key": `field:${name}`,
      "aria-invalid": err ? "true" : null,
      "aria-describedby": describedBy(id, hint, err),
      ...attrs,
    }),
    hint ? h("p", { class: "hint", id: `${id}-hint` }, hint) : null,
    err ? h("p", { class: "error", id: `${id}-error`, role: "alert" }, err) : null,
  );
}

/** @param {string} id @param {string|undefined} hint @param {string|undefined} err */
function describedBy(id, hint, err) {
  const ids = [hint ? `${id}-hint` : "", err ? `${id}-error` : ""].filter(Boolean);
  return ids.length ? ids.join(" ") : null;
}
