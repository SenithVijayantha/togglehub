"use client";
import Link from "next/link";
import { useId } from "react";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Configuration, FlagDetails } from "@/features/flags/model";
import { rolloutLabel } from "../model";

export function EvaluationFlagSelector({
  flags,
  value,
  error,
  configuration,
  environmentName,
  flagsHref,
  onChange,
}: {
  flags: FlagDetails[];
  value: string | null;
  error?: string;
  configuration?: Configuration;
  environmentName: string;
  flagsHref: string;
  onChange: (key: string) => void;
}) {
  const id = useId();
  const items = flags.map((flag) => ({ value: flag.key, label: `${flag.name} (${flag.key})` }));
  const selected = flags.find((flag) => flag.key === value);

  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>Feature flag</FieldLabel>
      <Select
        items={items}
        value={value}
        disabled={!flags.length}
        onValueChange={(next) => {
          if (next !== null) onChange(next);
        }}
      >
        <SelectTrigger id={id} aria-invalid={!!error} className="w-full min-w-0">
          <SelectValue placeholder={flags.length ? "Select a feature flag" : "No feature flags"} />
        </SelectTrigger>
        <SelectContent className="w-max max-w-(--available-width)">
          {flags.map((flag) => (
            <SelectItem key={flag.id} value={flag.key} className="pr-7">
              <span className="flex min-w-0 flex-col">
                <span className="truncate">{flag.name}</span>
                <span className="break-all font-mono text-xs text-muted-foreground">{flag.key}</span>
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {!flags.length ? (
        <FieldDescription>
          This project has no feature flags yet.{" "}
          <Link className="underline" href={flagsHref}>
            Create a feature flag
          </Link>{" "}
          to evaluate it here.
        </FieldDescription>
      ) : (
        selected && (
          <FieldDescription>
            Configured in {environmentName}:{" "}
            <span className="font-mono">{rolloutLabel(configuration)}</span>
          </FieldDescription>
        )
      )}
      {error && <FieldError>{error}</FieldError>}
    </Field>
  );
}
