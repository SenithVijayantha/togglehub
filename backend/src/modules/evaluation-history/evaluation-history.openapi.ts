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

const analyticsQuery = {
  environmentId: uuid.describe("Only this environment's events are counted."),
  flagId: uuid.optional().describe("Limit to one flag's current configuration rows."),
  from: timestamp.describe("Inclusive start instant"),
  to: timestamp.describe("Exclusive end instant, later than from"),
};
const counts = z.object({
  total: z.int(),
  trueCount: z.int(),
  falseCount: z.int(),
});

managementRoute({
  method: "get",
  path: "/projects/{projectId}/evaluations/summary",
  operationId: "summarizeEvaluations",
  tags: ["Evaluation"],
  summary: "Count evaluations by result and reason",
  description:
    "Counts every recorded event in the window for one environment. Reasons list only the values that were recorded. Totals match the history endpoint for the same filters.",
  request: {
    params: projectParams,
    query: z.object(analyticsQuery),
  },
  responses: {
    200: {
      description: "Totals and per-reason breakdown.",
      content: json(
        counts.extend({
          reasons: z.array(counts.extend({ reason: z.enum(evaluationReason.enumValues) })),
        }),
        {
          total: 3,
          trueCount: 1,
          falseCount: 2,
          reasons: [
            { reason: "ROLLOUT_EXCLUDED", total: 2, trueCount: 0, falseCount: 2 },
            { reason: "FLAG_ENABLED", total: 1, trueCount: 1, falseCount: 0 },
          ],
        },
      ),
    },
    404: missing("Project not found"),
  },
});

managementRoute({
  method: "get",
  path: "/projects/{projectId}/evaluations/timeseries",
  operationId: "listEvaluationTimeseries",
  tags: ["Evaluation"],
  summary: "Count evaluations per UTC bucket",
  description:
    "Returns every bucket from the one containing from through the window end, including buckets with zero events. Buckets are aligned to UTC minutes, hours, or days. At most 1000 buckets are returned.",
  request: {
    params: projectParams,
    query: z.object({
      ...analyticsQuery,
      bucket: z.enum(["minute", "hour", "day"]),
    }),
  },
  responses: {
    200: {
      description: "Consecutive buckets with evaluation counts.",
      content: json(
        z.object({
          bucket: z.enum(["minute", "hour", "day"]),
          from: timestamp,
          to: timestamp,
          points: counts.extend({ start: timestamp }).array(),
        }),
        {
          bucket: "hour",
          from: "2026-12-01T08:00:00.000Z",
          to: "2026-12-01T10:00:00.000Z",
          points: [
            { start: "2026-12-01T08:00:00.000Z", total: 2, trueCount: 1, falseCount: 1 },
            { start: "2026-12-01T09:00:00.000Z", total: 0, trueCount: 0, falseCount: 0 },
          ],
        },
      ),
    },
    400: {
      description: "Invalid window, or more buckets than the maximum.",
      content: json(z.object({ error: z.string() }).passthrough()),
    },
    404: missing("Project not found"),
  },
});

managementRoute({
  method: "get",
  path: "/projects/{projectId}/evaluations/flags",
  operationId: "listTopEvaluatedFlags",
  tags: ["Evaluation"],
  summary: "Rank flag keys by evaluation count",
  description:
    "Returns the most evaluated flag keys in one environment and window, ordered by total count and then key. Flag IDs are null when the flag no longer exists.",
  request: {
    params: projectParams,
    query: z.object({
      ...analyticsQuery,
      limit: z.string().regex(/^[1-9]\d*$/).optional().describe("1 to 100, default 20"),
    }),
  },
  responses: {
    200: {
      description: "Flag keys with their counts.",
      content: json(
        z.object({
          flags: counts
            .extend({ flagKey: z.string(), flagId: uuid.nullable() })
            .array(),
        }),
        {
          flags: [
            {
              flagKey: "new-checkout",
              flagId: uuidExample,
              total: 3,
              trueCount: 1,
              falseCount: 2,
            },
          ],
        },
      ),
    },
    404: missing("Project not found"),
  },
});
