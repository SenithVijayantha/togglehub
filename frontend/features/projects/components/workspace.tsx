"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ContentSkeleton } from "@/components/shared/content-skeleton";
import { ErrorState } from "@/components/shared/error-state";
import { useNotice } from "@/components/layout/notice";
import { useProject } from "../queries";
import { validId, type Project } from "../model";
import { ProjectForm } from "./project-form";
import { ProjectDialog } from "./project-dialog";

function Information({ project }: { project: Project }) {
  const notify = useNotice();

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      notify("Copied to clipboard");
    } catch {
      notify("Could not copy to clipboard");
    }
  }
  
  return (
    <section className="rounded-lg border bg-card p-5">
      <h2 className="mb-3 font-semibold">Project information</h2>
      <dl className="divide-y">
        {[
          ["Project ID", project.id],
          ["Project key", project.key],
          ["Created", new Date(project.createdAt).toLocaleString()],
          ["Last updated", new Date(project.updatedAt).toLocaleString()],
        ].map(([label, value], index) => (
          <div
            key={label}
            className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
          >
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="flex min-w-0 items-center gap-1 break-all">
              {value}
              {index < 2 && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={"Copy " + label}
                  onClick={() => void copy(value)}
                >
                  <Copy />
                </Button>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function Workspace({
  id,
  settings = false,
}: {
  id: string;
  settings?: boolean;
}) {
  const query = useProject(id),
    router = useRouter();
  const [deleting, setDeleting] = useState(false);

  if (!validId(id) || query.isError)
    return (
      <div className="space-y-3">
        <ErrorState
          message="This project is unavailable."
          onRetry={validId(id) ? () => void query.refetch() : undefined}
        />
        <Link className="underline" href="/projects">
          All projects
        </Link>
      </div>
    );

  if (!query.data) return <ContentSkeleton />;
  const project = query.data;
  
  return (
    <article className="max-w-3xl space-y-6">
      <header>
        <h1 className="break-words text-3xl font-semibold tracking-tight">
          {settings ? "Project settings" : project.name}
        </h1>
        <p className="mt-2 whitespace-pre-wrap break-words text-sm text-muted-foreground">
          {settings
            ? project.name
            : project.description || "Project workspace overview"}
        </p>
      </header>
      {settings && (
        <section className="rounded-lg border bg-card p-5">
          <h2 className="mb-4 font-semibold">General settings</h2>
          <ProjectForm key={id} project={project} />
        </section>
      )}
      <Information project={project} />
      {settings ? (
        <section className="space-y-3 rounded-lg border border-destructive/40 p-5">
          <h2 className="font-semibold">Danger zone</h2>
          <p className="text-sm text-muted-foreground">
            Permanently remove this project and its environments.
          </p>
          <Button variant="destructive" onClick={() => setDeleting(true)}>
            Delete project
          </Button>
        </section>
      ) : (
        <Link
          className="text-sm font-medium underline"
          href={"/projects/" + id + "/settings"}
        >
          Open project settings
        </Link>
      )}
      {deleting && (
        <ProjectDialog
          operation={{ kind: "delete", project }}
          close={() => setDeleting(false)}
          onDeleted={() => router.replace("/projects")}
        />
      )}
    </article>
  );
}
