/** Caps the number of buckets one time-series response may contain. */
export const maxAnalyticsBuckets = 1000;

const bucketSeconds = { minute: 60, hour: 3_600, day: 86_400 } as const;
export type BucketSize = keyof typeof bucketSeconds;

/**
 * Describes the UTC-aligned buckets that cover [from, to). The first bucket contains `from`.
 * The count includes a final partial bucket when `to` is not on a boundary.
 */
export function bucketSpan(from: string, to: string, bucket: BucketSize) {
  const seconds = bucketSeconds[bucket];
  const startIndex = Math.floor(Date.parse(from) / 1000 / seconds);
  const endMs = Date.parse(to);
  const count = Math.ceil(endMs / 1000 / seconds) - startIndex;
  return { seconds, startIndex, count };
}

export interface BucketPoint {
  start: string;
  total: number;
  trueCount: number;
  falseCount: number;
}

/**
 * Returns every bucket in the span, including those without evaluations, so a zero is an observed zero.
 * `counts` is keyed by bucket index (epoch seconds divided by the bucket length).
 */
export function fillBuckets(
  span: { seconds: number; startIndex: number; count: number },
  counts: Map<number, { trueCount: number; falseCount: number }>,
): BucketPoint[] {
  return Array.from({ length: span.count }, (_, offset) => {
    const index = span.startIndex + offset;
    const row = counts.get(index);
    const trueCount = row?.trueCount ?? 0;
    const falseCount = row?.falseCount ?? 0;
    return {
      start: new Date(index * span.seconds * 1000).toISOString(),
      total: trueCount + falseCount,
      trueCount,
      falseCount,
    };
  });
}
