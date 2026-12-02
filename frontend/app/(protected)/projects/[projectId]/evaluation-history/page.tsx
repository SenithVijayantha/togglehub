import { Suspense } from "react";
import { EvaluationHistoryPage } from "@/features/evaluation-history/components/evaluation-history-page";
import { ContentSkeleton } from "@/components/shared/content-skeleton";

export const metadata = { title: "Evaluation history | ToggleHub" };

export default async function Page({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;

  return (
    <Suspense fallback={<ContentSkeleton />}>
      <EvaluationHistoryPage key={projectId} projectId={projectId} />
    </Suspense>
  );
}
