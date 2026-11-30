import { z } from "zod";
import {
  body,
  error,
  json,
  managementRoute,
  missing,
} from "../../openapi/common";
import {
  createProject,
  maxLimit,
  maxPage,
  pagination,
} from "./projects.validation";
import {
  defaultEnvironments,
  patchDetails,
  project,
  projectDetails,
  projectExample,
  projectParams,
} from "./projects.openapi-models";

const collection = "/projects";
const item = "/projects/{projectId}";
const notFound = missing("Project not found");
function details(environments: typeof defaultEnvironments) {
  return {
    description: "Project with environments.",
    content: json(z.object({ project: projectDetails }), {
      project: { ...projectExample, environments },
    }),
  };
}
const defaults = pagination.parse({});
export const paginationQuery = pagination.extend({
  page: pagination.shape.page.openapi({
    type: "integer",
    minimum: 1,
    maximum: maxPage,
    default: defaults.page,
    example: 1,
  }),
  limit: pagination.shape.limit.openapi({
    type: "integer",
    minimum: 1,
    maximum: maxLimit,
    default: defaults.limit,
    example: 10,
  }),
});

managementRoute({
  method: "post",
  path: collection,
  operationId: "createProject",
  tags: ["Projects"],
  summary: "Create a project",
  description:
    "Creates a project with a stable generated key and Development, Staging and Production environments. Names and descriptions are trimmed.",
  request: { body: body(createProject, { name: "Storefront" }) },
  responses: { 201: details(defaultEnvironments) },
});

managementRoute({
  method: "get",
  path: collection,
  operationId: "listProjects",
  tags: ["Projects"],
  summary: "List owned projects",
  description:
    "Returns one page ordered by creation time and ID. Supply only page and limit, using positive decimal digits without leading zeros. The response contains only the projects array.",
  request: { query: paginationQuery },
  responses: {
    200: {
      description: "Page of project records.",
      content: json(z.object({ projects: z.array(project) }), {
        projects: [projectExample],
      }),
    },
  },
});

managementRoute({
  method: "get",
  path: item,
  operationId: "getProject",
  tags: ["Projects"],
  summary: "Get a project",
  description:
    "Returns the owned project with environments sorted by name and ID.",
  request: { params: projectParams },
  responses: {
    200: details(
      [...defaultEnvironments].sort((a, b) => a.name.localeCompare(b.name)),
    ),
    404: notFound,
  },
});

managementRoute({
  method: "patch",
  path: item,
  operationId: "updateProject",
  tags: ["Projects"],
  summary: "Update a project",
  description: "Updates project metadata and preserves its key.",
  request: {
    params: projectParams,
    body: body(patchDetails, { name: "Web storefront" }),
  },
  responses: {
    200: {
      description: "Updated project.",
      content: json(z.object({ project }), {
        project: { ...projectExample, name: "Web storefront" },
      }),
    },
    404: notFound,
  },
});

managementRoute({
  method: "delete",
  path: item,
  operationId: "deleteProject",
  tags: ["Projects"],
  summary: "Delete a project",
  description:
    "Deletes the owned project and its environments if there are no blocking dependencies.",
  request: { params: projectParams },
  responses: {
    204: { description: "Project deleted." },
    404: notFound,
    409: error(
      "Project contains feature flags, API keys, or evaluation history",
    ),
  },
});
