import { z } from "zod";
import { createProject, updateDetails } from "../projects/projects.validation";

/** Validates UUID route parameters for projects, flags, and environments. */
export const id = z.uuid();
/** Validates flag metadata and a key made of lowercase alphanumeric groups separated by hyphens or underscores. */
export const createFlag = createProject.extend({
  key: z
    .string()
    .max(100)
    .regex(/^[a-z0-9]+(?:[-_][a-z0-9]+)*$/),
});
/** Accepts a nonempty patch containing only the name, description, or both. */
export const updateFlag = updateDetails;
/** Requires a single boolean `enabled` field. */
export const updateConfiguration = z.strictObject({ enabled: z.boolean() });
/** Validated input for creating a feature flag. */
export type FlagInput = z.infer<typeof createFlag>;
