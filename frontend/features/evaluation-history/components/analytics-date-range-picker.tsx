"use client";
import { useState } from "react";
import { CalendarDays } from "lucide-react";
import type { DateRange } from "react-day-picker";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  dayString,
  formatLocalDay,
  maxCustomDays,
  presets,
  resolveWindow,
  type PresetValue,
  type WindowSelection,
} from "../model";

const customValue = "custom";
const items = [
  ...presets.map((preset) => ({ value: preset.value, label: preset.label })),
  { value: customValue, label: "Custom range" },
];

function parseDay(value: string) {
  const [year, month, day] = value.split("-").map(Number) as [number, number, number];
  return new Date(year, month - 1, day);
}

/** Presets are relative to the page's anchor. Custom ranges are inclusive calendar days in this browser's time zone. */
export function AnalyticsDateRangePicker({
  value,
  onChange,
}: {
  value: WindowSelection;
  onChange: (selection: WindowSelection) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DateRange | undefined>();
  const [error, setError] = useState("");
  const selected = value.kind === "custom" ? customValue : value.preset;

  function openCustom() {
    setError("");
    setDraft(
      value.kind === "custom"
        ? { from: parseDay(value.fromDay), to: parseDay(value.toDay) }
        : undefined,
    );
    setOpen(true);
  }

  // Choosing "Custom range" seeds the last seven days so the popover has a visible, valid range to edit.
  function startCustom() {
    const today = new Date();
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6);
    setError("");
    setDraft({ from: start, to: today });
    onChange({ kind: "custom", fromDay: dayString(start), toDay: dayString(today) });
    setOpen(true);
  }

  function apply() {
    const from = draft?.from;
    if (!from) {
      setError("Select a start date.");
      return;
    }
    const to = draft?.to ?? from;
    const candidate: WindowSelection = { kind: "custom", fromDay: dayString(from), toDay: dayString(to) };
    const resolved = resolveWindow(candidate, Date.now());
    if (!resolved.ok) {
      setError(resolved.message);
      return;
    }
    onChange(candidate);
    setOpen(false);
  }

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <Label htmlFor="analytics-window" className="sr-only">
        Date range
      </Label>
      <Select
        items={items}
        value={selected}
        onValueChange={(next) => {
          if (next === null) return;
          if (next === customValue) startCustom();
          else onChange({ kind: "preset", preset: next as PresetValue });
        }}
      >
        <SelectTrigger id="analytics-window" size="sm">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {value.kind === "custom" && (
        <Popover open={open} onOpenChange={(next) => (next ? openCustom() : setOpen(false))}>
          <PopoverTrigger
            render={
              <Button variant="outline" className="min-w-0 max-w-full justify-start font-normal">
                <CalendarDays />
                <span className="truncate">
                  {formatLocalDay(parseDay(value.fromDay))} – {formatLocalDay(parseDay(value.toDay))}
                </span>
              </Button>
            }
          />
          <PopoverContent align="start" className="w-auto p-2">
            <Calendar
              mode="range"
              selected={draft}
              onSelect={(range) => {
                setError("");
                setDraft(range);
              }}
              disabled={{ after: new Date() }}
              numberOfMonths={1}
            />
            <div className="flex flex-col gap-2 px-2 pb-2">
              <p className="text-xs text-muted-foreground">
                Up to {maxCustomDays} days. Select one day or a start and end date.
              </p>
              {error && (
                <p role="alert" className="text-xs text-destructive">
                  {error}
                </p>
              )}
              <div className="flex justify-end gap-2">
                <Button variant="outline" size="sm" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button size="sm" onClick={apply}>
                  Apply range
                </Button>
              </div>
            </div>
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}
