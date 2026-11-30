import type { RouteConfig } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import { registry } from "../../openapi/registry";
import {
  body,
  error,
  json,
  timestamps,
  unauthorized,
  uuid,
} from "../../openapi/common";
import { loginSchema, registrationSchema } from "./auth.validation";
import { refreshCookieName, refreshCookiePath } from "./auth.tokens";

const user = registry.register(
  "PublicUser",
  z.object({
    id: uuid,
    name: z.string().openapi({ example: "Taylor" }),
    email: z.email().openapi({ example: "taylor@example.com" }),
    ...timestamps,
  }),
);
const profile = {
  description: "Public user profile.",
  content: json(z.object({ user })),
};
const origin = z.string().openapi({
  description: "Must exactly match CORS_ORIGIN. Browsers set this header.",
  example: "http://localhost:5173",
});
const cookie = z
  .string()
  .openapi({ description: "HttpOnly refresh cookie managed by the browser." });
registry.registerComponent("securitySchemes", "refreshSession", {
  type: "apiKey",
  in: "cookie",
  name: refreshCookieName,
  description:
    "Login sets this HttpOnly cookie. The browser sends it automatically on eligible requests.",
});
const setCookie = (description: string) => ({
  "Set-Cookie": { description, schema: { type: "string" as const } },
});
const issued = {
  description: "Access JWT and refresh cookie.",
  headers: setCookie(
    `Sets ${refreshCookieName} with Path=${refreshCookiePath}, HttpOnly, SameSite=Lax and the session family's fixed expiration. Secure in production.`,
  ),
  content: json(z.object({ accessToken: z.string() }), {
    accessToken: "<access-token>",
  }),
};
const cleared = setCookie(
  `Expires ${refreshCookieName} at Path=${refreshCookiePath}.`,
);
const forbidden = error("Origin is not allowed");
const parserErrors = {
  413: error("Request body is too large", "JSON body exceeds 16 KiB."),
  415: error("Unsupported request encoding"),
};
function invalidInput(message: string) {
  const response = error(
    message,
    "Invalid registration or login fields, or malformed JSON.",
  );
  return {
    description: response.description,
    content: {
      "application/json": {
        schema: response.content["application/json"].schema,
        examples: {
          validation: { value: { error: message } },
          parser: { value: { error: "Invalid JSON body" } },
        },
      },
    },
  };
}
function authRoute(route: RouteConfig) {
  registry.registerPath({
    ...route,
    tags: ["Authentication"],
    responses: {
      429: error(
        "Too many authentication requests",
        "Per-IP limit in a 15-minute window. All auth routes share a 300-request limit. Registration also allows 10, login and logout each allow 20.",
      ),
      500: error("Authentication request failed"),
      ...route.responses,
    },
  });
}
const email = loginSchema.shape.email.openapi({
  type: "string",
  format: "email",
  maxLength: loginSchema.shape.email.in.maxLength ?? undefined,
  description: "Trimmed and converted to lowercase before email validation.",
});
const credentials = {
  email: "taylor@example.com",
  password: "<your-passphrase>",
};

authRoute({
  method: "post",
  path: "/auth/register",
  operationId: "registerUser",
  summary: "Register a user",
  description:
    "Creates an account with a trimmed display name. Log in separately to start a session.",
  request: {
    body: body(registrationSchema.extend({ email }), {
      name: "Taylor",
      ...credentials,
    }),
  },
  responses: {
    201: profile,
    400: invalidInput(
      "Provide a valid name, email, and password (12–128 characters)",
    ),
    409: error("Email is already registered"),
    ...parserErrors,
  },
});
authRoute({
  method: "post",
  path: "/auth/login",
  operationId: "login",
  summary: "Start a session",
  description:
    "Starts a seven-day refresh family. Clients may omit Origin. When present, it must match the trusted origin.",
  request: {
    headers: z.object({ Origin: origin.optional() }),
    body: body(loginSchema.extend({ email }), credentials),
  },
  responses: {
    200: issued,
    400: invalidInput("Provide a valid email and password"),
    401: error("Invalid email or password"),
    403: forbidden,
    ...parserErrors,
  },
});
authRoute({
  method: "post",
  path: "/auth/refresh",
  operationId: "refreshSession",
  summary: "Rotate the refresh token",
  description:
    "Exchanges the current cookie for a new cookie and access JWT. Rotation preserves the original expiration. Reusing a rotated token before expiry revokes the entire family.",
  security: [{ refreshSession: [] }],
  request: { headers: z.object({ Origin: origin }) },
  responses: {
    200: issued,
    401: {
      ...error(
        "Invalid refresh session",
        "Missing, malformed, expired, unknown or revoked refresh token.",
      ),
      headers: cleared,
    },
    403: forbidden,
  },
});
authRoute({
  method: "post",
  path: "/auth/logout",
  operationId: "logout",
  summary: "End a session",
  description:
    "Revokes the cookie's session family when present and clears the cookie. Previously issued access tokens can last until their own expiration.",
  request: {
    headers: z.object({ Origin: origin }),
    cookies: z.object({ [refreshCookieName]: cookie.optional() }),
  },
  responses: {
    204: {
      description: "Cookie cleared, including when already absent.",
      headers: cleared,
    },
    403: forbidden,
  },
});
authRoute({
  method: "get",
  path: "/auth/me",
  operationId: "getCurrentUser",
  summary: "Get the current user",
  description: "Returns the public profile identified by the access JWT.",
  security: [{ bearerAuth: [] }],
  responses: { 200: profile, 401: unauthorized },
});
