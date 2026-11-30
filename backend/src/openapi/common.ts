import type { RouteConfig } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import { registry } from "./registry";

export const uuidExample = "e80fd589-9a3e-4d65-84e9-6c5dd660aa01";
export const uuid = z.uuid().openapi({ example: uuidExample });
const timestamp = z.iso
  .datetime()
  .openapi({ example: "2026-01-01T00:00:00.000Z" });
export const timestamps = { createdAt: timestamp, updatedAt: timestamp };
export const resourceFields = {
  id: uuid,
  name: z.string(),
  key: z.string(),
  description: z.string().nullable(),
  ...timestamps,
};

export function json<T extends z.ZodType>(schema: T, example?: z.input<T>) {
  return { "application/json": { schema, example } };
}

export function body<T extends z.ZodType>(schema: T, example: z.input<T>) {
  return { required: true, content: json(schema, example) };
}

registry.register("Error", z.strictObject({ error: z.string() }));
const errorSchema = { $ref: "#/components/schemas/Error" };
export function error(message: string, description = message) {
  return {
    description,
    content: {
      "application/json": { schema: errorSchema, example: { error: message } },
    },
  };
}

export const unauthorized = registry.registerComponent(
  "responses",
  "Unauthorized",
  {
    ...error(
      "Authentication required",
      "Bearer token is missing, invalid or expired, or the current user could not be resolved.",
    ),
    headers: {
      "WWW-Authenticate": {
        schema: { type: "string" as const, example: "Bearer" },
      },
    },
  },
).ref;
registry.register(
  "ValidationError",
  z.strictObject({
    error: z.literal("Invalid request"),
    fields: z.array(z.string()),
  }),
);

const managementErrors = {
  400: registry.registerComponent("responses", "InvalidManagementRequest", {
    description:
      "Validation returns dot-separated field paths (an empty string indicates the root). Body parsing and service errors return only error.",
    content: {
      "application/json": {
        schema: {
          oneOf: [
            { $ref: "#/components/schemas/ValidationError" },
            errorSchema,
          ],
        },
        examples: {
          validation: { value: { error: "Invalid request", fields: [""] } },
          parser: { value: { error: "Invalid request body" } },
        },
      },
    },
  }).ref,
  401: unauthorized,
  413: registry.registerComponent(
    "responses",
    "ManagementBodyTooLarge",
    error(
      "Invalid request body",
      "JSON body exceeds the 100 KiB parser limit.",
    ),
  ).ref,
  415: registry.registerComponent(
    "responses",
    "UnsupportedManagementEncoding",
    error("Invalid request body", "Unsupported request encoding or charset."),
  ).ref,
  500: registry.registerComponent(
    "responses",
    "ManagementFailure",
    error("Project management request failed"),
  ).ref,
};

export function managementRoute(route: RouteConfig) {
  registry.registerPath({
    ...route,
    security: [{ bearerAuth: [] }],
    responses: { ...managementErrors, ...route.responses },
  });
}

export function missing(message: string) {
  return error(
    message,
    "The resource is missing, outside the specified project, or belongs to another owner.",
  );
}
