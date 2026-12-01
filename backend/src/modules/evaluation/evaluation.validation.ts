import { z } from "zod";
import { createFlag } from "../flags/flags.validation";

export const flagParams = z.object({ flagKey: createFlag.shape.key });
export const evaluationQuery = z.object({
  targetingKey: z
    .string()
    .min(1)
    .max(256)
    .regex(/\S/, "Expected a nonblank targeting key")
    .describe(
      "Stable application subject identifier. Partial rollouts return false when omitted. Bulk evaluation uses this key for every flag.",
    )
    .optional(),
});
