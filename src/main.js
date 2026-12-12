/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Wires the screens to the data. Every change goes through an action here,
// saves to this browser, and redraws the current screen.
import { getStorage, loadData, saveData } from "./storage.js";
import { parseRoute } from "./core/route.js";
import {
  applyBackup,
  clearRecord,
  emptyData,
  markSkipped,
  markTaken,
  removeMedication,
  snoozeDose,
  upsertMedication,
} from "./core/store.js";
import { validateMedication } from "./core/medication.js";
import { buildBackup, parseBackup } from "./core/backup.js";
import { hashPin, isValidPin, verifyPin } from "./core/pin.js";
import { alertsFor, pendingToday, todayRows } from "./core/today.js";
import { clockLabel, ymdOf } from "./core/time.js";
import { announce, toast } from "./ui/dom.js";
import { celebrate, chime, withViewTransition } from "./ui/fx.js";
import { isDarkNow, setThemeChoice } from "./ui/theme.js";
import { icon } from "./ui/icons.js";
import { requestNotifications, showReminder } from "./ui/notify.js";
import { renderToday } from "./views/today.js";
import { renderMedicines } from "./views/meds.js";
import { renderLog } from "./views/log.js";
import { renderSettings } from "./views/settings.js";
import { renderPrint } from "./views/print.js";
import { renderLock, renderOnboarding } from "./views/gate.js";
import { VERSION } from "./version.js";

/** @typedef {import("./context.js").Ctx} Ctx */
/** @typedef {import("./context.js").Ui} Ui */
/** @typedef {import("./context.js").Actions} Actions */
/** @typedef {import("./core/store.js").AppData} AppData */

const view = /** @type {HTMLElement} */ (document.getElementById("view"));
const tabbar = /** @type {HTMLElement} */ (document.getElementById("tabbar"));
const themeBtn = document.getElementById("theme-toggle");
const versionEl = document.getElementById("version");

const storage = getStorage();
const loaded = loadData(storage, Date.now());
/** @type {AppData} */
let data = loaded.data;

/** @type {Ui} */
const ui = {
  skipKey: null,
  justKey: null,
  rangeDays: 7,
  month: "",
  unlocked: false,
  ackTicked: false,
  draft: null,
  formErrors: {},
  deleteId: null,
  importPreview: null,
  eraseArmed: false,
  pinError: "",
  settingsNote: "",
  settingsKind: "ok",
};

/** @param {string} msg @param {'ok'|'error'} kind */
function setNote(msg, kind) {
  ui.settingsNote = msg;
  ui.settingsKind = kind;
}


/**
 * @param {AppData} next
 * @param {{ focus?: string|null, to?: string|null }} [opts]
 */
function commit(next, opts = {}) {
  data = next;
  if (!saveData(storage, data)) {
    toast("This browser would not save that change. Export a backup to keep your data safe.", "error");
  }
  if (opts.to && location.hash !== opts.to) {
    // The hash change redraws the screen.
    location.hash = opts.to;
    return;
  }
  render({ animate: false, focus: opts.focus ?? null });
}

/** @param {string|null} [focus] */
function redraw(focus = null) {
  render({ animate: false, focus });
}

/** @type {Actions} */
const act = {
  redraw,

  take(key) {
    const now = Date.now();
    const win = data.settings.windowMinutes;
    const before = pendingToday(todayRows(data.meds, data.records, now, win));
    const next = markTaken(data, key, now);
    if (next === data) return redraw(`card:${key}`);
    ui.justKey = key;
    ui.skipKey = null;
    commit(next, { focus: `card:${key}` });
    const after = pendingToday(todayRows(data.meds, data.records, Date.now(), win));
    if (before > 0 && after === 0) finishDay();
    else announce("Dose marked as taken.");
  },

  skip(key, reason) {
    ui.skipKey = null;
    commit(markSkipped(data, key, reason, Date.now()), { focus: `card:${key}` });
    announce("Dose skipped.");
  },

  snooze(key, minutes) {
    commit(snoozeDose(data, key, minutes, Date.now()), { focus: `card:${key}` });
    announce(`Snoozed for ${minutes} minutes.`);
  },

  undo(key) {
    commit(clearRecord(data, key), { focus: `card:${key}` });
    announce("Record removed.");
  },

  saveMedicine(raw) {
    const r = validateMedication(raw, { now: Date.now(), requireId: false });
    if (!r.ok) {
      ui.draft = raw;
      ui.formErrors = r.errors;
      const first = Object.keys(r.errors)[0] ?? "name";
      return redraw(`field:${first === "id" ? "name" : first}`);
    }
    ui.draft = null;
    ui.formErrors = {};
    commit(upsertMedication(data, r.value), { to: "#medicines" });
    toast(`${r.value.name} is saved.`, "success");
  },

  deleteMedicine(id) {
    const name = data.meds.find((m) => m.id === id)?.name ?? "Medicine";
    ui.deleteId = null;
    commit(removeMedication(data, id), { focus: "heading" });
    toast(`${name} was deleted.`, "info");
  },

  setWindow(minutes) {
    commit({ ...data, settings: { ...data.settings, windowMinutes: minutes } }, { focus: "window" });
    toast("Missed-dose window updated.", "success");
  },

  setSound(on) {
    commit({ ...data, settings: { ...data.settings, sound: on } }, { focus: "sound" });
  },

  enableReminders() {
    // Called straight from the click, so the browser can show its prompt.
    requestNotifications().then(() => redraw());
  },

  async setPin(pin, confirm) {
    if (!isValidPin(pin)) {
      setNote("A PIN is 4 to 8 digits, numbers only.", "error");
      return redraw("pin-new");
    }
    if (pin !== confirm) {
      setNote("The two PINs do not match. Type the same PIN twice.", "error");
      return redraw("pin-new");
    }
    const record = await hashPin(pin);
    setNote("PIN lock is on. Dosewise will ask for the PIN the next time it opens.", "ok");
    ui.unlocked = true;
    commit({ ...data, settings: { ...data.settings, pin: record } }, { focus: "pin-old" });
  },

  async removePin(pin) {
    const record = data.settings.pin;
    if (!record) return;
    if (!(await verifyPin(pin, record))) {
      setNote("That PIN is not right.", "error");
      return redraw("pin-old");
    }
    setNote("PIN lock removed.", "ok");
    commit({ ...data, settings: { ...data.settings, pin: null } }, { focus: "pin-new" });
  },

  async unlock(pin) {
    const record = data.settings.pin;
    if (!record || (await verifyPin(pin, record))) {
      ui.unlocked = true;
      ui.pinError = "";
      return redraw("heading");
    }
    ui.pinError = "That PIN does not match. Try again.";
    redraw("unlock-pin");
  },

  acknowledge() {
    commit({ ...data, settings: { ...data.settings, ackAt: Date.now() } }, { focus: "heading" });
  },

  exportBackup() {
    const now = Date.now();
    const json = JSON.stringify(buildBackup(data, now), null, 2);
    const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `dosewise-backup-${ymdOf(now)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast("Backup downloaded. Keep it somewhere safe.", "success");
  },

  previewImport(text) {
    ui.importPreview = parseBackup(text, Date.now());
    redraw(ui.importPreview.ok ? "import-apply" : "import-file");
  },

  applyImport() {
    const p = ui.importPreview;
    if (!p || !p.ok) return;
    ui.importPreview = null;
    commit(applyBackup(data, p.value), { focus: "heading" });
    toast(`Backup restored: ${p.value.medications.length} medicine${p.value.medications.length === 1 ? "" : "s"}.`, "success");
  },

  cancelImport() {
    ui.importPreview = null;
    redraw("import-file");
  },

  eraseAll() {
    data = emptyData();
    saveData(storage, data);
    ui.eraseArmed = false;
    ui.unlocked = false;
    ui.ackTicked = false;
    ui.draft = null;
    ui.formErrors = {};
    ui.importPreview = null;
    ui.skipKey = null;
    setNote("", "ok");
    location.hash = "#today";
    render({ animate: true, focus: "heading" });
    toast("All data on this device was erased.", "info");
  },
};

/** Every dose for today is now recorded. */
function finishDay() {
  celebrate();
  if (data.settings.sound) chime();
  toast("Every dose for today is recorded. Well done.", "success");
  announce("Every dose for today is recorded.");
}

/** @type {string} */
let lastRouteKey = "";

/**
 * Draws the current screen. Focus goes back to the element that had it
 * (matched by data-focus-key), or to the page heading after a route change.
 * @param {{ animate?: boolean, focus?: string|null }} [opts]
 */
function render({ animate = false, focus = null } = {}) {
  const now = Date.now();
  const route = parseRoute(location.hash);
  const routeKey = [route.name, route.mode ?? "", route.id ?? ""].join(":");
  let enter = animate;
  let focusTo = focus;
  if (routeKey !== lastRouteKey) {
    lastRouteKey = routeKey;
    enter = true;
    focusTo = focusTo ?? "heading";
    ui.draft = null;
    ui.formErrors = {};
    ui.skipKey = null;
    ui.deleteId = null;
    ui.importPreview = null;
    ui.eraseArmed = false;
    setNote("", "ok");
  }

  const active = document.activeElement;
  const kept = active && view && view.contains(active) ? active.getAttribute("data-focus-key") : null;

  /** @type {Ctx} */
  const ctx = { now, data, ui, act, animate: enter, route };
  const gate = !data.settings.ackAt ? "onboarding" : data.settings.pin && !ui.unlocked ? "lock" : null;
  const node =
    gate === "onboarding" ? renderOnboarding(ctx) : gate === "lock" ? renderLock(ctx) : pageFor(route, ctx);
  ui.justKey = null;

  tabbar.hidden = gate !== null;
  markNav(gate ? null : route.name);
  if (enter) withViewTransition(() => view.replaceChildren(node));
  else view.replaceChildren(node);

  const target =
    focusTo === "heading"
      ? view.querySelector("h1")
      : focusTo
        ? view.querySelector(`[data-focus-key="${focusTo}"]`)
        : kept
          ? view.querySelector(`[data-focus-key="${kept}"]`)
          : null;
  if (target instanceof HTMLElement) target.focus({ preventScroll: !enter });
  if (enter) window.scrollTo(0, 0);
}

/**
 * @param {import("./core/route.js").Route} route
 * @param {Ctx} ctx
 */
function pageFor(route, ctx) {
  switch (route.name) {
    case "medicines":
      return renderMedicines(ctx);
    case "log":
      return renderLog(ctx);
    case "settings":
      return renderSettings(ctx);
    case "print":
      return renderPrint(ctx);
    default:
      return renderToday(ctx);
  }
}

/** @param {string|null} name */
function markNav(name) {
  for (const a of tabbar.querySelectorAll("a")) {
    if (a.getAttribute("href") === `#${name}`) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
}

// Reminders: check every 30 seconds while the app is open.
let lastTick = Date.now();
setInterval(() => {
  const now = Date.now();
  const due = alertsFor(data.meds, data.records, lastTick, now, data.settings.windowMinutes);
  lastTick = now;
  for (const dose of due) {
    const med = data.meds.find((m) => m.id === dose.medId);
    if (!med) continue;
    const when = clockLabel(dose.at);
    showReminder(`Dosewise: ${med.name}`, `Due at ${when}. Open Dosewise to record it.`, dose.key);
    toast(`${med.name} is due (${when}).`, "info");
  }
  const focused = document.activeElement;
  const typing = !!focused && view.contains(focused) && ["INPUT", "TEXTAREA", "SELECT"].includes(focused.tagName);
  const onToday = parseRoute(location.hash).name === "today";
  if (!typing && (onToday || due.length > 0)) render();
}, 30_000);

function syncThemeButton() {
  if (!themeBtn) return;
  const dark = isDarkNow();
  themeBtn.setAttribute("aria-pressed", String(dark));
  themeBtn.replaceChildren(icon(dark ? "sun" : "moon"), document.createTextNode(dark ? "Light" : "Dark"));
  themeBtn.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
}
themeBtn?.addEventListener("click", () => {
  setThemeChoice(isDarkNow() ? "light" : "dark");
  syncThemeButton();
});
syncThemeButton();

if (versionEl) versionEl.textContent = `Version ${VERSION}`;
window.addEventListener("hashchange", () => render());
if (loaded.problem) toast(loaded.problem, "error");
render({ animate: true, focus: null });

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {
    // Offline support is optional; the app still runs from the page.
  });
}

