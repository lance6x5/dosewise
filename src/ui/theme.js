/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Light, dark, or follow the system. The choice is remembered on this device.

export const THEME_KEY = "dosewise.theme";

/** @typedef {'system'|'light'|'dark'} ThemeChoice */

/** @returns {ThemeChoice} */
export function getThemeChoice() {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

/** @param {ThemeChoice} choice */
export function setThemeChoice(choice) {
  try {
    if (choice === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, choice);
  } catch {
    // Storage blocked: the choice still applies for this visit.
  }
  const root = document.documentElement;
  if (choice === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", choice);
}

/** Whether the screen is showing the dark palette right now. @returns {boolean} */
export function isDarkNow() {
  const c = getThemeChoice();
  if (c !== "system") return c === "dark";
  return typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches;
}
