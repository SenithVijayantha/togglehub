import { createHash } from "node:crypto";

/**
 * Assigns a subject a stable bucket in `[0, 100)` using SHA-256.
 * Keep the input encoding and scaling stable across releases to preserve cohorts.
 * @param flagId - Immutable flag UUID shared across environments.
 * @param targetingKey - Stable subject identifier supplied by the application.
 */
export function calculateBucket(flagId: string, targetingKey: string): number {
  // A JSON array preserves the boundary between the flag ID and the targeting key.
  const digest = createHash("sha256")
    .update(JSON.stringify([flagId, targetingKey]))
    .digest();
  // Divide the first four bytes, read as an unsigned big-endian integer, by 2^32 to keep 100 exclusive.
  return (digest.readUInt32BE(0) / 2 ** 32) * 100;
}

/**
 * Returns the effective flag value and the reason recorded in evaluation history.
 * The master switch takes precedence, and only rollouts from 1% through 99% require a targeting key.
 * @param percentage - Configured integer percentage from 0 through 100.
 */
export function evaluateRollout(
  flagId: string,
  enabled: boolean,
  percentage: number,
  targetingKey?: string,
) {
  if (!enabled) return { enabled: false, reason: "FLAG_DISABLED" } as const;
  if (percentage === 0)
    return { enabled: false, reason: "ROLLOUT_EXCLUDED" } as const;
  if (percentage === 100)
    return { enabled: true, reason: "FLAG_ENABLED" } as const;
  if (targetingKey === undefined)
    return { enabled: false, reason: "MISSING_TARGETING_KEY" } as const;
  // The threshold is exclusive. Raising it keeps every subject already included.
  return calculateBucket(flagId, targetingKey) < percentage
    ? ({ enabled: true, reason: "ROLLOUT_MATCH" } as const)
    : ({ enabled: false, reason: "ROLLOUT_EXCLUDED" } as const);
}
