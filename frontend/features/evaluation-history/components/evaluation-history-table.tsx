import { Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatTimestamp, type EvaluationEvent } from "../model";
import { EvaluationReasonBadge, EvaluationResultBadge } from "./evaluation-result-badge";

/**
 * Lists recorded evaluations newest first. The backend records no user identifiers, so no identifier column
 * appears here. Rollout percentages are the values stored with each event, not the current configuration.
 */
export function EvaluationHistoryTable({
  events,
  onSelect,
  updating,
}: {
  events: EvaluationEvent[];
  onSelect: (event: EvaluationEvent) => void;
  updating: boolean;
}) {
  return (
    <Card className="min-w-0 gap-0 overflow-hidden p-0">
      <div className="min-w-0 overflow-x-auto" aria-busy={updating}>
        <Table className={updating ? "opacity-60 transition-opacity" : undefined}>
          <TableHeader>
            <TableRow>
              <TableHead className="whitespace-nowrap">Timestamp</TableHead>
              <TableHead>Feature flag</TableHead>
              <TableHead>Environment</TableHead>
              <TableHead>Result</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead className="whitespace-nowrap">Rollout at evaluation</TableHead>
              <TableHead>API key</TableHead>
              <TableHead className="text-right">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {events.map((event) => (
              <TableRow key={event.id}>
                <TableCell className="whitespace-nowrap font-mono text-xs">
                  <time dateTime={event.evaluatedAt}>{formatTimestamp(event.evaluatedAt)}</time>
                </TableCell>
                <TableCell className="max-w-48">
                  <span className="block break-all font-mono text-xs">{event.flagKey}</span>
                  {event.flagId === null && (
                    <span className="text-xs text-muted-foreground">Flag deleted</span>
                  )}
                </TableCell>
                <TableCell className="max-w-40">
                  <span className="block truncate" title={event.environmentName ?? event.environmentKey}>
                    {event.environmentName ?? event.environmentKey}
                  </span>
                  <span className="block truncate font-mono text-xs text-muted-foreground">
                    {event.environmentKey}
                  </span>
                </TableCell>
                <TableCell>
                  <EvaluationResultBadge result={event.result} />
                </TableCell>
                <TableCell>
                  <EvaluationReasonBadge reason={event.reason} />
                </TableCell>
                <TableCell className="whitespace-nowrap font-mono text-xs">
                  {event.rolloutPercentage === null ? "Not recorded" : `${event.rolloutPercentage}%`}
                </TableCell>
                <TableCell className="max-w-40">
                  {event.apiKeyName ? (
                    <span className="block truncate" title={event.apiKeyName}>
                      {event.apiKeyName}
                    </span>
                  ) : (
                    <span className="text-xs text-muted-foreground">Key deleted</span>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`View details for ${event.flagKey} evaluated at ${formatTimestamp(event.evaluatedAt)}`}
                    onClick={() => onSelect(event)}
                  >
                    <Eye />
                    Details
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Card>
  );
}
