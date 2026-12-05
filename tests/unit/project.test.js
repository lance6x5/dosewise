/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
// Whole-project rules: one version everywhere, relative URLs for GitHub Pages,
// the copyright header on every first-party file, no network code, and an
// offline shell that lists every module.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./helpers.js";

const read = (/** @type {string} */ rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

/** @param {string} dir @returns {string[]} project-relative paths */
function walk(dir = "") {
  const out = [];
  for (const entry of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    if (entry.name === "dist") continue;
    const rel = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(rel));
    else out.push(rel.split(path.sep).join("/"));
  }
  return out;
}

const pkg = JSON.parse(read("package.json"));
const COPYRIGHT = "Dosewise · © 2026 Silverlight DevTech. All rights reserved.";

test("one version: package.json, sw.js, the version module and the changelog agree", () => {
  const swVersion = /const VERSION = "([^"]+)"/.exec(read("sw.js"))?.[1];
  const modVersion = /export const VERSION = "([^"]+)"/.exec(read("src/version.js"))?.[1];
  const changelog = /^## (\d+\.\d+\.\d+) — \d{4}-\d{2}-\d{2}$/m.exec(read("CHANGELOG.md"))?.[1];
  assert.equal(swVersion, pkg.version);
  assert.equal(modVersion, pkg.version);
  assert.equal(changelog, pkg.version);
});

test("the changelog starts the way the project asks", () => {
  assert.match(read("CHANGELOG.md"), /^# Changelog\n\n## \d+\.\d+\.\d+ — \d{4}-\d{2}-\d{2}\n- /);
});

test("package.json is private, module-based and dependency-free", () => {
  assert.equal(pkg.name, "dosewise");
  assert.equal(pkg.private, true);
  assert.equal(pkg.type, "module");
  assert.equal(pkg.license, "UNLICENSED");
  assert.equal(pkg.author, "Silverlight DevTech");
  assert.equal(pkg.dependencies, undefined);
  assert.deepEqual(Object.keys(pkg.scripts).sort(), ["serve", "test", "typecheck"]);
});

test("every URL in the app is relative, so it works under /dosewise/", () => {
  const files = walk().filter((f) => /\.(html|css|js|mjs|webmanifest)$/.test(f) && !f.startsWith("tests/") && !f.startsWith("scripts/"));
  const rootRelative = [
    /(href|src|action)=["']\//,
    /url\(\s*["']?\//,
    /["'](start_url|scope)["']\s*:\s*["']\//,
    /(register|fetch|new URL|import)\(\s*["']\//,
    /\bfrom\s+["']\//,
  ];
  for (const f of files) {
    const text = read(f);
    for (const re of rootRelative) assert.equal(re.test(text), false, `${f} has a root-relative URL matching ${re}`);
  }
  const manifest = JSON.parse(read("manifest.webmanifest"));
  assert.equal(manifest.start_url, "./");
  assert.equal(manifest.scope, "./");
  assert.equal(manifest.icons[0].src, "icon.svg");
  assert.match(read("src/main.js"), /serviceWorker\.register\("sw\.js"\)/);
});

test("the Pages address line is in the README", () => {
  assert.match(read("README.md"), /^Use it online: https:\/\/lance6x5\.github\.io\/dosewise\/$/m);
});

test("GitHub Pages skips Jekyll processing", () => {
  assert.ok(fs.existsSync(path.join(ROOT, ".nojekyll")));
  assert.equal(read(".nojekyll").length, 0);
});

test("the copyright header is the first line of every first-party file", () => {
  const files = walk().filter((f) => /\.(js|mjs|css|html|svg|ps1|cmd|command|json|webmanifest)$/.test(f));
  const skip = new Set(["package.json", "jsconfig.json", "manifest.webmanifest"]);
  for (const f of files) {
    if (skip.has(f)) continue;
    // A shell script keeps its #! line first; the header comes right after it.
    const lines = read(f).split(/\r?\n/);
    const first = (lines[0].startsWith("#!") ? lines[1] : lines[0]).replace(/^﻿/, "");
    assert.ok(first.includes(COPYRIGHT), `${f} has no copyright header on its first line`);
  }
});

test("the offline shell lists every module and page part", () => {
  const sw = read("sw.js");
  const listed = new Set([...sw.matchAll(/"(src\/[^"]+)"/g)].map((m) => m[1]));
  const onDisk = walk("src").filter((f) => f.endsWith(".js"));
  for (const f of onDisk) assert.ok(listed.has(f), `${f} is missing from the offline shell in sw.js`);
  for (const f of ["index.html", "styles.css", "manifest.webmanifest", "icon.svg"]) {
    assert.ok(sw.includes(`"${f}"`), `${f} is missing from the offline shell`);
  }
});

/** Source without comments, so the rules apply to code only. @param {string} text */
function codeOnly(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
}

test("nothing reaches out to the network from the app itself", () => {
  const files = [...walk("src").filter((f) => f.endsWith(".js")), "index.html", "styles.css", "sw.js"];
  for (const f of files) {
    const text = codeOnly(read(f)).replace(/http:\/\/www\.w3\.org\/2000\/svg/g, "");
    assert.equal(/https?:\/\//.test(text), false, `${f} names a web address`);
    assert.equal(/XMLHttpRequest|WebSocket|sendBeacon|importScripts/.test(text), false, `${f} uses a network API`);
    assert.equal(/\beval\(|new Function\(/.test(text), false, `${f} evaluates code`);
  }
  for (const f of walk("src").filter((x) => x.endsWith(".js"))) {
    const code = codeOnly(read(f));
    assert.equal(/innerHTML|outerHTML|insertAdjacentHTML/.test(code), false, `${f} writes raw HTML`);
    assert.equal(/style=["']/.test(code), false, `${f} writes an inline style attribute (CSP)`);
  }
});

test("the Content Security Policy in index.html is strict", () => {
  const csp = /http-equiv="Content-Security-Policy"\s+content="([^"]+)"/.exec(read("index.html"))?.[1] ?? "";
  for (const directive of [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "connect-src 'self'",
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
  ]) {
    assert.ok(csp.includes(directive), `CSP lacks ${directive}`);
  }
  assert.equal(csp.includes("unsafe"), false);
});

test("the launchers and the fallback server use the Dosewise port", () => {
  assert.match(read("scripts/serve.mjs"), /DEFAULT_PORT = 5215/);
  assert.match(read("scripts/serve.ps1"), /\[int\]\$Port = 5215/);
});
