import { and, eq } from "drizzle-orm";
import { db } from "../../db";
import {
  environments,
  featureFlags,
  flagConfigurations,
} from "../../db/schema";
import type { ApiKeyAuthContext } from "../api-keys/api-keys.middleware";

/** Project and environment resolved from the authenticated API key. */
export type EvaluationScope = Pick<
  ApiKeyAuthContext,
  "projectId" | "environmentId"
>;

/**
 * Reads flag keys and their environment-specific values in one query.
 * @param flagKey - Omit to read every flag in the scoped project.
 * @returns A query whose rows have a null `enabled` value when the configuration is missing.
 */
export function readConfigurations(scope: EvaluationScope, flagKey?: string) {
  return (
    db
      .select({
        key: featureFlags.key,
        flagId: featureFlags.id,
        rolloutPercentage: flagConfigurations.rolloutPercentage,
        enabled: flagConfigurations.enabled,
        configurationId: flagConfigurations.id,
        environmentKey: environments.key,
      })
      .from(featureFlags)
      .innerJoin(
        environments,
        and(
          eq(environments.id, scope.environmentId),
          eq(environments.projectId, featureFlags.projectId),
        ),
      )
      // Filtering by environment inside the join preserves flags that lack a matching configuration.
      .leftJoin(
        flagConfigurations,
        and(
          eq(flagConfigurations.flagId, featureFlags.id),
          eq(flagConfigurations.environmentId, scope.environmentId),
        ),
      )
      .where(
        and(
          eq(featureFlags.projectId, scope.projectId),
          flagKey === undefined ? undefined : eq(featureFlags.key, flagKey),
        ),
      )
  );
}
