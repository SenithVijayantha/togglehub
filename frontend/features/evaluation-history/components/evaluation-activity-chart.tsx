"use client";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { formatBucketLabel, formatCount, formatTimestamp, type BucketSize, type TimeseriesResponse } from "../model";

const config = {
  trueCount: { label: "True", color: "#059669" },
  falseCount: { label: "False", color: "#64748b" },
} satisfies ChartConfig;

/**
 * Stacked bars of true and false evaluations per UTC bucket. The server returns every bucket in the window,
 * so an empty bar is an observed zero. The axis starts at zero so bar heights compare honestly.
 */
export function EvaluationActivityChart({ timeseries }: { timeseries: TimeseriesResponse }) {
  const { points, bucket } = timeseries;
  const data = points.map((point) => ({
    label: formatBucketLabel(point.start, bucket),
    start: point.start,
    trueCount: point.trueCount,
    falseCount: point.falseCount,
    total: point.total,
  }));
  const total = points.reduce((sum, point) => sum + point.total, 0);
  const peak = points.reduce((best, point) => (point.total > best.total ? point : best), points[0]);
  const withData = points.filter((point) => point.total > 0).length;
  const summary = `${formatCount(total)} evaluations across ${formatCount(points.length)} ${bucket} buckets; ${formatCount(withData)} buckets had evaluations.${
    peak && peak.total > 0 ? ` Busiest bucket: ${formatTimestamp(peak.start)} with ${formatCount(peak.total)} evaluations.` : ""
  }`;

  return (
    <div className="min-w-0 space-y-3">
      <ChartContainer config={config} className="aspect-auto h-64 w-full" role="img" aria-label={summary}>
        <BarChart data={data} accessibilityLayer margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={24} />
          <YAxis allowDecimals={false} width={40} tickLine={false} axisLine={false} domain={[0, "auto"]} />
          <ChartTooltip
            content={
              <ChartTooltipContent
                labelFormatter={(_, payload) => {
                  const start = payload?.[0]?.payload?.start as string | undefined;
                  return start ? formatTimestamp(start) : "";
                }}
              />
            }
          />
          <ChartLegend content={<ChartLegendContent />} />
          <Bar dataKey="trueCount" stackId="evaluations" fill="var(--color-trueCount)" />
          <Bar dataKey="falseCount" stackId="evaluations" fill="var(--color-falseCount)" radius={[3, 3, 0, 0]} />
        </BarChart>
      </ChartContainer>
      <p className="text-xs text-muted-foreground">{summary}</p>
      <details className="text-xs">
        <summary className="cursor-pointer font-medium">View the chart data as a table</summary>
        <ActivityTable points={points} bucket={bucket} />
      </details>
    </div>
  );
}

function ActivityTable({ points, bucket }: { points: TimeseriesResponse["points"]; bucket: BucketSize }) {
  const rows = points.filter((point) => point.total > 0);
  if (!rows.length)
    return <p className="mt-2 text-muted-foreground">No evaluations in this window.</p>;
  return (
    <div className="mt-2 max-h-64 overflow-auto rounded-md border">
      <table className="w-full text-left">
        <caption className="sr-only">Evaluations per {bucket} with recorded activity</caption>
        <thead className="sticky top-0 bg-background">
          <tr className="border-b">
            <th scope="col" className="p-2 font-medium">Bucket start (UTC)</th>
            <th scope="col" className="p-2 text-right font-medium">True</th>
            <th scope="col" className="p-2 text-right font-medium">False</th>
            <th scope="col" className="p-2 text-right font-medium">Total</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((point) => (
            <tr key={point.start} className="border-b last:border-0">
              <td className="p-2 font-mono">{point.start.replace(".000Z", "Z")}</td>
              <td className="p-2 text-right font-mono tabular-nums">{point.trueCount}</td>
              <td className="p-2 text-right font-mono tabular-nums">{point.falseCount}</td>
              <td className="p-2 text-right font-mono tabular-nums">{point.total}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
