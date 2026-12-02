"use client";
import { useId } from "react";
import { Dices } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { generateTestId, targetingKeyMaxLength } from "../model";

export function EvaluationUserIdentifierInput({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  const id = useId();

  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>
        User identifier <span className="font-normal text-muted-foreground">(optional)</span>
      </FieldLabel>
      <div className="flex flex-wrap gap-2">
        <Input
          id={id}
          value={value}
          placeholder="e.g. user-123, customer-456, test-user-001"
          autoComplete="off"
          spellCheck={false}
          aria-invalid={!!error}
          aria-describedby={id + "-help"}
          className="min-w-0 flex-1 font-mono"
          onChange={(event) => onChange(event.target.value)}
        />
        <Button type="button" variant="outline" onClick={() => onChange(generateTestId())}>
          <Dices />
          Generate test ID
        </Button>
      </div>
      <FieldDescription id={id + "-help"}>
        Use the same identifier to repeat an evaluation; ToggleHub keeps the value you enter. Omitting it
        is valid for flags at 0% or 100%. For a flag at 1% to 99%, omitting it evaluates to false.{" "}
        <span className="font-mono">
          {value.length}/{targetingKeyMaxLength}
        </span>
      </FieldDescription>
      {error && <FieldError>{error}</FieldError>}
    </Field>
  );
}
