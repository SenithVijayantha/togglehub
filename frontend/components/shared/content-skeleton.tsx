import { Skeleton } from "@/components/ui/skeleton";

export function ContentSkeleton({
  label = "Loading content…",
}: {
  label?: string;
}) {
  return (
    <div role="status" className="w-full space-y-3">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="space-y-2">
        <Skeleton className="h-4 w-1/3 motion-reduce:animate-none" />
        <Skeleton className="h-3 w-full motion-reduce:animate-none" />
        <Skeleton className="h-3 w-3/4 motion-reduce:animate-none" />
      </div>
    </div>
  );
}
