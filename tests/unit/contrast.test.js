/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
// WCAG 2.x contrast for every text and control colour pair in styles.css, in
// both palettes. Text needs 4.5:1 (main text 7:1); borders, rules and focus rings need 3:1.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./helpers.js";

const css = fs.readFileSync(path.join(ROOT, "styles.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** Every innermost { selector: body } block in the stylesheet. */
const blocks = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selector: m[1].trim(), body: m[2] }));

/** @param {string} body */
function palette(body) {
  /** @type {Record<string, string>} */
  const out = {};
  for (const m of body.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)) out[m[1]] = m[2].toLowerCase();
  return out;
}

/** @param {string} hex */
function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = (/** @type {number} */ c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** @param {string} a @param {string} b */
function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** [foreground, background, minimum ratio, what it is]. */
const PAIRS = [
  ["text", "bg", 4.5, "body text"],
  ["text", "surface", 4.5, "card text"],
  ["text", "surface-2", 4.5, "soft card text"],
  ["muted", "bg", 4.5, "muted text on the page"],
  ["muted", "surface", 4.5, "muted text on cards"],
  ["muted", "surface-2", 4.5, "muted text on soft cards"],
  ["accent-ink", "accent", 4.5, "primary button"],
  ["accent", "surface", 4.5, "accent text on cards"],
  ["accent-soft-ink", "accent-soft", 4.5, "soft button and notices"],
  ["ok-ink", "ok-bg", 4.5, "taken chip and notice"],
  ["warn-ink", "warn-bg", 4.5, "overdue chip and notice"],
  ["snooze-ink", "snooze-bg", 4.5, "snoozed chip"],
  ["miss-ink", "miss-bg", 4.5, "missed chip and error text"],
  ["skip-ink", "skip-bg", 4.5, "skipped chip"],
  ["focus", "surface", 3, "focus ring on cards"],
  ["focus", "bg", 3, "focus ring on the page"],
  ["line-strong", "surface", 3, "input border"],
  ["line-strong", "bg", 3, "ghost button border on the page"],
  ["band-ink", "band", 4.5, "header band and wide-screen navigation"],
  ["over-ink", "over-bg", 4.5, "overdue chip and time panel"],
  ["rule-upcoming", "surface", 3, "left rule of an upcoming dose label"],
  ["rule-due", "surface", 3, "left rule of a due dose label"],
  ["ok-rule", "surface", 3, "left rule of a taken dose label and the progress bar"],
  ["snooze-rule", "surface", 3, "left rule of a snoozed dose label"],
  ["miss-rule", "surface", 3, "left rule of a missed dose label"],
  ["skip-rule", "surface", 3, "left rule of a skipped dose label"],
];

/** Pharmacy-label clarity: body and secondary text aim for WCAG AAA (7:1). */
const AAA = [
  ["text", "bg"],
  ["text", "surface"],
  ["muted", "bg"],
  ["muted", "surface"],
  ["accent-ink", "accent"],
  ["ok-ink", "ok-bg"],
  ["warn-ink", "warn-bg"],
  ["miss-ink", "miss-bg"],
];

const themes = blocks.filter((b) => b.body.includes("--bg:"));

test("the stylesheet has a light and a dark palette", () => {
  assert.ok(themes.some((b) => b.selector === ":root"), "light palette on :root");
  assert.ok(themes.some((b) => b.selector.includes('[data-theme="dark"]')), "dark palette");
  assert.ok(themes.some((b) => b.selector.includes(':not([data-theme="light"])')), "system dark palette");
});

for (const block of themes) {
  const name = block.selector.replace(/\s+/g, " ");
  test(`contrast holds for the palette in "${name}"`, () => {
    const p = palette(block.body);
    for (const [fg, bg, min, what] of PAIRS) {
      assert.ok(p[fg], `missing --${fg}`);
      assert.ok(p[bg], `missing --${bg}`);
      const r = ratio(p[fg], p[bg]);
      assert.ok(r >= min, `${what}: ${fg} ${p[fg]} on ${bg} ${p[bg]} is ${r.toFixed(2)}:1, needs ${min}:1`);
    }
    for (const [fg, bg] of AAA) {
      const r = ratio(p[fg], p[bg]);
      assert.ok(r >= 7, `AAA: ${fg} ${p[fg]} on ${bg} ${p[bg]} is ${r.toFixed(2)}:1, needs 7:1`);
    }
  });
}
