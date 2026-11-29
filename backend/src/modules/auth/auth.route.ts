import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type ErrorRequestHandler } from "express";
import { rateLimit } from "express-rate-limit";
import { DatabaseError } from "pg";
import { env } from "../../config/env";
import * as controller from "./auth.controller";
import { requireAuthentication, requireTrustedOrigin } from "./auth.middleware";

const authRouter = express.Router();
const rateLimitOptions = {
  windowMs: 15 * 60 * 1000,
  standardHeaders: "draft-8" as const,
  legacyHeaders: false,
  message: { error: "Too many authentication requests" },
};

const loginLimit = rateLimit({ ...rateLimitOptions, limit: 20 });
const logoutLimit = rateLimit({ ...rateLimitOptions, limit: 20 });
const registrationLimit = rateLimit({ ...rateLimitOptions, limit: 10 });
const json = express.json({ limit: "16kb" });
const cookies = cookieParser();

authRouter.use(
  cors({
    origin: (origin, callback) => callback(null, origin === env.CORS_ORIGIN),
    credentials: true,
    methods: ["GET", "POST"],
    allowedHeaders: ["Authorization", "Content-Type"],
  }),
);
authRouter.use((_request, response, next) => {
  response.set("Cache-Control", "no-store");
  next();
});
authRouter.use(rateLimit({ ...rateLimitOptions, limit: 300 }));

authRouter.post("/register", registrationLimit, json, controller.register);
authRouter.post(
  "/login",
  loginLimit,
  (request, response, next) => {
    // requests from some clients (Postman, cURL, Backend-to-backend, Automated integration tests) may not include an origin
    // This condition allows those requests to proceed without origin validation.
    if (request.get("Origin") === undefined) {
      next();
      return;
    }
    requireTrustedOrigin(request, response, next);
  },
  json,
  controller.login,
);
authRouter.post("/refresh", requireTrustedOrigin, cookies, controller.refresh);
authRouter.post(
  "/logout",
  logoutLimit,
  requireTrustedOrigin,
  cookies,
  controller.logout,
);
authRouter.get("/me", requireAuthentication, controller.me);

const handleAuthError: ErrorRequestHandler = (
  error: unknown,
  _request,
  response,
  next,
) => {
  if (response.headersSent) {
    next(error);
    return;
  }
  const type =
    error && typeof error === "object" && "type" in error
      ? error.type
      : undefined;
  if (type === "entity.parse.failed") {
    response.status(400).json({ error: "Invalid JSON body" });
    return;
  }
  if (type === "entity.too.large") {
    response.status(413).json({ error: "Request body is too large" });
    return;
  }
  if (type === "encoding.unsupported" || type === "charset.unsupported") {
    response.status(415).json({ error: "Unsupported request encoding" });
    return;
  }
  // Drizzle error messages can contain query parameters. Log only the SQLSTATE.
  const cause = error instanceof Error && error.cause ? error.cause : error;
  if (cause instanceof DatabaseError) {
    const reason =
      cause.code === "28P01"
        ? "PostgreSQL rejected the database credentials"
        : "PostgreSQL query failed";
    response.err = new Error(`${reason} (SQLSTATE ${cause.code})`);
  }
  response.status(500).json({ error: "Authentication request failed" });
};

authRouter.use(handleAuthError);

export default authRouter;
