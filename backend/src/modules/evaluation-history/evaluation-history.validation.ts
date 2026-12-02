import { z } from "zod";
import { pagination } from "../projects/projects.validation";
import { bucketSpan, maxAnalyticsBuckets } from "./evaluation-history.analytics";

// Normalize offsets before comparing bounds, preserving PostgreSQL's microsecond precision.
const instant = z.iso
  .datetime({ offset: true })
  .refine(
    (value) => !/\.\d{7}/.test(value) && Number.isFinite(Date.parse(value)),
    "Expected an ISO timestamp with timezone and at most six fractional digits",
  )
  .transform((value) => {
    const utc = new Date(value).toISOString();
    const fraction = value.match(/\.(\d+)/)?.[1] ?? "";
    return utc.slice(0, -5) + "." + fraction.padEnd(6, "0") + "Z";
  });

export const historyQuery = pagination
  .extend({
    environmentId: z.uuid().optional(),
    flagId: z.uuid().optional(),
    result: z
      .enum(["true", "false"])
      .transform((value) => value === "true")
      .optional(),
    from: instant.optional(),
    to: instant.optional(),
  })
  .refine(({ from, to }) => !from || !to || from < to, {
    path: ["to"],
    message: "to must be later than from",
  });

export type HistoryQuery = z.infer<typeof historyQuery>;

/** The half-open window [from, to). Analytics always name one environment so statistics never mix environments. */
const windowFields = {
  environmentId: z.uuid(),
  flagId: z.uuid().optional(),
  from: instant,
  to: instant,
};
const analyticsWindow = z
  .object(windowFields)
  .refine(({ from, to }) => from < to, {
    path: ["to"],
    message: "to must be later than from",
  });

export const summaryQuery = analyticsWindow;
export type SummaryQuery = z.infer<typeof summaryQuery>;

export const bucketSizes = ["minute", "hour", "day"] as const;

export const timeseriesQuery = z
  .object({ ...windowFields, bucket: z.enum(bucketSizes) })
  .refine(({ from, to }) => from < to, {
    path: ["to"],
    message: "to must be later than from",
  })
  .superRefine((value, context) => {
    const { count } = bucketSpan(value.from, value.to, value.bucket);
    if (count > maxAnalyticsBuckets)
      context.addIssue({
        code: "custom",
        path: ["bucket"],
        message: `The range produces ${count} buckets; the maximum is ${maxAnalyticsBuckets}. Choose a larger bucket or a shorter range.`,
      });
  });
export type TimeseriesQuery = z.infer<typeof timeseriesQuery>;

export const topFlagsQuery = z
  .object({
    ...windowFields,
    limit: z
      .string()
      .regex(/^[1-9]\d*$/)
      .transform(Number)
      .pipe(z.int().max(100))
      .default(20),
  })
  .refine(({ from, to }) => from < to, {
    path: ["to"],
    message: "to must be later than from",
  });
export type TopFlagsQuery = z.infer<typeof topFlagsQuery>;
