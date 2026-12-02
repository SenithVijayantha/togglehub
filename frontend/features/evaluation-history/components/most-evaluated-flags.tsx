import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ErrorState } from "@/components/shared/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import type { FlagDetails } from "@/features/flags/model";
import { formatCount, formatRate, trueRate, type TopFlagsResponse } from "../model";

/** Ranks flag keys by recorded evaluations in the window. Rows link to the flag when it still exists. */
export function MostEvaluatedFlags({
  projectId,
  environmentId,
  flags,
  data,
  loading,
  failed,
  onRetry,
  windowLabel,
  environmentName,
}: {
  projectId: string;
  environmentId: string;
  flags: FlagDetails[];
  data: TopFlagsResponse | undefined;
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  windowLabel: string;
  environmentName: string;
}) {
  return (
    <Card className="min-w-0 gap-3 p-4">
      <div className="space-y-1">
        <h2 className="font-semibold">Most evaluated flags</h2>
        <p className="text-xs text-muted-foreground">
          Up to 10 flags ranked by recorded evaluations in {environmentName} · {windowLabel}. The ranking covers the whole window on the server.
        </p>
      </div>
      {failed && !data ? (
        <ErrorState message="Flag rankings could not be loaded." onRetry={onRetry} />
      ) : loading && !data ? (
        <div role="status" className="space-y-2">
          <span className="sr-only">Loading flag rankings</span>
          {[0, 1, 2].map((row) => (
            <Skeleton key={row} className="h-8 w-full motion-reduce:animate-none" />
          ))}
        </div>
      ) : !data?.flags.length ? (
        <p className="text-sm text-muted-foreground">No flags were evaluated in this window.</p>
      ) : (
        <div className="min-w-0 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Feature flag</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">True</TableHead>
                <TableHead className="text-right">False</TableHead>
                <TableHead className="text-right">True rate</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.flags.map((row) => {
                const current = flags.find((flag) => flag.key === row.flagKey);
                return (
                  <TableRow key={row.flagKey}>
                    <TableCell className="max-w-56">
                      {current ? (
                        <Link
                          className="block break-all font-mono text-xs underline-offset-4 hover:underline"
                          href={`/projects/${projectId}/flags/${current.id}?environment=${environmentId}`}
                        >
                          {current.name}
                          <span className="block text-muted-foreground">{row.flagKey}</span>
                        </Link>
                      ) : (
                        <span className="flex flex-col gap-1">
                          <span className="break-all font-mono text-xs">{row.flagKey}</span>
                          <Badge variant="outline" className="w-fit">
                            No longer in project
                          </Badge>
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums">{formatCount(row.total)}</TableCell>
                    <TableCell className="text-right font-mono tabular-nums">{formatCount(row.trueCount)}</TableCell>
                    <TableCell className="text-right font-mono tabular-nums">{formatCount(row.falseCount)}</TableCell>
                    <TableCell className="text-right font-mono tabular-nums">
                      {formatRate(trueRate(row))}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </Card>
  );
}
