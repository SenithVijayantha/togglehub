"use client";
import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ErrorState } from "@/components/shared/error-state";
import { Pagination } from "@/features/projects/components/pagination";
import type { Environment } from "@/features/environments/model";
import { configurationFor, type FlagDetails } from "@/features/flags/model";
import { useEvaluationHistory, useEvaluationSummary } from "../queries";
import {
  pageSizes,
  type EvaluationEvent,
  type ResolvedWindow,
  type ResultFilter,
} from "../model";
import { EvaluationSummaryCards } from "./evaluation-summary-cards";
import { EvaluationHistoryFilters } from "./evaluation-history-filters";
import { EvaluationHistoryTable } from "./evaluation-history-table";
import { EvaluationHistorySkeleton } from "./evaluation-history-skeleton";
import { EvaluationHistoryEmptyState } from "./evaluation-history-empty-state";
import { EvaluationDetailsSheet } from "./evaluation-details-sheet";
import { EvaluationExportButton } from "./evaluation-export-button";

/**
 * Server-side history for one environment and window. Pagination and filters go to the API, so the table never
 * holds more than one page. Page state resets whenever the window or a filter changes.
 */
export function EvaluationHistoryView({
  projectId,
  environment,
  flags,
  window,
  windowKey,
  refreshMs,
  initialFlagId,
  base,
}: {
  projectId: string;
  environment: Environment;
  flags: FlagDetails[];
  window: ResolvedWindow;
  windowKey: string;
  refreshMs: number;
  initialFlagId?: string;
  base: string;
}) {
  const [flagId, setFlagId] = useState<string | undefined>(initialFlagId);
  const [result, setResult] = useState<ResultFilter>("all");
  const [limit, setLimit] = useState<number>(25);
  const [pageState, setPageState] = useState({ windowKey, page: 1 });
  const [selected, setSelected] = useState<EvaluationEvent | null>(null);

  // A flag removed from the project cannot be filtered on, so the view falls back to all flags instead of showing nothing.
  const effectiveFlagId = flagId && flags.some((flag) => flag.id === flagId) ? flagId : undefined;
  const page = pageState.windowKey === windowKey ? pageState.page : 1;

  const scope = { environmentId: environment.id, from: window.from, to: window.to, flagId: effectiveFlagId };
  const summary = useEvaluationSummary(projectId, scope, refreshMs);
  const history = useEvaluationHistory(
    projectId,
    { ...scope, result: result === "all" ? undefined : result, page, limit },
    refreshMs,
  );

  const totalPages = history.data?.pagination.totalPages ?? 0;
  // Pages beyond the last one (for example after new records shortened the list) are shown as the last page.
  const safePage = totalPages > 0 && page > totalPages ? totalPages : page;
  const events = history.data?.data ?? [];
  const filtersActive = effectiveFlagId !== undefined || result !== "all";
  const selectedFlag = selected ? flags.find((flag) => flag.key === selected.flagKey) : undefined;
  const currentConfiguration = selectedFlag ? configurationFor(selectedFlag, environment.id) : undefined;

  function changePage(next: number) {
    setPageState({ windowKey, page: next });
  }
  function resetPage() {
    setPageState({ windowKey, page: 1 });
  }
  function clearFilters() {
    setFlagId(undefined);
    setResult("all");
    resetPage();
  }

  return (
    <div className="min-w-0 space-y-4">
      <EvaluationSummaryCards
        summary={summary.data}
        loading={summary.isPending}
        failed={summary.isError}
        onRetry={() => void summary.refetch()}
      />
      <Card className="min-w-0 gap-4 p-4">
        <EvaluationHistoryFilters
          flags={flags}
          flagId={effectiveFlagId}
          result={result}
          windowLabel={window.label}
          onFlagChange={(next) => {
            setFlagId(next);
            resetPage();
          }}
          onResultChange={(next) => {
            setResult(next);
            resetPage();
          }}
          onClear={clearFilters}
        />
        {history.data && (
          <p className="text-sm" aria-live="polite">
            {history.data.pagination.total.toLocaleString()} matching evaluation
            {history.data.pagination.total === 1 ? "" : "s"}
          </p>
        )}
      </Card>

      {history.isError && !history.data ? (
        <ErrorState message="Evaluation history could not be loaded." onRetry={() => void history.refetch()} />
      ) : !history.data ? (
        <EvaluationHistorySkeleton />
      ) : history.data.pagination.total === 0 ? (
        <EvaluationHistoryEmptyState
          kind={filtersActive ? "no-matches" : "no-history"}
          base={base}
          onClearFilters={clearFilters}
        />
      ) : (
        <div className="min-w-0 space-y-3">
          {history.isError && (
            <ErrorState message="The latest refresh failed; showing the last loaded page." onRetry={() => void history.refetch()} />
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Label htmlFor="evaluation-page-size" className="text-xs text-muted-foreground">
                Rows per page
              </Label>
              <Select
                items={pageSizes.map((size) => ({ value: String(size), label: String(size) }))}
                value={String(limit)}
                onValueChange={(next) => {
                  if (next === null) return;
                  setLimit(Number(next));
                  resetPage();
                }}
              >
                <SelectTrigger id="evaluation-page-size" size="sm" className="w-20">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {pageSizes.map((size) => (
                    <SelectItem key={size} value={String(size)}>
                      {size}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <EvaluationExportButton events={events} environmentKey={environment.key} page={safePage} />
          </div>
          <EvaluationHistoryTable
            events={events}
            updating={history.isFetching}
            onSelect={setSelected}
          />
          <Pagination
            label="Evaluation history pages"
            page={safePage}
            count={events.length}
            pending={history.isFetching}
            change={changePage}
            totalPages={Math.max(totalPages, 1)}
            total={history.data.pagination.total}
          />
        </div>
      )}

      <EvaluationDetailsSheet
        event={selected}
        onClose={() => setSelected(null)}
        currentRollout={
          currentConfiguration
            ? {
                enabled: currentConfiguration.enabled,
                percentage: currentConfiguration.rolloutPercentage,
                environmentName: environment.name,
              }
            : null
        }
      />
    </div>
  );
}
