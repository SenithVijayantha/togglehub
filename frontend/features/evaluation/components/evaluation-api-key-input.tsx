"use client";
import { useId, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";

/**
 * Holds the plaintext key only in the parent's component state. The field never receives a stored key:
 * ToggleHub keeps only hashes, so the value must be pasted each time.
 */
export function EvaluationApiKeyInput({
  value,
  onChange,
  error,
  environmentName,
  manageHref,
}: {
  value: string;
  onChange: (value: string) => void;
  error?: string;
  environmentName: string;
  manageHref: string;
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);

  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>Environment API key</FieldLabel>
      <div className="flex gap-2">
        <Input
          id={id}
          name="togglehub-evaluation-key"
          type={visible ? "text" : "password"}
          value={value}
          placeholder="th_…"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          data-1p-ignore
          data-lpignore="true"
          data-form-type="other"
          aria-invalid={!!error}
          aria-describedby={id + "-help"}
          className="font-mono"
          onChange={(event) => onChange(event.target.value)}
        />
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label={visible ? "Hide API key" : "Show API key"}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
        >
          {visible ? <EyeOff /> : <Eye />}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Clear API key"
          disabled={!value}
          onClick={() => onChange("")}
        >
          <X />
        </Button>
      </div>
      <FieldDescription id={id + "-help"}>
        Evaluation requests authenticate with this key in the X-API-Key header, not with your dashboard
        session. The key must belong to {environmentName}. The API evaluates the environment that the key
        belongs to, whatever environment is selected here. Keys are kept only in this page&apos;s memory and
        cleared when you leave the page.{" "}
        <Link className="underline" href={manageHref}>
          Manage API keys
        </Link>
      </FieldDescription>
      {error && <FieldError>{error}</FieldError>}
    </Field>
  );
}
