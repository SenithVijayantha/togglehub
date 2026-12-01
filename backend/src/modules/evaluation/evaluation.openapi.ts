import { z } from "zod";
import { error, json } from "../../openapi/common";
import { registry } from "../../openapi/registry";
import { evaluationQuery, flagParams } from "./evaluation.validation";

const operation = {
  method: "get" as const,
  tags: ["Evaluation"],
  security: [{ apiKeyAuth: [] }],
};
const headers = {
  "Cache-Control": { schema: { type: "string" as const, example: "no-store" } },
};
const errors = {
  401: error(
    "Authentication required",
    "Send one active environment key in X-API-Key.",
  ),
  500: error(
    "Feature flag evaluation failed",
    "A required configuration is missing or evaluation failed.",
  ),
};

registry.registerPath({
  ...operation,
  path: "/evaluate/{flagKey}",
  operationId: "evaluateFlag",
  summary: "Evaluate a flag in the API key's environment",
  description:
    "The key determines both project and environment. Each successful evaluation, including a disabled flag, attempts to record a history event before responding. History write failures still return the evaluated value.",
  request: { params: flagParams, query: evaluationQuery },
  responses: {
    ...errors,
    200: {
      description: "Current boolean value.",
      headers,
      content: json(z.object({ key: z.string(), enabled: z.boolean() }), {
        key: "new-checkout",
        enabled: true,
      }),
    },
    400: {
      description: "Invalid flag key, targeting key, or path encoding.",
      content: {
        "application/json": {
          schema: {
            oneOf: [
              { $ref: "#/components/schemas/ValidationError" },
              { $ref: "#/components/schemas/Error" },
            ],
          },
          example: { error: "Invalid request", fields: ["flagKey"] },
        },
      },
    },
    404: error(
      "Feature flag not found",
      "The authenticated project has no flag with this key.",
    ),
  },
});

registry.registerPath({
  ...operation,
  path: "/evaluate",
  operationId: "evaluateAllFlags",
  request: { query: evaluationQuery },
  summary: "Evaluate every flag in the API key's environment",
  description:
    "Returns the complete snapshot without pagination. A best-effort bulk write records each included flag with the same timestamp. Inclusion indicates delivery in a snapshot. An empty snapshot records no events.",
  responses: {
    ...errors,
    400: { description: "Invalid targeting key.", content: {
      "application/json": { schema: { $ref: "#/components/schemas/ValidationError" },
        example: { error: "Invalid request", fields: ["targetingKey"] } },
    } },
    200: {
      description: "Environment-specific values indexed by flag key.",
      headers,
      content: json(z.object({ flags: z.record(z.string(), z.boolean()) }), {
        flags: { "new-checkout": true, "dark-mode": false },
      }),
    },
  },
});
