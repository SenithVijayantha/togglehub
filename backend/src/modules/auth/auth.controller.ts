import type { CookieOptions, Request, RequestHandler, Response } from "express";
import { env } from "../../config/env";
import * as service from "./auth.service";
import { refreshCookieName, refreshCookiePath } from "./auth.tokens";
import { loginSchema, registrationSchema } from "./auth.validation";

const refreshCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "lax",
  path: refreshCookiePath,
};

function readRefreshToken(request: Request) {
  const token: unknown = request.cookies?.[refreshCookieName];
  return typeof token === "string" && /^[A-Za-z0-9_-]{43}$/.test(token) ? token : undefined;
}

function sendTokens(response: Response, tokens: { accessToken: string; refreshToken: string; expiresAt: Date }) {
  response.cookie(refreshCookieName, tokens.refreshToken, {
    ...refreshCookieOptions,
    expires: tokens.expiresAt,
  }).json({ accessToken: tokens.accessToken });
}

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

export const logout: RequestHandler = async (request, response) => {
  const token = readRefreshToken(request);
  if (token) await service.logout(token);
  response.clearCookie(refreshCookieName, refreshCookieOptions).status(204).end();
};

export const me: RequestHandler = async (request, response) => {
  const user = request.auth && await service.currentUser(request.auth.userId);
  if (!user) {
    response.set("WWW-Authenticate", "Bearer").status(401).json({ error: "Authentication required" });
    return;
  }
  response.json({ user });
};
