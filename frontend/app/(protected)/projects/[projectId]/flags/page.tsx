import { Suspense } from "react";
import { FlagsPage } from "@/features/flags/components/flags-page";
import { ContentSkeleton } from "@/components/shared/content-skeleton";

export const metadata = { title: "Feature flags | ToggleHub" };

export default async function Page({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;

  return (
    <Suspense fallback={<ContentSkeleton />}>
      <FlagsPage key={projectId} projectId={projectId} />
    </Suspense>
  );
}
