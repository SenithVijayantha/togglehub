import { z } from "zod";
import { registry } from "../../openapi/registry";
import {
  body,
  error,
  json,
  managementRoute,
  missing,
  resourceFields,
  timestamps,
  uuid,
  uuidExample,
} from "../../openapi/common";
import {
  patchDetails,
  projectParams,
} from "../projects/projects.openapi-models";
import { createFlag, id, rolloutPercentage, updateConfiguration } from "./flags.validation";

const collection = "/projects/{projectId}/flags";
const item = "/flags/{flagId}";
const flagId = id.openapi({ example: uuidExample });
const params = z.object({ flagId });
const configuration = registry.register(
  "FlagConfiguration",
  z.object({
    id: uuid,
    projectId: uuid,
    flagId: uuid,
    environmentId: uuid,
    enabled: z.boolean(),
    rolloutPercentage,
    ...timestamps,
  }),
);
const flag = registry.register(
  "FeatureFlag",
  z.object({
    ...resourceFields,
    projectId: uuid,
    name: z.string().openapi({ example: "Fast checkout" }),
    key: z.string().openapi({ example: "fast-checkout" }),
  }),
);
const details = registry.register(
  "FeatureFlagWithConfigurations",
  z.object({
    ...flag.shape,
    configurations: z.array(configuration),
  }),
);
const dates = {
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};
const flagExample = {
  id: "e80fd589-9a3e-4d65-84e9-6c5dd660aa06",
  projectId: uuidExample,
  ...dates,
  name: "Fast checkout",
  key: "fast-checkout",
  description: null,
};
const configurationExample = {
  id: "e80fd589-9a3e-4d65-84e9-6c5dd660aa07",
  projectId: uuidExample,
  flagId: flagExample.id,
  environmentId: "e80fd589-9a3e-4d65-84e9-6c5dd660aa03",
  enabled: false,
  rolloutPercentage: 100,
  ...dates,
};
const detailsExample = {
  ...flagExample,
  configurations: [configurationExample],
};
const result = {
  description: "Flag metadata.",
  content: json(z.object({ flag }), { flag: flagExample }),
};
const notFound = missing("Feature flag not found");

managementRoute({
  method: "post",
  path: collection,
  operationId: "createFlag",
  tags: ["Feature flags"],
  summary: "Create a feature flag",
  description:
    "Creates flag metadata and a disabled configuration in each project environment.",
  request: {
    params: projectParams,
    body: body(createFlag, { name: "Fast checkout", key: "fast-checkout" }),
  },
  responses: {
    201: result,
    404: missing("Project not found"),
    409: error("Flag key already exists in this project"),
  },
});

managementRoute({
  method: "get",
  path: collection,
  operationId: "listFlags",
  tags: ["Feature flags"],
  summary: "List project flags",
  description:
    "Lists flags by key with configurations ordered by environment ID.",
  request: { params: projectParams },
  responses: {
    200: {
      description: "Flags and configurations.",
      content: json(z.object({ flags: z.array(details) }), {
        flags: [detailsExample],
      }),
    },
    404: missing("Project not found"),
  },
});

managementRoute({
  method: "get",
  path: item,
  operationId: "getFlag",
  tags: ["Feature flags"],
  summary: "Get a flag",
  description: "Returns an owned flag with its environment configurations.",
  request: { params },
  responses: {
    200: {
      description: "Flag with configurations.",
      content: json(z.object({ flag: details }), { flag: detailsExample }),
    },
    404: notFound,
  },
});

managementRoute({
  method: "patch",
  path: item,
  operationId: "updateFlag",
  tags: ["Feature flags"],
  summary: "Update a flag",
  description:
    "Changes flag metadata while preserving the key and configurations.",
  request: { params, body: body(patchDetails, { name: "Quick checkout" }) },
  responses: {
    200: {
      description: "Updated flag.",
      content: json(z.object({ flag }), {
        flag: { ...flagExample, name: "Quick checkout" },
      }),
    },
    404: notFound,
  },
});

managementRoute({
  method: "delete",
  path: item,
  operationId: "deleteFlag",
  tags: ["Feature flags"],
  summary: "Delete a flag",
  description:
    "Deletes the owned flag and its configurations. Evaluation history retains its snapshots.",
  request: { params },
  responses: { 204: { description: "Flag deleted." }, 404: notFound },
});

managementRoute({
  method: "patch",
  path: item + "/environments/{environmentId}",
  operationId: "setFlagEnabled",
  tags: ["Flag configurations"],
  summary: "Set a flag’s environment state",
  description:
    "Supply enabled, rolloutPercentage, or both. Enabled is the master switch. Each environment retains its percentage when disabled. Percentages are integers from 0 to 100. Repeating the current values preserves the update timestamp.",
  request: {
    params: params.extend({ environmentId: flagId }),
    body: body(updateConfiguration.openapi({ minProperties: 1 }), { enabled: true, rolloutPercentage: 25 }),
  },
  responses: {
    200: {
      description: "Updated configuration.",
      content: json(z.object({ configuration }), {
        configuration: { ...configurationExample, enabled: true, rolloutPercentage: 25 },
      }),
    },
    404: missing("Flag configuration not found"),
  },
});
