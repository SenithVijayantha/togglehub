"use client";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { Environment } from "@/features/environments/model";
import { configurationFor, type FlagDetails } from "@/features/flags/model";
import { useEvaluationSummary, useEvaluationTimeseries, useTopEvaluatedFlags } from "../queries";
import { timeZoneName, type ResolvedWindow } from "../model";
import { EvaluationSummaryCards } from "./evaluation-summary-cards";
import { EvaluationMetricCard } from "./evaluation-metric-card";
import { EvaluationActivityChart } from "./evaluation-activity-chart";
import { EvaluationDistributionChart } from "./evaluation-distribution-chart";
import { EvaluationReasonBreakdown } from "./evaluation-reason-breakdown";
import { MostEvaluatedFlags } from "./most-evaluated-flags";
import { AnalyticsEmptyState } from "./analytics-empty-state";

/**
 * Analytics for one environment and window. Every figure comes from the aggregate endpoints. Nothing is computed
 * from the loaded history page, and nothing is extrapolated when data is missing.
 */
export function EvaluationAnalyticsView({
  projectId,
  environment,
  flags,
  range,
  refreshMs,
  base,
}: {
  projectId: string;
  environment: Environment;
  flags: FlagDetails[];
  range: ResolvedWindow;
  refreshMs: number;
  base: string;
}) {
  const scope = { environmentId: environment.id, from: range.from, to: range.to };
  const summary = useEvaluationSummary(projectId, scope, refreshMs);
  const timeseries = useEvaluationTimeseries(projectId, { ...scope, bucket: range.bucket }, refreshMs);
  const topFlags = useTopEvaluatedFlags(projectId, { ...scope, limit: 10 }, refreshMs);
  const enabledNow = flags.filter((flag) => configurationFor(flag, environment.id)?.enabled).length;
  const data = summary.data;
  const noEvaluations = data !== undefined && data.total === 0;

  return (
    <div className="min-w-0 space-y-5">
      <EvaluationSummaryCards
        summary={data}
        loading={summary.isPending}
        failed={summary.isError}
        onRetry={() => void summary.refetch()}
        extra={
          <>
            <EvaluationMetricCard
              label="Enabled flags now"
              value={String(enabledNow)}
              hint="Current configuration, not evaluations"
              tooltip="Flags currently enabled in this environment. This is live configuration and does not describe the selected window."
            />
            <EvaluationMetricCard
              label="Unique evaluated users"
              value="Not recorded"
              hint="Identifiers are not stored"
              tooltip="ToggleHub does not store user identifiers with evaluation history, so distinct users cannot be counted. Total evaluations count every recorded request."
            />
          </>
        }
      />

      {summary.isPending && !data ? (
        <div role="status" className="grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <span className="sr-only">Loading evaluation analytics</span>
          <Skeleton className="h-80 w-full motion-reduce:animate-none" />
          <Skeleton className="h-80 w-full motion-reduce:animate-none" />
        </div>
      ) : summary.isError && !data ? (
        <Alert variant="destructive" className="items-center">
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>Analytics for this window could not be loaded.</span>
            <Button size="sm" variant="outline" onClick={() => void summary.refetch()}>
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      ) : noEvaluations ? (
        <AnalyticsEmptyState base={base} windowLabel={range.label} />
      ) : (
        <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Card className="min-w-0 gap-3 p-4">
            <div className="space-y-1">
              <h2 className="font-semibold">Evaluation activity</h2>
              <p className="text-xs text-muted-foreground">
                Evaluations per {range.bucket} · {range.label} · labels in {timeZoneName()}. Buckets start on UTC{" "}
                {range.bucket === "minute" ? "minutes" : range.bucket === "hour" ? "hours" : "days"}, so local labels can
                fall mid-hour.
              </p>
            </div>
            {timeseries.isError && !timeseries.data ? (
              <Alert variant="destructive">
                <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
                  <span>Activity could not be loaded.</span>
                  <Button size="sm" variant="outline" onClick={() => void timeseries.refetch()}>
                    Try again
                  </Button>
                </AlertDescription>
              </Alert>
            ) : !timeseries.data ? (
              <Skeleton className="h-64 w-full motion-reduce:animate-none" />
            ) : (
              <EvaluationActivityChart timeseries={timeseries.data} />
            )}
          </Card>
          <Card className="min-w-0 gap-3 p-4">
            <div className="space-y-1">
              <h2 className="font-semibold">Evaluation result distribution</h2>
              <p className="text-xs text-muted-foreground">Recorded evaluation events in this window</p>
            </div>
            {data && (
              <EvaluationDistributionChart trueCount={data.trueCount} falseCount={data.falseCount} />
            )}
          </Card>
        </div>
      )}

      {data && !noEvaluations && (
        <div className="grid min-w-0 gap-5 xl:grid-cols-2">
          <EvaluationReasonBreakdown reasons={data.reasons} />
          <MostEvaluatedFlags
            projectId={projectId}
            environmentId={environment.id}
            flags={flags}
            data={topFlags.data}
            loading={topFlags.isPending}
            failed={topFlags.isError}
            onRetry={() => void topFlags.refetch()}
            windowLabel={range.label}
            environmentName={environment.name}
          />
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        Figures cover {environment.name} only, for {range.label}. Evaluations in other environments are excluded. These
        are counts of recorded evaluation events; they are not measurements of how many users received a feature.
      </p>
    </div>
  );
}
