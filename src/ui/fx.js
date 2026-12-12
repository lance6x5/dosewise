/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Motion and sound: count-ups, the adherence ring, a check stamp for a finished day, a soft
// chime and view transitions. Every effect checks reduced motion first and
// shows the final state at once when it is on.
import { h, svg } from "./dom.js";
import { icon } from "./icons.js";

/** @returns {boolean} */
export function reducedMotion() {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Last value shown for each counter, so re-renders don't count again from zero. @type {Map<string, number>} */
const lastValues = new Map();

/**
 * Counts a number up (or down) to `to`. The first time a key appears it counts from zero.
 * @param {HTMLElement} el
 * @param {string} key
 * @param {number} to
 * @param {{ decimals?: number, suffix?: string }} [opts]
 */
export function countUp(el, key, to, opts = {}) {
  const decimals = opts.decimals ?? 0;
  const suffix = opts.suffix ?? "";
  const fmt = (/** @type {number} */ v) => `${v.toFixed(decimals)}${suffix}`;
  const from = lastValues.has(key) ? /** @type {number} */ (lastValues.get(key)) : 0;
  lastValues.set(key, to);
  if (reducedMotion() || from === to || typeof requestAnimationFrame !== "function") {
    el.textContent = fmt(to);
    return;
  }
  el.textContent = fmt(from);
  const start = performance.now();
  const dur = 700;
  /** @param {number} t */
  const step = (t) => {
    const p = Math.min(1, (t - start) / dur);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = fmt(from + (to - from) * eased);
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

const RING_R = 52;
const RING_C = 2 * Math.PI * RING_R;

/**
 * A circular percentage gauge that draws in once it is on the page.
 * @param {number|null} percent  null shows a dash (no settled doses yet)
 * @param {string} key           counter key, for count-up
 * @param {string} label         what the ring measures, for screen readers
 */
export function ring(percent, key, label) {
  const target = percent === null ? 0 : percent / 100;
  const arc = svg("circle", {
    class: "ring-value",
    cx: "60",
    cy: "60",
    r: String(RING_R),
    "stroke-dasharray": String(RING_C),
    "stroke-dashoffset": String(RING_C),
  });
  const num = h("span", { class: "ring-num" }, percent === null ? "–" : "0%");
  if (percent !== null) countUp(num, key, percent, { suffix: "%" });
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      arc.style.setProperty("stroke-dashoffset", String(RING_C * (1 - target)));
    }),
  );
  return h(
    "div",
    { class: "ring", role: "img", "aria-label": `${label}: ${percent === null ? "no settled doses yet" : `${percent}%`}` },
    svg(
      "svg",
      { viewBox: "0 0 120 120", "aria-hidden": "true", focusable: "false" },
      svg("circle", { class: "ring-track", cx: "60", cy: "60", r: String(RING_R) }),
      arc,
    ),
    num,
  );
}

/** A tick that draws itself: used on a dose once it is taken. */
export function tickIcon() {
  return icon("check", "tick");
}

/**
 * The day is complete: a large check stamp draws itself in the middle of the
 * screen, holds for a moment and fades. One element, no particles, no loop.
 * Skipped with reduced motion (the toast and announcement still say it).
 */
export function celebrate() {
  if (reducedMotion() || typeof document.createElement !== "function") return;
  const stamp = h(
    "div",
    { class: "day-stamp", "aria-hidden": "true" },
    svg(
      "svg",
      { viewBox: "0 0 120 120", focusable: "false" },
      svg("circle", { class: "day-stamp-ring", cx: "60", cy: "60", r: "52", pathLength: "1" }),
      svg("path", { class: "day-stamp-tick", d: "M36 62l16 16l32-36", pathLength: "1" }),
    ),
    h("span", { class: "day-stamp-word" }, "All done today"),
  );
  document.body.appendChild(stamp);
  setTimeout(() => stamp.remove(), 2200);
}

/**
 * A soft two-note chime. Only played when the person has switched sound on.
 */
export function chime() {
  const w = /** @type {any} */ (window);
  const AC = w.AudioContext || w.webkitAudioContext;
  if (!AC) return;
  try {
    const ctx = new AC();
    const t0 = ctx.currentTime;
    [659.25, 987.77].forEach((freq, i) => {
      const start = t0 + i * 0.18;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.1, start + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.2);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 1.3);
    });
    setTimeout(() => ctx.close(), 2200);
  } catch {
    // Audio can be blocked; the celebration still shows.
  }
}

/**
 * Runs `update` inside a View Transition where the browser supports it.
 * @param {() => void} update
 */
export function withViewTransition(update) {
  const doc = /** @type {any} */ (document);
  if (typeof doc.startViewTransition === "function" && !reducedMotion()) {
    doc.startViewTransition(update);
  } else {
    update();
  }
}
