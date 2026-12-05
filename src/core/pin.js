/* Dosewise · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// PIN lock: PBKDF2-SHA256 with a random salt, so the PIN itself is never
// stored. This is a convenience lock for a shared screen. It does NOT encrypt
// the saved data, which stays readable to anyone with access to this browser.

export const PIN_ALGO = "PBKDF2-SHA256";
export const PIN_ITERATIONS = 210_000;
export const PIN_SALT_BYTES = 16;
export const PIN_KEY_BYTES = 32;

/** @typedef {{ algo: string, salt: string, hash: string, iterations: number }} PinRecord */
/** @typedef {{ subtle?: SubtleCrypto, salt?: Uint8Array, iterations?: number }} PinOptions */

/** @param {unknown} pin */
export function isValidPin(pin) {
  return typeof pin === "string" && /^\d{4,8}$/.test(pin);
}

/** @param {Uint8Array} bytes */
export function toBase64(bytes) {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

/** @param {string} s */
export function fromBase64(s) {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/**
 * @param {string} pin @param {Uint8Array} salt @param {number} iterations @param {SubtleCrypto} subtle
 * @returns {Promise<Uint8Array>}
 */
async function derive(pin, salt, iterations, subtle) {
  const key = await subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  const bits = await subtle.deriveBits(
    { name: "PBKDF2", salt: /** @type {BufferSource} */ (salt), iterations, hash: "SHA-256" },
    key,
    PIN_KEY_BYTES * 8,
  );
  return new Uint8Array(bits);
}

/**
 * @param {string} pin
 * @param {PinOptions} [opts]
 * @returns {Promise<PinRecord>}
 */
export async function hashPin(pin, opts = {}) {
  if (!isValidPin(pin)) throw new Error("A PIN is 4 to 8 digits.");
  const subtle = opts.subtle ?? globalThis.crypto.subtle;
  const salt = opts.salt ?? globalThis.crypto.getRandomValues(new Uint8Array(PIN_SALT_BYTES));
  const iterations = opts.iterations ?? PIN_ITERATIONS;
  const hash = await derive(pin, salt, iterations, subtle);
  return { algo: PIN_ALGO, salt: toBase64(salt), hash: toBase64(hash), iterations };
}

/**
 * @param {unknown} pin
 * @param {PinRecord} record
 * @param {PinOptions} [opts]
 * @returns {Promise<boolean>}
 */
export async function verifyPin(pin, record, opts = {}) {
  if (!isValidPin(pin) || record.algo !== PIN_ALGO) return false;
  const subtle = opts.subtle ?? globalThis.crypto.subtle;
  const got = await derive(/** @type {string} */ (pin), fromBase64(record.salt), record.iterations, subtle);
  return constantTimeEqual(got, fromBase64(record.hash));
}

/** @param {Uint8Array} a @param {Uint8Array} b */
function constantTimeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}
