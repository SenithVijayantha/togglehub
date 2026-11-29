import type { RequestHandler } from "express";
import { env } from "../../config/env";
import { verifyAccessToken } from "./auth.tokens";

declare global {
  namespace Express {
    interface Request {
      auth?: { userId: string };
    }
  }
}

export const requireAuthentication: RequestHandler = (request, response, next) => {
  const token = /^Bearer ([\w.-]+)$/i.exec(request.get("Authorization") ?? "")?.[1];
  try {
    if (!token) throw new Error("Missing bearer token");
    request.auth = { userId: verifyAccessToken(token) };
  } catch {
    response.set("WWW-Authenticate", "Bearer").status(401).json({ error: "Authentication required" });
    return;
  }
  next();
};

export const requireTrustedOrigin: RequestHandler = (request, response, next) => {
  if (request.get("Origin") !== env.CORS_ORIGIN) {
    response.status(403).json({ error: "Origin is not allowed" });
    return;
  }
  next();
};
