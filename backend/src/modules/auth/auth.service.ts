import { randomUUID } from "node:crypto";
import { argon2id, hash, verify, type HashOptions } from "argon2";
import * as repository from "./auth.repository";
import {
  hashRefreshToken,
  newRefreshToken,
  refreshLifetimeMs,
  signAccessToken,
} from "./auth.tokens";

const passwordOptions: HashOptions = {
  type: argon2id,
  memoryCost: 19 * 1024,
  timeCost: 2,
  parallelism: 1,
};

/**
 * Hashes the password with Argon2id and creates a user.
 * @param input - Validated registration details with a normalized email address.
 * @returns The user's public fields, or `undefined` if the email is already registered.
 */
export async function register(input: {
  name: string;
  email: string;
  password: string;
}) {
  return repository.createUser({
    name: input.name,
    email: input.email,
    passwordHash: await hash(input.password, passwordOptions),
  });
}

/**
 * Verifies the credentials and starts a new refresh session on success.
 * @param input - Validated login credentials with a normalized email address.
 * @returns The access token, raw refresh token, and session expiration, or `undefined` if authentication fails.
 */
export async function login(input: { email: string; password: string }) {
  const user = await repository.findCredentials(input.email);
  if (!user) {
    // When a user does not exist, Deliberately perform a dummy password hashing operation to mitigate
    // timing-based user enumeration attacks. Without this, requests for nonexistent users would
    // return significantly faster than requests involving incorrect passwords for existing users.
    await hash(input.password, passwordOptions);
    return;
  }
  if (!(await verify(user.passwordHash, input.password))) return;

  const refreshToken = newRefreshToken();
  const expiresAt = new Date(Date.now() + refreshLifetimeMs);
  await repository.createRefreshSession({
    userId: user.id,
    familyId: randomUUID(),
    tokenHash: hashRefreshToken(refreshToken),
    expiresAt,
  });
  return { accessToken: signAccessToken(user.id), refreshToken, expiresAt };
}

/**
 * Atomically rotates the refresh token and issues a new access token.
 * Reusing a rotated token revokes its session family.
 * @param token - The raw refresh token from the cookie.
 * @returns The new tokens and original session expiration, or `undefined` if the session is invalid, expired, or revoked.
 */
export async function refresh(token: string) {
  const refreshToken = newRefreshToken();
  const session = await repository.changeRefreshSession(
    hashRefreshToken(token),
    hashRefreshToken(refreshToken),
  );
  if (!session) return;
  return {
    accessToken: signAccessToken(session.userId),
    refreshToken,
    expiresAt: session.expiresAt,
  };
}

/**
 * Revokes the refresh session family associated with the supplied token.
 * @param token - The raw refresh token from the cookie.
 */
export async function logout(token: string) {
  await repository.changeRefreshSession(hashRefreshToken(token));
}

/**
 * Looks up the authenticated user's public profile.
 * @param userId - The user UUID from the verified access token.
 * @returns The user's public fields, or `undefined` if the user no longer exists.
 */
export async function currentUser(userId: string) {
  return repository.findPublicUser(userId);
}
