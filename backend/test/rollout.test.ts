import { expect, it } from "vitest";
import { calculateBucket, evaluateRollout } from "../src/modules/evaluation/rollout";

const flag = "11111111-1111-4111-8111-111111111111";
const other = "22222222-2222-4222-8222-222222222222";
const key = "subject-0";

it("pins the SHA-256 bucket and excludes a subject exactly at the threshold", () => {
  const boundary = (2563412884 / 2 ** 32) * 100;
  expect(calculateBucket(flag, key)).toBe(boundary);
  expect(calculateBucket(other, key)).not.toBe(boundary);
  expect(evaluateRollout(flag, true, boundary, key)).toEqual({ enabled: false, reason: "ROLLOUT_EXCLUDED" });
  expect(evaluateRollout(flag, true, 60, key)).toEqual({ enabled: true, reason: "ROLLOUT_MATCH" });
  expect(evaluateRollout(flag, true, 60, key)).toEqual(evaluateRollout(flag, true, 60, key));
});

it("applies the master switch and rollout endpoints before requiring an identity", () => {
  for (const percentage of [0, 25, 100]) {
    expect(evaluateRollout(flag, false, percentage, key)).toEqual({ enabled: false, reason: "FLAG_DISABLED" });
  }
  expect(evaluateRollout(flag, true, 0)).toEqual({ enabled: false, reason: "ROLLOUT_EXCLUDED" });
  expect(evaluateRollout(flag, true, 100)).toEqual({ enabled: true, reason: "FLAG_ENABLED" });
  expect(evaluateRollout(flag, true, 50)).toEqual({ enabled: false, reason: "MISSING_TARGETING_KEY" });
});

it("distributes a fixed population across the range and keeps cohorts nested", () => {
  const deciles = Array<number>(10).fill(0);
  let nestingViolations = 0;
  for (let index = 0; index < 10000; index++) {
    const subject = "subject-" + index;
    const bucket = calculateBucket(flag, subject);
    if (bucket < 0 || bucket >= 100) throw new Error("Bucket outside [0, 100)");
    deciles[Math.floor(bucket / 10)]++;
    const lower = evaluateRollout(flag, true, 25, subject);
    const higher = evaluateRollout(flag, true, 75, subject);
    if (lower.enabled && !higher.enabled) nestingViolations++;
  }
  expect(nestingViolations).toBe(0);
  for (const count of deciles) {
    expect(count).toBeGreaterThan(850);
    expect(count).toBeLessThan(1150);
  }
});
