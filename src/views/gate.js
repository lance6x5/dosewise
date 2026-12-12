/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// The two screens before the app: the first-run acknowledgement, and the PIN lock.
import { h } from "../ui/dom.js";
import { icon } from "../ui/icons.js";

/** @typedef {import("../context.js").Ctx} Ctx */

/** @param {Ctx} ctx */
export function renderOnboarding(ctx) {
  const { ui, act } = ctx;
  return h(
    "div",
    { class: "screen gate" },
    h(
      "section",
      { class: "card gate-card", "aria-labelledby": "gate-title" },
      icon("pill", "gate-icon"),
      h("p", { class: "eyebrow" }, "Before you start"),
      h("h1", { id: "gate-title", tabindex: "-1" }, "Welcome to Dosewise"),
      h(
        "div",
        { class: "notice important", role: "note", "aria-label": "Important" },
        icon("info", "notice-icon"),
        h("p", { class: "important-title" }, "Dosewise does not give medical advice."),
        h(
          "p",
          null,
          "It does not check doses or interactions, and it does not replace your prescriber or pharmacist. Follow the instructions on your prescription. Ask your pharmacist or doctor before you change anything.",
        ),
      ),
      h(
        "ul",
        { class: "bullets" },
        h("li", null, "Reminders only appear while Dosewise is open. They are not an alarm."),
        h("li", null, "Your medicines and dose log stay on this device. Nothing is uploaded."),
        h("li", null, "You can export a backup, or print a summary for your prescriber."),
      ),
      h(
        "label",
        { class: "check" },
        h("input", {
          type: "checkbox",
          id: "onboard-ack",
          checked: ui.ackTicked ? true : null,
          "data-focus-key": "onboard-ack",
          onchange: (/** @type {Event} */ e) => {
            ui.ackTicked = /** @type {HTMLInputElement} */ (e.currentTarget).checked;
            act.redraw("onboard-ack");
          },
        }),
        h("span", null, "I understand that Dosewise is a reminder and record tool, not medical advice."),
      ),
      h(
        "button",
        {
          type: "button",
          id: "onboard-continue",
          class: "btn primary press wide",
          disabled: ui.ackTicked ? null : true,
          onclick: () => act.acknowledge(),
        },
        "Continue",
      ),
    ),
  );
}

/** @param {Ctx} ctx */
export function renderLock(ctx) {
  const { ui, act } = ctx;
  return h(
    "div",
    { class: "screen gate" },
    h(
      "section",
      { class: "card gate-card", "aria-labelledby": "lock-title" },
      icon("lock", "gate-icon"),
      h("p", { class: "eyebrow" }, "Locked"),
      h("h1", { id: "lock-title", tabindex: "-1" }, "Enter your PIN"),
      h(
        "p",
        { class: "muted" },
        "This PIN is a convenience lock for a shared screen. It is not encryption: the saved data is not encrypted on this device.",
      ),
      h(
        "form",
        {
          id: "lock-form",
          "aria-label": "Unlock Dosewise",
          onsubmit: (/** @type {Event} */ e) => {
            e.preventDefault();
            const pin = String(new FormData(/** @type {HTMLFormElement} */ (e.currentTarget)).get("pin") ?? "");
            act.unlock(pin);
          },
        },
        h(
          "div",
          { class: "field" },
          h("label", { for: "unlock-pin" }, "PIN"),
          h("input", {
            id: "unlock-pin",
            name: "pin",
            type: "password",
            inputmode: "numeric",
            autocomplete: "off",
            maxlength: "8",
            "data-focus-key": "unlock-pin",
            "aria-invalid": ui.pinError ? "true" : null,
            "aria-describedby": ui.pinError ? "unlock-error" : null,
          }),
        ),
        ui.pinError ? h("p", { class: "error", id: "unlock-error", role: "alert" }, ui.pinError) : null,
        h("button", { type: "submit", id: "unlock-btn", class: "btn primary press wide" }, "Unlock"),
      ),
      h(
        "details",
        { class: "forgot", open: ui.eraseArmed ? true : null },
        h("summary", null, "Forgot your PIN?"),
        h(
          "p",
          { class: "muted small" },
          "The only way back in is to erase everything on this device. Dosewise cannot recover a forgotten PIN.",
        ),
        ui.eraseArmed
          ? h(
              "button",
              {
                type: "button",
                class: "btn danger small press",
                id: "lock-erase-confirm",
                onclick: () => act.eraseAll(),
              },
              "Yes, erase everything",
            )
          : h(
              "button",
              {
                type: "button",
                class: "btn ghost small press",
                id: "lock-erase",
                onclick: () => {
                  ui.eraseArmed = true;
                  act.redraw("lock-erase-confirm");
                },
              },
              "Erase everything on this device",
            ),
      ),
    ),
  );
}
