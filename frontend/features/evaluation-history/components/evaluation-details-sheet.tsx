"use client";
import type { ReactNode } from "react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { CopyButton } from "@/features/api-keys/components/copy-button";
import { EnvironmentBadge } from "@/features/environments/components/environment-badge";
import { formatTimestamp, reasonInfo, type EvaluationEvent } from "../model";
import { EvaluationReasonBadge, EvaluationResultBadge } from "./evaluation-result-badge";

/**
 * Shows one stored evaluation. Everything here is the historical record, except the clearly labelled current
 * configuration. Plaintext keys and key hashes are never part of the response, so none appear here.
 */
export function EvaluationDetailsSheet({
  event,
  currentRollout,
  onClose,
}: {
  event: EvaluationEvent | null;
  currentRollout: { enabled: boolean; percentage: number; environmentName: string } | null;
  onClose: () => void;
}) {
  return (
    <Sheet open={!!event} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
        {event && (
          <>
            <SheetHeader>
              <SheetTitle className="break-all font-mono text-base">{event.flagKey}</SheetTitle>
              <SheetDescription>
                Recorded {formatTimestamp(event.evaluatedAt)}
              </SheetDescription>
            </SheetHeader>
            <div className="space-y-6 p-4 pt-0 text-sm">
              <section className="space-y-3" aria-labelledby="evaluation-record-heading">
                <h3 id="evaluation-record-heading" className="font-semibold">
                  Recorded evaluation
                </h3>
                <dl className="grid gap-3">
                  <Row label="Result">
                    <EvaluationResultBadge result={event.result} />
                    <span className="text-xs text-muted-foreground">
                      {event.result
                        ? "The feature was available to the evaluated user."
                        : "The feature was unavailable to the evaluated user. This is a successful evaluation."}
                    </span>
                  </Row>
                  <Row label="Reason">
                    <div className="flex flex-col items-start gap-1">
                      <EvaluationReasonBadge reason={event.reason} />
                      <span className="font-mono text-xs text-muted-foreground">{event.reason}</span>
                      <span className="text-xs text-muted-foreground">{reasonInfo[event.reason].description}</span>
                    </div>
                  </Row>
                  <Row label="Evaluated at">
                    <time dateTime={event.evaluatedAt}>{formatTimestamp(event.evaluatedAt)}</time>
                  </Row>
                  <Row label="Rollout at evaluation">
                    {event.rolloutPercentage === null ? (
                      <span className="text-muted-foreground">
                        Not recorded for this event (it predates rollout snapshots).
                      </span>
                    ) : (
                      <span className="font-mono">{event.rolloutPercentage}%</span>
                    )}
                  </Row>
                  <Row label="User identifier">
                    <span className="text-muted-foreground">
                      Not recorded. ToggleHub does not store user identifiers with evaluation history.
                    </span>
                  </Row>
                  <Row label="Environment">
                    <span className="flex flex-wrap items-center gap-2">
                      <span>{event.environmentName ?? "Name unavailable"}</span>
                      <EnvironmentBadge value={event.environmentKey} />
                    </span>
                  </Row>
                  <Row label="Feature flag">
                    <span className="break-all font-mono">{event.flagKey}</span>
                    {event.flagId === null && (
                      <Badge variant="outline">Flag deleted</Badge>
                    )}
                  </Row>
                  <Row label="API key">
                    {event.apiKeyName ? (
                      <span className="break-all">{event.apiKeyName}</span>
                    ) : (
                      <span className="text-muted-foreground">Key record no longer exists</span>
                    )}
                    <span className="text-xs text-muted-foreground">
                      Revocation status is not stored with the record. Check the API keys page for current status.
                    </span>
                  </Row>
                </dl>
              </section>

              <section className="space-y-3" aria-labelledby="identifiers-heading">
                <h3 id="identifiers-heading" className="font-semibold">
                  Identifiers
                </h3>
                <IdentifierRow label="Evaluation ID" value={event.id} />
                {event.flagId && <IdentifierRow label="Feature flag ID" value={event.flagId} />}
                {event.environmentId && (
                  <IdentifierRow label="Environment ID" value={event.environmentId} />
                )}
                {event.apiKeyId && <IdentifierRow label="API key ID" value={event.apiKeyId} />}
              </section>

              <section className="space-y-2 border-t pt-4" aria-labelledby="current-heading">
                <h3 id="current-heading" className="font-semibold">
                  Current configuration (not the historical state)
                </h3>
                {currentRollout ? (
                  <p className="text-muted-foreground">
                    In {currentRollout.environmentName} today:{" "}
                    <span className="font-mono text-foreground">
                      {currentRollout.enabled ? "enabled" : "disabled"}, {currentRollout.percentage}% rollout
                    </span>
                    . This may differ from the rollout used for this evaluation.
                  </p>
                ) : (
                  <p className="text-muted-foreground">Current configuration is unavailable for this flag.</p>
                )}
              </section>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="flex min-w-0 flex-col items-start gap-1">{children}</dd>
    </div>
  );
}

function IdentifierRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <span className="w-32 shrink-0 text-muted-foreground">{label}</span>
      <code className="min-w-0 flex-1 break-all text-xs">{value}</code>
      <CopyButton value={value} label={"Copy " + label} />
    </div>
  );
}
