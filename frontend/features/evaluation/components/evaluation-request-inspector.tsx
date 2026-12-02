import { apiKeyHeader, type EvaluationRequest, type SanitizedRequest } from "../model";

/** Shows the sanitized request. The credential is redacted, and nothing else from the request is sensitive. */
export function EvaluationRequestInspector({
  sanitized,
  request,
  planned,
}: {
  sanitized: SanitizedRequest | null;
  request: EvaluationRequest | null;
  planned: boolean;
}) {
  if (!sanitized || !request)
    return (
      <p className="text-muted-foreground">
        Complete the configuration to preview the request. Nothing is sent until you evaluate.
      </p>
    );

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">
        {planned
          ? "Preview of the next request from the current configuration. The credential is redacted, and nothing is sent until you evaluate."
          : "Sanitized copy of the request that was sent. The credential is redacted and was never stored."}
      </p>
      <section className="min-w-0 space-y-2">
        <h3 className="font-medium">Endpoint</h3>
        <pre className="overflow-x-auto rounded-md bg-muted p-3 font-mono text-xs whitespace-pre-wrap break-all">
          {sanitized.method} {sanitized.url}
        </pre>
      </section>
      <section className="min-w-0 space-y-2">
        <h3 className="font-medium">Headers</h3>
        <pre className="overflow-x-auto rounded-md bg-muted p-3 font-mono text-xs">
          {apiKeyHeader}: {sanitized.headers[apiKeyHeader]}
        </pre>
        <p className="text-xs text-muted-foreground">
          No cookies, dashboard access token, or request body is sent.
        </p>
      </section>
      <section className="min-w-0 space-y-2">
        <h3 className="font-medium">Parameters</h3>
        <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[max-content_minmax(0,1fr)]">
          {request.mode === "single" && (
            <>
              <dt className="text-muted-foreground">flagKey (path)</dt>
              <dd className="break-all font-mono">{request.flagKey}</dd>
            </>
          )}
          <dt className="text-muted-foreground">targetingKey (query)</dt>
          <dd className="break-all font-mono">
            {request.targetingKey === undefined ? "Omitted" : request.targetingKey}
          </dd>
        </dl>
      </section>
    </div>
  );
}
