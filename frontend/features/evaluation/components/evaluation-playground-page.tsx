"use client";
import { Layers } from "lucide-react";
import { ContentSkeleton } from "@/components/shared/content-skeleton";
import { ErrorState } from "@/components/shared/error-state";
import { useSelectedEnvironment } from "@/features/environments/selection";
import { validId } from "@/features/projects/model";
import { useFlags } from "@/features/flags/queries";
import { EvaluationEmptyState } from "./evaluation-empty-state";
import { EvaluationPlayground } from "./evaluation-playground";

export function EvaluationPlaygroundPage({ projectId }: { projectId: string }) {
  const { active, query } = useSelectedEnvironment(projectId);
  const flags = useFlags(projectId);

  if (!validId(projectId)) return <ErrorState message="Project unavailable." />;
  if (query.isError)
    return (
      <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />
    );
  if (!query.data) return <ContentSkeleton />;
  if (!query.data.length)
    return (
      <EvaluationEmptyState
        icon={<Layers />}
        title="This project has no environments"
        description="Evaluation requests are authenticated with an API key for a specific environment. Create an environment, then create an API key for it."
        action={{
          label: "Create an environment",
          href: "/projects/" + projectId + "/environments",
        }}
      />
    );
  if (!active) return <ContentSkeleton />;
  if (flags.isError)
    return (
      <ErrorState message={flags.error.message} onRetry={() => void flags.refetch()} />
    );
  if (!flags.data) return <ContentSkeleton />;

  return (
    <EvaluationPlayground
      key={active.id}
      projectId={projectId}
      environment={active}
      environments={query.data}
      flags={flags.data}
    />
  );
}
