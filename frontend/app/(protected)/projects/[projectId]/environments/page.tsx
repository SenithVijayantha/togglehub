import { EnvironmentsPage } from "@/features/environments/components/environments-page";

export const metadata = { title: "Environments | ToggleHub" };

export default async function Page({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <EnvironmentsPage key={projectId} projectId={projectId} />;
}
