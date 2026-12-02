import { expect, it } from "vitest";
import { bucketSpan, fillBuckets, maxAnalyticsBuckets } from "../src/modules/evaluation-history/evaluation-history.analytics";
import {
  summaryQuery,
  timeseriesQuery,
  topFlagsQuery,
} from "../src/modules/evaluation-history/evaluation-history.validation";

const environmentId = "e80fd589-9a3e-4d65-84e9-6c5dd660aa01";
const window = { environmentId, from: "2026-12-01T08:00:00Z", to: "2026-12-01T11:00:00Z" };

it("aligns hour buckets to UTC and includes every bucket in the window", () => {
  const span = bucketSpan("2026-12-01T08:30:00.000000Z", "2026-12-01T11:00:00.000000Z", "hour");
  expect(span.count).toBe(3);
  const points = fillBuckets(span, new Map([[span.startIndex + 1, { trueCount: 2, falseCount: 1 }]]));
  expect(points.map((point) => point.start)).toEqual([
    "2026-12-01T08:00:00.000Z",
    "2026-12-01T09:00:00.000Z",
    "2026-12-01T10:00:00.000Z",
  ]);
  expect(points[1]).toEqual({ start: "2026-12-01T09:00:00.000Z", total: 3, trueCount: 2, falseCount: 1 });
  // Buckets without events are observed zeros because the server fills the whole span.
  expect(points[0]).toEqual({ start: "2026-12-01T08:00:00.000Z", total: 0, trueCount: 0, falseCount: 0 });
});

it("includes a final partial bucket when the window end is not on a boundary", () => {
  expect(bucketSpan("2026-12-01T08:00:00.000000Z", "2026-12-01T08:30:00.000000Z", "hour").count).toBe(1);
  expect(bucketSpan("2026-12-01T08:00:00.000000Z", "2026-12-01T08:30:00.000000Z", "minute").count).toBe(30);
  expect(bucketSpan("2026-12-01T23:00:00.000000Z", "2026-12-02T01:00:00.000000Z", "day").count).toBe(2);
});

it("accepts windows within the bucket limit and rejects larger requests on the bucket field", () => {
  expect(timeseriesQuery.safeParse({ ...window, bucket: "hour" }).success).toBe(true);
  const tooMany = timeseriesQuery.safeParse({
    environmentId,
    from: "2026-01-01T00:00:00Z",
    to: "2026-12-01T00:00:00Z",
    bucket: "minute",
  });
  expect(tooMany.success).toBe(false);
  if (!tooMany.success) expect(tooMany.error.issues[0]?.path).toEqual(["bucket"]);
  expect(maxAnalyticsBuckets).toBe(1000);
});

it("requires an environment and an ordered half-open window for every analytics query", () => {
  const { environmentId: _omitted, ...withoutEnvironment } = window;
  expect(summaryQuery.safeParse(withoutEnvironment).success).toBe(false);
  expect(summaryQuery.safeParse({ ...window, from: window.to, to: window.from }).success).toBe(false);
  expect(topFlagsQuery.parse({ ...window }).limit).toBe(20);
  expect(topFlagsQuery.safeParse({ ...window, limit: "0" }).success).toBe(false);
  expect(topFlagsQuery.safeParse({ ...window, limit: "101" }).success).toBe(false);
});
