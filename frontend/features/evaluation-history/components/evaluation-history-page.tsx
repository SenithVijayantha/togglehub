"use client";
import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Layers } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ContentSkeleton } from "@/components/shared/content-skeleton";
import { ErrorState } from "@/components/shared/error-state";
import { EnvironmentBadge } from "@/features/environments/components/environment-badge";
import type { Environment } from "@/features/environments/model";
import { useSelectedEnvironment } from "@/features/environments/selection";
import { useFlags } from "@/features/flags/queries";
import type { FlagDetails } from "@/features/flags/model";
import { validId } from "@/features/projects/model";
import { EvaluationEmptyState } from "@/features/evaluation/components/evaluation-empty-state";
import { useEvaluationSummary, invalidateEvaluationHistory, useEvaluationFetching } from "../queries";
import { defaultWindow, resolveWindow, type WindowSelection } from "../model";
import { useWindowAnchor } from "../hooks";
import { AnalyticsDateRangePicker } from "./analytics-date-range-picker";
import { AnalyticsRefreshControl } from "./analytics-refresh-control";
import { EvaluationHistoryView } from "./evaluation-history-view";
import { EvaluationAnalyticsView } from "./evaluation-analytics-view";

/** Evaluation history and analytics for the selected project and environment. Environment changes remount the page. */
export function EvaluationHistoryPage({ projectId }: { projectId: string }) {
  const { active, query } = useSelectedEnvironment(projectId);
  const flags = useFlags(projectId);

  if (!validId(projectId)) return <ErrorState message="Project unavailable." />;
  if (query.isError)
    return <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />;
  if (!query.data) return <ContentSkeleton />;
  if (!query.data.length)
    return (
      <EvaluationEmptyState
        icon={<Layers />}
        title="This project has no environments"
        description="Evaluations are recorded per environment. Create an environment and an API key for it to start collecting history."
        action={{ label: "Create an environment", href: "/projects/" + projectId + "/environments" }}
      />
    );
  if (!active) return <ContentSkeleton />;
  if (flags.isError)
    return <ErrorState message={flags.error.message} onRetry={() => void flags.refetch()} />;
  if (!flags.data) return <ContentSkeleton />;

  return (
    <EvaluationHistoryWorkspace
      key={active.id}
      projectId={projectId}
      environment={active}
      flags={flags.data}
    />
  );
}

function EvaluationHistoryWorkspace({
  projectId,
  environment,
  flags,
}: {
  projectId: string;
  environment: Environment;
  flags: FlagDetails[];
}) {
  const searchParams = useSearchParams();
  const [selection, setSelection] = useState<WindowSelection>(defaultWindow);
  const [refreshMs, setRefreshMs] = useState(0);
  const [tab, setTab] = useState("history");
  const { anchor, refresh: reanchor } = useWindowAnchor();
  const client = useQueryClient();
  const resolved = resolveWindow(selection, anchor);
  const base = "/projects/" + projectId;

  function refresh() {
    // Mounted queries refetch with their current keys; the anchor then moves the relative window forward.
    void invalidateEvaluationHistory(client, projectId);
    reanchor();
  }

  return (
    <article className="min-w-0 space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">Evaluation history</h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Persistent records of flag evaluations that succeeded in this environment. Each record stores its own
            result, reason, and rollout at the time, so past records are not affected by later changes.
          </p>
        </div>
        <Card className="max-w-sm gap-2 p-3 text-sm">
          <p className="flex flex-wrap items-center gap-2">
            <span className="text-muted-foreground">Environment</span>
            <EnvironmentBadge value={environment.key} />
            <span className="font-medium">{environment.name}</span>
          </p>
          <p className="text-xs text-muted-foreground">
            Change the environment in the header. Only this environment&apos;s records and statistics appear here.{" "}
            <Link className="underline" href={base + "/playground"}>
              Open the playground
            </Link>
          </p>
        </Card>
      </header>

      <Tabs value={tab} onValueChange={(next) => setTab(String(next))} className="min-w-0 gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList aria-label="Evaluation history sections">
            <TabsTrigger value="history">History</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
          </TabsList>
          {resolved.ok && (
            <WindowToolbar
              projectId={projectId}
              environmentId={environment.id}
              selection={selection}
              onSelectionChange={setSelection}
              refreshMs={refreshMs}
              onRefreshMsChange={setRefreshMs}
              onRefresh={refresh}
              windowFrom={resolved.window.from}
              windowTo={resolved.window.to}
            />
          )}
        </div>
        {!resolved.ok ? (
          <Alert variant="destructive">
            <AlertDescription>{resolved.message}</AlertDescription>
          </Alert>
        ) : (
          <WindowContent
            projectId={projectId}
            environment={environment}
            flags={flags}
            window={resolved.window}
            refreshMs={refreshMs}
            initialFlagId={searchParams.get("flag") ?? undefined}
            base={base}
            tab={tab}
          />
        )}
      </Tabs>
    </article>
  );
}

function WindowToolbar({
  projectId,
  environmentId,
  selection,
  onSelectionChange,
  refreshMs,
  onRefreshMsChange,
  onRefresh,
  windowFrom,
  windowTo,
}: {
  projectId: string;
  environmentId: string;
  selection: WindowSelection;
  onSelectionChange: (selection: WindowSelection) => void;
  refreshMs: number;
  onRefreshMsChange: (ms: number) => void;
  onRefresh: () => void;
  windowFrom: string;
  windowTo: string;
}) {
  const refreshing = useEvaluationFetching(projectId, environmentId);
  const summary = useEvaluationSummary(projectId, { environmentId, from: windowFrom, to: windowTo }, refreshMs);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <AnalyticsDateRangePicker value={selection} onChange={onSelectionChange} />
      <AnalyticsRefreshControl
        refreshing={refreshing}
        intervalMs={refreshMs}
        updatedAt={summary.dataUpdatedAt ? new Date(summary.dataUpdatedAt) : null}
        onRefresh={onRefresh}
        onIntervalChange={onRefreshMsChange}
      />
    </div>
  );
}

function WindowContent({
  projectId,
  environment,
  flags,
  window,
  refreshMs,
  initialFlagId,
  base,
  tab,
}: {
  projectId: string;
  environment: Environment;
  flags: FlagDetails[];
  window: { from: string; to: string; bucket: "minute" | "hour" | "day"; label: string };
  refreshMs: number;
  initialFlagId?: string;
  base: string;
  tab: string;
}) {
  const windowKey = window.from + "|" + window.to;
  return (
    <>
      {/* Kept mounted so filters and pagination survive a tab switch. Polling pauses while another tab is shown. */}
      <TabsContent value="history" className="min-w-0" keepMounted>
        <EvaluationHistoryView
          projectId={projectId}
          environment={environment}
          flags={flags}
          window={window}
          windowKey={windowKey}
          refreshMs={tab === "history" ? refreshMs : 0}
          initialFlagId={initialFlagId}
          base={base}
        />
      </TabsContent>
      <TabsContent value="analytics" className="min-w-0">
        {tab === "analytics" && (
          <EvaluationAnalyticsView
            projectId={projectId}
            environment={environment}
            flags={flags}
            range={window}
            refreshMs={refreshMs}
            base={base}
          />
        )}
      </TabsContent>
    </>
  );
}
