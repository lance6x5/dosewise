/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Screens are addressed by the URL hash, so they work under any sub-path
// (GitHub Pages, or a local server) and back/forward buttons behave.

/**
 * @typedef {Object} Route
 * @property {'today'|'medicines'|'log'|'settings'|'print'} name
 * @property {'list'|'new'|'edit'} [mode]
 * @property {string} [id]
 */

/** @param {string} hash @returns {Route} */
export function parseRoute(hash) {
  const parts = hash
    .replace(/^#\/?/, "")
    .split("/")
    .filter((p) => p.length > 0);
  const name = parts[0];
  if (name === "medicines") {
    if (parts[1] === "new") return { name, mode: "new" };
    if (parts[1] === "edit" && parts[2]) return { name, mode: "edit", id: parts[2] };
    return { name, mode: "list" };
  }
  if (name === "log" || name === "settings" || name === "print") return { name };
  return { name: "today" };
}
