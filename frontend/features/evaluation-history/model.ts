import { z } from "zod";

export const evaluationReasons = [
  "FLAG_ENABLED",
  "FLAG_DISABLED",
  "FLAG_NOT_FOUND",
  "CONFIGURATION_NOT_FOUND",
  "ROLLOUT_MATCH",
  "ROLLOUT_EXCLUDED",
  "MISSING_TARGETING_KEY",
] as const;
export type EvaluationReason = (typeof evaluationReasons)[number];

/** Labels and meanings follow the backend's reason codes (evaluation rollout rules). */
export const reasonInfo: Record<EvaluationReason, { label: string; description: string }> = {
  FLAG_ENABLED: {
    label: "Flag enabled",
    description: "The flag is enabled with a 100% rollout, so every identifier is included.",
  },
  FLAG_DISABLED: {
    label: "Flag disabled",
    description: "The flag's switch was off in this environment when the evaluation ran.",
  },
  FLAG_NOT_FOUND: {
    label: "Flag not found",
    description: "Recorded when the flag key did not resolve to a flag in the project.",
  },
  CONFIGURATION_NOT_FOUND: {
    label: "Configuration not found",
    description: "Recorded when the flag had no configuration for this environment.",
  },
  ROLLOUT_MATCH: {
    label: "Rollout matched",
    description: "The identifier's bucket was below the rollout percentage at evaluation time.",
  },
  ROLLOUT_EXCLUDED: {
    label: "Rollout not matched",
    description: "The identifier's bucket was at or above the rollout percentage, or the rollout was 0%.",
  },
  MISSING_TARGETING_KEY: {
    label: "Missing identifier",
    description: "The rollout was between 1% and 99% and no user identifier was supplied.",
  },
};

export const evaluationEvent = z.object({
  id: z.string(),
  flagId: z.string().nullable(),
  flagKey: z.string(),
  environmentId: z.string().nullable(),
  environmentKey: z.string(),
  environmentName: z.string().nullable(),
  apiKeyId: z.string().nullable(),
  apiKeyName: z.string().nullable(),
  result: z.boolean(),
  reason: z.enum(evaluationReasons),
  rolloutPercentage: z.number().int().nullable(),
  evaluatedAt: z.string(),
});
export type EvaluationEvent = z.infer<typeof evaluationEvent>;

const pagination = z.object({
  page: z.number().int(),
  limit: z.number().int(),
  total: z.number().int(),
  totalPages: z.number().int(),
});

export const historyPage = z.object({
  data: evaluationEvent.array(),
  pagination,
});
export type HistoryPage = z.infer<typeof historyPage>;

const counts = z.object({
  total: z.number().int(),
  trueCount: z.number().int(),
  falseCount: z.number().int(),
});

export const summaryResponse = counts.extend({
  reasons: counts.extend({ reason: z.enum(evaluationReasons) }).array(),
});
export type SummaryResponse = z.infer<typeof summaryResponse>;

export const bucketSizes = ["minute", "hour", "day"] as const;
export type BucketSize = (typeof bucketSizes)[number];

export const timeseriesResponse = z.object({
  bucket: z.enum(bucketSizes),
  from: z.string(),
  to: z.string(),
  points: counts.extend({ start: z.string() }).array(),
});
export type TimeseriesResponse = z.infer<typeof timeseriesResponse>;

export const topFlagsResponse = z.object({
  flags: counts.extend({ flagKey: z.string(), flagId: z.string().nullable() }).array(),
});
export type TopFlagsResponse = z.infer<typeof topFlagsResponse>;

export const presets = [
  { value: "1h", label: "Last hour", ms: 60 * 60_000 },
  { value: "24h", label: "Last 24 hours", ms: 24 * 60 * 60_000 },
  { value: "7d", label: "Last 7 days", ms: 7 * 24 * 60 * 60_000 },
  { value: "30d", label: "Last 30 days", ms: 30 * 24 * 60 * 60_000 },
] as const;
export type PresetValue = (typeof presets)[number]["value"];

/** A preset is relative to the page's anchor. A custom range is inclusive local calendar days (YYYY-MM-DD). */
export type WindowSelection =
  | { kind: "preset"; preset: PresetValue }
  | { kind: "custom"; fromDay: string; toDay: string };

export const defaultWindow: WindowSelection = { kind: "preset", preset: "24h" };
export const maxCustomDays = 366;
const minuteMs = 60_000;
const dayPattern = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Rounds to the minute so repeated renders and refreshes within a minute share query keys. */
export function anchorFor(nowMs: number) {
  return Math.floor(nowMs / minuteMs) * minuteMs;
}

export interface ResolvedWindow {
  from: string;
  to: string;
  bucket: BucketSize;
  label: string;
}

/** Formats a local calendar day as YYYY-MM-DD, the form custom ranges are stored in. */
export function dayString(date: Date) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function localDay(value: string) {
  const match = dayPattern.exec(value);
  if (!match) return undefined;
  const [, year, month, day] = match.map(Number) as [number, number, number, number];
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
    ? date
    : undefined;
}

/** Returns the bucket size that keeps each chart within the backend's bucket limit. */
export function bucketFor(durationMs: number): BucketSize {
  if (durationMs <= 3 * 60 * 60_000) return "minute";
  if (durationMs <= 31 * 24 * 60 * 60_000) return "hour";
  return "day";
}

export function formatLocalDay(date: Date) {
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

/**
 * Converts a selection into the half-open UTC instants sent to the API. Custom days use local midnight
 * boundaries, so daylight-saving transitions keep whole calendar days.
 */
export function resolveWindow(
  selection: WindowSelection,
  anchorMs: number,
): { ok: true; window: ResolvedWindow } | { ok: false; message: string } {
  if (selection.kind === "preset") {
    const preset = presets.find((item) => item.value === selection.preset) ?? presets[1];
    const to = anchorMs + minuteMs;
    return {
      ok: true,
      window: {
        from: new Date(to - preset.ms).toISOString(),
        to: new Date(to).toISOString(),
        bucket: bucketFor(preset.ms),
        label: preset.label,
      },
    };
  }
  const start = localDay(selection.fromDay);
  const last = localDay(selection.toDay);
  if (!start || !last) return { ok: false, message: "Enter both dates." };
  if (last < start) return { ok: false, message: "The end date must be on or after the start date." };
  const days = Math.round((last.getTime() - start.getTime()) / 86_400_000) + 1;
  if (days > maxCustomDays)
    return { ok: false, message: `Choose a range of ${maxCustomDays} days or fewer.` };
  const end = new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1);
  if (start.getTime() > Date.now())
    return { ok: false, message: "The start date cannot be in the future." };
  return {
    ok: true,
    window: {
      from: start.toISOString(),
      to: end.toISOString(),
      bucket: bucketFor(end.getTime() - start.getTime()),
      label: `${formatLocalDay(start)} – ${formatLocalDay(last)}`,
    },
  };
}

export function timeZoneName() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** Rate of true results among recorded evaluations. Null when nothing was recorded, which is not zero. */
export function trueRate(counts: { total: number; trueCount: number }) {
  return counts.total > 0 ? (counts.trueCount / counts.total) * 100 : null;
}

export function formatRate(rate: number | null) {
  return rate === null ? "—" : `${rate.toFixed(1)}%`;
}

export function formatCount(value: number) {
  return value.toLocaleString();
}

export function formatTimestamp(value: string) {
  return new Date(value).toLocaleString();
}

export function formatBucketLabel(value: string, bucket: BucketSize) {
  const date = new Date(value);
  if (bucket === "day") return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  if (bucket === "hour")
    return date.toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  return date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

export type ResultFilter = "all" | "true" | "false";

export const resultFilters: { value: ResultFilter; label: string }[] = [
  { value: "all", label: "All results" },
  { value: "true", label: "True only" },
  { value: "false", label: "False only" },
];

export interface HistoryParams {
  environmentId: string;
  flagId?: string;
  result?: "true" | "false";
  from: string;
  to: string;
  page: number;
  limit: number;
}

export interface AnalyticsParams {
  environmentId: string;
  flagId?: string;
  from: string;
  to: string;
}

export const pageSizes = [10, 25, 50, 100] as const;

/** Escapes one CSV field and neutralizes spreadsheet formulas by prefixing risky values with an apostrophe. */
export function csvField(value: string | number | boolean | null) {
  let text = value === null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}

const exportColumns = [
  "evaluationId",
  "evaluatedAt",
  "flagKey",
  "flagId",
  "environmentKey",
  "result",
  "reason",
  "rolloutPercentageAtEvaluation",
  "apiKeyId",
  "apiKeyName",
] as const;

export function toExportRows(events: EvaluationEvent[]) {
  return events.map((event) => ({
    evaluationId: event.id,
    evaluatedAt: event.evaluatedAt,
    flagKey: event.flagKey,
    flagId: event.flagId,
    environmentKey: event.environmentKey,
    result: event.result ? "true" : "false",
    reason: event.reason,
    rolloutPercentageAtEvaluation: event.rolloutPercentage,
    apiKeyId: event.apiKeyId,
    apiKeyName: event.apiKeyName,
  }));
}

export function eventsToCsv(events: EvaluationEvent[]) {
  const header = exportColumns.map((column) => csvField(column)).join(",");
  const rows = toExportRows(events).map((row) =>
    exportColumns.map((column) => csvField(row[column])).join(","),
  );
  return [header, ...rows].join("\r\n") + "\r\n";
}

export function eventsToJson(events: EvaluationEvent[]) {
  return JSON.stringify(toExportRows(events), null, 2) + "\n";
}

export function exportFileName(environmentKey: string, extension: "csv" | "json", now = new Date()) {
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\..*/, "").replace("T", "-");
  return `togglehub-${environmentKey}-evaluations-${stamp}.${extension}`;
}
