import type { CookieOptions, Request, RequestHandler, Response } from "express";
import { env } from "../../config/env";
import * as service from "./auth.service";
import { refreshCookieName, refreshCookiePath } from "./auth.tokens";
import { loginSchema, registrationSchema } from "./auth.validation";

const refreshCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production" && env.LOCAL_HTTP_COOKIES !== "true",
  sameSite: "lax",
  path: refreshCookiePath,
};

/**
 * Reads the refresh token cookie and checks its format.
 * @returns The raw token, or `undefined` if the cookie is missing or malformed.
 */
function readRefreshToken(request: Request) {
  const token: unknown = request.cookies?.[refreshCookieName];
  return typeof token === "string" && /^[A-Za-z0-9_-]{43}$/.test(token) ? token : undefined;
}

/**
 * Sets the refresh token in an HTTP-only cookie and sends the access token as JSON.
 * @param response - The Express response to write.
 * @param tokens - The issued tokens and the refresh session's expiration.
 */
function sendTokens(response: Response, tokens: { accessToken: string; refreshToken: string; expiresAt: Date }) {
  response.cookie(refreshCookieName, tokens.refreshToken, {
    ...refreshCookieOptions,
    expires: tokens.expiresAt,
  }).json({ accessToken: tokens.accessToken });
}

/**
 * Validates registration details and returns the new user's public profile with HTTP 201.
 * Responds with 400 for invalid input or 409 if the email is already registered.
 */
export const register: RequestHandler = async (request, response) => {
  const input = registrationSchema.safeParse(request.body);
  if (!input.success) {
    response.status(400).json({ error: "Provide a valid name, email, and password (12–128 characters)" });
    return;
  }
  const user = await service.register(input.data);
  if (!user) {
    response.status(409).json({ error: "Email is already registered" });
    return;
  }
  response.status(201).json({ user });
};

/**
 * Authenticates the user and sends an access token and refresh cookie.
 * Responds with 400 for invalid input or 401 for incorrect credentials.
 */
export const login: RequestHandler = async (request, response) => {
  const input = loginSchema.safeParse(request.body);
  if (!input.success) {
    response.status(400).json({ error: "Provide a valid email and password" });
    return;
  }
  const tokens = await service.login(input.data);
  if (!tokens) {
    response.status(401).json({ error: "Invalid email or password" });
    return;
  }
  sendTokens(response, tokens);
};

/**
 * Exchanges the refresh cookie for a new access token and a rotated refresh cookie.
 * Clears the cookie and responds with 401 if the refresh session cannot be renewed.
 */
export const refresh: RequestHandler = async (request, response) => {
  const token = readRefreshToken(request);
  const tokens = token && await service.refresh(token);
  if (!tokens) {
    response.clearCookie(refreshCookieName, refreshCookieOptions)
      .status(401).json({ error: "Invalid refresh session" });
    return;
  }
  sendTokens(response, tokens);
};

/**
 * Revokes the refresh session associated with the cookie, when present.
 * Clears the cookie and responds with 204.
 */
export const logout: RequestHandler = async (request, response) => {
  const token = readRefreshToken(request);
  if (token) await service.logout(token);
  response.clearCookie(refreshCookieName, refreshCookieOptions).status(204).end();
};

/**
 * Returns the authenticated user's public profile.
 * Responds with 401 and a Bearer challenge if the authenticated user cannot be resolved.
 */
export const me: RequestHandler = async (request, response) => {
  const user = request.auth && await service.currentUser(request.auth.userId);
  if (!user) {
    response.set("WWW-Authenticate", "Bearer").status(401).json({ error: "Authentication required" });
    return;
  }
  response.json({ user });
};
