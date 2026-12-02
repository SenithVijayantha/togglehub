"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { useSelectedEnvironment } from "@/features/environments/selection";
import { EnvironmentBadge } from "@/features/environments/components/environment-badge";
import type { Environment } from "@/features/environments/model";
import { Pagination } from "@/features/projects/components/pagination";
import { validId } from "@/features/projects/model";
import { ErrorState } from "@/components/shared/error-state";
import { ContentSkeleton } from "@/components/shared/content-skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ApiError } from "@/lib/api-client";
import { useKeys } from "../queries";
import { statusOf, type KeyMetadata } from "../model";
import { CreateDialog } from "./create-dialog";
import { RevokeDialog } from "./revoke-dialog";
import { IntegrationGuide } from "./integration-guide";

export function KeyStatusBadge({
  row,
  now,
}: {
  row: KeyMetadata;
  now: number;
}) {
  const status = statusOf(row, now);
  const colors = {
    Active: "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-200",
    Expired:
      "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
    Revoked: "",
  };
  return (
    <Badge variant="secondary" className={colors[status]}>
      {status}
    </Badge>
  );
}

function EnvironmentKeys({
  environment,
  refreshEnvironments,
}: {
  environment: Environment;
  refreshEnvironments: () => void;
}) {
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [target, setTarget] = useState<KeyMetadata | null>(null);
  const [now, setNow] = useState(Date.now);
  const keys = useKeys(
    { projectId: environment.projectId, environmentId: environment.id },
    page,
  );
  const missing = keys.error instanceof ApiError && keys.error.status === 404;

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  
  useEffect(() => {
    if (missing) refreshEnvironments();
  }, [missing, refreshEnvironments]);

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-semibold tracking-tight">API keys</h1>
          <EnvironmentBadge value={environment.key} />
        </div>
        <Button disabled={missing} onClick={() => setCreating(true)}>
          <Plus />
          Create API key
        </Button>
      </header>
      {keys.isError ? (
        <ErrorState
          message={keys.error.message}
          onRetry={() => void keys.refetch()}
        />
      ) : !keys.data ? (
        <ContentSkeleton />
      ) : (
        <Card className="min-w-0 gap-0 overflow-hidden p-3">
          {keys.data.length ? (
            <Table>
              <TableHeader>
                <TableRow>
                  {[
                    "Name",
                    "Key prefix",
                    "Status",
                    "Created",
                    "Expires",
                    "Actions",
                  ].map((label) => (
                    <TableHead key={label}>{label}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {keys.data.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell
                      className="max-w-60 truncate font-medium"
                      title={row.name}
                    >
                      {row.name}
                    </TableCell>
                    <TableCell className="font-mono">
                      {row.keyPrefix}…
                    </TableCell>
                    <TableCell>
                      <KeyStatusBadge row={row} now={now} />
                    </TableCell>
                    <TableCell>
                      {new Date(row.createdAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      {row.expiresAt
                        ? new Date(row.expiresAt).toLocaleDateString()
                        : "Never"}
                      {row.expiresAt &&
                        statusOf(row, now) === "Active" &&
                        Date.parse(row.expiresAt) - now <= 604800000 && (
                          <span className="block text-xs">
                            Expires within 7 days
                          </span>
                        )}
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={!!row.revokedAt}
                        aria-label={"Revoke " + row.name}
                        onClick={() => setTarget(row)}
                      >
                        Revoke
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <p className="p-4 text-sm">
              {page === 1
                ? "This environment has no API keys yet."
                : "There are no more keys on this page."}
            </p>
          )}
          <Pagination
            label="API key pages"
            page={page}
            count={keys.data.length}
            pending={keys.isFetching}
            change={setPage}
          />
        </Card>
      )}
      {creating && (
        <CreateDialog
          environment={environment}
          close={() => setCreating(false)}
        />
      )}
      {target && (
        <RevokeDialog
          environment={environment}
          row={target}
          close={() => setTarget(null)}
        />
      )}
    </>
  );
}
export function ApiKeysPage({ projectId }: { projectId: string }) {
  const { active, query } = useSelectedEnvironment(projectId);
  
  if (!validId(projectId)) return <ErrorState message="Project unavailable." />;
  if (query.isError)
    return (
      <ErrorState
        message={query.error.message}
        onRetry={() => void query.refetch()}
      />
    );
  if (!query.data || (!active && query.data.length)) return <ContentSkeleton />;
  
  return (
    <article className="min-w-0 space-y-5">
      {active ? (
        <EnvironmentKeys
          key={active.id}
          environment={active}
          refreshEnvironments={query.refetch}
        />
      ) : (
        <>
          <h1 className="text-3xl font-semibold">API keys</h1>
          <p>
            <Link
              className="underline"
              href={`/projects/${projectId}/environments`}
            >
              Create an environment
            </Link>{" "}
            to issue its first API key.
          </p>
        </>
      )}
      <IntegrationGuide />
    </article>
  );
}
