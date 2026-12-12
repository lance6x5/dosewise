# Dosewise

Medication reminders and a private dose log. Dosewise helps a person remember their own medicines and keeps a record they can show a prescriber or pharmacist.

**Dosewise does not give medical advice.** It does not check doses or interactions, and it does not replace your prescriber or pharmacist. Follow the instructions on your prescription, and ask your pharmacist or doctor before you change anything.

Use it online: https://lance6x5.github.io/dosewise/

## What it does

- **Medicines**: name, strength and form (free text), units per dose, an instructions note, times of day, days of the week, a start date and an optional end date, units in stock, and a refill warning in days or units.
- **Today**: the day's doses in time order. Mark each one taken, skipped (with an optional reason), or snoozed for 10, 15 or 30 minutes. A dose that is overdue is shown clearly. A dose with no record once its window has closed is marked missed. The window is set in Settings (30 minutes to 12 hours).
- **Stock**: taking a dose takes its units from stock. A refill warning appears at your threshold, with an estimated run-out date from the schedule.
- **Log**: a month calendar of taken, partly taken, missed and skipped days (each with a symbol as well as a colour), and adherence over 7 and 30 days.
- **Reminders**: best-effort browser notifications at each dose time. They only appear while Dosewise is open, and your device or browser may delay or block them. They are not an alarm.
- **Doctor summary**: a printable page with the disclaimer at the top, the medicine list with schedules, and the last 30 days of doses.
- **Backup**: export and import a JSON file. Imports are checked field by field, and you see a summary before anything is replaced. The PIN is never exported.
- **PIN lock** (optional): a convenience lock for a shared screen. It is not encryption. The PIN is stored as a salted PBKDF2-SHA256 hash, and the saved data is not encrypted on the device.

Your data stays on this device, in the browser's local storage. Nothing is uploaded, and the app makes no network requests.

## Run it

- **Windows**: double-click `start.cmd`. It uses Node.js if it is installed, otherwise the PowerShell server that comes with Windows.
- **Mac or Linux**: run `./start.command`, or `node scripts/serve.mjs --open`.
- Then open http://localhost:5215/. The app serves on this computer only.

Node.js 22 or later is needed for the scripts and tests. The app itself needs only a modern browser.

## Test it

```
npm test                  unit tests (node --test)
npm run typecheck         type check of the JSDoc (uses the TypeScript copy that ships with VS Code)
node scripts/test-browser.mjs   browser tests (Chrome or Edge, headless)
```

The browser tests serve the app at the root and under `/dosewise/`, drive it with real pointer and keyboard input, and fail on any 404, any console error, or any request outside the app. They also stop the server and check that the app still opens from the offline cache.

## Release a change

1. Add an entry at the top of `CHANGELOG.md` with a new version, and set the same version in `package.json`, `sw.js` (`VERSION`) and `src/version.js`. Minor (0.1.0 to 0.2.0) for something new, patch (0.1.0 to 0.1.1) for fixes and wording.
2. Run `npm test`, `npm run typecheck`, and the browser tests.
3. Commit, then push to GitHub Pages.

## Layout

- `index.html`, `styles.css`: the page and its look (light and dark, with reduced motion respected).
- `fonts/`: Atkinson Hyperlegible and Atkinson Hyperlegible Mono (SIL Open Font License), stored locally. See THIRD-PARTY-NOTICES.md.
- `src/core/`: pure logic (schedule, dose status, stock, adherence, backup, PIN). No DOM, so it is tested directly.
- `src/views/`: the screens. `src/ui/`: DOM helpers, motion and sound, theme, reminders.
- `src/main.js`: the actions and the render loop.
- `sw.js`: the offline cache.
- `tests/unit/`: the unit tests. `tests/browser/`: the browser tests.

## Accessibility

Every control is labelled. Touch targets are at least 44 px. Text and control colours are checked in the unit tests: WCAG AA everywhere, and AAA (7:1) for the main text, in both themes. Every dose state has a colour, a symbol and a word. Every screen works from the keyboard, and results are announced to screen readers.
