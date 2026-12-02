"use client";
import { useState } from "react";
import { Layers } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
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
import { CopyButton } from "@/features/api-keys/components/copy-button";
import {
  filterFlags,
  formatDuration,
  statusLabel,
  summarize,
  type ValueFilter,
} from "../model";
import { ValueBadge } from "./evaluation-result";
import { EvaluationResultSummary } from "./evaluation-result-summary";
import { EvaluationEmptyState } from "./evaluation-empty-state";

const filters: { value: ValueFilter; label: string }[] = [
  { value: "all", label: "All values" },
  { value: "true", label: "Evaluated true" },
  { value: "false", label: "Evaluated false" },
];

export function BatchEvaluationResults({
  flags,
  httpStatus,
  durationMs,
}: {
  flags: Record<string, boolean>;
  httpStatus?: number;
  durationMs: number;
}) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ValueFilter>("all");
  const summary = summarize(flags);
  const rows = filterFlags(flags, search, filter);

  return (
    <Card className="min-w-0 gap-4 p-5 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="font-semibold">Batch evaluation</h2>
          <p className="font-mono text-xs text-muted-foreground">
            {statusLabel(httpStatus)} · {formatDuration(durationMs)}
          </p>
        </div>
        <CopyButton value={JSON.stringify(flags, null, 2)} label="Copy results" />
      </div>
      <EvaluationResultSummary summary={summary} />
      {summary.total === 0 ? (
        <EvaluationEmptyState
          icon={<Layers />}
          title="No flags in this environment"
          description="The snapshot for this API key's environment is empty. Create feature flags in this project to see them here."
        />
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            <Input
              aria-label="Search flags by key"
              placeholder="Search by flag key"
              className="max-w-xs"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <Select
              items={filters}
              value={filter}
              onValueChange={(value) => setFilter((value as ValueFilter | null) ?? "all")}
            >
              <SelectTrigger aria-label="Filter by evaluated value" className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {filters.map(({ value, label }) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {rows.length === 0 ? (
            <p className="text-muted-foreground">No flags match the current search and filter.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Feature flag key</TableHead>
                  <TableHead>Evaluated value</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map(([key, enabled]) => (
                  <TableRow key={key}>
                    <TableCell className="max-w-0 break-all font-mono">{key}</TableCell>
                    <TableCell>
                      <ValueBadge enabled={enabled} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          <p className="text-xs text-muted-foreground">
            The API returns values without reasons for batch evaluation, so no reason column is shown.
          </p>
        </>
      )}
    </Card>
  );
}
