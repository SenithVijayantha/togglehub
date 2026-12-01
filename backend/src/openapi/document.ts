import { OpenApiGeneratorV3 } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import { registry } from "./registry";
import { json } from "./common";
import "../modules/auth/auth.openapi";
import "../modules/projects/projects.openapi";
import "../modules/projects/environments.openapi";
import "../modules/flags/flags.openapi";
import "../modules/api-keys/api-keys.openapi";
import "../modules/evaluation/evaluation.openapi";
import "../modules/evaluation-history/evaluation-history.openapi";
import { version } from "../../package.json";

// The health route follows express.json() and uses Express's default HTML error handler.
function healthBodyError(description: string) {
  return { description, content: { "text/html": { schema: z.string() } } };
}

registry.registerPath({
  method: "get",
  path: "/health",
  operationId: "getHealth",
  tags: ["Health"],
  summary: "Check API health",
  description: "Reports whether the HTTP server is responding.",
  responses: {
    200: {
      description: "Server is responding.",
      content: json(z.object({ status: z.literal("ok") }), { status: "ok" }),
    },
    400: healthBodyError("Malformed JSON supplied with the request."),
    413: healthBodyError("JSON body exceeds the 100 KiB parser limit."),
    415: healthBodyError("Unsupported request encoding or charset."),
  },
});

export function generateDocument() {
  return new OpenApiGeneratorV3(registry.definitions).generateDocument({
    openapi: "3.0.3",
    info: {
      title: "ToggleHub API",
      version,
      description:
        "A feature flag management platform that enables developers to remotely control application features without redeploying their applications.",
    },
    servers: [{ url: "/api/v1" }],
    tags: [
      "Authentication",
      "Projects",
      "Environments",
      "Feature flags",
      "Flag configurations",
      "API keys",
      "Evaluation",
      "Health",
    ].map((name) => ({ name })),
  });
}
