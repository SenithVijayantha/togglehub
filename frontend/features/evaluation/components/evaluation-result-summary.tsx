import { Card } from "@/components/ui/card";
import type { summarize } from "../model";

/** Counts describe flags for one evaluated identifier. They are not the share of users who receive a feature. */
export function EvaluationResultSummary({ summary }: { summary: ReturnType<typeof summarize> }) {
  const items = [
    ["Total flags", summary.total],
    ["Evaluated true", summary.enabled],
    ["Evaluated false", summary.disabled],
  ] as const;

  return (
    <dl className="grid grid-cols-3 gap-2">
      {items.map(([label, value]) => (
        <Card key={label} className="gap-0 p-3">
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="font-mono text-lg font-semibold">{value}</dd>
        </Card>
      ))}
    </dl>
  );
}
