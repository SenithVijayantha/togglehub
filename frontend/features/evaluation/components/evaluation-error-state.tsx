import { CircleX } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { guidanceFor, statusLabel, formatDuration, type Failure } from "../model";

export function EvaluationErrorState({
  failure,
  httpStatus,
  durationMs,
}: {
  failure: Failure;
  httpStatus?: number;
  durationMs: number;
}) {
  return (
    <Alert variant="destructive" className="gap-2">
      <CircleX />
      <AlertTitle>Evaluation failed</AlertTitle>
      <AlertDescription className="space-y-2">
        <p className="font-mono text-xs">
          {statusLabel(httpStatus)} · {formatDuration(durationMs)}
        </p>
        <p className="break-words">
          {failure.kind === "http" ? "API message: " : ""}
          <span className={failure.kind === "http" ? "font-mono" : undefined}>
            {failure.message}
          </span>
        </p>
        {failure.fields?.length ? (
          <p>
            Invalid fields:{" "}
            <span className="font-mono">{failure.fields.join(", ") || "(request)"}</span>
          </p>
        ) : null}
        <p>{guidanceFor(failure)}</p>
      </AlertDescription>
    </Alert>
  );
}
