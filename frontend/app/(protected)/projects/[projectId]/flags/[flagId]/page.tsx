import { FlagDetailsPage } from "@/features/flags/components/flag-details-page";

export const metadata = { title: "Feature flag details | ToggleHub" };

export default async function Page({
  params,
}: {
  params: Promise<{ projectId: string; flagId: string }>;
}) {
  const { projectId, flagId } = await params;

  return <FlagDetailsPage key={flagId} projectId={projectId} flagId={flagId} />;
}
