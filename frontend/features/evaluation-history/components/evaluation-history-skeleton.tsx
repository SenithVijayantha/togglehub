import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/** Approximates the table's final shape so the layout does not jump when records arrive. */
export function EvaluationHistorySkeleton() {
  return (
    <Card className="min-w-0 gap-3 p-4" role="status">
      <span className="sr-only">Loading evaluation history</span>
      <div aria-hidden="true" className="space-y-3">
        <Skeleton className="h-4 w-1/4 motion-reduce:animate-none" />
        {[0, 1, 2, 3, 4, 5].map((row) => (
          <div key={row} className="grid grid-cols-[1.4fr_1.4fr_1fr_0.8fr] gap-3">
            <Skeleton className="h-4 w-full motion-reduce:animate-none" />
            <Skeleton className="h-4 w-full motion-reduce:animate-none" />
            <Skeleton className="h-4 w-full motion-reduce:animate-none" />
            <Skeleton className="h-4 w-full motion-reduce:animate-none" />
          </div>
        ))}
      </div>
    </Card>
  );
}
