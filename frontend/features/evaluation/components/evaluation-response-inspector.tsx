import { CopyButton } from "@/features/api-keys/components/copy-button";
import { formatDuration, statusLabel, type EvaluationRecord } from "../model";

/** Renders the response body as text. It is never inserted as HTML, even when the body is a proxy page. */
export function EvaluationResponseInspector({ record }: { record: EvaluationRecord | null }) {
  if (!record)
    return <p className="text-muted-foreground">No request has been sent in this session yet.</p>;

  const json =
    record.body === undefined
      ? undefined
      : typeof record.body === "string"
        ? record.body
        : JSON.stringify(record.body, null, 2);

  return (
    <div className="min-w-0 space-y-4">
      <p className="font-mono text-sm">
        {statusLabel(record.httpStatus)} · {formatDuration(record.durationMs)}
      </p>
      <p className="text-xs text-muted-foreground">
        Client-observed duration, including network and backend time. It does not measure backend
        execution or database time.
      </p>
      {json === undefined ? (
        <p className="text-muted-foreground">No response body was received.</p>
      ) : (
        <>
          <pre className="max-h-96 overflow-auto rounded-md bg-muted p-3 font-mono text-xs whitespace-pre-wrap break-all">
            {json}
          </pre>
          <CopyButton value={json} label="Copy JSON" />
        </>
      )}
    </div>
  );
}
