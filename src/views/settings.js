/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
import { h } from "../ui/dom.js";
import { WINDOW_OPTIONS } from "../core/doses.js";
import { notificationStatus } from "../ui/notify.js";
import { getThemeChoice, setThemeChoice } from "../ui/theme.js";
import { VERSION } from "../version.js";
import { icon } from "../ui/icons.js";

/** @typedef {import("../context.js").Ctx} Ctx */

/** @param {number} minutes */
function windowLabel(minutes) {
  if (minutes < 60) return `${minutes} minutes`;
  const hours = minutes / 60;
  return hours === 1 ? "1 hour" : `${hours} hours`;
}

/** @param {Ctx} ctx */
export function renderSettings(ctx) {
  const { data, ui, act } = ctx;
  const theme = getThemeChoice();
  const status = notificationStatus();
  const note =
    ui.settingsNote
      ? h(
          "p",
          { class: ui.settingsKind === "error" ? "error" : "notice soft", role: ui.settingsKind === "error" ? "alert" : "status" },
          ui.settingsNote,
        )
      : null;

  return h(
    "div",
    { class: "screen" },
    h(
      "header",
      { class: "page-head" },
      h("p", { class: "eyebrow" }, "Settings"),
      h("h1", { tabindex: "-1" }, "Settings"),
    ),

    // Missed-dose window
    h(
      "section",
      { class: "card", "aria-labelledby": "win-title" },
      h("h2", { id: "win-title", class: "section-title" }, icon("clock"), "Missed-dose window"),
      h(
        "div",
        { class: "field" },
        h("label", { for: "window" }, "Mark a dose as missed after"),
        h(
          "select",
          {
            id: "window",
            name: "window",
            "data-focus-key": "window",
            onchange: (/** @type {Event} */ e) => act.setWindow(Number(/** @type {HTMLSelectElement} */ (e.currentTarget).value)),
          },
          WINDOW_OPTIONS.map((m) =>
            h("option", { value: String(m), selected: m === data.settings.windowMinutes ? true : null }, windowLabel(m)),
          ),
        ),
        h(
          "p",
          { class: "hint" },
          "A dose is overdue after 30 minutes. It counts as missed once this window has passed without a record.",
        ),
      ),
    ),

    // Reminders
    h(
      "section",
      { class: "card", "aria-labelledby": "rem-title" },
      h("h2", { id: "rem-title", class: "section-title" }, icon("bell"), "Reminders"),
      h(
        "p",
        { class: "notice soft" },
        "Reminders are best-effort. They only appear while Dosewise is open in a browser tab or an installed window, and your device or browser may delay or block them. They are not an alarm and do not replace your usual routine.",
      ),
      reminderStatus(status, act),
      h(
        "label",
        { class: "check" },
        h("input", {
          type: "checkbox",
          id: "sound",
          name: "sound",
          checked: data.settings.sound ? true : null,
          "data-focus-key": "sound",
          onchange: (/** @type {Event} */ e) => act.setSound(/** @type {HTMLInputElement} */ (e.currentTarget).checked),
        }),
        h("span", null, "Play a soft chime when a dose is due or the day is complete (off by default)"),
      ),
    ),

    // Appearance
    h(
      "section",
      { class: "card", "aria-labelledby": "theme-title" },
      h("h2", { id: "theme-title", class: "section-title" }, icon("sun"), "Appearance"),
      h(
        "fieldset",
        { class: "field" },
        h("legend", null, "Theme"),
        h(
          "div",
          { class: "segmented", id: "theme-group" },
          [
            ["system", "Match device"],
            ["light", "Light"],
            ["dark", "Dark"],
          ].map(([value, label]) =>
            h(
              "label",
              { class: "seg" },
              h("input", {
                type: "radio",
                name: "theme",
                value,
                checked: theme === value ? true : null,
                onchange: () => {
                  setThemeChoice(/** @type {'system'|'light'|'dark'} */ (value));
                  act.redraw("theme-group");
                },
              }),
              h("span", null, label),
            ),
          ),
        ),
      ),
    ),

    // PIN lock
    h(
      "section",
      { class: "card", "aria-labelledby": "pin-title" },
      h("h2", { id: "pin-title", class: "section-title" }, icon("lock"), "PIN lock"),
      h(
        "p",
        { class: "notice soft" },
        "A PIN keeps others out of Dosewise on a shared screen. It is a convenience lock, not encryption: the saved data is not encrypted on this device, and the PIN is stored only as a salted hash.",
      ),
      data.settings.pin
        ? h(
            "form",
            {
              class: "form-inline",
              "aria-label": "Remove PIN",
              onsubmit: (/** @type {Event} */ e) => {
                e.preventDefault();
                const pin = String(new FormData(/** @type {HTMLFormElement} */ (e.currentTarget)).get("pin-old") ?? "");
                act.removePin(pin);
              },
            },
            h(
              "div",
              { class: "field" },
              h("label", { for: "pin-old" }, "Current PIN"),
              h("input", {
                id: "pin-old",
                name: "pin-old",
                type: "password",
                inputmode: "numeric",
                autocomplete: "off",
                maxlength: "8",
                "data-focus-key": "pin-old",
              }),
            ),
            h("button", { type: "submit", id: "pin-remove", class: "btn ghost press" }, "Remove PIN lock"),
          )
        : h(
            "form",
            {
              class: "form-inline",
              "aria-label": "Set PIN",
              onsubmit: (/** @type {Event} */ e) => {
                e.preventDefault();
                const f = new FormData(/** @type {HTMLFormElement} */ (e.currentTarget));
                act.setPin(String(f.get("pin-new") ?? ""), String(f.get("pin-confirm") ?? ""));
              },
            },
            h(
              "div",
              { class: "field" },
              h("label", { for: "pin-new" }, "New PIN (4 to 8 digits)"),
              h("input", {
                id: "pin-new",
                name: "pin-new",
                type: "password",
                inputmode: "numeric",
                autocomplete: "new-password",
                maxlength: "8",
                "data-focus-key": "pin-new",
              }),
            ),
            h(
              "div",
              { class: "field" },
              h("label", { for: "pin-confirm" }, "Type it again"),
              h("input", {
                id: "pin-confirm",
                name: "pin-confirm",
                type: "password",
                inputmode: "numeric",
                autocomplete: "new-password",
                maxlength: "8",
              }),
            ),
            h("button", { type: "submit", id: "pin-set", class: "btn primary press" }, "Set PIN lock"),
          ),
      note,
    ),

    // Backup and data
    h(
      "section",
      { class: "card", "aria-labelledby": "data-title" },
      h("h2", { id: "data-title", class: "section-title" }, icon("download"), "Backup and data"),
      h(
        "p",
        { class: "muted" },
        "Your data stays on this device. A backup file is the only copy outside it, so keep it somewhere safe. The PIN is never included.",
      ),
      h(
        "div",
        { class: "dose-actions" },
        h("button", { type: "button", id: "export-btn", class: "btn primary press", onclick: () => act.exportBackup() }, icon("download"), "Export backup (JSON)"),
        h("a", { class: "btn soft press", id: "print-link", href: "#print" }, icon("print"), "Printable doctor summary"),
      ),
      h(
        "div",
        { class: "field" },
        h("label", { for: "import-file" }, "Import a backup file"),
        h("input", {
          id: "import-file",
          name: "import-file",
          type: "file",
          accept: "application/json,.json",
          "data-focus-key": "import-file",
          onchange: async (/** @type {Event} */ e) => {
            const file = /** @type {HTMLInputElement} */ (e.currentTarget).files?.[0];
            if (!file) return;
            act.previewImport(await file.text());
          },
        }),
        h(
          "p",
          { class: "hint" },
          "Importing replaces the medicines and dose records on this device. You will see a summary first.",
        ),
      ),
      importPreview(ctx),
      h("hr", { class: "rule" }),
      ui.eraseArmed
        ? h(
            "div",
            { class: "notice warn", role: "group", "aria-label": "Erase everything?" },
            h("p", null, "Erase every medicine and dose record on this device? This cannot be undone. Export a backup first if you might need it."),
            h(
              "div",
              { class: "dose-actions" },
              h("button", { type: "button", class: "btn danger small press", id: "erase-confirm", onclick: () => act.eraseAll() }, icon("trash"), "Yes, erase everything"),
              h(
                "button",
                {
                  type: "button",
                  class: "btn ghost small press",
                  onclick: () => {
                    ui.eraseArmed = false;
                    act.redraw("erase-btn");
                  },
                },
                "Keep my data",
              ),
            ),
          )
        : h(
            "button",
            {
              type: "button",
              class: "btn ghost press",
              id: "erase-btn",
              "data-focus-key": "erase-btn",
              onclick: () => {
                ui.eraseArmed = true;
                act.redraw("erase-confirm");
              },
            },
            icon("trash"),
            "Erase all data on this device",
          ),
    ),

    h(
      "p",
      { class: "muted small about" },
      `Dosewise ${VERSION}. Built by Silverlight DevTech. Works offline once it has loaded.`,
    ),
  );
}

/** @param {"unsupported"|"default"|"granted"|"denied"} status @param {import("../context.js").Actions} act */
function reminderStatus(status, act) {
  if (status === "unsupported") {
    return h(
      "p",
      { class: "notice soft", role: "note" },
      "This browser does not offer notifications. Keep Dosewise open on the Today screen to see due doses.",
    );
  }
  if (status === "granted") {
    return h("p", { class: "notice ok", role: "status" }, icon("check", "notice-icon"), "Reminders are on in this browser.");
  }
  if (status === "denied") {
    return h(
      "p",
      { class: "notice soft", role: "note" },
      "Reminders are blocked for this site. You can allow them in the browser's site settings. Dosewise still shows due doses on the Today screen.",
    );
  }
  return h(
    "div",
    { class: "dose-actions" },
    h(
      "button",
      {
        type: "button",
        id: "notify-btn",
        class: "btn primary press",
        // The permission prompt is started straight from this click: browsers only show it in response to a gesture.
        onclick: () => act.enableReminders(),
      },
      icon("bell"),
      "Turn on reminders",
    ),
  );
}

/** @param {Ctx} ctx */
function importPreview(ctx) {
  const { ui, act } = ctx;
  const p = ui.importPreview;
  if (!p) return null;
  if (!p.ok) {
    return h(
      "div",
      { class: "notice warn", role: "alert" },
      icon("alert", "notice-icon"),
      h("p", null, "This file cannot be imported. Nothing was changed."),
      h("ul", { class: "bullets" }, p.errors.map((e) => h("li", null, e))),
    );
  }
  const count = p.value.medications.length;
  const records = Object.keys(p.value.records).length;
  return h(
    "div",
    { class: "notice soft", role: "region", "aria-label": "Backup summary" },
    h("p", null, `This backup has ${count} medicine${count === 1 ? "" : "s"} and ${records} dose record${records === 1 ? "" : "s"}.`),
    h(
      "div",
      { class: "dose-actions" },
      h("button", { type: "button", id: "import-apply", class: "btn primary press", onclick: () => act.applyImport() }, "Replace my data with this backup"),
      h("button", { type: "button", class: "btn ghost press", id: "import-cancel", onclick: () => act.cancelImport() }, "Cancel"),
    ),
  );
}
