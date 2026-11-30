import { createHash, randomBytes } from "node:crypto";

/** Matches the `th_` prefix followed by 43 unpadded base64url characters. */
export const apiKeyFormat = /^th_[A-Za-z0-9_-]{43}$/;

/**
 * Computes the digest used to store and look up API keys.
 * @param key - The full plaintext API key, including its `th_` prefix.
 * @returns The hexadecimal SHA-256 digest.
 */
export function hashApiKey(key: string) {
  return createHash("sha256").update(key).digest("hex");
}

/**
 * Generates a `th_` API key from 32 cryptographically random bytes encoded as base64url.
 * @returns The plaintext `key` for one-time disclosure, the 11-character
 * `keyPrefix` for display, and the `keyHash` for storage.
 */
export function generateApiKey() {
  const key = "th_" + randomBytes(32).toString("base64url");
  return { key, keyPrefix: key.slice(0, 11), keyHash: hashApiKey(key) };
}
