import { and, count, desc, eq, gte, lt, asc, sql } from "drizzle-orm";
import { db } from "../../db";
import {
  apiKeys,
  environments,
  evaluationLogs,
  flagConfigurations,
  projects,
} from "../../db/schema";
import { owned, type Transaction } from "../projects/projects.repository";
import type { ApiKeyAuthContext } from "../api-keys/api-keys.middleware";
import type { BucketSize } from "./evaluation-history.analytics";
import type { HistoryQuery } from "./evaluation-history.validation";

export interface EvaluatedFlag {
  configurationId: string;
  environmentKey: string;
  key: string;
  enabled: boolean;
  rolloutPercentage: number;
  reason: typeof evaluationLogs.$inferInsert.reason;
}

/** One parameterized payload avoids PostgreSQL's bind-parameter limit on large snapshots. */
export function insertEvents(
  scope: ApiKeyAuthContext,
  flags: EvaluatedFlag[],
  evaluatedAt: Date,
) {
  return db.execute(sql`
    insert into ${evaluationLogs}
      (project_id, api_key_id, configuration_id, flag_key, environment_key, enabled, reason, rollout_percentage, evaluated_at)
    select ${scope.projectId}::uuid, ${scope.apiKeyId}::uuid, event."configurationId", event.key,
      event."environmentKey", event.enabled,
      event.reason::evaluation_reason, event."rolloutPercentage",
      ${evaluatedAt.toISOString()}::timestamptz
    from jsonb_to_recordset(${JSON.stringify(flags)}::jsonb)
      as event("configurationId" uuid, key text, "environmentKey" text, enabled boolean, reason text, "rolloutPercentage" integer)
  `);
}

interface EventScope {
  environmentId?: string;
  flagId?: string;
  result?: boolean;
  from?: string;
  to?: string;
}

const readOnly = { isolationLevel: "repeatable read", accessMode: "read only" } as const;

/** Returns the owner's project ID, or `undefined` when the project is missing or belongs to someone else. */
async function ownedProject(tx: Transaction, ownerId: string, projectId: string) {
  const [project] = await tx
    .select({ id: projects.id })
    .from(projects)
    .where(owned(ownerId, projectId));
  return project;
}

/**
 * Builds the evaluation events visible to a project, each joined to its current environment and API key.
 * Every history and analytics query uses this builder, so their filters and totals agree.
 */
function scopedEvents(tx: Transaction, projectId: string, scope: EventScope) {
  const log = evaluationLogs;
  const cfg = flagConfigurations;
  // Either live association can identify the environment after the other is removed.
  const environmentId = sql<string>`coalesce(${cfg.environmentId}, ${apiKeys.environmentId})`;
  const filter = and(
    eq(log.projectId, projectId),
    scope.environmentId ? eq(environments.id, scope.environmentId) : undefined,
    scope.flagId ? eq(cfg.flagId, scope.flagId) : undefined,
    scope.result === undefined ? undefined : eq(log.enabled, scope.result),
    scope.from ? gte(log.evaluatedAt, sql`${scope.from}::timestamptz`) : undefined,
    scope.to ? lt(log.evaluatedAt, sql`${scope.to}::timestamptz`) : undefined,
  );
  return tx.$with("events").as(
    tx
      .select({
        id: log.id,
        flagKey: log.flagKey,
        flagId: cfg.flagId,
        environmentKey: log.environmentKey,
        environmentId: sql<string | null>`${environments.id}`.as("environment_id"),
        environmentName: sql<string | null>`${environments.name}`.as("environment_name"),
        apiKeyId: sql<string | null>`${apiKeys.id}`.as("key_id"),
        apiKeyName: sql<string | null>`${apiKeys.name}`.as("key_name"),
        result: log.enabled,
        reason: log.reason,
        rolloutPercentage: log.rolloutPercentage,
        evaluatedAt: log.evaluatedAt,
      })
      .from(log)
      .leftJoin(
        cfg,
        and(eq(cfg.id, log.configurationId), eq(cfg.projectId, projectId)),
      )
      .leftJoin(
        apiKeys,
        and(
          eq(apiKeys.id, log.apiKeyId),
          sql`exists (select 1 from ${environments} where ${environments.id} = ${apiKeys.environmentId} and ${environments.projectId} = ${projectId})`,
        ),
      )
      .leftJoin(
        environments,
        and(
          eq(environments.id, environmentId),
          eq(environments.projectId, projectId),
        ),
      )
      .where(filter),
  );
}

export function listEvents(
  ownerId: string,
  projectId: string,
  query: HistoryQuery,
) {
  return db.transaction(async (tx) => {
    if (!(await ownedProject(tx, ownerId, projectId))) return undefined;
    const events = scopedEvents(tx, projectId, query);
    const [{ total }] = await tx
      .with(events)
      .select({ total: count() })
      .from(events);
    const data = await tx
      .with(events)
      .select()
      .from(events)
      .orderBy(desc(events.evaluatedAt), desc(events.id))
      .limit(query.limit)
      .offset((query.page - 1) * query.limit);
    return {
      data,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }, readOnly);
}

/** Counts events by reason and result. The owner check and counts share one snapshot. */
export function summarizeEvents(
  ownerId: string,
  projectId: string,
  scope: EventScope,
) {
  return db.transaction(async (tx) => {
    if (!(await ownedProject(tx, ownerId, projectId))) return undefined;
    const events = scopedEvents(tx, projectId, scope);
    return tx
      .with(events)
      .select({
        reason: events.reason,
        result: events.result,
        total: count(),
      })
      .from(events)
      .groupBy(events.reason, events.result);
  }, readOnly);
}

/** Counts events per UTC-aligned bucket. Epoch arithmetic is independent of the database session time zone. */
export function bucketEvents(
  ownerId: string,
  projectId: string,
  scope: EventScope,
  bucket: BucketSize,
) {
  const seconds = { minute: 60, hour: 3600, day: 86400 }[bucket];
  return db.transaction(async (tx) => {
    if (!(await ownedProject(tx, ownerId, projectId))) return undefined;
    const events = scopedEvents(tx, projectId, scope);
    return tx
      .with(events)
      .select({
        index: sql<number>`floor(extract(epoch from ${events.evaluatedAt}) / ${sql.raw(String(seconds))})`.mapWith(Number),
        result: events.result,
        total: count(),
      })
      .from(events)
      .groupBy(sql`1`, events.result);
  }, readOnly);
}

/** Ranks flag keys by evaluation count within one environment and window. Keys are snapshots of recorded events. */
export function topFlagEvents(
  ownerId: string,
  projectId: string,
  scope: EventScope,
  limit: number,
) {
  const total = sql<number>`count(*)`.mapWith(Number);
  return db.transaction(async (tx) => {
    if (!(await ownedProject(tx, ownerId, projectId))) return undefined;
    const events = scopedEvents(tx, projectId, scope);
    return tx
      .with(events)
      .select({
        flagKey: events.flagKey,
        flagId: sql<string | null>`max(${events.flagId}::text)`,
        total,
        trueCount: sql<number>`count(*) filter (where ${events.result})`.mapWith(Number),
        falseCount: sql<number>`count(*) filter (where not ${events.result})`.mapWith(Number),
      })
      .from(events)
      .groupBy(events.flagKey)
      .orderBy(desc(total), asc(events.flagKey))
      .limit(limit);
  }, readOnly);
}
