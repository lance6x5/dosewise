/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Motion and sound: count-ups, the adherence ring, a short celebration, a soft
// chime and view transitions. Every effect checks reduced motion first and
// shows the final state at once when it is on.
import { h, svg } from "./dom.js";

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
  return svg(
    "svg",
    { class: "tick", viewBox: "0 0 24 24", "aria-hidden": "true", focusable: "false" },
    svg("path", { d: "M5 12.5l4.5 4.5L19 7.5", pathLength: "1" }),
  );
}

/**
 * A short burst of soft particles across the screen. Skipped with reduced motion.
 */
export function celebrate() {
  if (reducedMotion() || typeof document.createElement !== "function") return;
  const canvas = document.createElement("canvas");
  canvas.className = "confetti";
  canvas.setAttribute("aria-hidden", "true");
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  document.body.appendChild(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    canvas.remove();
    return;
  }
  const colors = ["#6fcab3", "#f2c879", "#9ec5f0", "#e7a6b7", "#b8d8a0"];
  const particles = Array.from({ length: 90 }, () => ({
    x: canvas.width / 2 + (Math.random() - 0.5) * 80,
    y: canvas.height * 0.45,
    vx: (Math.random() - 0.5) * 9,
    vy: -Math.random() * 9 - 3,
    rot: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.3,
    color: colors[Math.floor(Math.random() * colors.length)],
    size: 5 + Math.random() * 5,
  }));
  const t0 = performance.now();
  /** @param {number} t */
  const frame = (t) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const p of particles) {
      p.vy += 0.22;
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    }
    if (t - t0 < 2000) requestAnimationFrame(frame);
    else canvas.remove();
  };
  requestAnimationFrame(frame);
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
