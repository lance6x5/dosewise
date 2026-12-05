/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
// Runs before the first paint so a saved light or dark choice never flashes.
// It is a classic script (not a module) so it runs synchronously in <head>.
(function () {
  try {
    var v = localStorage.getItem("dosewise.theme");
    if (v === "light" || v === "dark") document.documentElement.setAttribute("data-theme", v);
  } catch (e) {
    /* storage blocked: follow the system setting */
  }
})();
