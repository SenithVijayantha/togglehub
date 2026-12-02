"use client";
import { useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/shared/error-state";
import type { Environment } from "@/features/environments/model";
import type { Configuration, FlagDetails } from "@/features/flags/model";
import { invalidateEvaluationHistory, useEvaluationFetching, useEvaluationHistory, useEvaluationSummary, useEvaluationTimeseries } from "../queries";
import { formatRate, resolveWindow, trueRate, type EvaluationEvent, type ResolvedWindow, type WindowSelection } from "../model";
import { useWindowAnchor } from "../hooks";
import { AnalyticsDateRangePicker } from "./analytics-date-range-picker";
import { AnalyticsRefreshControl } from "./analytics-refresh-control";
import { EvaluationSummaryCards } from "./evaluation-summary-cards";
import { EvaluationActivityChart } from "./evaluation-activity-chart";
import { EvaluationHistoryTable } from "./evaluation-history-table";
import { EvaluationDetailsSheet } from "./evaluation-details-sheet";

/**
 * Evaluation statistics for one flag in one environment. The configured rollout is shown separately from the
 * observed rate, because a rate over recorded events can differ from the configured percentage for many reasons.
 */
export function FlagAnalyticsPanel({
  projectId,
  environment,
  flag,
  configuration,
}: {
  projectId: string;
  environment: Environment;
  flag: FlagDetails;
  configuration: Configuration | undefined;
}) {
  const [selection, setSelection] = useState<WindowSelection>({ kind: "preset", preset: "7d" });
  const [refreshMs, setRefreshMs] = useState(0);
  const { anchor, refresh: reanchor } = useWindowAnchor();
  const client = useQueryClient();
  const resolved = resolveWindow(selection, anchor);
  const refreshing = useEvaluationFetching(projectId, environment.id);

  return (
    <Card className="min-w-0 gap-5 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="font-semibold">Evaluation analytics</h2>
          <p className="text-sm text-muted-foreground">
            Recorded evaluations of <span className="font-mono">{flag.key}</span> in {environment.name}.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          render={<Link href={`/projects/${projectId}/evaluation-history?environment=${environment.id}&flag=${flag.id}`} />}
        >
          View all history
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <AnalyticsDateRangePicker value={selection} onChange={setSelection} />
        <AnalyticsRefreshControl
          refreshing={refreshing}
          intervalMs={refreshMs}
          updatedAt={null}
          onRefresh={() => {
            void invalidateEvaluationHistory(client, projectId);
            reanchor();
          }}
          onIntervalChange={setRefreshMs}
        />
      </div>
      {resolved.ok ? (
        <FlagAnalyticsContent
          projectId={projectId}
          environment={environment}
          flag={flag}
          configuration={configuration}
          range={resolved.window}
          refreshMs={refreshMs}
        />
      ) : (
        <Alert variant="destructive">
          <AlertDescription>{resolved.message}</AlertDescription>
        </Alert>
      )}
    </Card>
  );
}

function FlagAnalyticsContent({
  projectId,
  environment,
  flag,
  configuration,
  range,
  refreshMs,
}: {
  projectId: string;
  environment: Environment;
  flag: FlagDetails;
  configuration: Configuration | undefined;
  range: ResolvedWindow;
  refreshMs: number;
}) {
  const scope = { environmentId: environment.id, flagId: flag.id, from: range.from, to: range.to };
  const summary = useEvaluationSummary(projectId, scope, refreshMs);
  const timeseries = useEvaluationTimeseries(projectId, { ...scope, bucket: range.bucket }, refreshMs);
  const recent = useEvaluationHistory(projectId, { ...scope, page: 1, limit: 10 }, refreshMs);
  const [selected, setSelected] = useState<EvaluationEvent | null>(null);
  const observed = summary.data ? trueRate(summary.data) : null;

  return (
    <div className="min-w-0 space-y-5">
      <div className="grid gap-3 md:grid-cols-2">
        <Card className="gap-2 p-4 text-sm">
          <h3 className="font-medium">Configured now</h3>
          <p className="font-mono">
            {configuration
              ? `${configuration.enabled ? "Enabled" : "Disabled"} · ${configuration.rolloutPercentage}% rollout`
              : "Unavailable"}
          </p>
          <p className="text-xs text-muted-foreground">
            The current rollout setting from the management API. Changes apply to future evaluations only.
          </p>
        </Card>
        <Card className="gap-2 p-4 text-sm">
          <h3 className="font-medium">Observed true rate · {range.label}</h3>
          <p className="font-mono">{summary.data ? formatRate(observed) : summary.isError ? "Unavailable" : "Loading…"}</p>
          <p className="text-xs text-muted-foreground">
            True evaluations ÷ recorded evaluations in the window. It counts requests, not users.
          </p>
        </Card>
      </div>
      <details className="rounded-md border p-3 text-sm">
        <summary className="cursor-pointer font-medium">Why these values can differ</summary>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-muted-foreground">
          <li>One user can evaluate the flag many times, and each request is counted.</li>
          <li>The evaluated sample may be small, so it will not match the percentage exactly.</li>
          <li>The configuration may have changed during the window; the observed rate covers both settings.</li>
          <li>The flag may have been disabled for part of the window, which evaluates to false.</li>
          <li>Evaluation rules can include other conditions, such as a missing identifier at 1% to 99%.</li>
        </ul>
        <p className="mt-3 text-muted-foreground">
          A difference between these values is expected behavior, not an evaluation failure.
        </p>
      </details>

      <EvaluationSummaryCards
        summary={summary.data}
        loading={summary.isPending}
        failed={summary.isError}
        onRetry={() => void summary.refetch()}
      />

      {timeseries.isError && !timeseries.data ? (
        <ErrorState message="Activity could not be loaded." onRetry={() => void timeseries.refetch()} />
      ) : !timeseries.data ? (
        <Skeleton className="h-56 w-full motion-reduce:animate-none" />
      ) : summary.data?.total === 0 ? (
        <p className="text-sm text-muted-foreground">No evaluations of this flag in {range.label}.</p>
      ) : (
        <EvaluationActivityChart timeseries={timeseries.data} />
      )}

      <section className="min-w-0 space-y-3" aria-labelledby="flag-recent-heading">
        <h3 id="flag-recent-heading" className="font-medium">
          Recent evaluations
        </h3>
        {recent.isError && !recent.data ? (
          <ErrorState message="Recent evaluations could not be loaded." onRetry={() => void recent.refetch()} />
        ) : !recent.data ? (
          <Skeleton className="h-32 w-full motion-reduce:animate-none" />
        ) : recent.data.data.length === 0 ? (
          <p className="text-sm text-muted-foreground">No recent evaluations in this window.</p>
        ) : (
          <EvaluationHistoryTable events={recent.data.data} updating={recent.isFetching} onSelect={setSelected} />
        )}
      </section>

      <EvaluationDetailsSheet
        event={selected}
        onClose={() => setSelected(null)}
        currentRollout={
          configuration
            ? { enabled: configuration.enabled, percentage: configuration.rolloutPercentage, environmentName: environment.name }
            : null
        }
      />
    </div>
  );
}
