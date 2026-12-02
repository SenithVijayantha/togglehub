"use client";
import { useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card } from "@/components/ui/card";
import { ContentSkeleton } from "@/components/shared/content-skeleton";
import { ErrorState } from "@/components/shared/error-state";
import { useSelectedEnvironment } from "@/features/environments/selection";
import { validId } from "@/features/projects/model";
import { useFlags } from "../queries";
import { configurationFor } from "../model";
import { ConfigurationControls } from "./configuration-controls";
import { FlagFormDialog } from "./flag-form-dialog";
import { FlagActions } from "./flag-actions";

const filters = ["All statuses", "Enabled", "Disabled"];

export function FlagsPage({ projectId }: { projectId: string }) {
  const flags = useFlags(projectId),
    { active, query: envs } = useSelectedEnvironment(projectId);
  const [search, setSearch] = useState(""),
    [filter, setFilter] = useState(filters[0]),
    [creating, setCreating] = useState(false);
  if (!validId(projectId)) return <ErrorState message="Project unavailable." />;
  if (flags.isError)
    return (
      <ErrorState
        message={flags.error.message}
        onRetry={() => void flags.refetch()}
      />
    );
  if (envs.isError)
    return (
      <ErrorState
        message={envs.error.message}
        onRetry={() => void envs.refetch()}
      />
    );
  if (!flags.data || !envs.data) return <ContentSkeleton />;

  const base = "/projects/" + projectId;
  const term = search.trim().toLowerCase();
  const rows = flags.data.filter((f) => {
    const status = configurationFor(f, active?.id)?.enabled;

    return (
      (f.name.toLowerCase().includes(term) ||
        f.key.toLowerCase().includes(term)) &&
      (!active || filter === filters[0] || status === (filter === "Enabled"))
    );
  });
  
  return (
    <article className="min-w-0 space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">Feature flags</h1>
        <Button onClick={() => setCreating(true)}>
          <Plus />
          Create flag
        </Button>
      </header>
      {!envs.data.length && (
        <p className="text-sm text-muted-foreground">
          <Link className="underline" href={base + "/environments"}>
            Create an environment
          </Link>{" "}
          to configure flag availability.
        </p>
      )}
      {flags.data.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <Input
            aria-label="Search flags by name or key"
            placeholder="Search by name or key"
            className="max-w-sm"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Select
            items={filters.map((label) => ({ label, value: label }))}
            value={active ? filter : filters[0]}
            disabled={!active}
            onValueChange={(v) => setFilter(v ?? filters[0])}
          >
            <SelectTrigger aria-label="Filter by environment status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {filters.map((label) => (
                <SelectItem key={label} value={label}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      {!rows.length ? (
        <Card className="p-5">
          {flags.data.length
            ? "No flags match your search and filters."
            : "No feature flags yet."}
        </Card>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              {[
                "Feature flag",
                active ? active.name + " configuration" : "Configuration",
                "Flag updated",
                "Actions",
              ].map((label, i) => (
                <TableHead key={i} className="max-w-64 truncate" title={label}>
                  {label}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((flag) => {
              const c = configurationFor(flag, active?.id);
              return (
                <TableRow key={flag.id}>
                  <TableCell className="min-w-44 max-w-sm whitespace-normal break-words">
                    <Link
                      className="font-semibold underline-offset-4 hover:underline"
                      href={
                        base +
                        "/flags/" +
                        flag.id +
                        (active ? "?environment=" + active.id : "")
                      }
                    >
                      {flag.name}
                    </Link>
                    <div className="break-all font-mono text-xs text-muted-foreground">
                      {flag.key}
                    </div>
                    {flag.description && (
                      <p className="line-clamp-2 text-sm text-muted-foreground">
                        {flag.description}
                      </p>
                    )}
                  </TableCell>
                  <TableCell>
                    {c && active ? (
                      <ConfigurationControls
                        key={c.id}
                        config={c}
                        flag={flag}
                        env={active}
                      />
                    ) : active ? (
                      "Configuration unavailable"
                    ) : (
                      "No environment selected"
                    )}
                  </TableCell>
                  <TableCell>
                    {new Date(flag.updatedAt).toLocaleString()}
                  </TableCell>
                  <TableCell>
                    <FlagActions flag={flag} />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
      {creating && (
        <FlagFormDialog
          projectId={projectId}
          close={() => setCreating(false)}
        />
      )}
    </article>
  );
}
