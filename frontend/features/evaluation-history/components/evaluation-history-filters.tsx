"use client";
import { X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { FlagDetails } from "@/features/flags/model";
import { resultFilters, type ResultFilter } from "../model";

const allFlags = "all";

/**
 * Only filters the backend supports are offered: flag, result, and date window. Free-text search over flag keys,
 * reasons, or API keys would have to run on one loaded page, so it is not offered.
 */
export function EvaluationHistoryFilters({
  flags,
  flagId,
  result,
  windowLabel,
  onFlagChange,
  onResultChange,
  onClear,
}: {
  flags: FlagDetails[];
  flagId: string | undefined;
  result: ResultFilter;
  windowLabel: string;
  onFlagChange: (flagId: string | undefined) => void;
  onResultChange: (result: ResultFilter) => void;
  onClear: () => void;
}) {
  const flagItems = [
    { value: allFlags, label: "All flags" },
    ...flags.map((flag) => ({ value: flag.id, label: `${flag.name} (${flag.key})` })),
  ];
  const selectedFlag = flags.find((flag) => flag.id === flagId);
  const active = [
    flagId !== undefined && {
      key: "flag",
      text: "Flag: " + (selectedFlag?.key ?? "unavailable"),
    },
    result !== "all" && { key: "result", text: "Result: " + (result === "true" ? "True" : "False") },
  ].filter(Boolean) as { key: string; text: string }[];

  return (
    <div className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] xl:items-end">
        <div className="grid min-w-0 gap-1.5">
          <Label htmlFor="evaluation-flag-filter">Feature flag</Label>
          <Select
            items={flagItems}
            value={flagId ?? allFlags}
            onValueChange={(value) => onFlagChange(value === allFlags || value === null ? undefined : value)}
          >
            <SelectTrigger id="evaluation-flag-filter" className="w-full min-w-0">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="w-max max-w-(--available-width)">
              <SelectItem value={allFlags}>All flags</SelectItem>
              {flags.map((flag) => (
                <SelectItem key={flag.id} value={flag.id}>
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate">{flag.name}</span>
                    <span className="break-all font-mono text-xs text-muted-foreground">{flag.key}</span>
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid min-w-0 gap-1.5">
          <Label htmlFor="evaluation-result-filter">Evaluation result</Label>
          <Select
            items={resultFilters}
            value={result}
            onValueChange={(value) => onResultChange((value as ResultFilter | null) ?? "all")}
          >
            <SelectTrigger id="evaluation-result-filter" className="w-full min-w-0">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {resultFilters.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button variant="outline" onClick={onClear} disabled={!active.length}>
          <X />
          Clear filters
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground" aria-live="polite">
        <span>Showing:</span>
        <Badge variant="outline">{windowLabel}</Badge>
        {active.map((item) => (
          <Badge key={item.key} variant="secondary">
            {item.text}
          </Badge>
        ))}
      </div>
    </div>
  );
}
