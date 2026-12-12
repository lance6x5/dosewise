/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// One small family of line icons: 24 by 24, a 2 px round stroke, drawn as
// inline SVG so they follow the theme colours. Every icon is decorative
// (aria-hidden); the word next to it carries the meaning.
import { svg } from "./dom.js";

/** Path data for each icon. Several paths per icon are joined with "|". */
const PATHS = {
  check: "M5 12.5l4.5 4.5L19 7.5",
  clock: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18|M12 7.5V12l3 2",
  bell: "M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z|M10 20.5a2 2 0 0 0 4 0",
  alert: "M12 3l9.5 17h-19z|M12 10v4.5|M12 17.6v.1",
  snooze: "M4.5 12a7.5 7.5 0 1 0 2.2-5.3|M4 3.5v4h4|M12 8.5V12l2.5 1.5",
  skip: "M5 12h14|M15 8l4 4l-4 4",
  missed: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18|M9 9l6 6|M15 9l-6 6",
  dash: "M6 12h12",
  dot: "M12 10.5v3",
  half: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18|M12 3v18",
  sun: "M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8|M12 2.5v2|M12 19.5v2|M4.6 4.6l1.4 1.4|M18 18l1.4 1.4|M2.5 12h2|M19.5 12h2|M4.6 19.4L6 18|M18 6l1.4-1.4",
  moon: "M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z",
  today: "M4 6.5h16v13.5H4z|M4 10.5h16|M8.5 3.5v4|M15.5 3.5v4|M10 15l1.5 1.5L14.5 13.5",
  pill: "M10.6 3.9a4.5 4.5 0 0 1 6.4 6.4l-6.7 6.7a4.5 4.5 0 0 1-6.4-6.4z|M7.2 7.3l6.4 6.4",
  log: "M4 4h16v16H4z|M4 9h16|M9 9v11|M14.5 9v11|M4 14.5h16",
  settings: "M4 7h9|M17 7h3|M4 17h3|M11 17h9|M15 5v4|M9 15v4",
  info: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18|M12 11v5.5|M12 7.6v.1",
  plus: "M12 5v14|M5 12h14",
  left: "M14.5 6l-6 6l6 6",
  right: "M9.5 6l6 6l-6 6",
  edit: "M4 20h4L19 9l-4-4L4 16z|M13.5 6.5l4 4",
  trash: "M4.5 7h15|M9.5 7V4.5h5V7|M6.5 7l1 13h9l1-13",
  print: "M7 9V3.5h10V9|M5 9h14a1.5 1.5 0 0 1 1.5 1.5V17H17|M7 17H3.5v-6.5A1.5 1.5 0 0 1 5 9|M7 14h10v6.5H7z",
  download: "M12 4v11|M7.5 10.5L12 15l4.5-4.5|M4.5 19.5h15",
  lock: "M6 11h12v9.5H6z|M8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  undo: "M9 14L4.5 9.5L9 5|M5 9.5h9a5.5 5.5 0 0 1 0 11h-3",
  box: "M4 8l8-4.5L20 8v8.5L12 21l-8-4.5z|M4 8l8 4.5L20 8|M12 12.5V21",
};

/** @typedef {keyof typeof PATHS} IconName */

/**
 * @param {IconName} name
 * @param {string} [cls]  extra class names
 * @returns {SVGElement}
 */
export function icon(name, cls = "") {
  return svg(
    "svg",
    {
      class: `icon ${cls}`.trim(),
      viewBox: "0 0 24 24",
      "aria-hidden": "true",
      focusable: "false",
    },
    PATHS[name].split("|").map((d) => svg("path", { d, pathLength: name === "check" ? "1" : null })),
  );
}
