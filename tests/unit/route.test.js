/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseRoute } from "../../src/core/route.js";

test("empty and unknown hashes go to Today", () => {
  assert.deepEqual(parseRoute(""), { name: "today" });
  assert.deepEqual(parseRoute("#"), { name: "today" });
  assert.deepEqual(parseRoute("#nope"), { name: "today" });
});

test("the main screens", () => {
  assert.deepEqual(parseRoute("#today"), { name: "today" });
  assert.deepEqual(parseRoute("#log"), { name: "log" });
  assert.deepEqual(parseRoute("#settings"), { name: "settings" });
  assert.deepEqual(parseRoute("#print"), { name: "print" });
});

test("medicines: list, new and edit", () => {
  assert.deepEqual(parseRoute("#medicines"), { name: "medicines", mode: "list" });
  assert.deepEqual(parseRoute("#medicines/new"), { name: "medicines", mode: "new" });
  assert.deepEqual(parseRoute("#medicines/edit/abc-1"), { name: "medicines", mode: "edit", id: "abc-1" });
});

test("an edit link with no id falls back to the list", () => {
  assert.deepEqual(parseRoute("#medicines/edit"), { name: "medicines", mode: "list" });
});

test("a leading slash after the hash is allowed", () => {
  assert.deepEqual(parseRoute("#/log"), { name: "log" });
});
