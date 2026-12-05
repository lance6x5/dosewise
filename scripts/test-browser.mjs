/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
// Browser tests without npm: launches the installed Chrome or Edge headless,
// drives it over the DevTools Protocol with real pointer and keyboard input,
// and runs the journey in tests/browser/flow.e2e.mjs.
//   node scripts/test-browser.mjs
// Set CHROME_PATH to use a specific browser.
// The run fails on any 404, any console error, any uncaught error, and any
// request that goes outside the app.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { startServer } from "./serve.mjs";
import { runFlow, runOffline } from "../tests/browser/flow.e2e.mjs";

const TIMEOUT_MS = 90_000;
const VIEWPORT = { width: 430, height: 900, deviceScaleFactor: 1, mobile: false };

/** @param {number} ms */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function findBrowser() {
  const candidates = [
    process.env.CHROME_PATH,
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter(Boolean);
  const found = candidates.find((p) => fs.existsSync(p));
  if (!found) throw new Error("No Chrome or Edge found. Set CHROME_PATH.");
  return found;
}

class Cdp {
  /** @param {string} wsUrl */
  static async connect(wsUrl) {
    const ws = new WebSocket(wsUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener("open", resolve, { once: true });
      ws.addEventListener("error", reject, { once: true });
    });
    return new Cdp(ws);
  }

  /** @param {WebSocket} ws */
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    /** @type {Map<number, { resolve: (v: any) => void, reject: (e: Error) => void }>} */
    this.pending = new Map();
    /** @type {((msg: any) => void)[]} */
    this.listeners = [];
    ws.addEventListener("message", (e) => {
      const msg = JSON.parse(String(e.data));
      if (msg.id && this.pending.has(msg.id)) {
        const p = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) p.reject(new Error(msg.error.message));
        else p.resolve(msg.result);
      } else {
        for (const l of this.listeners) l(msg);
      }
    });
  }

  /** @param {string} method @param {object} [params] */
  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }

  /** @param {string} expression */
  async evaluate(expression) {
    const r = await this.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  }

  close() {
    this.ws.close();
  }
}

/**
 * What a journey can do to the page: real clicks, typing, keys and files, plus
 * checks. Every action goes through the DevTools Input domain, the same path
 * a person's mouse and keyboard take.
 */
export class Page {
  /** @param {Cdp} cdp */
  constructor(cdp) {
    this.cdp = cdp;
  }

  /** @param {string} expr */
  eval(expr) {
    return this.cdp.evaluate(expr);
  }

  /** @param {string} expr @param {string} [label] @param {number} [ms] */
  async waitFor(expr, label = expr, ms = 10_000) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      const ok = await this.eval(`(() => { try { return !!(${expr}); } catch { return false; } })()`).catch(() => false);
      if (ok === true) return;
      await sleep(100);
    }
    throw new Error(`timed out waiting for ${label}`);
  }

  /** @param {string} selector */
  async center(selector) {
    const r = await this.eval(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return null;
      el.scrollIntoView({ block: "center", inline: "nearest" });
      const b = el.getBoundingClientRect();
      const x = b.left + b.width / 2;
      const y = b.top + b.height / 2;
      const top = document.elementFromPoint(x, y);
      return { x, y, ok: !!top && (top === el || el.contains(top)), hit: top ? top.tagName + (top.id ? "#" + top.id : "") : null };
    })()`);
    if (!r) throw new Error(`no element matches ${selector}`);
    return r;
  }

  /** A real mouse click at the centre of the element. @param {string} selector */
  async click(selector) {
    const c = await this.center(selector);
    if (!c.ok) throw new Error(`${selector} is covered by ${c.hit}`);
    const base = { x: c.x, y: c.y, button: "left", clickCount: 1 };
    await this.cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: c.x, y: c.y });
    await this.cdp.send("Input.dispatchMouseEvent", { ...base, type: "mousePressed" });
    await this.cdp.send("Input.dispatchMouseEvent", { ...base, type: "mouseReleased" });
  }

  /** Clicks the field, then types into it. @param {string} selector @param {string} text */
  async type(selector, text) {
    await this.click(selector);
    await this.cdp.send("Input.insertText", { text });
  }

  /** A real key press. @param {'Enter'|'Tab'|'Escape'} key */
  async press(key) {
    const code = { Enter: 13, Tab: 9, Escape: 27 }[key];
    const text = key === "Enter" ? "\r" : undefined;
    await this.cdp.send("Input.dispatchKeyEvent", { type: "keyDown", key, code: key, windowsVirtualKeyCode: code, text });
    await this.cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key, code: key, windowsVirtualKeyCode: code });
  }

  /** @param {string} url */
  async goto(url) {
    await this.cdp.send("Page.navigate", { url });
    await this.waitLoaded(url);
  }

  async reload() {
    // A normal reload: a hard reload would skip the service worker, which the offline check needs.
    await this.cdp.send("Page.reload", {});
    await sleep(250);
    await this.waitFor(`document.readyState === "complete" && document.querySelector("#view")`, "page to reload");
  }

  /** @param {string} url */
  async waitLoaded(url) {
    const want = url.split("#")[0];
    const end = Date.now() + TIMEOUT_MS;
    while (Date.now() < end) {
      const ok = await this.eval(`document.readyState === "complete" && location.href.split("#")[0] === ${JSON.stringify(want)}`).catch(() => false);
      if (ok) return;
      await sleep(100);
    }
    throw new Error(`page did not load ${url}`);
  }

  /** Chooses a file in a file input, as the file picker would. @param {string} selector @param {string} file */
  async chooseFile(selector, file) {
    const { root } = await this.cdp.send("DOM.getDocument", { depth: -1 });
    const { nodeId } = await this.cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector });
    if (!nodeId) throw new Error(`no file input ${selector}`);
    await this.cdp.send("DOM.setFileInputFiles", { nodeId, files: [file] });
  }
}

/** Runs before any page script: a clock fixed at the given moment that still ticks. @param {number} ms */
function fixedClockSource(ms) {
  return `(() => {
    const RealDate = Date;
    const offset = ${ms} - RealDate.now();
    class FixedDate extends RealDate {
      constructor(...args) { if (args.length === 0) super(RealDate.now()); else super(...args); }
      static now() { return RealDate.now() + offset; }
    }
    window.Date = FixedDate;
  })();`;
}

async function main() {
  const server = await startServer({ port: 0, base: "/dosewise/" });
  const port = /** @type {import("node:net").AddressInfo} */ (server.address()).port;
  const origin = `http://127.0.0.1:${port}`;

  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "dosewise-test-"));
  const downloads = fs.mkdtempSync(path.join(os.tmpdir(), "dosewise-files-"));
  const browserPath = findBrowser();
  const browser = spawn(
    browserPath,
    [
      "--headless=new",
      "--remote-debugging-port=0",
      `--user-data-dir=${profile}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-extensions",
      "--disable-sync",
      "--disable-background-networking",
      "--disable-component-update",
      "about:blank",
    ],
    { stdio: ["ignore", "ignore", "pipe"] },
  );

  const wsUrl = await new Promise((resolve, reject) => {
    let buf = "";
    const timer = setTimeout(() => reject(new Error("Browser didn't start")), TIMEOUT_MS);
    browser.stderr.on("data", (d) => {
      buf += d;
      const m = buf.match(/DevTools listening on (ws:\/\/\S+)/);
      if (m) {
        clearTimeout(timer);
        resolve(m[1]);
      }
    });
    browser.once("exit", (code) => reject(new Error(`Browser exited (${code})`)));
  });
  const debugPort = new URL(wsUrl).port;

  /** @type {{ name: string, ok: boolean, detail?: string }[]} */
  const results = [];
  /** Problems seen by the monitors since the last drain. @type {string[]} */
  let problems = [];
  let offlineStage = false;
  let passed = 0;
  let failed = 0;
  const report = (/** @type {string} */ group) => {
    console.log(`\n${group}`);
    for (const r of results.splice(0)) {
      console.log(`  ${r.ok ? "ok  " : "FAIL"} ${r.name}${r.detail ? ` (${r.detail})` : ""}`);
      if (r.ok) passed++;
      else failed++;
    }
    for (const p of problems.splice(0)) {
      console.log(`  FAIL ${p}`);
      failed++;
    }
  };

  try {
    const targets = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
    const target = targets.find((t) => t.type === "page");
    const cdp = await Cdp.connect(target.webSocketDebuggerUrl);
    await cdp.send("Runtime.enable");
    await cdp.send("Page.enable");
    await cdp.send("Network.enable");
    await cdp.send("Log.enable");
    await cdp.send("DOM.enable");
    await cdp.send("Emulation.setDeviceMetricsOverride", VIEWPORT);
    await cdp.send("Page.setDownloadBehavior", { behavior: "deny", downloadPath: downloads }).catch(() => {});

    cdp.listeners.push((msg) => {
      const p = msg.params ?? {};
      switch (msg.method) {
        case "Network.requestWillBeSent": {
          const url = p.request.url;
          if (!(url.startsWith(origin) || url.startsWith("data:") || url.startsWith("blob:"))) {
            problems.push(`request outside the app: ${url}`);
          }
          break;
        }
        case "Network.responseReceived":
          if (p.response.status >= 400) problems.push(`HTTP ${p.response.status} for ${p.response.url}`);
          break;
        case "Network.loadingFailed":
          // The offline stage expects the network to be down.
          if (!offlineStage) problems.push(`request failed: ${p.errorText}`);
          break;
        case "Runtime.exceptionThrown":
          problems.push(`uncaught error: ${p.exceptionDetails?.exception?.description ?? p.exceptionDetails?.text}`);
          break;
        case "Runtime.consoleAPICalled":
          if (p.type === "error") problems.push(`console error: ${p.args.map((a) => a.value ?? a.description).join(" ")}`);
          break;
        case "Log.entryAdded":
          if (p.entry.level === "error" && !(offlineStage && /ERR_/.test(p.entry.text))) {
            problems.push(`browser error: ${p.entry.text} ${p.entry.url ?? ""}`.trim());
          }
          break;
        default:
      }
    });

    const page = new Page(cdp);
    const expect = (/** @type {string} */ name, /** @type {unknown} */ ok, /** @type {string} */ detail) =>
      results.push({ name, ok: Boolean(ok), ...(ok ? {} : { detail }) });

    console.log(`Browser: ${browserPath}`);
    console.log(`Serving the app at ${origin}/ and ${origin}/dosewise/`);

    await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: fixedClockSource(clockMs()) });
    for (const base of ["/", "/dosewise/"]) {
      try {
        await runFlow({ page, origin, base, expect, downloads });
      } catch (err) {
        results.push({ name: "journey ran to the end", ok: false, detail: err instanceof Error ? err.message : String(err) });
      }
      report(`journey at ${base}`);
    }

    offlineStage = true;
    try {
      await runOffline({ page, origin, expect, server });
    } catch (err) {
      results.push({ name: "offline stage ran to the end", ok: false, detail: err instanceof Error ? err.message : String(err) });
    }
    report("offline, after the server has stopped");
    cdp.close();
  } finally {
    browser.kill();
    server.close();
    await sleep(300);
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    fs.rmSync(downloads, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exitCode = failed ? 1 : 0;
}

/** The fixed local moment the journey starts at: 4 Dec 2026, 08:10. */
function clockMs() {
  return new Date(2026, 11, 4, 8, 10, 0, 0).getTime();
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
