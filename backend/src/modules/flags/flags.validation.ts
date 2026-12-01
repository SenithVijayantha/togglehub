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
export const rolloutPercentage = z.int().min(0).max(100);
export const updateConfiguration = z.strictObject({
  enabled: z.boolean().optional(),
  rolloutPercentage: rolloutPercentage.optional(),
}).refine(value => value.enabled !== undefined || value.rolloutPercentage !== undefined, {
  message: "Supply enabled or rolloutPercentage",
});
export type ConfigurationPatch = z.infer<typeof updateConfiguration>;
/** Validated input for creating a feature flag. */
export type FlagInput = z.infer<typeof createFlag>;
