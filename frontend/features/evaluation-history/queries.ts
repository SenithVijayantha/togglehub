"use client";
import {
  keepPreviousData,
  useIsFetching,
  useQuery,
  type QueryClient,
} from "@tanstack/react-query";
import { useAuth } from "@/features/auth/provider";
import { projectKeys, validId } from "@/features/projects/model";
import { evaluationHistoryApi } from "./api";
import type { AnalyticsParams, HistoryParams } from "./model";

/** Evaluation records change constantly, so data stays fresh for only ten seconds. */
export const evaluationStaleTime = 10_000;

// Keys nest project, then environment, so one environment's cache entries never answer another's queries.
export const evaluationKeys = {
  scope: (projectId: string) => [...projectKeys.scope(projectId), "evaluations"] as const,
  environment: (projectId: string, environmentId: string) =>
    [...evaluationKeys.scope(projectId), environmentId] as const,
  history: (projectId: string, environmentId: string, params: HistoryParams) =>
    [...evaluationKeys.environment(projectId, environmentId), "history", params] as const,
  summary: (projectId: string, environmentId: string, params: AnalyticsParams) =>
    [...evaluationKeys.environment(projectId, environmentId), "summary", params] as const,
  timeseries: (projectId: string, environmentId: string, params: object) =>
    [...evaluationKeys.environment(projectId, environmentId), "timeseries", params] as const,
  topFlags: (projectId: string, environmentId: string, params: object) =>
    [...evaluationKeys.environment(projectId, environmentId), "flags", params] as const,
};

function ready(projectId: string, environmentId: string, status: string) {
  return validId(projectId) && validId(environmentId) && status === "authenticated";
}

/**
 * Refresh intervals use TanStack's own timer. `refetchIntervalInBackground: false` pauses it while the
 * tab is hidden, and unmounting the observer clears it. Evaluations are never triggered by a refresh.
 */
function refreshOptions(intervalMs: number) {
  return { refetchInterval: intervalMs || false, refetchIntervalInBackground: false } as const;
}

export function useEvaluationHistory(
  projectId: string,
  params: HistoryParams,
  refreshMs: number,
) {
  const auth = useAuth();
  return useQuery({
    queryKey: evaluationKeys.history(projectId, params.environmentId, params),
    enabled: ready(projectId, params.environmentId, auth.status),
    queryFn: ({ signal }) => evaluationHistoryApi.list(projectId, params, signal),
    placeholderData: keepPreviousData,
    staleTime: evaluationStaleTime,
    ...refreshOptions(refreshMs),
  });
}

export function useEvaluationSummary(
  projectId: string,
  params: AnalyticsParams,
  refreshMs: number,
) {
  const auth = useAuth();
  return useQuery({
    queryKey: evaluationKeys.summary(projectId, params.environmentId, params),
    enabled: ready(projectId, params.environmentId, auth.status),
    queryFn: ({ signal }) => evaluationHistoryApi.summary(projectId, params, signal),
    placeholderData: keepPreviousData,
    staleTime: evaluationStaleTime,
    ...refreshOptions(refreshMs),
  });
}

export function useEvaluationTimeseries(
  projectId: string,
  params: AnalyticsParams & { bucket: "minute" | "hour" | "day" },
  refreshMs: number,
) {
  const auth = useAuth();
  return useQuery({
    queryKey: evaluationKeys.timeseries(projectId, params.environmentId, params),
    enabled: ready(projectId, params.environmentId, auth.status),
    queryFn: ({ signal }) => evaluationHistoryApi.timeseries(projectId, params, signal),
    placeholderData: keepPreviousData,
    staleTime: evaluationStaleTime,
    ...refreshOptions(refreshMs),
  });
}

export function useTopEvaluatedFlags(
  projectId: string,
  params: AnalyticsParams & { limit: number },
  refreshMs: number,
) {
  const auth = useAuth();
  return useQuery({
    queryKey: evaluationKeys.topFlags(projectId, params.environmentId, params),
    enabled: ready(projectId, params.environmentId, auth.status),
    queryFn: ({ signal }) => evaluationHistoryApi.topFlags(projectId, params, signal),
    placeholderData: keepPreviousData,
    staleTime: evaluationStaleTime,
    ...refreshOptions(refreshMs),
  });
}

/** True while any evaluation query for this environment is fetching. */
export function useEvaluationFetching(projectId: string, environmentId: string) {
  return useIsFetching({ queryKey: evaluationKeys.environment(projectId, environmentId) }) > 0;
}

/**
 * Marks evaluation history and analytics stale for a project after a persistent write, such as a playground evaluation.
 * Only queries that are currently mounted refetch, so no evaluation is executed.
 */
export function invalidateEvaluationHistory(client: QueryClient, projectId: string) {
  return client.invalidateQueries({ queryKey: evaluationKeys.scope(projectId) });
}
