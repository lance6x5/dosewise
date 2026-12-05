/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Tiny in-page test harness. Results go to window.__testResults for
// scripts/test-browser.mjs, and to the page for manual runs.

/** @type {{ name: string, fn: () => unknown }[]} */
const queue = [];

/** @param {string} name @param {() => unknown} fn */
export function test(name, fn) {
  queue.push({ name, fn });
}

/** @param {unknown} cond @param {string} [msg] */
export function assert(cond, msg = "assertion failed") {
  if (!cond) throw new Error(msg);
}

export async function run() {
  /** @type {{ name: string, ok: boolean, detail?: string }[]} */
  const results = [];
  for (const t of queue) {
    try {
      // A test may return a string: shown as a note on a passing result.
      const note = await t.fn();
      results.push({ name: t.name, ok: true, ...(typeof note === "string" ? { detail: note } : {}) });
    } catch (err) {
      results.push({ name: t.name, ok: false, detail: err instanceof Error ? err.message : String(err) });
    }
  }
  const out = document.getElementById("out");
  if (out) out.textContent = results.map((r) => `${r.ok ? "ok  " : "FAIL"} ${r.name}${r.detail ? ` (${r.detail})` : ""}`).join("\n");
  /** @type {any} */ (window).__testResults = results;
}

/**
 * A synthetic portrait-ish test image (no faces): light background, a dark
 * ellipse standing in for a head, and a gradient so resampling is visible.
 * @param {number} w @param {number} h
 */
export function syntheticImage(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = /** @type {CanvasRenderingContext2D} */ (c.getContext("2d"));
  ctx.fillStyle = "#EEEEEA";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#7A5A44";
  ctx.beginPath();
  ctx.ellipse(w / 2, h * 0.4, w * 0.16, h * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createLinearGradient(0, h * 0.6, 0, h);
  g.addColorStop(0, "#335");
  g.addColorStop(1, "#113");
  ctx.fillStyle = g;
  ctx.fillRect(w * 0.2, h * 0.62, w * 0.6, h * 0.38);
  return c;
}

/** @param {Blob} blob */
export async function bytesOf(blob) {
  return new Uint8Array(await blob.arrayBuffer());
}

/**
 * Marker codes of the header segments before the image data.
 * @param {Uint8Array} jpeg
 */
export function headerMarkers(jpeg) {
  const markers = [];
  let i = 2;
  while (i + 4 <= jpeg.length && jpeg[i] === 0xff) {
    const marker = jpeg[i + 1];
    markers.push(marker);
    if (marker === 0xda) break; // start of scan
    i += 2 + ((jpeg[i + 2] << 8) | jpeg[i + 3]);
  }
  return markers;
}
