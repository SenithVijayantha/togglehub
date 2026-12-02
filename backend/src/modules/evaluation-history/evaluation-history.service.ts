import { RequestError } from "../../http/errors";
import { logger } from "../../logger";
import type { ApiKeyAuthContext } from "../api-keys/api-keys.middleware";
import {
  bucketEvents,
  insertEvents,
  listEvents,
  summarizeEvents,
  topFlagEvents,
  type EvaluatedFlag,
} from "./evaluation-history.repository";
import {
  bucketSpan,
  fillBuckets,
  type BucketPoint,
} from "./evaluation-history.analytics";
import type {
  HistoryQuery,
  SummaryQuery,
  TimeseriesQuery,
  TopFlagsQuery,
} from "./evaluation-history.validation";

export async function recordEvaluations(
  scope: ApiKeyAuthContext,
  flags: EvaluatedFlag[],
) {
  if (!flags.length) return;
  try {
    await insertEvents(scope, flags, new Date());
  } catch {
    // Drizzle errors can contain bound parameters. Log operational context only.
    logger.warn(
      {
        projectId: scope.projectId,
        environmentId: scope.environmentId,
        eventCount: flags.length,
      },
      "Failed to record evaluation history",
    );
  }
}

export async function history(
  ownerId: string,
  projectId: string,
  filters: HistoryQuery,
) {
  const page = await listEvents(ownerId, projectId, filters);
  if (!page) throw new RequestError(404, "Project not found");
  return page;
}

interface Counts {
  total: number;
  trueCount: number;
  falseCount: number;
}

function add(target: Counts, result: boolean, amount: number) {
  target.total += amount;
  if (result) target.trueCount += amount;
  else target.falseCount += amount;
}

const empty = (): Counts => ({ total: 0, trueCount: 0, falseCount: 0 });

/** Totals for the window, with a breakdown by evaluation reason. Only recorded reasons appear. */
export async function summary(ownerId: string, projectId: string, query: SummaryQuery) {
  const rows = await summarizeEvents(ownerId, projectId, query);
  if (!rows) throw new RequestError(404, "Project not found");
  const totals = empty();
  const byReason = new Map<string, Counts>();
  for (const row of rows) {
    add(totals, row.result, row.total);
    const entry = byReason.get(row.reason) ?? empty();
    add(entry, row.result, row.total);
    byReason.set(row.reason, entry);
  }
  const reasons = [...byReason]
    .map(([reason, counts]) => ({ reason, ...counts }))
    .sort((a, b) => b.total - a.total || a.reason.localeCompare(b.reason));
  return { ...totals, reasons };
}

/** Evaluation counts for every bucket in the window, including buckets with no evaluations. */
export async function timeseries(ownerId: string, projectId: string, query: TimeseriesQuery) {
  const rows = await bucketEvents(ownerId, projectId, query, query.bucket);
  if (!rows) throw new RequestError(404, "Project not found");
  const span = bucketSpan(query.from, query.to, query.bucket);
  const counts = new Map<number, Counts>();
  for (const row of rows) {
    const entry = counts.get(row.index) ?? empty();
    add(entry, row.result, row.total);
    counts.set(row.index, entry);
  }
  const points: BucketPoint[] = fillBuckets(span, counts);
  return { bucket: query.bucket, from: query.from, to: query.to, points };
}

/** The most evaluated flag keys in the window. Flag IDs are null when the flag no longer exists. */
export async function topFlags(ownerId: string, projectId: string, query: TopFlagsQuery) {
  const rows = await topFlagEvents(ownerId, projectId, query, query.limit);
  if (!rows) throw new RequestError(404, "Project not found");
  return {
    flags: rows.map((row) => ({
      flagKey: row.flagKey,
      flagId: row.flagId,
      total: row.total,
      trueCount: row.trueCount,
      falseCount: row.falseCount,
    })),
  };
}
