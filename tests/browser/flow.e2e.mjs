/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
// The journey the browser tests drive: a first run, a medicine added with real
// typing, doses taken, skipped and snoozed, a reload, the log, the PIN lock,
// backup export and import (valid and invalid), the printable summary, and
// finally a visit with the server stopped. Each step is a real click or key press.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const KEY = "dosewise.data.v1";

/**
 * @typedef {Object} Ctx
 * @property {{ eval: (e: string) => Promise<any>, waitFor: (e: string, label?: string, ms?: number) => Promise<void>, click: (s: string) => Promise<void>, type: (s: string, t: string) => Promise<void>, press: (k: 'Enter'|'Tab'|'Escape') => Promise<void>, goto: (u: string) => Promise<void>, reload: () => Promise<void>, chooseFile: (s: string, f: string) => Promise<void> }} page
 * @property {string} origin
 * @property {string} base
 * @property {(name: string, ok: unknown, detail?: string) => void} expect
 * @property {string} downloads
 */

/** @param {Ctx} ctx */
export async function runFlow(ctx) {
  const { page, origin, base, expect } = ctx;
  const check = (/** @type {string} */ name, /** @type {unknown} */ ok, /** @type {string} */ detail = "not as expected") =>
    expect(name, ok, detail);
  const text = (/** @type {string} */ sel) => page.eval(`(document.querySelector(${JSON.stringify(sel)})?.innerText ?? "")`);
  const storedMeds = () => page.eval(`JSON.parse(localStorage.getItem(${JSON.stringify(KEY)}) || "{}").meds ?? []`);

  // A clean start at this address.
  await page.goto(origin + base);
  await page.eval(`localStorage.clear(); true`);
  await page.reload();

  // First run: the disclaimer and the acknowledgement.
  await page.waitFor(`document.querySelector("#onboard-ack")`, "the first-run screen");
  check(
    "the first screen says Dosewise does not give medical advice",
    (await text("#view")).includes("does not give medical advice"),
  );
  check(
    "Continue stays disabled until the acknowledgement is ticked",
    await page.eval(`document.querySelector("#onboard-continue").disabled === true`),
    "Continue was enabled",
  );
  await page.click("#onboard-ack");
  await page.waitFor(`!document.querySelector("#onboard-continue").disabled`, "Continue to become enabled");
  await page.click("#onboard-continue");
  await page.waitFor(`document.querySelector("#view h1")?.textContent === "Today"`, "the Today screen");
  check("Today asks you to add a medicine when there are none", (await text("#view")).includes("No medicines yet"));
  check("the footer keeps the disclaimer on every screen", (await text(".disclaimer")).includes("does not give medical advice"));

  // Add a medicine, typing into real fields.
  await page.click('#tabbar a[href="#medicines"]');
  await page.waitFor(`document.querySelector("#add-med")`, "the Add medicine link");
  await page.click("#add-med");
  await page.waitFor(`document.querySelector("#med-form")`, "the medicine form");
  await page.type("#f-name", "Test med");
  await page.type("#f-strength", "10 mg");
  await page.type("#f-instructions", "with food");
  await page.type("#f-stock", "20");
  await page.click('[data-action="add-time"]');
  await page.waitFor(`document.querySelectorAll('input[name="times"]').length === 2`, "a second time field");
  await page.click("#save-med");
  await page.waitFor(`location.hash === "#medicines" && document.querySelector(".med-name")`, "the saved medicine");
  check("the medicine is listed with its stock", (await text("#view")).includes("20 tablet"));
  const meds = await storedMeds();
  check("the medicine is saved on this device", meds.length === 1 && meds[0].name === "Test med", JSON.stringify(meds));

  // Today: two doses, in time order.
  await page.click('#tabbar a[href="#today"]');
  await page.waitFor(`document.querySelectorAll("article[data-dose-key]").length === 2`, "two doses for today");
  const statuses = await page.eval(`[...document.querySelectorAll("article[data-dose-key]")].map((a) => a.dataset.status)`);
  check(
    "today's doses are in time order, with the 08:00 dose due and the 12:00 dose upcoming",
    JSON.stringify(statuses) === JSON.stringify(["due", "upcoming"]),
    JSON.stringify(statuses),
  );

  // Taken: stock goes down by one tablet.
  await page.click('article[data-status="due"] [data-action="take"]');
  await page.waitFor(`document.querySelector('article[data-status="taken"]')`, "the taken dose");
  check("taking a dose takes one tablet from stock", (await storedMeds())[0].stock === 19, String((await storedMeds())[0].stock));

  // Snooze the 12:00 dose, then skip it with a reason.
  await page.click('article[data-status="upcoming"] [data-action="snooze"][data-minutes="10"]');
  await page.waitFor(`document.querySelector('article[data-status="snoozed"]')`, "the snoozed dose");
  check("a snoozed dose says when it comes back", (await text("#view")).includes("Snoozed until"));
  await page.click('article[data-status="snoozed"] [data-action="skip"]');
  await page.waitFor(`document.querySelector("#skip-reason")`, "the skip reason box");
  check("the skip reason box has focus straight away", await page.eval(`document.activeElement?.id === "skip-reason"`), "focus was elsewhere");
  await page.type("#skip-reason", "Felt sick");
  await page.click('[data-action="confirm-skip"]');
  await page.waitFor(`document.querySelector('article[data-status="skipped"]')`, "the skipped dose");
  check("the skip reason is shown on the dose", (await text("#view")).includes("Skipped: Felt sick"));
  check("skipping a dose does not change stock", (await storedMeds())[0].stock === 19);

  // Everything survives a reload.
  await page.reload();
  await page.waitFor(
    `document.querySelector('article[data-status="taken"]') && document.querySelector('article[data-status="skipped"]')`,
    "the saved doses after a reload",
  );
  check("the taken and skipped doses survive a reload", true);
  check("the stock is still 19 after a reload", (await storedMeds())[0].stock === 19);

  // Keyboard only: Enter on the theme button switches it, and the choice is remembered.
  await page.eval(`document.querySelector("#theme-toggle").focus(); true`);
  await page.press("Enter");
  await page.waitFor(`document.documentElement.dataset.theme === "dark"`, "dark theme from the keyboard");
  await page.reload();
  check(
    "the dark theme is remembered across a reload",
    await page.eval(`document.documentElement.dataset.theme === "dark" && localStorage.getItem("dosewise.theme") === "dark"`),
    "theme was not kept",
  );
  await page.click("#theme-toggle");
  await page.waitFor(`document.documentElement.dataset.theme === "light"`, "light theme again");

  // Log: a calendar with today marked, and adherence rings.
  await page.click('#tabbar a[href="#log"]');
  await page.waitFor(`document.querySelector(".cell.is-today")`, "today in the calendar");
  check(
    "today's calendar day shows that some doses were taken",
    await page.eval(`document.querySelector(".cell.is-today").className.includes("c-some")`),
    "wrong day state",
  );
  check("the calendar says what each day means in words", (await page.eval(`document.querySelector(".cell.is-today").getAttribute("aria-label")`)).includes("Some doses taken"));
  const monthBefore = await text("#cal-title");
  await page.click("#cal-prev");
  await page.waitFor(`document.querySelector("#cal-title").innerText !== ${JSON.stringify(monthBefore)}`, "the previous month");
  await page.click("#cal-next");
  await page.waitFor(`document.querySelector("#cal-title").innerText === ${JSON.stringify(monthBefore)}`, "the month again");
  check("the calendar moves between months", true);
  await page.click('button[data-focus-key="range-30"]');
  await page.waitFor(`document.querySelector('button[data-focus-key="range-30"]').getAttribute("aria-pressed") === "true"`, "the 30-day range");
  check("adherence shows a ring for the chosen range", await page.eval(`!!document.querySelector(".overall .ring")`));

  // Settings: reminders are described honestly, and a PIN can be set.
  await page.click('#tabbar a[href="#settings"]');
  await page.waitFor(`document.querySelector("#pin-new")`, "the PIN form");
  check(
    "reminders are described as best-effort and only while the app is open",
    (await text("#view")).includes("only appear while Dosewise is open"),
  );
  await page.type("#pin-new", "1234");
  await page.type("#pin-confirm", "1234");
  await page.click("#pin-set");
  await page.waitFor(`document.querySelector("#pin-remove")`, "the PIN to be set");
  check("the PIN is described as a convenience lock, not encryption", (await text("#view")).includes("not encryption"));

  // Backup: export, check it, then refuse a bad file and accept the good one.
  await page.eval(`(() => {
    window.__blobs = [];
    const real = URL.createObjectURL;
    URL.createObjectURL = function (b) { window.__blobs.push(b); return real.call(URL, b); };
    return true;
  })()`);
  await page.click("#export-btn");
  await page.waitFor(`window.__blobs.length === 1`, "the backup file");
  const exported = await page.eval(`window.__blobs[0].text()`);
  const backup = JSON.parse(exported);
  check("the export is a Dosewise backup with the medicine in it", backup.format === "dosewise-backup" && backup.medications.length === 1, exported.slice(0, 120));
  check("the export carries no PIN details", !exported.includes('"salt"') && !exported.includes('"hash"') && !exported.includes('"pin"'));

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dosewise-files-"));
  try {
    const bad = path.join(dir, "bad.json");
    fs.writeFileSync(bad, JSON.stringify({ format: "dosewise-backup", version: 1, medications: [{ name: "" }] }));
    await page.chooseFile("#import-file", bad);
    await page.waitFor(
      `[...document.querySelectorAll('#view [role="alert"]')].some((e) => e.innerText.includes("cannot be imported"))`,
      "the import error",
    );
    check("a bad backup file is refused, with the reason listed", (await text("#view")).includes("Medicine 1, name"));
    check("a refused backup changes nothing", (await storedMeds()).length === 1);

    const good = path.join(dir, "good.json");
    fs.writeFileSync(good, exported);
    await page.chooseFile("#import-file", good);
    await page.waitFor(`document.querySelector("#import-apply")`, "the import summary");
    check("the summary says what the file contains", (await text("#view")).includes("1 medicine"));
    await page.click("#import-apply");
    await page.waitFor(`!document.querySelector("#import-apply")`, "the import to finish");
    check("the imported backup restores the medicine and its stock", (await storedMeds())[0]?.stock === 19);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }

  // The printable doctor summary starts with the disclaimer.
  await page.click('#view a[href="#print"]');
  await page.waitFor(`document.querySelector(".doctor-summary h1")`, "the doctor summary");
  const printText = await text(".doctor-summary");
  check("the doctor summary begins with the disclaimer", printText.indexOf("does not give medical advice") < printText.indexOf("Medicine summary"));
  check("the doctor summary lists the medicine and its schedule", printText.includes("Test med") && printText.includes("Every day at 08:00, 12:00"));

  // The PIN lock: wrong PIN, then the right one.
  await page.reload();
  await page.waitFor(`document.querySelector("#unlock-pin")`, "the lock screen");
  check("the lock screen says it is a convenience lock", (await text("#view")).includes("convenience lock"));
  check("the lock hides the rest of the app", await page.eval(`document.querySelector("#tabbar").hidden === true`));
  await page.type("#unlock-pin", "0000");
  await page.click("#unlock-btn");
  await page.waitFor(`document.querySelector("#unlock-error")`, "the wrong-PIN message");
  await page.type("#unlock-pin", "1234");
  await page.click("#unlock-btn");
  await page.waitFor(`document.querySelector("#tabbar") && !document.querySelector("#tabbar").hidden`, "the app after unlocking");
  check("the right PIN opens the app", true);

  // Take the PIN off again, so the offline visit opens straight to the app.
  await page.click('#tabbar a[href="#settings"]');
  await page.waitFor(`document.querySelector("#pin-old")`, "the remove-PIN form");
  await page.type("#pin-old", "1234");
  await page.click("#pin-remove");
  await page.waitFor(`document.querySelector("#pin-new")`, "the PIN to be removed");
  check("the PIN lock can be removed", (await storedMeds()).length === 1);

  // Screens and states that are not in the path above still show something.
  await page.goto(origin + base + "#medicines/edit/nope");
  await page.waitFor(`document.querySelector("#view h1")?.textContent === "Medicine not found"`, "the not-found screen");
  check("an edit link to a missing medicine says so, with a way back", (await text("#view")).includes("Back to medicines"));
  await page.goto(origin + base + "#log");
  await page.waitFor(`document.querySelector("#cal-title")`, "the log");
}

/**
 * After the journey: the page must open from the offline cache with the server stopped.
 * @param {{ page: Ctx["page"], origin: string, expect: Ctx["expect"], server: import("node:http").Server }} ctx
 */
export async function runOffline({ page, origin, expect, server }) {
  const check = (/** @type {string} */ name, /** @type {unknown} */ ok, /** @type {string} */ detail = "not as expected") =>
    expect(name, ok, detail);
  await page.goto(`${origin}/#today`);
  await page.waitFor(
    `navigator.serviceWorker && navigator.serviceWorker.controller !== null`,
    "the service worker to take control",
    15_000,
  ).catch(() => undefined);
  const controlled = await page.eval(`navigator.serviceWorker && navigator.serviceWorker.controller !== null`);
  check("the page is controlled by the offline service worker", controlled, "no service worker control");
  if (!controlled) {
    await page.reload();
    await page.waitFor(`navigator.serviceWorker && navigator.serviceWorker.controller !== null`, "the service worker", 15_000);
  }

  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  const down = await fetch(`${origin}/`).then(
    () => false,
    () => true,
  );
  check("the local server is stopped", down, "the server still answered");

  await page.reload();
  await page.waitFor(`document.querySelector("#view h1")?.textContent === "Today"`, "Today, from the offline cache", 15_000);
  check("the app opens from the offline cache with no server", true);
  check("the saved medicine is still there offline", (await page.eval(`document.querySelector("#view").innerText`)).includes("Test med"));
}
