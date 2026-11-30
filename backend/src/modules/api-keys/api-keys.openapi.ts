import { z } from "zod";
import {
  body,
  json,
  managementRoute,
  missing,
  timestamps,
  uuid,
  uuidExample,
} from "../../openapi/common";
import { registry } from "../../openapi/registry";
import { paginationQuery } from "../projects/projects.openapi";
import {
  createApiKey,
  environmentParams,
  keyParams,
} from "./api-keys.validation";

registry.registerComponent("securitySchemes", "apiKeyAuth", {
  type: "apiKey",
  in: "header",
  name: "X-API-Key",
  description:
    "Environment-scoped credential for future evaluation requests. Send one header containing the full key.",
});
const path = "/projects/{projectId}/environments/{environmentId}/api-keys";
const tags = ["API keys"];
const metadata = registry.register(
  "ApiKeyMetadata",
  z.object({
    id: uuid,
    environmentId: uuid,
    name: z.string(),
    keyPrefix: z.string(),
    createdAt: timestamps.createdAt,
    revokedAt: timestamps.createdAt.nullable(),
    expiresAt: timestamps.createdAt.nullable(),
  }),
);
const example = {
  id: uuidExample,
  environmentId: "e80fd589-9a3e-4d65-84e9-6c5dd660aa03",
  name: "Production Backend",
  keyPrefix: "th_abcdefgh",
  createdAt: "2026-01-01T00:00:00.000Z",
  revokedAt: null,
  expiresAt: null,
};

managementRoute({
  method: "post",
  path,
  tags,
  operationId: "createApiKey",
  summary: "Create an environment API key",
  request: {
    params: environmentParams,
    body: body(createApiKey, { name: example.name }),
  },
  responses: {
    201: {
      description:
        "Copy the plaintext key now. It is returned only at creation.",
      headers: {
        "Cache-Control": { schema: { type: "string", example: "no-store" } },
      },
      content: json(z.object({ apiKey: metadata, key: z.string() }), {
        apiKey: example,
        key: "th_abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQ",
      }),
    },
    404: missing("Environment not found"),
  },
});
managementRoute({
  method: "get",
  path,
  tags,
  operationId: "listApiKeys",
  summary: "List environment API key metadata",
  request: { params: environmentParams, query: paginationQuery },
  responses: {
    200: {
      description:
        "Active and revoked keys in creation order, with ID as the tiebreaker.",
      content: json(z.object({ apiKeys: metadata.array() }), {
        apiKeys: [example],
      }),
    },
    404: missing("Environment not found"),
  },
});
managementRoute({
  method: "delete",
  path: "/api-keys/{apiKeyId}",
  tags,
  operationId: "revokeApiKey",
  summary: "Revoke an API key",
  request: { params: keyParams },
  responses: {
    204: {
      description:
        "The key can no longer authenticate. Repeated requests preserve its original revocation time.",
    },
    404: missing("API key not found"),
  },
});
