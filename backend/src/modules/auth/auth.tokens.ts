import { createHash, randomBytes } from "node:crypto";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { env } from "../../config/env";
import { MAX_ACCESS_TOKEN_LIFETIME_SECONDS } from "../../constants";

const issuer = "togglehub";
const audience = "togglehub-api";
const accessLifetimeSeconds =
  Number.parseInt(env.JWT_EXPIRES_IN, 10) *
  (env.JWT_EXPIRES_IN.endsWith("m") ? 60 : 1);
const accessClaims = z.object({
  sub: z.uuid(),
  tokenUse: z.literal("access"),
  iat: z.number().int(),
  exp: z.number().int(),
});

/** Name of the HTTP-only cookie carrying the refresh token. */
export const refreshCookieName = "togglehub_refresh";
/** URL path used when setting and clearing the refresh cookie. */
export const refreshCookiePath = "/api/v1/auth";
/** Seven-day lifetime of a refresh session, in milliseconds. */
export const refreshLifetimeMs = 7 * 24 * 60 * 60 * 1000;

/**
 * Signs an HS256 access JWT using the configured lifetime.
 * @param userId - User UUID to store in the subject claim.
 * @returns The signed token for use as a Bearer credential.
 */
export function signAccessToken(userId: string) {
  return jwt.sign({ tokenUse: "access" }, env.JWT_SECRET, {
    algorithm: "HS256",
    subject: userId,
    issuer,
    audience,
    expiresIn: accessLifetimeSeconds,
  });
}

/**
 * Verifies the HS256 signature, issuer, audience, purpose, and time claims.
 * @param token - The raw access JWT from the Bearer header.
 * @returns The authenticated user's UUID from the subject claim.
 * @throws If the token is invalid, expired, issued in the future, or exceeds the maximum lifetime.
 */
export function verifyAccessToken(token: string) {
  const decoded = jwt.verify(token, env.JWT_SECRET, {
    algorithms: ["HS256"],
    issuer,
    audience,
  });
  const claims = accessClaims.parse(decoded);
  if (
    claims.exp <= claims.iat ||
    // prevents access tokens with excessively long lifetimes from being accepted, even if they were correctly signed.
    claims.exp - claims.iat > MAX_ACCESS_TOKEN_LIFETIME_SECONDS ||
    // Token must not be issued in the future
    claims.iat > Math.floor(Date.now() / 1000)
  ) {
    throw new Error("Invalid access token timestamps");
  }
  return claims.sub;
}

/**
 * Generates an opaque refresh token from 32 cryptographically random bytes.
 * @returns The Base64URL-encoded token to send in the refresh cookie.
 */
export function newRefreshToken() {
  return randomBytes(32).toString("base64url");
}

/**
 * Computes the digest used to store and look up refresh tokens in the database.
 * @param token - The raw refresh token.
 * @returns The hexadecimal SHA-256 digest.
 */
export function hashRefreshToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
