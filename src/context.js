/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Shared JSDoc types for the screens. No runtime code.
/**
 * @typedef {import("./core/medication.js").Medication} Medication
 * @typedef {import("./core/doses.js").DoseRecord} DoseRecord
 * @typedef {import("./core/store.js").AppData} AppData
 * @typedef {import("./core/route.js").Route} Route
 * @typedef {{ ok: true, value: { medications: Medication[], records: Record<string, DoseRecord>, windowMinutes: number } } | { ok: false, errors: string[] }} ImportResult
 */

/**
 * @typedef {Object} Ui
 * @property {string|null} skipKey         Dose whose skip form is open
 * @property {string|null} justKey         Dose just taken: plays the tick once
 * @property {number} rangeDays            Adherence range: 7 or 30
 * @property {string} month                "YYYY-MM" shown in the log
 * @property {boolean} unlocked            PIN accepted for this visit
 * @property {boolean} ackTicked           Onboarding checkbox
 * @property {Record<string, unknown>|null} draft   Medicine form values being edited
 * @property {Record<string, string>} formErrors
 * @property {string|null} deleteId        Medicine waiting for delete confirmation
 * @property {ImportResult|null} importPreview
 * @property {boolean} eraseArmed
 * @property {string} pinError
 * @property {string} settingsNote
 * @property {'ok'|'error'} settingsKind
 */

/**
 * @typedef {Object} Actions
 * @property {(focus?: string|null) => void} redraw
 * @property {(key: string) => void} take
 * @property {(key: string, reason: string) => void} skip
 * @property {(key: string, minutes: number) => void} snooze
 * @property {(key: string) => void} undo
 * @property {(raw: Record<string, unknown>) => void} saveMedicine
 * @property {(id: string) => void} deleteMedicine
 * @property {(minutes: number) => void} setWindow
 * @property {(on: boolean) => void} setSound
 * @property {() => void} enableReminders
 * @property {(pin: string, confirm: string) => Promise<void>} setPin
 * @property {(pin: string) => Promise<void>} removePin
 * @property {(pin: string) => Promise<void>} unlock
 * @property {() => void} acknowledge
 * @property {() => void} exportBackup
 * @property {(text: string) => void} previewImport
 * @property {() => void} applyImport
 * @property {() => void} cancelImport
 * @property {() => void} eraseAll
 */

/**
 * @typedef {Object} Ctx
 * @property {number} now
 * @property {AppData} data
 * @property {Ui} ui
 * @property {Actions} act
 * @property {boolean} animate
 * @property {Route} route
 */
export {};
