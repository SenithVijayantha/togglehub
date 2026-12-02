import assert from "node:assert/strict";
import test from "node:test";
import {
  anchorFor,
  bucketFor,
  csvField,
  dayString,
  eventsToCsv,
  evaluationReasons,
  exportFileName,
  historyPage,
  maxCustomDays,
  reasonInfo,
  resolveWindow,
  summaryResponse,
  timeseriesResponse,
  trueRate,
  topFlagsResponse,
} from "../features/evaluation-history/model";

const event = {
  id: "11111111-1111-4111-8111-111111111111",
  flagId: "22222222-2222-4222-8222-222222222222",
  flagKey: "new-checkout",
  environmentId: "33333333-3333-4333-8333-333333333333",
  environmentKey: "development",
  environmentName: "Development",
  apiKeyId: "44444444-4444-4444-8444-444444444444",
  apiKeyName: "=HYPERLINK(\"https://attacker.example\")",
  result: false,
  reason: "ROLLOUT_EXCLUDED" as const,
  rolloutPercentage: 25,
  evaluatedAt: "2026-12-01T08:00:00.000Z",
};

test("preset windows are relative to a minute anchor and are half-open", () => {
  const anchor = anchorFor(Date.parse("2026-12-01T08:00:42.000Z"));
  assert.equal(anchor, Date.parse("2026-12-01T08:00:00.000Z"));
  const resolved = resolveWindow({ kind: "preset", preset: "24h" }, anchor);
  assert.equal(resolved.ok, true);
  if (!resolved.ok) return;
  assert.equal(resolved.window.to, "2026-12-01T08:01:00.000Z");
  assert.equal(resolved.window.from, "2026-11-30T08:01:00.000Z");
  assert.equal(resolved.window.bucket, "hour");
  assert.equal(resolved.window.label, "Last 24 hours");
});

test("bucket size keeps every chart below the backend bucket limit", () => {
  assert.equal(bucketFor(60 * 60_000), "minute");
  assert.equal(bucketFor(3 * 60 * 60_000), "minute");
  assert.equal(bucketFor(7 * 24 * 60 * 60_000), "hour");
  assert.equal(bucketFor(31 * 24 * 60 * 60_000), "hour");
  assert.equal(bucketFor(366 * 24 * 60 * 60_000), "day");
  // 31 days of hourly buckets is 744, below the backend limit of 1000.
  assert.ok(31 * 24 <= 1000);
});

test("custom ranges use whole local calendar days and reject invalid selections", () => {
  const start = new Date(2026, 2, 1);
  const end = new Date(2026, 2, 8);
  const ok = resolveWindow({ kind: "custom", fromDay: dayString(start), toDay: dayString(end) }, 0);
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.window.from, start.toISOString());
    // The end is exclusive: the day after the selected last day.
    assert.equal(ok.window.to, new Date(2026, 2, 9).toISOString());
    assert.equal(ok.window.bucket, "hour");
  }
  assert.equal(resolveWindow({ kind: "custom", fromDay: "2026-03-08", toDay: "2026-03-01" }, 0).ok, false);
  assert.equal(resolveWindow({ kind: "custom", fromDay: "2026-02-30", toDay: "2026-03-01" }, 0).ok, false);
  const tooLong = resolveWindow(
    { kind: "custom", fromDay: "2024-01-01", toDay: dayString(new Date(2024, 0, 1 + maxCustomDays)) },
    0,
  );
  assert.equal(tooLong.ok, false);
  const future = new Date();
  future.setDate(future.getDate() + 3);
  assert.equal(
    resolveWindow({ kind: "custom", fromDay: dayString(future), toDay: dayString(future) }, 0).ok,
    false,
  );
});

test("a true rate is null when nothing was recorded and never reports zero for missing data", () => {
  assert.equal(trueRate({ total: 0, trueCount: 0 }), null);
  assert.equal(trueRate({ total: 4, trueCount: 1 }), 25);
  assert.equal(trueRate({ total: 3, trueCount: 0 }), 0);
});

test("every reason the schema allows has a label and a description", () => {
  for (const reason of evaluationReasons) {
    assert.ok(reasonInfo[reason].label.length > 0);
    assert.ok(reasonInfo[reason].description.length > 0);
  }
});

test("CSV escapes quotes and neutralizes spreadsheet formulas in every field", () => {
  assert.equal(csvField('say "hi"'), '"say ""hi"""');
  assert.equal(csvField("=1+1"), "\"'=1+1\"");
  assert.equal(csvField("-2"), "\"'-2\"");
  assert.equal(csvField("@SUM(A1)"), "\"'@SUM(A1)\"");
  assert.equal(csvField(null), '""');
  const csv = eventsToCsv([event]);
  assert.ok(csv.startsWith("\"evaluationId\",\"evaluatedAt\""));
  assert.ok(!csv.includes("\"=HYPERLINK"), "formula values must be prefixed");
  assert.ok(csv.includes("\"'=HYPERLINK"));
  assert.ok(!/keyHash|"key"/.test(csv), "exports carry no credential fields");
});

test("export file names are descriptive and filesystem-safe", () => {
  assert.equal(
    exportFileName("development", "csv", new Date("2026-12-01T08:09:10.000Z")),
    "togglehub-development-evaluations-20261201-080910.csv",
  );
});

test("response parsers drop fields the backend does not return, such as user identifiers", () => {
  const parsed = historyPage.parse({
    data: [{ ...event, userId: "user-123", keyHash: "secret" }],
    pagination: { page: 1, limit: 25, total: 1, totalPages: 1 },
  });
  assert.equal("userId" in parsed.data[0], false);
  assert.equal("keyHash" in parsed.data[0], false);
  assert.equal(historyPage.safeParse({ data: [{ ...event, reason: "MADE_UP" }], pagination: { page: 1, limit: 25, total: 1, totalPages: 1 } }).success, false);
});

test("aggregate responses validate their shapes", () => {
  assert.equal(
    summaryResponse.safeParse({
      total: 3,
      trueCount: 1,
      falseCount: 2,
      reasons: [{ reason: "ROLLOUT_EXCLUDED", total: 3, trueCount: 1, falseCount: 2 }],
    }).success,
    true,
  );
  assert.equal(
    timeseriesResponse.safeParse({
      bucket: "hour",
      from: "2026-12-01T00:00:00.000000Z",
      to: "2026-12-01T02:00:00.000000Z",
      points: [{ start: "2026-12-01T00:00:00.000Z", total: 0, trueCount: 0, falseCount: 0 }],
    }).success,
    true,
  );
  assert.equal(topFlagsResponse.safeParse({ flags: [{ flagKey: "a", flagId: null, total: 1, trueCount: 1, falseCount: 0 }] }).success, true);
});

test("local day strings are zero padded", () => {
  assert.equal(dayString(new Date(2026, 0, 5)), "2026-01-05");
});

test("query keys isolate projects, environments, and parameters", async () => {
  process.env.NEXT_PUBLIC_API_URL = "http://localhost:3000/api/v1";
  const { evaluationKeys } = await import("../features/evaluation-history/queries");
  const project = "11111111-1111-4111-8111-111111111111";
  const otherProject = "22222222-2222-4222-8222-222222222222";
  const dev = "33333333-3333-4333-8333-333333333333";
  const prod = "44444444-4444-4444-8444-444444444444";
  const params = { environmentId: dev, from: "a", to: "b", page: 1, limit: 25 };
  const key = evaluationKeys.history(project, dev, params);
  assert.notDeepEqual(key, evaluationKeys.history(otherProject, dev, params));
  assert.notDeepEqual(key, evaluationKeys.history(project, prod, { ...params, environmentId: prod }));
  assert.notDeepEqual(key, evaluationKeys.history(project, dev, { ...params, page: 2 }));
  assert.notDeepEqual(key, evaluationKeys.history(project, dev, { ...params, result: "true" }));
  // Every evaluation key sits under the project scope, so one invalidation covers all of them.
  const scope = evaluationKeys.scope(project);
  assert.deepEqual(key.slice(0, scope.length), [...scope]);
});
