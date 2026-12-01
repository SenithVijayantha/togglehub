import { RequestError } from "../../http/errors";
import { readConfigurations } from "./evaluation.repository";
import { evaluateRollout } from "./rollout";
import type { ApiKeyAuthContext } from "../api-keys/api-keys.middleware";
import { recordEvaluations } from "../evaluation-history/evaluation-history.service";

/** Resolves a stored boolean and raises a consistency error if its configuration is missing. */
function resolveFlag(
  row: Awaited<ReturnType<typeof readConfigurations>>[number],
  targetingKey?: string,
) {
  if (row.enabled === null || row.configurationId === null || row.rolloutPercentage === null)
    throw new Error("Missing environment configuration");
  return {
    key: row.key, configurationId: row.configurationId, environmentKey: row.environmentKey,
    rolloutPercentage: row.rolloutPercentage,
    ...evaluateRollout(row.flagId, row.enabled, row.rolloutPercentage, targetingKey),
  };
}

/**
 * Evaluates a single project flag in the authenticated environment.
 * @throws {RequestError} With status 404 when the scoped project has no flag with this key.
 */
export async function evaluateFlag(scope: ApiKeyAuthContext, flagKey: string, targetingKey?: string) {
  const [row] = await readConfigurations(scope, flagKey);
  if (!row) throw new RequestError(404, "Feature flag not found");
  const flag = resolveFlag(row, targetingKey);
  await recordEvaluations(scope, [flag]);
  return { key: flag.key, enabled: flag.enabled };
}

/**
 * Builds a complete environment snapshot, returning an empty map for a project with no flags.
 * A missing configuration causes the entire evaluation to fail.
 */
export async function evaluateAllFlags(scope: ApiKeyAuthContext, targetingKey?: string) {
  const rows = await readConfigurations(scope);
  // The map has no inherited properties, so keys such as "constructor" are ordinary entries.
  const flags: Record<string, boolean> = Object.create(null);
  const evaluated = rows.map(row => resolveFlag(row, targetingKey));
  for (const { key, enabled } of evaluated) {
    flags[key] = enabled;
  }
  await recordEvaluations(scope, evaluated);
  return { flags };
}
