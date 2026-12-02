"use client";
import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ErrorState } from "@/components/shared/error-state";
import { ContentSkeleton } from "@/components/shared/content-skeleton";
import { validId } from "@/features/projects/model";
import type { Environment } from "../model";
import { useEnvironments } from "../queries";
import { EnvironmentBadge } from "./environment-badge";
import { EnvironmentFormDialog } from "./environment-form-dialog";
import { DeleteEnvironmentDialog } from "./delete-environment-dialog";

type Action =
  | { kind: "create" }
  | { kind: "edit" | "delete"; environment: Environment };

export function EnvironmentsPage({ projectId }: { projectId: string }) {
  const query = useEnvironments(projectId);
  const [action, setAction] = useState<Action | null>(null);
  const close = () => setAction(null);

  if (!validId(projectId))
    return <ErrorState message="This project is unavailable." />;

  if (query.isError)
    return (
      <ErrorState
        message={query.error.message}
        onRetry={() => void query.refetch()}
      />
    );

  if (!query.data) return <ContentSkeleton />;

  const create = (
    <Button onClick={() => setAction({ kind: "create" })}>
      <Plus />
      Create environment
    </Button>
  );

  return (
    <article className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">Environments</h1>
        {query.data.length > 0 && create}
      </header>
      {!query.data.length && (
        <Card className="items-start gap-3 p-5">
          <h2 className="font-semibold">No environments yet</h2>
          {create}
        </Card>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        {query.data.map((env) => (
          <Card key={env.id} className="min-w-0 gap-3 p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="break-all text-base font-semibold">
                  {env.name}
                </h2>
                <EnvironmentBadge value={env.key} />
              </div>
              <div className="flex shrink-0 gap-1">
                {(["edit", "delete"] as const).map((kind) => {
                  const label =
                    (kind === "edit" ? "Edit " : "Delete ") + env.name;
                  return (
                    <Button
                      key={kind}
                      variant="ghost"
                      size="icon"
                      aria-label={label}
                      title={label}
                      onClick={() => setAction({ kind, environment: env })}
                    >
                      {kind === "edit" ? <Pencil /> : <Trash2 />}
                    </Button>
                  );
                })}
              </div>
            </div>
            <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">
              {env.description || "No description"}
            </p>
            <dl className="mt-auto flex flex-wrap gap-x-6 gap-y-2 border-t pt-3 text-xs">
              {[
                ["Created", env.createdAt],
                ["Last updated", env.updatedAt],
              ].map(([label, date]) => (
                <div key={label}>
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd>
                    <time dateTime={date}>
                      {new Date(date).toLocaleString()}
                    </time>
                  </dd>
                </div>
              ))}
            </dl>
          </Card>
        ))}
      </div>
      {action?.kind === "delete" && (
        <DeleteEnvironmentDialog
          environment={action.environment}
          close={close}
        />
      )}
      {(action?.kind === "create" || action?.kind === "edit") && (
        <EnvironmentFormDialog
          projectId={projectId}
          environment={action.kind === "edit" ? action.environment : undefined}
          close={close}
        />
      )}
    </article>
  );
}
