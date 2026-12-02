"use client";
import { History, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ValueBadge } from "./evaluation-result";
import {
  formatDuration,
  historyLimit,
  statusLabel,
  summarize,
  type EvaluationRecord,
} from "../model";
import { EvaluationEmptyState } from "./evaluation-empty-state";

export function EvaluationSessionHistory({
  history,
  selectedId,
  onSelect,
  onClear,
}: {
  history: EvaluationRecord[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onClear: () => void;
}) {
  return (
    <Card className="min-w-0 gap-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <h2 className="font-semibold">Playground session history</h2>
          <p className="text-xs text-muted-foreground">
            The last {historyLimit} requests from this page. Kept in memory only and cleared when you switch
            projects or environments or leave the page. This is not the backend evaluation history.
          </p>
        </div>
        <Button variant="outline" size="sm" disabled={!history.length} onClick={onClear}>
          <Trash2 />
          Clear history
        </Button>
      </div>
      {history.length === 0 ? (
        <EvaluationEmptyState
          icon={<History />}
          title="No requests yet"
          description="Each evaluation you send appears here. Selecting an entry only shows its details; it never sends a request."
        />
      ) : (
        <ul className="divide-y rounded-md border">
          {history.map((record) => (
            <li key={record.id}>
              <button
                type="button"
                aria-pressed={record.id === selectedId}
                onClick={() => onSelect(record.id)}
                className="flex w-full min-w-0 flex-col gap-1 p-3 text-left text-sm hover:bg-muted aria-pressed:bg-muted"
              >
                <HistorySummary record={record} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function HistorySummary({ record }: { record: EvaluationRecord }) {
  const { request } = record;
  const target =
    request.mode === "single" ? (
      <span className="break-all font-mono">{request.flagKey}</span>
    ) : (
      <span className="font-medium">All flags</span>
    );
  const identifier = request.targetingKey === undefined ? "No identifier" : request.targetingKey;

  return (
    <>
      <span className="flex min-w-0 flex-wrap items-center gap-2">
        <Badge variant="outline">{request.mode === "single" ? "Single" : "All flags"}</Badge>
        {target}
      </span>
      <span className="flex min-w-0 flex-wrap items-center gap-2 text-xs">
        <span className="break-all font-mono text-muted-foreground">{identifier}</span>
        <Result record={record} />
      </span>
      <span className="font-mono text-xs text-muted-foreground">
        {statusLabel(record.httpStatus)} · {formatDuration(record.durationMs)} ·{" "}
        {new Date(record.startedAt).toLocaleTimeString()}
      </span>
    </>
  );
}

function Result({ record }: { record: EvaluationRecord }) {
  if (record.failure)
    return (
      <Badge variant="destructive">
        Error{record.httpStatus ? " " + record.httpStatus : ""}
      </Badge>
    );
  if (record.result?.mode === "single") return <ValueBadge enabled={record.result.enabled} />;
  if (record.result?.mode === "batch") {
    const counts = summarize(record.result.flags);
    return (
      <span>
        {counts.enabled} true · {counts.disabled} false
      </span>
    );
  }
  return null;
}
