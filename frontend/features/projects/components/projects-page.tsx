"use client";
import { useState } from "react";
import Link from "next/link";
import { Ellipsis, Folder, Plus } from "lucide-react";
import { ContentSkeleton } from "@/components/shared/content-skeleton";
import { ErrorState } from "@/components/shared/error-state";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from "@/components/ui/empty";
import { Card, CardDescription } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { useProjects } from "../queries";
import { ProjectDialog, type Operation } from "./project-dialog";
import { Pagination } from "./pagination";

export function ProjectsPage() {
  const [page, setPage] = useState(1);
  const [operation, setOperation] = useState<Operation | null>(null);
  const query = useProjects(page);

  return (
    <section className="space-y-7">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Projects</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage your projects and open a workspace.
          </p>
        </div>
        <Button size="lg" onClick={() => setOperation({ kind: "create" })}>
          <Plus />
          Create project
        </Button>
      </header>
      {query.isError ? (
        <ErrorState
          message="Could not load projects."
          onRetry={() => void query.refetch()}
        />
      ) : !query.data ? (
        <ContentSkeleton />
      ) : (
        <>
          {query.data.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia>
                  <Folder aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>
                  <h2>{page === 1 ? "No projects yet" : "No more projects"}</h2>
                </EmptyTitle>
                <EmptyDescription>
                  {page === 1
                    ? "Create your first project to open its workspace."
                    : "Return to the previous page to see projects."}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <ul className="grid gap-4 lg:grid-cols-2">
              {query.data.map((project) => (
                <li key={project.id} className="min-w-0">
                  <Card className="h-full gap-3 p-5">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={"/projects/" + project.id}
                        className="min-w-0 break-words text-lg font-semibold hover:underline"
                      >
                        {project.name}
                      </Link>
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          aria-label={"Actions for " + project.name}
                          render={<Button variant="ghost" size="icon" />}
                        >
                          <Ellipsis />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            render={<Link href={"/projects/" + project.id} />}
                          >
                            Open project
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() =>
                              setOperation({ kind: "edit", project })
                            }
                          >
                            Edit project
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            variant="destructive"
                            onClick={() =>
                              setOperation({ kind: "delete", project })
                            }
                          >
                            Delete project
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    <CardDescription className="line-clamp-2 break-words text-sm">
                      {project.description || "No description"}
                    </CardDescription>
                    <div className="flex flex-wrap justify-between gap-2 border-t pt-3 text-xs text-muted-foreground">
                      <code className="break-all">{project.key}</code>
                      <span>
                        Updated{" "}
                        {new Date(project.updatedAt).toLocaleDateString()}
                      </span>
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )}
          <Pagination
            page={page}
            count={query.data.length}
            pending={query.isFetching}
            change={setPage}
          />
        </>
      )}
      {operation && (
        <ProjectDialog
          operation={operation}
          close={() => setOperation(null)}
          onDeleted={() => {
            if (page > 1 && query.data?.length === 1) setPage(page - 1);
          }}
        />
      )}
    </section>
  );
}
