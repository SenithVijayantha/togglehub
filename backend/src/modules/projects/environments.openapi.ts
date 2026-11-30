import { z } from "zod";
import {
  body,
  error,
  json,
  managementRoute,
  missing,
  uuidExample,
} from "../../openapi/common";
import { createEnvironment, projectId } from "./projects.validation";
import {
  defaultEnvironments,
  environment,
  patchDetails,
  projectParams,
} from "./projects.openapi-models";

const collection = "/projects/{projectId}/environments";
const item = collection + "/{environmentId}";
const params = projectParams.extend({
  environmentId: projectId.openapi({ example: uuidExample }),
});
const example = { ...defaultEnvironments[0], name: "Preview", key: "preview" };
const result = {
  description: "Environment record.",
  content: json(z.object({ environment }), { environment: example }),
};
const notFound = missing("Environment not found");

managementRoute({
  method: "post",
  path: collection,
  operationId: "createEnvironment",
  tags: ["Environments"],
  summary: "Add an environment",
  description:
    'Creates disabled configurations for existing flags. Omit key to derive it from the trimmed name. If no key can be derived, returns 400 with error "Provide an environment key for this name".',
  request: {
    params: projectParams,
    body: body(createEnvironment, { name: "Preview", key: "preview" }),
  },
  responses: {
    201: result,
    404: missing("Project not found"),
    409: error("Environment key already exists in this project"),
  },
});

managementRoute({
  method: "get",
  path: collection,
  operationId: "listEnvironments",
  tags: ["Environments"],
  summary: "List project environments",
  description:
    "Lists environments for the owned project, sorted by name and ID.",
  request: { params: projectParams },
  responses: {
    200: {
      description: "Environment list.",
      content: json(z.object({ environments: z.array(environment) }), {
        environments: [example],
      }),
    },
    404: missing("Project not found"),
  },
});

managementRoute({
  method: "get",
  path: item,
  operationId: "getEnvironment",
  tags: ["Environments"],
  summary: "Get an environment",
  description: "Looks up an environment within the specified owned project.",
  request: { params },
  responses: { 200: result, 404: notFound },
});

managementRoute({
  method: "patch",
  path: item,
  operationId: "updateEnvironment",
  tags: ["Environments"],
  summary: "Update an environment",
  description: "Changes metadata while preserving the environment key.",
  request: { params, body: body(patchDetails, { description: null }) },
  responses: { 200: result, 404: notFound },
});

managementRoute({
  method: "delete",
  path: item,
  operationId: "deleteEnvironment",
  tags: ["Environments"],
  summary: "Delete an environment",
  description:
    "Deletes the environment if it has no flag configurations or API keys.",
  request: { params },
  responses: {
    204: { description: "Environment deleted." },
    404: notFound,
    409: error("Environment contains flag configurations or API keys"),
  },
});
