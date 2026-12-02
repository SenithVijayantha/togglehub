import type { ReactNode } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCount, formatRate, trueRate, type SummaryResponse } from "../model";
import { EvaluationMetricCard } from "./evaluation-metric-card";

/**
 * Counts of recorded evaluations in the selected environment and window. Each card reports its own
 * failure, so one unavailable summary does not hide the rest of the page.
 */
export function EvaluationSummaryCards({
  summary,
  loading,
  failed,
  onRetry,
  extra,
}: {
  summary: SummaryResponse | undefined;
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  extra?: ReactNode;
}) {
  if (failed && !summary)
    return (
      <Alert variant="destructive" className="items-center">
        <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
          <span>Evaluation totals could not be loaded.</span>
          <Button size="sm" variant="outline" onClick={onRetry}>
            Try again
          </Button>
        </AlertDescription>
      </Alert>
    );

  if (loading && !summary)
    return (
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4" role="status">
        <span className="sr-only">Loading evaluation totals</span>
        {[0, 1, 2, 3].map((index) => (
          <Skeleton key={index} className="h-24 w-full motion-reduce:animate-none" />
        ))}
      </div>
    );

  const total = summary?.total ?? 0;
  const rate = summary ? trueRate(summary) : null;
  return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      <EvaluationMetricCard
        label="Total evaluations"
        value={summary ? formatCount(total) : "—"}
        hint="Recorded in this window"
        tooltip="Every recorded evaluation event, including false results. Repeated requests from one application each count."
      />
      <EvaluationMetricCard
        label="True evaluations"
        value={summary ? formatCount(summary.trueCount) : "—"}
        hint="Returned true"
      />
      <EvaluationMetricCard
        label="False evaluations"
        value={summary ? formatCount(summary.falseCount) : "—"}
        hint="Returned false (a successful outcome)"
      />
      <EvaluationMetricCard
        label="True evaluation rate"
        value={formatRate(rate)}
        hint={total ? "True ÷ total recorded" : "No evaluations recorded"}
        tooltip="True evaluations divided by total recorded evaluations. It describes evaluation results, not the share of unique users."
      />
      {extra}
    </div>
  );
}
