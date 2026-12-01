import { z } from "zod";
import { pagination } from "../projects/projects.validation";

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
