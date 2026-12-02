import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatCount, reasonInfo, type SummaryResponse } from "../model";
import { EvaluationReasonBadge } from "./evaluation-result-badge";

/** Reasons exactly as the evaluation engine recorded them. Reasons with no recorded events are not listed. */
export function EvaluationReasonBreakdown({ reasons }: { reasons: SummaryResponse["reasons"] }) {
  return (
    <Card className="min-w-0 gap-3 p-4">
      <div className="space-y-1">
        <h2 className="font-semibold">Evaluation reasons</h2>
        <p className="text-xs text-muted-foreground">
          Recorded with each evaluation. Reasons describe the rule that applied at evaluation time, not the flag&apos;s current configuration.
        </p>
      </div>
      {!reasons.length ? (
        <p className="text-sm text-muted-foreground">No reasons recorded in this window.</p>
      ) : (
        <div className="min-w-0 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Reason</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">True</TableHead>
                <TableHead className="text-right">False</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {reasons.map((row) => (
                <TableRow key={row.reason}>
                  <TableCell className="max-w-64">
                    <div className="flex flex-col items-start gap-1">
                      <EvaluationReasonBadge reason={row.reason} />
                      <span className="text-xs text-muted-foreground">{reasonInfo[row.reason].description}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums">{formatCount(row.total)}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums">{formatCount(row.trueCount)}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums">{formatCount(row.falseCount)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </Card>
  );
}
