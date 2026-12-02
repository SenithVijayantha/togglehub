"use client";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { EvaluationMode } from "../model";

export function EvaluationModeSelector({
  value,
  onChange,
}: {
  value: EvaluationMode;
  onChange: (mode: EvaluationMode) => void;
}) {
  return (
    <Tabs value={value} onValueChange={(next) => onChange(next as EvaluationMode)}>
      <TabsList aria-label="Evaluation mode" className="grid w-full grid-cols-2">
        <TabsTrigger value="single">Single flag</TabsTrigger>
        <TabsTrigger value="batch">All flags</TabsTrigger>
      </TabsList>
    </Tabs>
  );
}
