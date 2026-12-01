import { RequestError } from "../../http/errors";
import {
  readConfigurations,
  type EvaluationScope,
} from "./evaluation.repository";

/** Resolves a stored boolean and raises a consistency error if its configuration is missing. */
function resolveFlag(row: { key: string; enabled: boolean | null }) {
  if (row.enabled === null)
    throw new Error("Missing environment configuration");
  return { key: row.key, enabled: row.enabled };
}

/**
 * Evaluates a single project flag in the authenticated environment.
 * @throws {RequestError} With status 404 when the scoped project has no flag with this key.
 */
export async function evaluateFlag(scope: EvaluationScope, flagKey: string) {
  const [row] = await readConfigurations(scope, flagKey);
  if (!row) throw new RequestError(404, "Feature flag not found");
  return resolveFlag(row);
}

/**
 * Builds a complete environment snapshot, returning an empty map for a project with no flags.
 * A missing configuration causes the entire evaluation to fail.
 */
export async function evaluateAllFlags(scope: EvaluationScope) {
  const rows = await readConfigurations(scope);
  // The map has no inherited properties, so keys such as "constructor" are ordinary entries.
  const flags: Record<string, boolean> = Object.create(null);
  for (const row of rows) {
    const { key, enabled } = resolveFlag(row);
    flags[key] = enabled;
  }
  return { flags };
}
