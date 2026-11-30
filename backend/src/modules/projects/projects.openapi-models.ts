import { z } from "zod";
import { registry } from "../../openapi/registry";
import { resourceFields, uuid, uuidExample } from "../../openapi/common";
import { projectId, updateDetails } from "./projects.validation";

export const projectParams = z.object({
  projectId: projectId.openapi({ example: uuidExample }),
});
export const patchDetails = registry.register(
  "UpdateDetails",
  updateDetails.openapi({
    minProperties: 1,
    description:
      "Supply name, description, or both. Strings are trimmed. A null description clears it.",
  }),
);
export const environment = registry.register(
  "Environment",
  z.object({
    ...resourceFields,
    projectId: uuid,
    name: z.string().openapi({ example: "Development" }),
    key: z.string().openapi({ example: "development" }),
  }),
);
export const project = registry.register(
  "Project",
  z.object({
    ...resourceFields,
    ownerId: uuid,
    name: z.string().openapi({ example: "Storefront" }),
    key: z.string().openapi({ example: `storefront-${uuidExample}` }),
  }),
);
export const projectDetails = registry.register(
  "ProjectWithEnvironments",
  z.object({
    ...project.shape,
    environments: z.array(environment),
  }),
);

const exampleDates = {
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};
export const projectExample = {
  ...exampleDates,
  id: uuidExample,
  ownerId: "e80fd589-9a3e-4d65-84e9-6c5dd660aa02",
  name: "Storefront",
  key: `storefront-${uuidExample}`,
  description: null,
} satisfies z.input<typeof project>;
export const defaultEnvironments = [
  ["Development", "e80fd589-9a3e-4d65-84e9-6c5dd660aa03"],
  ["Staging", "e80fd589-9a3e-4d65-84e9-6c5dd660aa04"],
  ["Production", "e80fd589-9a3e-4d65-84e9-6c5dd660aa05"],
].map(([name, id]) => ({
  ...exampleDates,
  id,
  name,
  projectId: uuidExample,
  key: name.toLowerCase(),
  description: null,
}));
