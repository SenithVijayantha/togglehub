"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Copy } from "lucide-react";
import { toast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ContentSkeleton } from "@/components/shared/content-skeleton";
import { ErrorState } from "@/components/shared/error-state";
import { EnvironmentBadge } from "@/features/environments/components/environment-badge";
import { useEnvironments } from "@/features/environments/queries";
import { useSelectedEnvironment } from "@/features/environments/selection";
import { FlagAnalyticsPanel } from "@/features/evaluation-history/components/flag-analytics-panel";
import { validId } from "@/features/projects/model";
import { useFlag } from "../queries";
import { configurationFor } from "../model";
import { ConfigurationControls } from "./configuration-controls";
import { FlagActions } from "./flag-actions";

export function FlagDetailsPage({
  projectId,
  flagId,
}: {
  projectId: string;
  flagId: string;
}) {
  const query = useFlag(projectId, flagId),
    envs = useEnvironments(projectId),
    selected = useSelectedEnvironment(projectId),
    router = useRouter();
  const base = "/projects/" + projectId + "/flags";
  const back = (
    <Link className="text-sm underline" href={base}>
      All feature flags
    </Link>
  );

  if (!validId(projectId) || !validId(flagId))
    return (
      <>
        {back}
        <ErrorState message="Feature flag unavailable." />
      </>
    );

  if (query.isError)
    return (
      <>
        {back}
        <ErrorState
          message={query.error.message}
          onRetry={() => void query.refetch()}
        />
      </>
    );

  if (!query.data) return <ContentSkeleton />;

  const flag = query.data;
  
  async function copy() {
    try {
      await navigator.clipboard.writeText(flag.key);
      toast.add({ title: "Flag key copied" });
    } catch {
      toast.add({ title: "Could not copy flag key", type: "error" });
    }
  }
  
  return (
    <article className="max-w-4xl space-y-5">
      {back}
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="break-all text-3xl font-semibold">{flag.name}</h1>
          <div className="flex items-center gap-2">
            <code className="break-all">{flag.key}</code>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Copy flag key"
              onClick={copy}
            >
              <Copy />
            </Button>
          </div>
        </div>
        <FlagActions
          flag={flag}
          onDeleted={() => {
            if (window.location.pathname === base + "/" + flagId)
              router.replace(base);
          }}
        />
      </header>
      <p className="whitespace-pre-wrap break-words text-muted-foreground">
        {flag.description || "No description"}
      </p>
      <dl className="flex flex-wrap gap-6 text-sm">
        {[
          ["Created", flag.createdAt],
          ["Last updated", flag.updatedAt],
        ].map(([label, date]) => (
          <div key={label}>
            <dt className="text-muted-foreground">{label}</dt>
            <dd>{new Date(date).toLocaleString()}</dd>
          </div>
        ))}
      </dl>
      <h2 className="text-xl font-semibold">Environment configurations</h2>
      {envs.isError ? (
        <ErrorState
          message={envs.error.message}
          onRetry={() => void envs.refetch()}
        />
      ) : !envs.data ? (
        <ContentSkeleton />
      ) : !envs.data.length ? (
        <Link
          className="underline"
          href={"/projects/" + projectId + "/environments"}
        >
          Create an environment to configure this flag
        </Link>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {envs.data.map((env) => {
            const c = configurationFor(flag, env.id);
            return (
              <Card key={env.id} className="min-w-0 gap-3 p-4">
                <h3 className="break-all font-semibold">{env.name}</h3>
                <EnvironmentBadge value={env.key} />
                {c ? (
                  <>
                    <ConfigurationControls
                      key={c.id}
                      config={c}
                      flag={flag}
                      env={env}
                    />
                    <small className="text-muted-foreground">
                      Updated {new Date(c.updatedAt).toLocaleString()}
                    </small>
                  </>
                ) : (
                  <p>Configuration unavailable</p>
                )}
              </Card>
            );
          })}
        </div>
      )}
      {selected.active ? (
        <FlagAnalyticsPanel
          key={selected.active.id}
          projectId={projectId}
          environment={selected.active}
          flag={flag}
          configuration={configurationFor(flag, selected.active.id)}
        />
      ) : (
        <p className="text-sm text-muted-foreground">
          Select an environment to see evaluation analytics for this flag.
        </p>
      )}
    </article>
  );
}
