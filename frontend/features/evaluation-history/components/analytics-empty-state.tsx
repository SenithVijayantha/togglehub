import Link from "next/link";
import { BarChart3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";

/** Shown instead of charts when a window has no recorded evaluations, so no empty chart implies data. */
export function AnalyticsEmptyState({ base, windowLabel }: { base: string; windowLabel: string }) {
  return (
    <Empty className="p-6">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <BarChart3 />
        </EmptyMedia>
        <EmptyTitle>No evaluations recorded in {windowLabel}</EmptyTitle>
        <EmptyDescription>
          Charts appear once applications evaluate flags in this environment during the selected window. Choose a wider range, or check the API key setup.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent className="flex-row flex-wrap justify-center gap-2">
        <Button variant="outline" size="sm" render={<Link href={base + "/playground"} />}>
          Open the playground
        </Button>
        <Button variant="outline" size="sm" render={<Link href={base + "/api-keys"} />}>
          API keys
        </Button>
      </EmptyContent>
    </Empty>
  );
}
