import { and, count, desc, eq, gte, lt, sql } from "drizzle-orm";
import { db } from "../../db";
import {
  apiKeys,
  environments,
  evaluationLogs,
  flagConfigurations,
  projects,
} from "../../db/schema";
import { owned } from "../projects/projects.repository";
import type { ApiKeyAuthContext } from "../api-keys/api-keys.middleware";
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

export function listEvents(
  ownerId: string,
  projectId: string,
  query: HistoryQuery,
) {
  return db.transaction(
    async (tx) => {
      const [project] = await tx
        .select({ id: projects.id })
        .from(projects)
        .where(owned(ownerId, projectId));
      if (!project) return undefined;

      const log = evaluationLogs;
      const cfg = flagConfigurations;
      // Either live association can identify the environment after the other is removed.
      const environmentId = sql<string>`coalesce(${cfg.environmentId}, ${apiKeys.environmentId})`;
      const filter = and(
        eq(log.projectId, projectId),
        query.environmentId
          ? eq(environments.id, query.environmentId)
          : undefined,
        query.flagId ? eq(cfg.flagId, query.flagId) : undefined,
        query.result === undefined ? undefined : eq(log.enabled, query.result),
        query.from
          ? gte(log.evaluatedAt, sql`${query.from}::timestamptz`)
          : undefined,
        query.to
          ? lt(log.evaluatedAt, sql`${query.to}::timestamptz`)
          : undefined,
      );
      const events = tx.$with("events").as(
        tx
          .select({
            id: log.id,
            flagKey: log.flagKey,
            flagId: cfg.flagId,
            environmentKey: log.environmentKey,
            environmentId: sql<string | null>`${environments.id}`.as(
              "environment_id",
            ),
            environmentName: sql<string | null>`${environments.name}`.as(
              "environment_name",
            ),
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
    },
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );
}
