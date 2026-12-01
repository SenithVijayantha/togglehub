import { z } from "zod";
import {
  json,
  managementRoute,
  missing,
  uuid,
  uuidExample,
} from "../../openapi/common";
import { paginationQuery } from "../projects/projects.openapi";
import { projectParams } from "../projects/projects.openapi-models";
import { evaluationReason } from "../../db/schema/enums";
import { rolloutPercentage } from "../flags/flags.validation";

const timestamp = z.iso.datetime({ offset: true });
const event = z.object({
  id: uuid,
  flagId: uuid.nullable(),
  flagKey: z.string(),
  environmentId: uuid.nullable(),
  environmentKey: z.string(),
  environmentName: z.string().nullable(),
  apiKeyId: uuid.nullable(),
  apiKeyName: z.string().nullable(),
  result: z.boolean(),
  reason: z.enum(evaluationReason.enumValues),
  rolloutPercentage: rolloutPercentage.nullable().describe("Percentage at evaluation time. Older events have null."),
  evaluatedAt: timestamp,
});

managementRoute({
  method: "get",
  path: "/projects/{projectId}/evaluations",
  operationId: "listEvaluationHistory",
  tags: ["Evaluation"],
  summary: "Read evaluation history for an owned project",
  description:
    "Returns recorded values newest first, using descending event ID to break ties. Filters combine. An empty or out-of-range page has an empty data array and the filtered total. Flag and environment keys are snapshots. Names reflect current records, and links can become null after deletion. Revoking a key preserves its history.",
  request: {
    params: projectParams,
    query: paginationQuery.extend({
      environmentId: uuid.optional(),
      flagId: uuid.optional(),
      result: z.enum(["true", "false"]).optional(),
      from: timestamp.optional().describe("Inclusive start instant"),
      to: timestamp
        .optional()
        .describe("Exclusive end instant, later than from"),
    }),
  },
  responses: {
    200: {
      description: "One page of stored evaluation events.",
      content: json(
        z.object({
          data: event.array(),
          pagination: z.object({
            page: z.int(),
            limit: z.int(),
            total: z.int(),
            totalPages: z.int(),
          }),
        }),
        {
          data: [
            {
              id: uuidExample,
              flagId: null,
              flagKey: "new-checkout",
              environmentId: uuidExample,
              environmentKey: "production",
              environmentName: "Production",
              apiKeyId: uuidExample,
              apiKeyName: "Backend",
              result: false,
              reason: "ROLLOUT_EXCLUDED",
              rolloutPercentage: 25,
              evaluatedAt: "2026-12-01T08:00:00.000Z",
            },
          ],
          pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
        },
      ),
    },
    404: missing("Project not found"),
  },
});
