import { Suspense } from "react";
import { ApiKeysPage } from "@/features/api-keys/components/keys-page";
import { ContentSkeleton } from "@/components/shared/content-skeleton";

export const metadata = { title: "API keys | ToggleHub" };

export default async function Page({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  
  return (
    <Suspense fallback={<ContentSkeleton />}>
      <ApiKeysPage key={projectId} projectId={projectId} />
    </Suspense>
  );
}
