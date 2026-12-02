import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import type { Configuration } from "@/features/flags/model";
import {
  formatDuration,
  rolloutLabel,
  statusLabel,
  valueDescription,
  valueLabel,
  type EvaluationRecord,
} from "../model";

export function ValueBadge({ enabled }: { enabled: boolean }) {
  return (
    <Badge
      variant={enabled ? "default" : "secondary"}
      className={
        enabled ? "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-200" : ""
      }
    >
      {valueLabel(enabled)}
    </Badge>
  );
}

export function EvaluationResult({
  record,
  result,
  environmentName,
  configuration,
  keyConfirmed,
}: {
  record: EvaluationRecord;
  result: { key: string; enabled: boolean };
  environmentName: string;
  configuration?: Configuration;
  keyConfirmed: boolean;
}) {
  const identifier = record.request.targetingKey;
  const rows: [string, ReactNode][] = [
    ["Feature flag key", <span key="key" className="break-all font-mono">{result.key}</span>],
    ["Evaluated value", <ValueBadge key="value" enabled={result.enabled} />],
    [
      "User identifier",
      identifier === undefined ? (
        "Not provided (omitted from request)"
      ) : (
        <span className="break-all font-mono">{identifier}</span>
      ),
    ],
    ["Request status", <span key="status" className="font-mono">{statusLabel(record.httpStatus)}</span>],
    [
      "Response time",
      <span key="time" className="font-mono">
        {formatDuration(record.durationMs)}
      </span>,
    ],
    ["Evaluated at", new Date(record.startedAt).toLocaleString()],
  ];

  return (
    <Card className="gap-4 p-5 text-sm">
      <div className="space-y-1">
        <h2 className="font-semibold">Evaluation result</h2>
        <p>
          <span className="font-semibold">{valueLabel(result.enabled)}</span>
          {" — "}
          {valueDescription(result.enabled)}
        </p>
      </div>
      <dl className="grid gap-x-4 gap-y-2 sm:grid-cols-[max-content_minmax(0,1fr)]">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="min-w-0">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="space-y-1 border-t pt-3 text-xs text-muted-foreground">
        {keyConfirmed ? (
          <p>
            Configured in {environmentName}:{" "}
            <span className="font-mono">{rolloutLabel(configuration)}</span>. This is the
            management configuration, not the result of this evaluation.
          </p>
        ) : (
          <p>
            The dashboard shows {environmentName} as <span className="font-mono">{rolloutLabel(configuration)}</span>.
            The key&apos;s environment could not be confirmed to match, so that configuration may not describe the
            environment that produced this result.
          </p>
        )}
        <p>
          The evaluation API returns only the key and value. It does not report the reason for the
          value or the environment that the supplied key belongs to.
        </p>
      </div>
    </Card>
  );
}
