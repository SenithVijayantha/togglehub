"use client";
import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/shared/error-state";
import { LoadingState } from "@/components/shared/loading-state";
import { Pagination } from "@/features/projects/components/pagination";
import { useProjects } from "@/features/projects/queries";

export function ProjectSwitcher({
  selected,
  close,
  create,
}: {
  selected: string;
  close: () => void;
  create: () => void;
}) {
  const [page, setPage] = useState(1);
  const list = useProjects(page);

  return (
    <div className="space-y-3">
      <h2 className="text-lg font-semibold">Switch project</h2>
      {list.isError ? (
        <ErrorState
          message="Could not load projects."
          onRetry={() => void list.refetch()}
        />
      ) : list.data ? (
        <>
          <ul className="max-h-64 overflow-auto">
            {list.data.map((p) => (
              <li key={p.id}>
                <Link
                  className="block truncate rounded p-2 text-sm hover:bg-muted aria-current:bg-muted"
                  href={"/projects/" + p.id}
                  aria-current={selected === p.id ? "page" : undefined}
                  onClick={close}
                >
                  {p.name}
                </Link>
              </li>
            ))}
          </ul>
          {!list.data.length && (
            <p className="text-sm">No projects on this page.</p>
          )}
          <Pagination
            page={page}
            count={list.data.length}
            pending={list.isFetching}
            change={setPage}
          />
        </>
      ) : (
        <LoadingState />
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
        <Link href="/projects" onClick={close} className="text-sm underline">
          All projects
        </Link>
        <Button onClick={create}>Create project</Button>
        <Button variant="outline" onClick={close}>
          Close
        </Button>
      </div>
    </div>
  );
}
