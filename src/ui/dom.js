/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Small DOM helpers. No innerHTML and no inline style attributes, so the
// Content Security Policy can stay strict (style-src 'self').

const SVG_NS = "http://www.w3.org/2000/svg";

/** @typedef {Node|string|number|false|null|undefined|any[]} Child */

/**
 * @param {Element} el
 * @param {Record<string, any>|null|undefined} props
 */
function applyProps(el, props) {
  if (!props) return;
  for (const [k, v] of Object.entries(props)) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith("on") && typeof v === "function") {
      el.addEventListener(k.slice(2), v);
    } else if (k === "vars") {
      // CSS custom properties are set through CSSOM, which the CSP allows.
      for (const [name, value] of Object.entries(/** @type {Record<string, unknown>} */ (v))) {
        /** @type {HTMLElement|SVGElement} */ (el).style.setProperty(`--${name}`, String(value));
      }
    } else if (v === true) {
      el.setAttribute(k, "");
    } else {
      el.setAttribute(k, String(v));
    }
  }
}

/**
 * @param {Node} el
 * @param {Child[]} children
 */
function append(el, children) {
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    if (Array.isArray(c)) append(el, c);
    else if (c instanceof Node) el.appendChild(c);
    else el.appendChild(document.createTextNode(String(c)));
  }
}

/**
 * Builds an HTML element. `props` become attributes; `on*` props are listeners;
 * `vars` sets CSS custom properties.
 * @param {string} tag
 * @param {Record<string, any>|null} [props]
 * @param {...Child} children
 * @returns {HTMLElement}
 */
export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  applyProps(el, props);
  append(el, children);
  return el;
}

/**
 * Builds an SVG element.
 * @param {string} tag
 * @param {Record<string, any>|null} [props]
 * @param {...Child} children
 * @returns {SVGElement}
 */
export function svg(tag, props, ...children) {
  const el = document.createElementNS(SVG_NS, tag);
  applyProps(el, props);
  append(el, children);
  return el;
}

/** @param {string} message @param {'info'|'success'|'error'} [kind] */
export function toast(message, kind = "info") {
  const region = document.getElementById("toasts");
  if (!region) return;
  const el = h("div", { class: `toast ${kind}`, role: kind === "error" ? "alert" : "status" }, message);
  region.appendChild(el);
  setTimeout(() => el.classList.add("leave"), 3400);
  setTimeout(() => el.remove(), 3900);
}

/** Reads a message to screen readers without showing it. @param {string} message */
export function announce(message) {
  const live = document.getElementById("live");
  if (!live) return;
  live.textContent = "";
  setTimeout(() => {
    live.textContent = message;
  }, 40);
}
