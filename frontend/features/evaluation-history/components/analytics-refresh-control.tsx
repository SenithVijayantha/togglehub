"use client";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";

export const refreshIntervals = [
  { value: "0", label: "Auto-refresh off", ms: 0 },
  { value: "15", label: "Every 15 seconds", ms: 15_000 },
  { value: "30", label: "Every 30 seconds", ms: 30_000 },
  { value: "60", label: "Every 60 seconds", ms: 60_000 },
] as const;

/** Reloads the records and analytics. A refresh never executes a flag evaluation. */
export function AnalyticsRefreshControl({
  refreshing,
  intervalMs,
  updatedAt,
  onRefresh,
  onIntervalChange,
}: {
  refreshing: boolean;
  intervalMs: number;
  updatedAt: Date | null;
  onRefresh: () => void;
  onIntervalChange: (ms: number) => void;
}) {
  const value = String(intervalMs / 1000);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="outline" size="sm" onClick={onRefresh} disabled={refreshing} aria-busy={refreshing}>
        {refreshing ? <Spinner /> : <RefreshCw />}
        {refreshing ? "Refreshing…" : "Refresh"}
      </Button>
      <Label htmlFor="evaluation-auto-refresh" className="sr-only">
        Auto-refresh interval
      </Label>
      <Select
        items={refreshIntervals.map((item) => ({ value: item.value, label: item.label }))}
        value={value}
        onValueChange={(next) => {
          const option = refreshIntervals.find((item) => item.value === next);
          if (option) onIntervalChange(option.ms);
        }}
      >
        <SelectTrigger id="evaluation-auto-refresh" size="sm" className="w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {refreshIntervals.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <span className="text-xs text-muted-foreground" aria-live="polite">
        {updatedAt && `Updated ${updatedAt.toLocaleTimeString()}`}
        {intervalMs > 0 && (updatedAt ? " · " : "") + "auto-refresh pauses while this tab is hidden"}
      </span>
    </div>
  );
}
