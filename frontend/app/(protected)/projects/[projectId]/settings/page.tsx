import { Workspace } from "@/features/projects/components/workspace";

export default async function Page({
  params,
}: PageProps<"/projects/[projectId]/settings">) {
  const { projectId } = await params;
  
  return <Workspace id={projectId} settings />;
}
