"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useSelectedEnvironment } from "../selection";
import { EnvironmentFormDialog } from "./environment-form-dialog";
import { EnvironmentBadge } from "./environment-badge";

export function EnvironmentSelector({ projectId }: { projectId: string }) {
  const { query, active, select } = useSelectedEnvironment(projectId);
  const [creating, setCreating] = useState(false);

  if (query.isError)
    return (
      <Button
        variant="outline"
        size="sm"
        title={query.error.message}
        onClick={() => void query.refetch()}
      >
        Retry environments
      </Button>
    );

  if (!query.data)
    return <Skeleton className="h-7 w-28" aria-label="Loading environments" />;
  
  if (!query.data.length)
    return (
      <>
        <Button variant="outline" size="sm" onClick={() => setCreating(true)}>
          Create environment
        </Button>
        {creating && (
          <EnvironmentFormDialog
            projectId={projectId}
            close={() => setCreating(false)}
          />
        )}
      </>
    );

  const items = query.data.map((env) => ({
    value: env.id,
    label: `${env.name} (${env.key})`,
  }));

  return (
    <div className="flex min-w-0 items-center gap-2">
      <Select
        items={items}
        value={active?.id ?? null}
        onValueChange={(id) => { if (id !== null) select(id); }}
      >
        <SelectTrigger aria-label="Active environment" className="min-w-0 max-w-48">
          <SelectValue placeholder="Select environment" />
        </SelectTrigger>
        <SelectContent align="start" className="w-max max-w-(--available-width)">
          {items.map(({ value, label }) => (
            <SelectItem key={value} value={value} className="pr-7">
              <span className="whitespace-normal break-all">{label}</span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {active && (
        <span className="hidden max-w-32 lg:block">
          <EnvironmentBadge value={active.key} />
        </span>
      )}
    </div>
  );
}
