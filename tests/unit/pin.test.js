/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
// PBKDF2 via Web Crypto. Node's global webcrypto is the same API the browser uses.
import { test } from "node:test";
import assert from "node:assert/strict";
import { hashPin, verifyPin, isValidPin, PIN_ALGO, PIN_ITERATIONS, fromBase64, toBase64 } from "../../src/core/pin.js";

// Fewer iterations keep the suite fast; the real default is checked separately.
const FAST = { iterations: 1000 };

test("a PIN verifies after hashing, and a wrong PIN does not", async () => {
  const record = await hashPin("1234", FAST);
  assert.equal(await verifyPin("1234", record), true);
  assert.equal(await verifyPin("1243", record), false);
  assert.equal(await verifyPin("12345", record), false);
  assert.equal(await verifyPin("", record), false);
});

test("the stored record holds a hash and salt, never the PIN", async () => {
  const record = await hashPin("4321", FAST);
  assert.equal(record.algo, PIN_ALGO);
  assert.equal(record.iterations, 1000);
  assert.equal(JSON.stringify(record).includes("4321"), false);
  assert.equal(fromBase64(record.salt).length, 16);
  assert.equal(fromBase64(record.hash).length, 32);
});

test("each hash gets a fresh random salt, so equal PINs hash differently", async () => {
  const a = await hashPin("1111", FAST);
  const b = await hashPin("1111", FAST);
  assert.notEqual(a.salt, b.salt);
  assert.notEqual(a.hash, b.hash);
});

test("a fixed salt gives a repeatable hash (the derivation itself is deterministic)", async () => {
  const salt = new Uint8Array(16).fill(7);
  const a = await hashPin("9876", { ...FAST, salt });
  const b = await hashPin("9876", { ...FAST, salt });
  assert.equal(a.hash, b.hash);
  assert.equal(await verifyPin("9876", a), true);
});

test("the default work factor is the one documented", () => {
  assert.equal(PIN_ITERATIONS, 210_000);
});

test("a PIN must be 4 to 8 digits", async () => {
  assert.equal(isValidPin("1234"), true);
  assert.equal(isValidPin("12345678"), true);
  assert.equal(isValidPin("123"), false);
  assert.equal(isValidPin("123456789"), false);
  assert.equal(isValidPin("12a4"), false);
  await assert.rejects(() => hashPin("12", FAST));
});

test("a record made by another algorithm never verifies", async () => {
  const record = await hashPin("1234", FAST);
  assert.equal(await verifyPin("1234", { ...record, algo: "MD5" }), false);
});

test("base64 helpers round-trip bytes", () => {
  const bytes = new Uint8Array([0, 1, 127, 128, 255]);
  assert.deepEqual([...fromBase64(toBase64(bytes))], [...bytes]);
});
