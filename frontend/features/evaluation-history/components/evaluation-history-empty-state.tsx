import Link from "next/link";
import { FlaskConical, History, SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";

/** Distinguishes "nothing recorded yet" from "filters hide everything", because the next action differs. */
export function EvaluationHistoryEmptyState({
  kind,
  base,
  onClearFilters,
}: {
  kind: "no-history" | "no-matches";
  base: string;
  onClearFilters?: () => void;
}) {
  if (kind === "no-matches")
    return (
      <Empty className="p-6">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <SearchX />
          </EmptyMedia>
          <EmptyTitle>No evaluations match these filters</EmptyTitle>
          <EmptyDescription>
            Widen the date range, choose another flag or result, or clear the filters.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button variant="outline" size="sm" onClick={onClearFilters}>
            Clear filters
          </Button>
        </EmptyContent>
      </Empty>
    );

  return (
    <Empty className="p-6">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <History />
        </EmptyMedia>
        <EmptyTitle>No evaluations recorded in this environment</EmptyTitle>
        <EmptyDescription>
          History appears after a successful evaluation with an API key for this environment. Failed requests are not recorded.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent className="flex-row flex-wrap justify-center gap-2">
        <Button variant="outline" size="sm" render={<Link href={base + "/playground"} />}>
          <FlaskConical />
          Open the playground
        </Button>
        <Button variant="outline" size="sm" render={<Link href={base + "/api-keys"} />}>
          API keys
        </Button>
        <Button variant="outline" size="sm" render={<Link href={base + "/flags"} />}>
          Feature flags
        </Button>
      </EmptyContent>
    </Empty>
  );
}
