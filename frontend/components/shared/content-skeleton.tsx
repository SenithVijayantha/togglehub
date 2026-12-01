export function ContentSkeleton({
  label = "Loading content…",
}: {
  label?: string;
}) {
  return (
    <div role="status" className="w-full space-y-3">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="space-y-2 motion-safe:animate-pulse">
        <div className="h-4 w-1/3 rounded bg-muted" />
        <div className="h-3 w-full rounded bg-muted" />
        <div className="h-3 w-3/4 rounded bg-muted" />
      </div>
    </div>
  );
}
