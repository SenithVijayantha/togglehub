import { Suspense } from "react";
import { EvaluationPlaygroundPage } from "@/features/evaluation/components/evaluation-playground-page";
import { ContentSkeleton } from "@/components/shared/content-skeleton";

export const metadata = { title: "Evaluation playground | ToggleHub" };

export default async function Page({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;

  return (
    <Suspense fallback={<ContentSkeleton />}>
      <EvaluationPlaygroundPage key={projectId} projectId={projectId} />
    </Suspense>
  );
}
